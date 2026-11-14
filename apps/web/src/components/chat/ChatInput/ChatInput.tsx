import React, { useState } from 'react';
import { MAX_USER_CHARS } from '@portfolio/shared/limits';
import { Button } from '@/components/shared/Button/Button';

export interface ChatInputProps {
  busy: boolean;
  onSend: (text: string) => void;
  onStop: () => void;
}

export const ChatInput: React.FC<ChatInputProps> = ({ busy, onSend, onStop }) => {
  const [input, setInput] = useState('');

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();

    if (!input.trim() || busy) {
      return;
    }

    onSend(input);
    setInput('');
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="p-2 md:p-4 border-t-2 border-[#ffb000] bg-[#1a1815] flex gap-2 shrink-0"
    >
      <span className="text-[#ffb000] py-1 md:py-2">{'>'}</span>
      <input
        type="text"
        value={input}
        onChange={(event) => setInput(event.target.value)}
        maxLength={MAX_USER_CHARS}
        placeholder="ENTER COMMAND..."
        className="flex-1 bg-transparent border-none outline-hidden text-[#ffb000] font-mono placeholder-[#ffb000]/30 text-sm md:text-base"
      />
      {busy ? (
        <Button
          key="stop"
          type="button"
          variant="outlined"
          onClick={onStop}
        >
          STOP
        </Button>
      ) : (
        <Button
          key="send"
          type="submit"
          variant="outlined"
        >
          Send
        </Button>
      )}
    </form>
  );
};
