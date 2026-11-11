import React from 'react';
import { createFileRoute } from '@tanstack/react-router';
import TerminalChat from '../components/TerminalChat';
import { useTitle } from '../services/use-title';

export const Route = createFileRoute('/chat')({
  component: ChatPage,
});

function ChatPage() {
  useTitle('EXEC.AI // AVP-2026');
  return <TerminalChat />;
}
