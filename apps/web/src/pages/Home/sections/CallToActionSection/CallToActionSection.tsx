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
      className="home-section flex flex-col items-center justify-center gap-6 md:gap-10 text-center"
    >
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
      <div
        className="cta-item mt-4 md:mt-8"
        data-item-index="4"
      >
        <Button
          variant="outlined"
          size="sm"
          aria-label="Back to top"
          icon="▲"
          onClick={(event) => scrollScreenToTop(event.currentTarget)}
        >
          TOP
        </Button>
      </div>
    </section>
  );
};
