export interface VisitorAction {
  number: string;
  title: string;
  description: string;
  link?: { label: string; to: '/about' | '/chat' };
}

export const visitorActions: VisitorAction[] = [
  {
    number: '01',
    title: 'ASK_THE_AI',
    description:
      'Chat with SYSTEM_99, my terminal assistant, about my experience, skills and availability.',
    link: { label: 'START_CHAT', to: '/chat' },
  },
  {
    number: '02',
    title: 'USE_THE_MACHINE',
    description:
      'This site is a working retro computer. Press PWR to switch the monitor off, hit RESET to reboot, or on a wide screen eject the floppy to drop into DOS.',
  },
  {
    number: '03',
    title: 'READ_ME',
    description: 'My background, how I work and the skills I bring to a team.',
    link: { label: 'OPEN_README', to: '/about' },
  },
];
