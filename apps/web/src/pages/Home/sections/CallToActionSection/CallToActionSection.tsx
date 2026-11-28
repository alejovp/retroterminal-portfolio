import React from 'react';
import { Button } from '@/components/shared/Button/Button';
import { ChatIcon } from '@/components/shared/icons/ChatIcon';
import { CodeIcon } from '@/components/shared/icons/CodeIcon';
import { FolderIcon } from '@/components/shared/icons/FolderIcon';
import { scrollScreenToTop } from './scroll-to-top';
import './call-to-action-section.css';

const repositoryUrl = 'https://github.com/alejovp/retroterminal-portfolio';

export const CallToActionSection: React.FC = () => {
  return (
    <section
      data-section="cta"
      className="cta-section home-section flex flex-col items-center text-center"
    >
      <div className="my-auto flex flex-col items-center gap-6 md:gap-10">
        <p
          className="cta-item font-terminal text-3xl md:text-6xl text-[#ffb000]"
          data-item-index="0"
        >
          {'> WHAT_NEXT?'}
        </p>
        <div className="flex flex-col md:flex-row gap-3 md:gap-6">
          <div
            className="cta-item"
            data-item-index="1"
          >
            <Button
              to="/projects"
              variant="outlined"
              size="lg"
              icon={<FolderIcon />}
            >
              VIEW_PROJECTS
            </Button>
          </div>
          <div
            className="cta-item"
            data-item-index="2"
          >
            <Button
              to="/chat"
              variant="outlined"
              size="lg"
              icon={<ChatIcon />}
            >
              TALK_TO_AI
            </Button>
          </div>
          <div
            className="cta-item"
            data-item-index="3"
          >
            <Button
              href={repositoryUrl}
              variant="outlined"
              size="lg"
              icon={<CodeIcon />}
            >
              SOURCE
            </Button>
          </div>
        </div>
      </div>
      <div
        className="cta-item mb-4 md:mb-6"
        data-item-index="4"
      >
        <button
          type="button"
          className="cursor-pointer font-mono font-bold text-xs md:text-sm opacity-70 hover:opacity-100 focus-visible:opacity-100 motion-safe:animate-pulse"
          onClick={(event) => scrollScreenToTop(event.currentTarget)}
        >
          TOP <span aria-hidden="true">↑</span>
        </button>
      </div>
    </section>
  );
};
