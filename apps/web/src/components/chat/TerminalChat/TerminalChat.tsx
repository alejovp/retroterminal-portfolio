import React, { useState, useEffect, useRef } from 'react';
import { ChatError, streamChat } from '@/services/chat';
import {
  appendChunk,
  appendPlaceholder,
  appendUser,
  conversationTokens,
  dropEmptyPlaceholder,
  finishWithError,
  markStopped,
  setReplyDetails,
} from '@/services/chat-session';
import { formatTokenTotal, replyFooterLines } from '@/services/reply-details-format';
import { useChatMessages } from '@/components/chat/ChatSessionProvider/ChatSessionProvider';
import type { ChatMessage as ChatMessageData } from '@/types';
import { ChatMessage, type ChatMessageProps } from '@/components/chat/ChatMessage/ChatMessage';
import { ChatInput } from '@/components/chat/ChatInput/ChatInput';

type BubbleStyle = Pick<ChatMessageProps, 'align' | 'color' | 'sender'>;

function bubbleStyleFor(role: ChatMessageData['role']): BubbleStyle {
  if (role === 'user') {
    return { align: 'right', color: 'amber', sender: 'USER' };
  }

  return { align: 'left', color: 'green', sender: 'SYS_99' };
}

export const TerminalChat: React.FC = () => {
  const [messages, setMessages] = useChatMessages();
  const [isLoading, setIsLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const totalTokens = conversationTokens(messages);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    return () => {
      if (!abortRef.current || abortRef.current.signal.aborted) {
        return;
      }
      abortRef.current.abort();
      setMessages(dropEmptyPlaceholder);
    };
  }, [setMessages]);

  const handleStop = () => {
    const controller = abortRef.current;

    if (!controller || controller.signal.aborted) {
      return;
    }

    controller.abort();
    setMessages(markStopped);
    setIsLoading(false);
  };

  const sendMessage = async (text: string) => {
    if (isLoading) {
      return;
    }

    const history = appendUser(messages, text, new Date());
    const controller = new AbortController();
    abortRef.current = controller;

    setMessages(() => appendPlaceholder(history, new Date()));
    setIsLoading(true);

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
    } catch (error) {
      if (controller.signal.aborted) {
        return;
      }
      let text = 'ERR: CONNECTION_LOST. PLEASE RETRY.';
      if (error instanceof ChatError && error.code === 'INVALID_INPUT') {
        text = 'ERR: INPUT_REJECTED.';
      } else if (error instanceof ChatError && error.code === 'RATE_LIMITED') {
        text = 'ERR: RATE_LIMIT_EXCEEDED. TRY AGAIN SHORTLY.';
      } else if (received) {
        text = 'ERR: CONNECTION_LOST.';
      }
      setMessages((prev) => finishWithError(prev, text, new Date()));
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }

      if (!controller.signal.aborted) {
        setIsLoading(false);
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
        {messages.map((msg, idx) => {
          if (msg.text || msg.details || msg.stopped) {
            return (
              <ChatMessage
                key={idx}
                {...bubbleStyleFor(msg.role)}
                timestamp={msg.timestamp}
                message={msg.text}
                footerLines={replyFooterLines(msg)}
              />
            );
          }
          return null;
        })}
        {isLoading && messages[messages.length - 1]?.text === '' && (
          <div className="flex justify-start">
            <div className="text-green-500 animate-pulse text-xs md:text-sm">{'>'} THINKING...</div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <ChatInput
        busy={isLoading}
        onSend={sendMessage}
        onStop={handleStop}
      />
    </div>
  );
};
