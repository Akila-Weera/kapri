import { describe, expect, it, vi } from 'vitest';
import { findGifts, sampleDelivery, sampleTracking } from '../../app/src/services/demo';
import { streamChatMessage } from '../../app/src/services/api';

describe('Sample catalog', () => {
  it('respects strict and inclusive budget boundaries', () => {
    expect(findGifts({ message: 'gifts under LKR 4,200', history: [] }).map(p => p.id)).toEqual(['roses', 'pralines']);
    expect(findGifts({ message: 'cakes up to 4,200', history: [] }).map(p => p.id)).toEqual(['cake-ganache']);
  });

  it('applies a budget follow-up to the last requested category', () => {
    const results = findGifts({ message: 'under 4k', history: [{ role: 'user', content: 'Show me cakes' }] });
    expect(results).toEqual([]);
  });

  it('keeps the demo off the live API and emits product events', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('unexpected network access'));
    try {
      const events = [];
      for await (const event of streamChatMessage({ message: 'flowers', history: [] })) events.push(event);
      expect(events).toContainEqual(expect.objectContaining({ type: 'tool_done', data: { results: [expect.objectContaining({ id: 'roses' })] } }));
      expect(events.at(-1)?.type).toBe('done');
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('only quotes known sample destinations and tracks the example reference', () => {
    expect(sampleDelivery('Kandy').rate).toBe(550);
    expect(sampleDelivery('Unknown').available).toBe(false);
    expect(() => sampleTracking('unknown')).toThrow();
    expect(sampleTracking('DEMO-1001').progress).toHaveLength(2);
  });
});
