export interface VisitorAction {
  number: string;
  title: string;
  description: string;
  link?: { label: string; to: '/projects' | '/about' | '/chat' };
  hint?: string;
}

export const visitorActions: VisitorAction[] = [
  {
    number: '01',
    title: 'BROWSE_PROJECTS',
    description: 'Selected work, what each project solved and links to the source.',
    link: { label: 'OPEN_PROJECTS', to: '/projects' },
  },
  {
    number: '02',
    title: 'READ_ME',
    description: 'My background, how I work and the skills I bring to a team.',
    link: { label: 'OPEN_README', to: '/about' },
  },
  {
    number: '03',
    title: 'ASK_THE_AI',
    description: 'Chat with SYSTEM_99 about my experience, projects and availability.',
    link: { label: 'START_CHAT', to: '/chat' },
  },
  {
    number: '04',
    title: 'POWER_CYCLE',
    description:
      'This computer really works. Switch it off and on again, like any good IT advice says.',
    hint: '> PRESS PWR ON THE MONITOR ↘',
  },
];
