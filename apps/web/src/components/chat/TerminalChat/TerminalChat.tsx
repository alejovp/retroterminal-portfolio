import React, { useState, useEffect, useRef } from 'react';
import { ChatError, streamChat } from '@/services/chat';
import {
  appendChunk,
  appendPlaceholder,
  appendUser,
  conversationTokens,
  dropEmptyPlaceholder,
  finishWithError,
  setReplyDetails,
  stopAtShownLength,
} from '@/services/chat-session';
import { formatTokenTotal, replyFooterLines } from '@/services/reply-details-format';
import {
  useChatMessages,
  useGreetingNotShownYet,
} from '@/components/chat/ChatSessionProvider/ChatSessionProvider';
import type { ChatMessage as ChatMessageData } from '@/types';
import { ChatMessage, type ChatMessageProps } from '@/components/chat/ChatMessage/ChatMessage';
import { ChatInput } from '@/components/chat/ChatInput/ChatInput';
import { TypewriterMessage } from '@/components/chat/TypewriterMessage/TypewriterMessage';

type ReplyInProgress = { complete: boolean };

type BubbleStyle = Pick<ChatMessageProps, 'align' | 'color' | 'sender'>;

function bubbleStyleFor(role: ChatMessageData['role']): BubbleStyle {
  if (role === 'user') {
    return { align: 'right', color: 'amber', sender: 'USER' };
  }

  return { align: 'left', color: 'green', sender: 'SYS_99' };
}

function quotaReachedLine(resetsAt: number | undefined): string {
  if (resetsAt === undefined) {
    return 'ERR: DAILY_QUOTA_REACHED. PLEASE COME BACK LATER.';
  }

  const resetTime = new Date(resetsAt).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  return `ERR: DAILY_QUOTA_REACHED. SYSTEM_99 RETURNS AT ${resetTime}. PLEASE COME BACK THEN.`;
}

export const TerminalChat: React.FC = () => {
  const [messages, setMessages] = useChatMessages();
  const greetingNotShownYet = useGreetingNotShownYet();
  const [replyInProgress, setReplyInProgress] = useState<ReplyInProgress | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const shownLengthRef = useRef(0);
  const pendingErrorLineRef = useRef<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const busy = replyInProgress !== null;
  const greetingTyping = greetingNotShownYet && messages.length === 1;
  const totalTokens = conversationTokens(messages);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const followTyping = () => {
    messagesEndRef.current?.scrollIntoView({ block: 'end' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages.length, busy]);

  useEffect(() => {
    return () => {
      const pendingErrorLine = pendingErrorLineRef.current;

      if (pendingErrorLine !== null) {
        pendingErrorLineRef.current = null;
        setMessages((prev) => finishWithError(prev, pendingErrorLine, new Date()));

        return;
      }

      if (!abortRef.current || abortRef.current.signal.aborted) {
        return;
      }
      abortRef.current.abort();
      setMessages(dropEmptyPlaceholder);
    };
  }, [setMessages]);

  const handleStop = () => {
    if (!busy) {
      return;
    }

    const controller = abortRef.current;

    if (controller && !controller.signal.aborted) {
      controller.abort();
    }

    pendingErrorLineRef.current = null;
    setMessages((prev) => stopAtShownLength(prev, shownLengthRef.current));
    setReplyInProgress(null);
  };

  const handleTypingDone = () => {
    const pendingErrorLine = pendingErrorLineRef.current;

    if (pendingErrorLine !== null) {
      setMessages((prev) => finishWithError(prev, pendingErrorLine, new Date()));
    }

    pendingErrorLineRef.current = null;
    setReplyInProgress(null);
  };

  const sendMessage = async (text: string) => {
    if (busy) {
      return;
    }

    const history = appendUser(messages, text, new Date());
    const controller = new AbortController();
    abortRef.current = controller;
    shownLengthRef.current = 0;

    setMessages(() => appendPlaceholder(history, new Date()));
    setReplyInProgress({ complete: false });

    let received = false;
    try {
      for await (const event of streamChat(history, controller.signal)) {
        if (controller.signal.aborted) {
          return;
        }

        if (event.type === 'delta') {
          received = true;
          setMessages((prev) => appendChunk(prev, event.text));
        } else {
          const { type: _type, ...details } = event;
          setMessages((prev) => setReplyDetails(prev, details));
        }
      }

      if (!controller.signal.aborted) {
        setReplyInProgress({ complete: true });
      }
    } catch (error) {
      if (controller.signal.aborted) {
        return;
      }
      let text = 'ERR: CONNECTION_LOST. PLEASE RETRY.';
      if (error instanceof ChatError && error.code === 'INVALID_INPUT') {
        text = 'ERR: INPUT_REJECTED.';
      } else if (error instanceof ChatError && error.code === 'RATE_LIMITED') {
        text = 'ERR: RATE_LIMIT_EXCEEDED. TRY AGAIN SHORTLY.';
      } else if (error instanceof ChatError && error.code === 'QUOTA_EXCEEDED') {
        text = quotaReachedLine(error.resetsAt);
      } else if (received) {
        text = 'ERR: CONNECTION_LOST.';
      }

      if (received) {
        pendingErrorLineRef.current = text;
        setReplyInProgress({ complete: true });

        return;
      }

      setMessages((prev) => finishWithError(prev, text, new Date()));
      setReplyInProgress(null);
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
    }
  };

  return (
    <div className="flex flex-col h-full max-w-4xl mx-auto border-2 border-[#ffb000] bg-black/80 backdrop-blur-sm shadow-[0_0_20px_rgba(255,176,0,0.3)] min-h-[300px]">
      {/* Header */}
      <div className="bg-[#ffb000] text-[#1a1815] p-2 flex justify-between items-center font-terminal text-lg md:text-xl shrink-0">
        <span className="truncate mr-2">{'>'} UPLINK_ESTABLISHED</span>
        <span className="flex gap-3 whitespace-nowrap">
          {totalTokens !== undefined && (
            <span>
              <span className="text-sm md:text-base">Σ</span> {formatTokenTotal(totalTokens)} TOKENS
            </span>
          )}
          <span className="animate-pulse">● REC</span>
        </span>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-2 md:p-4 space-y-3 md:space-y-4 font-mono text-xs md:text-base scrollbar-thin scrollbar-thumb-amber-500 scrollbar-track-transparent">
        {messages.map((message, index) => {
          const isReplyInProgress = replyInProgress !== null && index === messages.length - 1;

          if (isReplyInProgress) {
            return (
              <TypewriterMessage
                key={index}
                {...bubbleStyleFor(message.role)}
                timestamp={message.timestamp}
                text={message.text}
                complete={replyInProgress.complete}
                footerLines={replyFooterLines(message)}
                shownLengthRef={shownLengthRef}
                onReveal={followTyping}
                onTypingDone={handleTypingDone}
              />
            );
          }

          if (greetingTyping && index === 0) {
            return (
              <TypewriterMessage
                key={index}
                {...bubbleStyleFor(message.role)}
                timestamp={message.timestamp}
                text={message.text}
                complete
              />
            );
          }

          if (message.text || message.details || message.stopped) {
            return (
              <ChatMessage
                key={index}
                {...bubbleStyleFor(message.role)}
                timestamp={message.timestamp}
                message={message.text}
                footerLines={replyFooterLines(message)}
              />
            );
          }
          return null;
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <ChatInput
        busy={busy}
        onSend={sendMessage}
        onStop={handleStop}
      />
    </div>
  );
};
