import OpenAI from 'openai';
import type { ChatCompletionCreateParamsStreaming } from 'openai/resources/chat/completions';
import type { ChatProvider } from './chat-provider';

type StreamingBody = ChatCompletionCreateParamsStreaming & { reasoning?: { effort: string } };

export type OpenAIProviderOptions = {
  baseURL: string;
  apiKey: string;
  model: string;
  maxTokens?: number;
  reasoningEffort?: string;
  client?: Pick<OpenAI, 'chat'>;
};

export function createOpenAIProvider(options: OpenAIProviderOptions): ChatProvider {
  const client = options.client ?? new OpenAI({ baseURL: options.baseURL, apiKey: options.apiKey });

  return {
    async *stream({ system, messages, onUsage }, signal) {
      const body: StreamingBody = {
        model: options.model,
        stream: true,
        temperature: 0.4,
        stream_options: { include_usage: true },
        messages: [{ role: 'system', content: system }, ...messages],
      };

      if (options.maxTokens) {
        body.max_tokens = options.maxTokens;
      }

      if (options.reasoningEffort) {
        body.reasoning = { effort: options.reasoningEffort };
      }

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
