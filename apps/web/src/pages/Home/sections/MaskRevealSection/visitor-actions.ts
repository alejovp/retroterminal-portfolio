export interface VisitorAction {
  number: string;
  title: string;
  description: string;
  link: { label: string; to: '/projects' | '/about' | '/chat' };
}

export const visitorActions: VisitorAction[] = [
  {
    number: '01',
    title: 'ASK_THE_AI',
    description:
      'Chat with SYSTEM_99, my terminal assistant, about my work, my experience or anything you are curious about.',
    link: { label: 'START_CHAT', to: '/chat' },
  },
  {
    number: '02',
    title: 'BROWSE_PROJECTS',
    description: 'Selected work, what each project solved and links to the source.',
    link: { label: 'OPEN_PROJECTS', to: '/projects' },
  },
  {
    number: '03',
    title: 'READ_ME',
    description:
      'Who I am, why an 80s computer meets the AI era here, and how to play with it, DOS commands included.',
    link: { label: 'OPEN_README', to: '/about' },
  },
];
