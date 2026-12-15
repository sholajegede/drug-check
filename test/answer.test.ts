import { MockLanguageModelV4 } from 'ai/test';
import { describe, expect, it } from 'vitest';
import { answer, NOT_ON_RECORD } from '@/lib/server/answer';
import { EMZOR, pack } from './fixtures';

function model(reply: object) {
  return new MockLanguageModelV4({
    doGenerate: {
      content: [{ type: 'text', text: JSON.stringify(reply) }],
      finishReason: { unified: 'stop', raw: 'end_turn' },
      usage: {
        inputTokens: { total: 10, noCache: 10, cacheRead: 0, cacheWrite: 0 },
        outputTokens: { total: 10, text: 10, reasoning: 0 },
      },
      warnings: [],
    },
  });
}

describe('answer', () => {
  it('attaches the NAFDAC SmPC when there is one', async () => {
    const m = model({ answerable: true, answer: 'Adults take one or two tablets.', source: 'nafdac' });
    const result = await answer(m, 'How many do I take?', { reading: pack(), record: EMZOR }, new Uint8Array([1, 2]));
    expect(result).toEqual({ answerable: true, answer: 'Adults take one or two tablets.', source: 'nafdac' });
    const content = m.doGenerateCalls[0]!.prompt.find((p) => p.role === 'user')!.content as Array<{ type: string; mediaType?: string }>;
    expect(content.map((c) => c.type)).toEqual(['file', 'text']);
    expect(content[0]!.mediaType).toBe('application/pdf');
  });

  it('asks with the pack alone when there is no SmPC', async () => {
    const m = model({ answerable: true, answer: 'Keep it below 30°C.', source: 'pack' });
    await answer(m, 'How do I store it?', { reading: pack(), record: null }, null);
    const content = m.doGenerateCalls[0]!.prompt.find((p) => p.role === 'user')!.content as Array<{ type: string }>;
    expect(content.map((c) => c.type)).toEqual(['text']);
  });

  it('falls back to the pharmacist line when the sources do not answer', async () => {
    const m = model({ answerable: false, answer: '', source: 'pack' });
    expect(await answer(m, 'Is it halal?', { reading: pack(), record: EMZOR }, null)).toEqual({
      answerable: false,
      answer: NOT_ON_RECORD,
      source: null,
    });
  });
});
