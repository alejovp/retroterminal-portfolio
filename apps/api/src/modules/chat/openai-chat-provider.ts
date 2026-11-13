import OpenAI from 'openai';
import type { ChatCompletionCreateParamsStreaming } from 'openai/resources/chat/completions';
import type { ChatProvider } from './chat-provider';

type StreamingBody = ChatCompletionCreateParamsStreaming & { reasoning?: { effort: string } };

export function createOpenAIProvider(opts: {
  baseURL: string;
  apiKey: string;
  model: string;
  maxTokens?: number;
  reasoningEffort?: string;
  client?: Pick<OpenAI, 'chat'>;
}): ChatProvider {
  const client = opts.client ?? new OpenAI({ baseURL: opts.baseURL, apiKey: opts.apiKey });

  return {
    async *stream({ system, messages, onUsage }, signal) {
      const body: StreamingBody = {
        model: opts.model,
        stream: true,
        temperature: 0.4,
        stream_options: { include_usage: true },
        messages: [{ role: 'system', content: system }, ...messages],
        ...(opts.maxTokens ? { max_tokens: opts.maxTokens } : {}),
        ...(opts.reasoningEffort ? { reasoning: { effort: opts.reasoningEffort } } : {}),
      };
      const completion = await client.chat.completions.create(body, { signal });

      for await (const chunk of completion) {
        const text = chunk.choices[0]?.delta?.content;
        if (text) {
          yield text;
        }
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
