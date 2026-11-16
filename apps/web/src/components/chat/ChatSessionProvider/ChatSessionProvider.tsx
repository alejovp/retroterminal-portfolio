import React, { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import type { ChatMessage } from '@/types';
import { createChatStore, type ChatStore } from '@/services/chat-session';

const ChatStoreContext = createContext<ChatStore | null>(null);

export const ChatSessionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [store] = useState(() => createChatStore());
  return <ChatStoreContext.Provider value={store}>{children}</ChatStoreContext.Provider>;
};

export function useChatMessages(): [ChatMessage[], ChatStore['set']] {
  const store = useContext(ChatStoreContext);
  if (!store) {
    throw new Error('useChatMessages must be used inside ChatSessionProvider');
  }
  const messages = useSyncExternalStore(store.subscribe, store.get, store.get);
  return [messages, store.set];
}

export function useGreetingNotShownYet(): boolean {
  const store = useContext(ChatStoreContext);
  if (!store) {
    throw new Error('useGreetingNotShownYet must be used inside ChatSessionProvider');
  }

  const [greetingNotShownYet] = useState(() => !store.isGreetingShown());

  useEffect(() => {
    store.markGreetingShown();
  }, [store]);

  return greetingNotShownYet;
}
