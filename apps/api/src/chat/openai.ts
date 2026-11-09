import OpenAI from 'openai';
import type { ChatProvider } from './provider';

export function createOpenAIProvider(opts: {
  baseURL: string;
  apiKey: string;
  model: string;
  client?: Pick<OpenAI, 'chat'>;
}): ChatProvider {
  const client = opts.client ?? new OpenAI({ baseURL: opts.baseURL, apiKey: opts.apiKey });

  return {
    async *stream({ system, messages, onUsage }, signal) {
      const completion = await client.chat.completions.create(
        {
          model: opts.model,
          stream: true,
          temperature: 0.4,
          max_tokens: 400,
          stream_options: { include_usage: true },
          messages: [{ role: 'system', content: system }, ...messages],
        },
        { signal },
      );

      for await (const chunk of completion) {
        const text = chunk.choices[0]?.delta?.content;
        if (text) yield text;
        if (chunk.usage) {
          onUsage?.({
            inputTokens: chunk.usage.prompt_tokens,
            outputTokens: chunk.usage.completion_tokens,
          });
        }
      }
    },
  };
}
