import React from 'react';
import { Button } from '@/components/shared/Button/Button';

interface VisitorAction {
  number: string;
  title: string;
  description: string;
  link?: { label: string; to: '/projects' | '/about' | '/chat' };
  hint?: string;
}

const visitorActions: VisitorAction[] = [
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

export const ActionsSection: React.FC = () => {
  return (
    <section
      data-section="actions"
      className="actions-section"
    >
      <h2 className="font-terminal text-3xl md:text-6xl text-[#ffb000] mb-6 md:mb-10">
        WHAT_YOU_CAN_DO
      </h2>
      <div className="actions-deck">
        {visitorActions.map((action, actionIndex) => (
          <article
            key={action.title}
            className="action-card"
            data-card-index={actionIndex}
          >
            <div className="action-panel border-2 border-[#ffb000] bg-[#1a1815] p-6 md:p-12 flex flex-col gap-4 md:gap-6">
              <span className="font-terminal text-5xl md:text-8xl text-[#ffb000]/40">
                {action.number}
              </span>
              <h3 className="font-terminal text-3xl md:text-6xl text-[#ffb000]">{action.title}</h3>
              <p className="font-prime text-base md:text-xl opacity-90 max-w-[40ch]">
                {action.description}
              </p>
              {action.link && (
                <div>
                  <Button
                    to={action.link.to}
                    variant="outlined"
                  >
                    {action.link.label}
                  </Button>
                </div>
              )}
              {action.hint && (
                <p className="font-mono font-bold text-sm md:text-base text-[#ffb000] motion-safe:animate-pulse">
                  {action.hint}
                </p>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};
