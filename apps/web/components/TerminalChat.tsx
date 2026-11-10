import React, { useState, useEffect, useRef } from 'react';
import { MAX_USER_CHARS } from '@portfolio/shared/limits';
import { ChatError, streamChat } from '../services/chat';
import { wakeApi } from '../services/content';
import { ChatMessage } from '../types';

const TerminalChat: React.FC = () => {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'model',
      text: 'SYSTEM_99 ONLINE. GREETINGS, USER. HOW MAY I ASSIST YOU TODAY?',
      timestamp: new Date(),
    },
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [booting, setBooting] = useState(true);
  const abortRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    wakeApi().finally(() => setBooting(false));
    return () => abortRef.current?.abort();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMsg: ChatMessage = {
      role: 'user',
      text: input,
      timestamp: new Date(),
    };

    const history = [...messages, userMsg];
    const controller = new AbortController();
    abortRef.current = controller;

    setMessages([
      ...history,
      { role: 'model', text: '', timestamp: new Date() },
    ]);
    setInput('');
    setIsLoading(true);

    let received = false;
    try {
      for await (const chunk of streamChat(history, controller.signal)) {
        received = true;
        setMessages((prev) => {
          const last = prev[prev.length - 1];
          return [...prev.slice(0, -1), { ...last, text: last.text + chunk }];
        });
      }
      if (!received && !controller.signal.aborted) {
        throw new ChatError('UPSTREAM_ERROR');
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      let text = 'ERR: CONNECTION_LOST. PLEASE RETRY.';
      if (error instanceof ChatError && error.code === 'INVALID_INPUT') {
        text = 'ERR: INPUT_REJECTED.';
      } else if (error instanceof ChatError && error.code === 'RATE_LIMITED') {
        text = 'ERR: RATE_LIMIT_EXCEEDED. TRY AGAIN SHORTLY.';
      } else if (received) {
        text = 'ERR: CONNECTION_LOST.';
      }
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        const base = last && last.role === 'model' && last.text === '' ? prev.slice(0, -1) : prev;
        return [...base, { role: 'model', text, timestamp: new Date(), isError: true }];
      });
    } finally {
      if (!controller.signal.aborted) setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full max-w-4xl mx-auto border-2 border-[#ffb000] bg-black/80 backdrop-blur-sm shadow-[0_0_20px_rgba(255,176,0,0.3)] min-h-[300px]">
      {/* Header */}
      <div className="bg-[#ffb000] text-[#1a1815] p-2 flex justify-between items-center font-terminal text-lg md:text-xl shrink-0">
        <span className="truncate mr-2">{'>'} {booting ? 'BOOTING SYSTEM_99...' : 'UPLINK_ESTABLISHED'}</span>
        <span className="animate-pulse whitespace-nowrap">● REC</span>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-2 md:p-4 space-y-3 md:space-y-4 font-mono text-xs md:text-base scrollbar-thin scrollbar-thumb-amber-500 scrollbar-track-transparent">
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'
              }`}
          >
            <div
              className={`max-w-[85%] md:max-w-[80%] p-2 md:p-3 border ${msg.role === 'user'
                  ? 'border-[#ffb000] text-[#ffb000] bg-[#ffb000]/10 rounded-tl-lg rounded-br-lg'
                  : 'border-green-500 text-green-500 bg-green-900/10 rounded-tr-lg rounded-bl-lg'
                }`}
            >
              <div className="text-[10px] md:text-xs opacity-50 mb-1 border-b border-dashed border-current pb-1">
                {msg.role === 'user' ? 'USER' : 'SYS_99'} [
                {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}]
              </div>
              <div className="whitespace-pre-wrap leading-relaxed">
                {msg.text}
              </div>
            </div>
          </div>
        ))}
        {isLoading && messages[messages.length - 1]?.text === '' && (
          <div className="flex justify-start">
            <div className="text-green-500 animate-pulse text-xs md:text-sm">
              {'>'} PROCESSING...
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <form
        onSubmit={handleSubmit}
        className="p-2 md:p-4 border-t-2 border-[#ffb000] bg-[#1a1815] flex gap-2 shrink-0"
      >
        <span className="text-[#ffb000] py-1 md:py-2">{'>'}</span>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={MAX_USER_CHARS}
          placeholder="ENTER COMMAND..."
          className="flex-1 bg-transparent border-none outline-hidden text-[#ffb000] font-mono placeholder-[#ffb000]/30 text-sm md:text-base"
        />
        <button
          type="submit"
          disabled={isLoading}
          className="px-3 py-1 md:px-4 md:py-2 border border-[#ffb000] text-[#ffb000] hover:bg-[#ffb000] hover:text-[#1a1815] transition-colors font-terminal uppercase disabled:opacity-50 text-sm md:text-base"
        >
          Send
        </button>
      </form>
    </div>
  );
};

export default TerminalChat;