// Claude orchestrator — streaming multi-turn conversation with Kapruka MCP tool calling

import Anthropic from '@anthropic-ai/sdk';
import type { MessageParam, ToolUseBlock, ToolResultBlockParam } from '@anthropic-ai/sdk/resources/messages.js';
import { kaprukaTools } from './tools.js';
import { SYSTEM_PROMPT } from './system-prompt.js';
import { callTool } from '../kapruka/client.js';

const MAX_TOKENS = 4096;

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface StreamEvent {
  type: 'text' | 'tool_start' | 'tool_done' | 'done' | 'error';
  delta?: string;
  toolName?: string;
  data?: unknown;
  message?: string;
}

function tryParseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function buildMessages(history: ChatMessage[], userMessage: string): MessageParam[] {
  const msgs: MessageParam[] = history.map((m) => ({
    role: m.role,
    content: m.content,
  }));
  msgs.push({ role: 'user', content: userMessage });
  return msgs;
}

/**
 * Run one conversational turn with Claude and Kapruka MCP tools.
 * Streams text tokens and tool events via the onEvent callback.
 * Implements the full tool-calling loop: model → tools → model → ...
 */
const LANGUAGE_INSTRUCTIONS: Record<string, string> = {
  sin: '\n\nIMPORTANT: The user has selected Sinhala as their language. Respond ONLY in Sinhala (Unicode script, e.g. ආයුබෝවන්). All your replies — greetings, questions, product intros — must be in Sinhala. Search queries to Kapruka must still be in English internally, but your spoken output to the user must be in Sinhala.',
  tam: '\n\nIMPORTANT: The user has selected Tamil as their language. Respond ONLY in Tamil (Unicode script, e.g. வணக்கம்). All your replies must be in Tamil. Search queries to Kapruka must still be in English internally, but your spoken output to the user must be in Tamil.',
};

export async function runTurnStreaming(
  userMessage: string,
  history: ChatMessage[],
  onEvent: (event: StreamEvent) => void,
  signal?: AbortSignal,
  language: 'eng' | 'sin' | 'tam' = 'eng',
): Promise<void> {
  const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: 90_000, maxRetries: 1 });
  let messages = buildMessages(history, userMessage);
  const systemPrompt = SYSTEM_PROMPT + (LANGUAGE_INSTRUCTIONS[language] ?? '');

  // Tool-calling loop — continue until model stops requesting tools
  for (let round = 0; round < 8; round++) {
    if (signal?.aborted) return;

    const stream = anthropic.messages.stream({
      model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-6',
      max_tokens: MAX_TOKENS,
      system: systemPrompt,
      tools: kaprukaTools,
      messages,
    }, { signal });

    // Stream text tokens as they arrive
    stream.on('text', (text) => {
      onEvent({ type: 'text', delta: text });
    });

    const finalMessage = await stream.finalMessage();

    if (finalMessage.stop_reason !== 'tool_use') {
      // No more tool calls — we're done
      onEvent({ type: 'done' });
      return;
    }

    // Collect all tool_use blocks from the response
    const toolUseBlocks = finalMessage.content.filter(
      (block): block is ToolUseBlock => block.type === 'tool_use',
    );

    // Append assistant message (with tool_use blocks) to history
    messages = [...messages, { role: 'assistant', content: finalMessage.content }];

    // Execute all tool calls (parallel where possible)
    const toolResultBlocks: ToolResultBlockParam[] = await Promise.all(
      toolUseBlocks.map(async (tu) => {
        onEvent({ type: 'tool_start', toolName: tu.name });

        let rawResult: string;
        try {
          if (!kaprukaTools.some(tool => tool.name === tu.name)) throw new Error('Unknown tool');
          rawResult = await callTool(tu.name, tu.input as Record<string, unknown>);
        } catch {
          rawResult = JSON.stringify({ error: 'Tool unavailable' });
        }

        const parsed = tryParseJson(rawResult);
        onEvent({ type: 'tool_done', toolName: tu.name, data: parsed ?? rawResult });

        return {
          type: 'tool_result' as const,
          tool_use_id: tu.id,
          content: rawResult,
        };
      }),
    );

    // Append tool results and loop back for the next model response
    messages = [...messages, { role: 'user', content: toolResultBlocks }];
  }

  onEvent({ type: 'error', message: 'Please narrow your search and try again.' });
}
