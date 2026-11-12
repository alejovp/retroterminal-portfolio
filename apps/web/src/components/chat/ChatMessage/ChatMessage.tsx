import React from 'react';
import type { ChatMessage as ChatMessageData } from '@/types';

interface ChatMessageProps {
  message: ChatMessageData;
}

export const ChatMessage: React.FC<ChatMessageProps> = ({ message }) => {
  return (
    <div className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[85%] md:max-w-[80%] p-2 md:p-3 border ${
          message.role === 'user'
            ? 'border-[#ffb000] text-[#ffb000] bg-[#ffb000]/10 rounded-tl-lg rounded-br-lg'
            : 'border-green-500 text-green-500 bg-green-900/10 rounded-tr-lg rounded-bl-lg'
        }`}
      >
        <div className="text-[10px] md:text-xs opacity-50 mb-1 border-b border-dashed border-current pb-1">
          {message.role === 'user' ? 'USER' : 'SYS_99'} [
          {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}]
        </div>
        <div className="whitespace-pre-wrap leading-relaxed">{message.text}</div>
      </div>
    </div>
  );
};
