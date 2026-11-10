export type { Project, AboutData } from '@portfolio/shared/content-types';

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  timestamp: Date;
  isError?: boolean;
}

export enum Section {
  HOME = 'HOME',
  ABOUT = 'ABOUT',
  PROJECTS = 'PROJECTS',
  TERMINAL = 'TERMINAL', // The Chat AI
  ADMIN = 'ADMIN', // The CMS Interface
}