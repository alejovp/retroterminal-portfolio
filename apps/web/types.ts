export interface Project {
  id: string;
  title: string;
  description: string;
  tags: string[];
  link?: string;
  year: string;
}

export interface AboutData {
  bio: string[];
  skills: string[];
}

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