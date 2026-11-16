import React from 'react';
import { Button } from '@/components/shared/Button/Button';
import { visitorActions } from './visitor-actions';

export const MaskRevealSection: React.FC = () => {
  return (
    <section
      data-section="reveal"
      className="reveal-section"
    >
      <div className="reveal-frame relative">
        <h2 className="reveal-heading relative z-10 font-terminal text-3xl md:text-6xl text-[#ffb000] mb-4 md:mb-6">
          WHAT_YOU_CAN_DO
        </h2>
        <div className="reveal-content flex flex-col justify-center">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4">
            {visitorActions.map((action) => (
              <article
                key={action.title}
                className="border-2 border-[#ffb000] bg-[#1a1815] p-3 md:p-5 flex flex-col gap-1.5 md:gap-2"
              >
                <h3 className="font-terminal text-xl md:text-3xl text-[#ffb000]">
                  <span className="text-[#ffb000]/40 mr-3">{action.number}</span>
                  {action.title}
                </h3>
                <p className="font-prime text-xs md:text-sm opacity-90">{action.description}</p>
                {action.link && (
                  <div>
                    <Button
                      to={action.link.to}
                      variant="outlined"
                      size="sm"
                    >
                      {action.link.label}
                    </Button>
                  </div>
                )}
                {action.hint && (
                  <p className="font-mono font-bold text-xs md:text-sm text-[#ffb000] motion-safe:animate-pulse">
                    {action.hint}
                  </p>
                )}
              </article>
            ))}
          </div>
        </div>
        <div
          className="reveal-mask"
          aria-hidden="true"
        >
          <span className="reveal-word font-terminal">EXPLORE</span>
          <span className="reveal-pixels" />
        </div>
      </div>
    </section>
  );
};
