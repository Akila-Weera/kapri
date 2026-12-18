import { beforeEach, expect, it, vi } from 'vitest';
import { runTurnStreaming, type StreamEvent } from '../../lib/agent/orchestrator';
import { callTool } from '../../lib/kapruka/client';

const stream = vi.hoisted(() => vi.fn());
vi.mock('@anthropic-ai/sdk', () => ({ default: class { messages = { stream }; } }));
vi.mock('../../lib/kapruka/client', () => ({ callTool: vi.fn() }));
beforeEach(() => vi.resetAllMocks());

function toolTurn(name: string) {
  return {
    on: vi.fn(),
    finalMessage: async () => ({
      stop_reason: 'tool_use',
      content: [{ type: 'tool_use', id: 'tool-1', name, input: { query: 'cake' } }],
    }),
  };
}

const finalTurn = {
  on: (_: string, send: (text: string) => void) => send('A cake for two.'),
  finalMessage: async () => ({ stop_reason: 'end_turn' }),
};

it('streams a search, returns the matching tool result to Claude, and ends the turn', async () => {
  const data = { results: [{ id: 'cake' }] };
  vi.mocked(callTool).mockResolvedValue(JSON.stringify(data));
  stream.mockReturnValueOnce(toolTurn('kapruka_search_products')).mockReturnValueOnce(finalTurn);
  const events: StreamEvent[] = [];
  await runTurnStreaming('cake', [], event => events.push(event));
  expect(events.map(event => event.type)).toEqual(['tool_start', 'tool_done', 'text', 'done']);
  expect(events[1].data).toEqual(data);
  expect(stream.mock.calls[1][0].messages.at(-1).content[0]).toMatchObject({
    type: 'tool_result', tool_use_id: 'tool-1', content: JSON.stringify(data),
  });
});

it('rejects an unadvertised order tool even if the model requests it', async () => {
  stream.mockReturnValueOnce(toolTurn('kapruka_create_order')).mockReturnValueOnce(finalTurn);
  await runTurnStreaming('order', [], () => {});
  expect(callTool).not.toHaveBeenCalled();
});

it('bounds repeated tool calls and reports the limit', async () => {
  stream.mockReturnValue(toolTurn('kapruka_search_products'));
  vi.mocked(callTool).mockResolvedValue('{"results":[]}');
  const events: StreamEvent[] = [];
  await runTurnStreaming('gift', [], event => events.push(event));
  expect(stream).toHaveBeenCalledTimes(8);
  expect(events.at(-1)?.type).toBe('error');
});
