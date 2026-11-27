import React from 'react';
import { Button } from '@/components/shared/Button/Button';
import { visitorActions } from './visitor-actions';
import './mask-reveal-section.css';

export const MaskRevealSection: React.FC = () => {
  return (
    <section
      data-section="reveal"
      className="reveal-section"
    >
      <div className="reveal-frame relative">
        <h2 className="reveal-heading relative z-10 font-terminal text-3xl md:text-6xl text-[#ffb000] mb-3 md:mb-6">
          WHAT_YOU_CAN_DO
        </h2>
        <div className="reveal-content flex flex-col justify-center-safe">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 md:gap-4">
            {visitorActions.map((action) => (
              <article
                key={action.title}
                className="border-2 border-[#ffb000] bg-[#1a1815] px-3 py-2 md:p-5 flex flex-col gap-1 md:gap-2"
              >
                <h3 className="font-terminal text-xl md:text-3xl text-[#ffb000]">
                  <span className="text-[#ffb000]/40 mr-3">{action.number}</span>
                  {action.title}
                </h3>
                <p className="font-prime text-xs md:text-sm opacity-90">{action.description}</p>
                {action.link && (
                  <div className="mt-auto">
                    <Button
                      to={action.link.to}
                      variant="outlined"
                      size="sm"
                    >
                      {action.link.label}
                    </Button>
                  </div>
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
