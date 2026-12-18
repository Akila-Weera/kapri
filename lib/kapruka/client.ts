// Kapruka MCP SSE Client
// Handles session initialization and tool calling via JSON-RPC

import https from 'https';
import http from 'http';
import { IncomingMessage } from 'http';

const MCP_URL = process.env.KAPRUKA_MCP_URL || 'https://mcp.kapruka.com/mcp';
const parsedUrl = new URL(MCP_URL);
const isHttps = parsedUrl.protocol === 'https:';
const httpLib = isHttps ? https : http;

interface McpSession {
  sessionId: string;
  sseReq: ReturnType<typeof https.get> | null;
}

interface JsonRpcResponse {
  jsonrpc: string;
  id: string | number;
  result?: unknown;
  error?: { code: number; message: string };
}

let session: McpSession | null = null;
let initializing: Promise<McpSession> | null = null;

function resetSession() {
  session?.sseReq?.destroy();
  session = null;
}
let requestIdCounter = 100;

function nextId(): number {
  return ++requestIdCounter;
}

/**
 * Step 1: GET the MCP endpoint (no session header) to receive a fresh mcp-session-id.
 */
async function acquireSessionId(): Promise<string> {
  return new Promise((resolve, reject) => {
    const req = httpLib.get(MCP_URL, (res: IncomingMessage) => {
      const sid = res.headers['mcp-session-id'] as string | undefined;
      // Drain any response body
      res.resume();
      if (sid) {
        resolve(sid);
      } else {
        reject(new Error('No mcp-session-id returned from MCP handshake'));
      }
    });
    req.on('error', reject);
    req.setTimeout(10_000, () => {
      req.destroy(new Error('Session acquisition timed out'));
    });
  });
}

/**
 * Step 2: Open SSE GET stream with the session ID header to keep the connection alive.
 */
function openSseStream(sessionId: string): void {
  const headers = {
    Accept: 'application/json, text/event-stream',
    'mcp-session-id': sessionId,
  };

  const req = httpLib.get(MCP_URL, { headers }, (res: IncomingMessage) => {
    res.on('data', () => {
      // SSE pings/events — we don't need to process them here
    });
    res.on('end', () => {
      // If SSE stream drops, attempt reconnect
      console.warn('[MCP] SSE stream ended. Will reconnect on next tool call.');
      if (session?.sessionId === sessionId) session = null;
    });
    res.on('error', (err) => {
      console.error('[MCP] SSE stream error:', err.message);
      if (session?.sessionId === sessionId) session = null;
    });
  });

  req.on('error', (err) => {
    console.error('[MCP] SSE connection error:', err.message);
    if (session?.sessionId === sessionId) session = null;
  });

  if (session) {
    session.sseReq = req;
  }
}

/**
 * Initialize the MCP session: get session ID, open SSE stream, send initialize handshake.
 */
async function initializeSession(): Promise<McpSession> {
  const sessionId = await acquireSessionId();
  const nextSession = { sessionId, sseReq: null };
  session = nextSession;

  // Open SSE stream (non-blocking)
  openSseStream(sessionId);

  // Send initialize request
  await sendJsonRpc(sessionId, {
    jsonrpc: '2.0',
    id: nextId(),
    method: 'initialize',
    params: {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'kapruka-agent', version: '1.0.0' },
    },
  });

  return nextSession;
}

/**
 * Send a JSON-RPC POST request and return the parsed result.
 */
async function sendJsonRpc(sessionId: string, body: object): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify(body);
    const options = {
      method: 'POST',
      hostname: parsedUrl.hostname,
      port: parsedUrl.port || (isHttps ? 443 : 80),
      path: parsedUrl.pathname + parsedUrl.search,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        'mcp-session-id': sessionId,
        'Content-Length': Buffer.byteLength(postData),
      },
    };

    const req = httpLib.request(options, (res: IncomingMessage) => {
      let data = '';
      res.on('data', (chunk: Buffer) => {
        data += chunk.toString();
      });
      res.on('end', () => {
        // Parse SSE-formatted response: look for `data: {...}` line
        const parsed = parseSseOrJson(data);
        if (!parsed) {
          reject(new Error(`[MCP] Failed to parse response: ${data}`));
          return;
        }
        const rpc = parsed as JsonRpcResponse;
        if (rpc.error) {
          reject(new Error(`[MCP] JSON-RPC error ${rpc.error.code}: ${rpc.error.message}`));
          return;
        }
        resolve(rpc.result);
      });
    });

    req.on('error', reject);
    req.setTimeout(30_000, () => {
      req.destroy(new Error('MCP JSON-RPC request timed out'));
    });
    req.write(postData);
    req.end();
  });
}

function parseSseOrJson(raw: string): JsonRpcResponse | null {
  // Try parsing as raw JSON first
  try {
    return JSON.parse(raw);
  } catch {
    // Try SSE format: look for `data: {...}` line
    const lines = raw.split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith('data:')) {
        const jsonStr = trimmed.substring(5).trim();
        try {
          return JSON.parse(jsonStr);
        } catch {
          // keep searching
        }
      }
    }
  }
  return null;
}

/**
 * Get or create an active MCP session.
 */
async function getSession(): Promise<McpSession> {
  if (initializing) return initializing;
  if (session) return session;
  initializing = initializeSession();
  try {
    return await initializing;
  } catch (error) {
    resetSession();
    throw error;
  } finally {
    initializing = null;
  }
}

/**
 * Call a Kapruka MCP tool by name with given parameters.
 */
export async function callTool(toolName: string, params: Record<string, unknown>): Promise<string> {
  const { sessionId } = await getSession();

  const result = await sendJsonRpc(sessionId, {
    jsonrpc: '2.0',
    id: nextId(),
    method: 'tools/call',
    params: {
      name: toolName,
      arguments: { params },
    },
  });

  // MCP tools return { content: [{ type: 'text', text: '...' }] }
  const content = (result as { content?: Array<{ type: string; text?: string }> })?.content;
  if (content && Array.isArray(content)) {
    const textPart = content.find((c) => c.type === 'text');
    if (textPart?.text) {
      return textPart.text;
    }
  }

  return JSON.stringify(result);
}
