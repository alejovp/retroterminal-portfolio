import type { ChatReplyDetails } from '@portfolio/shared/chat-stream';
import type { ChatMessage } from '../types';

export function formatTokens(count: number): string {
  return count.toLocaleString('en-US');
}

export function formatTokenTotal(count: number): string {
  if (count < 1000) {
    return String(count);
  }

  const thousands = (count / 1000).toLocaleString('en-US', { maximumFractionDigits: 2 });

  return `${thousands} k`;
}

export function formatThinkingTime(ms: number): string {
  const seconds = Math.round(ms / 1000);
  if (seconds < 1) {
    return '<1 S';
  }

  return `${seconds} S`;
}

export function formatModelName(id: string): string {
  const withoutVendor = id.slice(id.lastIndexOf('/') + 1);
  const tagStart = withoutVendor.indexOf(':');
  const withoutTag = tagStart === -1 ? withoutVendor : withoutVendor.slice(0, tagStart);

  return withoutTag.toUpperCase();
}

export function replyDetailLines(details: ChatReplyDetails, hasText: boolean): string[] {
  const lines: string[] = [];
  const modelName = formatModelName(details.model);

  if (details.thinkingMs === undefined) {
    lines.push(modelName);
  } else {
    lines.push(`THOUGHT FOR ${formatThinkingTime(details.thinkingMs)} · ${modelName}`);
  }

  const usage = details.usage;
  if (usage) {
    let input = `${formatTokens(usage.inputTokens)} IN`;
    if (usage.cachedInputTokens) {
      input += ` (${formatTokens(usage.cachedInputTokens)} CACHED)`;
    }

    let output = `${formatTokens(usage.outputTokens)} OUT`;
    if (usage.reasoningTokens) {
      output += ` (${formatTokens(usage.reasoningTokens)} REASONING)`;
    }

    lines.push(`TOKENS: ${input} / ${output}`);
  }

  if (details.finishReason === 'length') {
    lines.push('[OUTPUT TRUNCATED: TOKEN LIMIT]');
  }

  if (details.finishReason === 'content_filter') {
    lines.push('[REPLY FILTERED]');
  }

  const hasMarker = details.finishReason === 'length' || details.finishReason === 'content_filter';

  if (!hasText && !hasMarker) {
    lines.push('[NO TEXT RETURNED]');
  }

  return lines;
}

export function replyFooterLines(message: ChatMessage): string[] {
  if (message.role !== 'model' || message.isError) {
    return [];
  }

  if (message.stopped) {
    return ['[STOPPED]'];
  }

  if (!message.details) {
    return [];
  }

  return replyDetailLines(message.details, message.text.length > 0);
}
