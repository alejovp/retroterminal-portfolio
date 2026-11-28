export type ChatFinishReason = 'stop' | 'length' | 'content_filter' | 'other';

export type ChatReplyUsage = {
  inputTokens: number;
  outputTokens: number;
  reasoningTokens?: number;
  cachedInputTokens?: number;
};

export type ChatReplyDetails = {
  finishReason: ChatFinishReason;
  model: string;
  thinkingMs?: number;
  usage?: ChatReplyUsage;
};

export type ChatStreamEvent =
  | { type: 'delta'; text: string }
  | ({ type: 'done' } & ChatReplyDetails)
  | { type: 'error'; error: 'UPSTREAM_ERROR' }
  | { type: 'error'; error: 'QUOTA_EXCEEDED'; resetsAt?: number };

export const CHAT_STREAM_PING = ': ping\n\n';

const finishReasons: readonly string[] = ['stop', 'length', 'content_filter', 'other'];

export function encodeChatEvent(event: ChatStreamEvent): string {
  const { type, ...data } = event;

  return `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function parseUsage(value: unknown): ChatReplyUsage | undefined {
  if (!isRecord(value) || !isCount(value.inputTokens) || !isCount(value.outputTokens)) {
    return undefined;
  }

  const usage: ChatReplyUsage = {
    inputTokens: value.inputTokens,
    outputTokens: value.outputTokens,
  };

  if (isCount(value.reasoningTokens)) {
    usage.reasoningTokens = value.reasoningTokens;
  }

  if (isCount(value.cachedInputTokens)) {
    usage.cachedInputTokens = value.cachedInputTokens;
  }

  return usage;
}

function buildEvent(type: string, data: unknown): ChatStreamEvent | null {
  if (!isRecord(data)) {
    return null;
  }

  if (type === 'delta') {
    if (typeof data.text !== 'string' || data.text === '') {
      return null;
    }

    return { type: 'delta', text: data.text };
  }

  if (type === 'error') {
    if (data.error === 'QUOTA_EXCEEDED') {
      const event: ChatStreamEvent = { type: 'error', error: 'QUOTA_EXCEEDED' };

      if (isCount(data.resetsAt)) {
        event.resetsAt = data.resetsAt;
      }

      return event;
    }

    if (data.error !== 'UPSTREAM_ERROR') {
      return null;
    }

    return { type: 'error', error: 'UPSTREAM_ERROR' };
  }

  if (type === 'done') {
    const finishReason = data.finishReason;

    if (
      typeof finishReason !== 'string' ||
      !finishReasons.includes(finishReason) ||
      typeof data.model !== 'string'
    ) {
      return null;
    }

    const event: ChatStreamEvent = {
      type: 'done',
      finishReason: finishReason as ChatFinishReason,
      model: data.model,
    };

    if (isCount(data.thinkingMs)) {
      event.thinkingMs = data.thinkingMs;
    }

    const usage = parseUsage(data.usage);

    if (usage) {
      event.usage = usage;
    }

    return event;
  }

  return null;
}

function parseBlock(block: string): ChatStreamEvent | null {
  let type = '';
  const dataLines: string[] = [];

  for (const line of block.split(/\r?\n/)) {
    if (line.startsWith('event:')) {
      type = line.slice('event:'.length).trim();
    } else if (line.startsWith('data:')) {
      dataLines.push(line.slice('data:'.length).replace(/^ /, ''));
    }
  }

  if (type === '' || dataLines.length === 0) {
    return null;
  }

  try {
    return buildEvent(type, JSON.parse(dataLines.join('\n')));
  } catch {
    return null;
  }
}

function parseBlocks(blocks: string[]): ChatStreamEvent[] {
  const events: ChatStreamEvent[] = [];

  for (const block of blocks) {
    const event = parseBlock(block);

    if (event) {
      events.push(event);
    }
  }

  return events;
}

export function createChatEventParser(): {
  push(text: string): ChatStreamEvent[];
  end(): ChatStreamEvent[];
} {
  let buffer = '';

  return {
    push(text) {
      buffer += text;

      const blocks = buffer.split(/\r?\n\r?\n/);
      buffer = blocks.pop() ?? '';

      return parseBlocks(blocks);
    },
    end() {
      const remaining = buffer;
      buffer = '';

      return parseBlocks(remaining.split(/\r?\n\r?\n/));
    },
  };
}
