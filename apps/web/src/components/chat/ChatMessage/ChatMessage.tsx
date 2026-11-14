import React from 'react';

export type ChatMessageAlign = 'left' | 'right';
export type ChatMessageColor = 'amber' | 'green';

export interface ChatMessageProps {
  align: ChatMessageAlign;
  color: ChatMessageColor;
  sender: string;
  timestamp: Date;
  message: string;
  footerLines?: string[];
}

const ALIGN_CLASSES: Record<ChatMessageAlign, string> = {
  left: 'justify-start',
  right: 'justify-end',
};

const CORNER_CLASSES: Record<ChatMessageAlign, string> = {
  left: 'rounded-tr-lg rounded-bl-lg',
  right: 'rounded-tl-lg rounded-br-lg',
};

const COLOR_CLASSES: Record<ChatMessageColor, string> = {
  amber: 'border-[#ffb000] text-[#ffb000] bg-[#ffb000]/10',
  green: 'border-green-500 text-green-500 bg-green-900/10',
};

function formatTime(timestamp: Date): string {
  return timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export const ChatMessage: React.FC<ChatMessageProps> = ({
  align,
  color,
  sender,
  timestamp,
  message,
  footerLines,
}) => {
  const bubbleClasses = `max-w-[85%] md:max-w-[80%] p-2 md:p-3 border ${COLOR_CLASSES[color]} ${CORNER_CLASSES[align]}`;

  return (
    <div className={`flex ${ALIGN_CLASSES[align]}`}>
      <div className={bubbleClasses}>
        <div className="text-[10px] md:text-xs opacity-50 mb-1 border-b border-dashed border-current pb-1">
          {sender} [{formatTime(timestamp)}]
        </div>
        <div className="whitespace-pre-wrap leading-relaxed">{message}</div>
        {footerLines && footerLines.length > 0 && (
          <div className="text-[10px] md:text-xs opacity-50 mt-1 border-t border-dashed border-current pt-1">
            {footerLines.map((line) => (
              <div key={line}>{line}</div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
