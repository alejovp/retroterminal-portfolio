import { describe, expect, test } from 'bun:test';
import OpenAI from 'openai';
import { ChatQuotaExceededError, type ChatStreamPart } from './chat-provider';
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

async function collect(it: AsyncIterable<ChatStreamPart>) {
  const out: ChatStreamPart[] = [];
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
    expect(out).toEqual([
      { type: 'text', text: 'Hel' },
      { type: 'text', text: 'lo' },
    ]);
  });

  test('reports usage from the final chunk', async () => {
    const { client } = fakeClient([
      delta('hi'),
      { choices: [], usage: { prompt_tokens: 12, completion_tokens: 34 } },
    ]);
    const provider = createOpenAIProvider({ ...base, client });
    const out = await collect(
      provider.stream({ system: 'S', messages: [] }, new AbortController().signal),
    );
    expect(out).toEqual([
      { type: 'text', text: 'hi' },
      { type: 'usage', usage: { inputTokens: 12, outputTokens: 34 } },
    ]);
  });

  test('yields the served model once, text, usage details and the finish reason', async () => {
    const { client } = fakeClient([
      { model: 'served/model', choices: [{ delta: { content: 'Hel' } }] },
      { model: 'served/model', choices: [{ delta: { content: 'lo' } }] },
      { model: 'served/model', choices: [{ delta: {}, finish_reason: 'length' }] },
      {
        model: 'served/model',
        choices: [],
        usage: {
          prompt_tokens: 1834,
          completion_tokens: 412,
          completion_tokens_details: { reasoning_tokens: 290 },
          prompt_tokens_details: { cached_tokens: 1500 },
        },
      },
    ]);
    const provider = createOpenAIProvider({ ...base, client });

    const parts = await collect(
      provider.stream({ system: 'S', messages: [] }, new AbortController().signal),
    );

    expect(parts).toEqual([
      { type: 'model', model: 'served/model' },
      { type: 'text', text: 'Hel' },
      { type: 'text', text: 'lo' },
      { type: 'finish', reason: 'length' },
      {
        type: 'usage',
        usage: {
          inputTokens: 1834,
          outputTokens: 412,
          reasoningTokens: 290,
          cachedInputTokens: 1500,
        },
      },
    ]);
  });

  test('maps unknown or missing finish reasons to other', async () => {
    const { client } = fakeClient([
      { choices: [{ delta: {}, finish_reason: null }] },
      { choices: [{ delta: {}, finish_reason: 'stop' }] },
      { choices: [{ delta: {}, finish_reason: 'content_filter' }] },
      { choices: [{ delta: {}, finish_reason: 'tool_calls' }] },
      { choices: [{ delta: {}, finish_reason: 'something_new' }] },
    ]);
    const provider = createOpenAIProvider({ ...base, client });

    const parts = await collect(
      provider.stream({ system: 'S', messages: [] }, new AbortController().signal),
    );

    expect(parts).toEqual([
      { type: 'finish', reason: 'stop' },
      { type: 'finish', reason: 'content_filter' },
      { type: 'finish', reason: 'other' },
      { type: 'finish', reason: 'other' },
    ]);
  });

  test('leaves out usage details the provider does not report', async () => {
    const { client } = fakeClient([
      {
        choices: [],
        usage: {
          prompt_tokens: 10,
          completion_tokens: 20,
          completion_tokens_details: {},
          prompt_tokens_details: null,
        },
      },
    ]);
    const provider = createOpenAIProvider({ ...base, client });

    const parts = await collect(
      provider.stream({ system: 'S', messages: [] }, new AbortController().signal),
    );

    expect(parts).toEqual([{ type: 'usage', usage: { inputTokens: 10, outputTokens: 20 } }]);
  });

  test('propagates errors from create', async () => {
    const { client } = fakeClient([], new Error('boom'));
    const provider = createOpenAIProvider({ ...base, client });
    await expect(
      collect(provider.stream({ system: 'S', messages: [] }, new AbortController().signal)),
    ).rejects.toThrow('boom');
  });

  test('turns a rate limit with a reset time into a quota error', async () => {
    const rateLimit = new OpenAI.RateLimitError(
      429,
      {
        message: 'Rate limit exceeded: free-models-per-day.',
        code: 429,
        metadata: { headers: { 'X-RateLimit-Reset': '1795910400000' } },
      },
      undefined,
      new Headers(),
    );
    const { client } = fakeClient([], rateLimit);
    const provider = createOpenAIProvider({ ...base, client });

    const failure = await collect(
      provider.stream({ system: 'S', messages: [] }, new AbortController().signal),
    ).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(ChatQuotaExceededError);
    expect((failure as ChatQuotaExceededError).resetsAt).toBe(1795910400000);
  });

  test('turns a rate limit without a reset time into a quota error', async () => {
    const rateLimit = new OpenAI.RateLimitError(
      429,
      { message: 'Rate limited upstream' },
      undefined,
      new Headers(),
    );
    const { client } = fakeClient([], rateLimit);
    const provider = createOpenAIProvider({ ...base, client });

    const failure = await collect(
      provider.stream({ system: 'S', messages: [] }, new AbortController().signal),
    ).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(ChatQuotaExceededError);
    expect((failure as ChatQuotaExceededError).resetsAt).toBeUndefined();
  });
});
