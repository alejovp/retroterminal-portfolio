import type { ChatReplyDetails } from '@portfolio/shared/chat-stream';

export type { Project, AboutData } from '@portfolio/shared/content-types';

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  timestamp: Date;
  isError?: boolean;
  details?: ChatReplyDetails;
  stopped?: true;
}
