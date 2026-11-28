import OpenAI from 'openai';
import type { CompletionUsage } from 'openai/resources/completions';
import type { ChatCompletionCreateParamsStreaming } from 'openai/resources/chat/completions';
import type { ChatFinishReason, ChatReplyUsage } from '@portfolio/shared/chat-stream';
import { ChatQuotaExceededError, type ChatProvider } from './chat-provider';

type StreamingBody = ChatCompletionCreateParamsStreaming & { reasoning?: { effort: string } };

export type OpenAIProviderOptions = {
  baseURL: string;
  apiKey: string;
  model: string;
  maxTokens?: number;
  reasoningEffort?: string;
  client?: Pick<OpenAI, 'chat'>;
};

const knownFinishReasons: readonly string[] = ['stop', 'length', 'content_filter'];

function toFinishReason(providerReason: string): ChatFinishReason {
  if (knownFinishReasons.includes(providerReason)) {
    return providerReason as ChatFinishReason;
  }

  return 'other';
}

function toReplyUsage(providerUsage: CompletionUsage): ChatReplyUsage {
  const usage: ChatReplyUsage = {
    inputTokens: providerUsage.prompt_tokens,
    outputTokens: providerUsage.completion_tokens,
  };

  const reasoningTokens = providerUsage.completion_tokens_details?.reasoning_tokens;

  if (typeof reasoningTokens === 'number') {
    usage.reasoningTokens = reasoningTokens;
  }

  const cachedInputTokens = providerUsage.prompt_tokens_details?.cached_tokens;

  if (typeof cachedInputTokens === 'number') {
    usage.cachedInputTokens = cachedInputTokens;
  }

  return usage;
}

function readQuotaResetTime(rateLimit: InstanceType<typeof OpenAI.APIError>): number | undefined {
  const body = rateLimit.error as { metadata?: { headers?: Record<string, unknown> } } | undefined;
  const resetHeader = body?.metadata?.headers?.['X-RateLimit-Reset'];
  const resetsAt = Number(resetHeader);

  if (typeof resetHeader !== 'string' || !Number.isFinite(resetsAt) || resetsAt <= 0) {
    return undefined;
  }

  return resetsAt;
}

function toQuotaErrorIfRateLimited(error: unknown): unknown {
  if (error instanceof OpenAI.APIError && error.status === 429) {
    return new ChatQuotaExceededError(readQuotaResetTime(error));
  }

  return error;
}

export function createOpenAIProvider(options: OpenAIProviderOptions): ChatProvider {
  const client = options.client ?? new OpenAI({ baseURL: options.baseURL, apiKey: options.apiKey });

  return {
    async *stream({ system, messages }, signal) {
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

      let completion;

      try {
        completion = await client.chat.completions.create(body, { signal });
      } catch (error) {
        throw toQuotaErrorIfRateLimited(error);
      }

      let reportedModel = false;

      for await (const chunk of completion) {
        if (!reportedModel && chunk.model) {
          reportedModel = true;
          yield { type: 'model', model: chunk.model };
        }

        const choice = chunk.choices[0];
        const text = choice?.delta?.content;

        if (text) {
          yield { type: 'text', text };
        }

        if (choice?.finish_reason) {
          yield { type: 'finish', reason: toFinishReason(choice.finish_reason) };
        }

        if (chunk.usage) {
          yield { type: 'usage', usage: toReplyUsage(chunk.usage) };
        }
      }
    },
  };
}
