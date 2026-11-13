import { describe, expect, test } from 'bun:test';
import type OpenAI from 'openai';
import { createOpenAIProvider } from './openai-chat-provider';

type Call = { body: any; options: any };

function fakeClient(chunks: unknown[], failWith?: Error) {
  const calls: Call[] = [];
  const client = {
    chat: {
      completions: {
        create: async (body: unknown, options: unknown) => {
          calls.push({ body, options });
          if (failWith) {
            throw failWith;
          }
          return (async function* () {
            for (const c of chunks) {
              yield c;
            }
          })();
        },
      },
    },
  } as unknown as Pick<OpenAI, 'chat'>;
  return { client, calls };
}

const delta = (content: string | undefined) => ({ choices: [{ delta: { content } }] });

async function collect(it: AsyncIterable<string>) {
  const out: string[] = [];
  for await (const s of it) {
    out.push(s);
  }
  return out;
}

const base = { baseURL: 'http://x', apiKey: 'k', model: 'm' };

describe('createOpenAIProvider', () => {
  test('sends the expected request body and signal', async () => {
    const { client, calls } = fakeClient([]);
    const provider = createOpenAIProvider({ ...base, client });
    const signal = new AbortController().signal;
    await collect(
      provider.stream(
        {
          system: 'SYS',
          messages: [
            { role: 'user', content: 'a' },
            { role: 'assistant', content: 'b' },
            { role: 'user', content: 'c' },
          ],
        },
        signal,
      ),
    );
    expect(calls).toHaveLength(1);
    const { body, options } = calls[0]!;
    expect(body.model).toBe('m');
    expect(body.stream).toBe(true);
    expect(body.temperature).toBe(0.4);
    expect('max_tokens' in body).toBe(false);
    expect(body.stream_options).toEqual({ include_usage: true });
    expect('reasoning' in body).toBe(false);
    expect(body.messages).toEqual([
      { role: 'system', content: 'SYS' },
      { role: 'user', content: 'a' },
      { role: 'assistant', content: 'b' },
      { role: 'user', content: 'c' },
    ]);
    expect(options.signal).toBe(signal);
  });

  test('sends max_tokens when configured', async () => {
    const { client, calls } = fakeClient([]);
    const provider = createOpenAIProvider({ ...base, maxTokens: 800, client });
    await collect(provider.stream({ system: 'S', messages: [] }, new AbortController().signal));
    expect(calls[0]!.body.max_tokens).toBe(800);
  });

  test('sends the reasoning effort when configured', async () => {
    const { client, calls } = fakeClient([]);
    const provider = createOpenAIProvider({ ...base, reasoningEffort: 'low', client });
    await collect(provider.stream({ system: 'S', messages: [] }, new AbortController().signal));
    expect(calls[0]!.body.reasoning).toEqual({ effort: 'low' });
  });

  test('yields only non-empty deltas', async () => {
    const { client } = fakeClient([delta('Hel'), delta(''), delta(undefined), delta('lo')]);
    const provider = createOpenAIProvider({ ...base, client });
    const out = await collect(
      provider.stream({ system: 'S', messages: [] }, new AbortController().signal),
    );
    expect(out).toEqual(['Hel', 'lo']);
  });

  test('reports usage from the final chunk', async () => {
    const { client } = fakeClient([
      delta('hi'),
      { choices: [], usage: { prompt_tokens: 12, completion_tokens: 34 } },
    ]);
    const provider = createOpenAIProvider({ ...base, client });
    const usages: unknown[] = [];
    await collect(
      provider.stream(
        { system: 'S', messages: [], onUsage: (u) => usages.push(u) },
        new AbortController().signal,
      ),
    );
    expect(usages).toEqual([{ inputTokens: 12, outputTokens: 34 }]);
  });

  test('propagates errors from create', async () => {
    const { client } = fakeClient([], new Error('boom'));
    const provider = createOpenAIProvider({ ...base, client });
    await expect(
      collect(provider.stream({ system: 'S', messages: [] }, new AbortController().signal)),
    ).rejects.toThrow('boom');
  });
});
