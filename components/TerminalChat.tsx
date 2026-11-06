import React, { useState, useEffect, useRef } from 'react';
import { sendMessageToGemini } from '../services/gemini';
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
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMsg: ChatMessage = {
      role: 'user',
      text: input,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      const responseText = await sendMessageToGemini(userMsg.text);
      const botMsg: ChatMessage = {
        role: 'model',
        text: responseText,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full max-w-4xl mx-auto border-2 border-[#ffb000] bg-black/80 backdrop-blur-sm shadow-[0_0_20px_rgba(255,176,0,0.3)] min-h-[300px]">
      {/* Header */}
      <div className="bg-[#ffb000] text-[#1a1815] p-2 flex justify-between items-center font-['VT323'] text-lg md:text-xl shrink-0">
        <span className="truncate mr-2">{'>'} UPLINK_ESTABLISHED</span>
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
        {isLoading && (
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
          placeholder="ENTER COMMAND..."
          className="flex-1 bg-transparent border-none outline-hidden text-[#ffb000] font-mono placeholder-[#ffb000]/30 text-sm md:text-base"
        />
        <button
          type="submit"
          disabled={isLoading}
          className="px-3 py-1 md:px-4 md:py-2 border border-[#ffb000] text-[#ffb000] hover:bg-[#ffb000] hover:text-[#1a1815] transition-colors font-['VT323'] uppercase disabled:opacity-50 text-sm md:text-base"
        >
          Send
        </button>
      </form>
    </div>
  );
};

export default TerminalChat;