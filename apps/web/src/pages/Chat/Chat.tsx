import React from 'react';
import { TerminalChat } from '@/components/chat/TerminalChat/TerminalChat';

export const Chat: React.FC = () => (
  <div className="flex flex-col h-full">
    <div className="flex-1 min-h-0">
      <TerminalChat />
    </div>
    <p className="shrink-0 max-w-4xl w-full mx-auto mt-2 text-center font-terminal text-sm md:text-base text-[#ffb000]/60">
      /// SYSTEM_99 IS AN AI AND CAN MAKE MISTAKES. CHECK IMPORTANT INFO.
    </p>
  </div>
);
