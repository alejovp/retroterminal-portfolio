import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { healthQuery } from '@/services/queries';
import { Button } from '@/components/shared/Button/Button';
import { Panel } from '@/components/shared/Panel/Panel';

const READY_AFTER_MS = 2500;

export const Home: React.FC = () => {
  const health = useQuery(healthQuery);
  const healthCheckFinished = health.isSuccess || health.isError;
  const healthCheckFinishedAt = Math.max(health.dataUpdatedAt, health.errorUpdatedAt);
  const [ready, setReady] = useState(
    () => healthCheckFinished && Date.now() - healthCheckFinishedAt >= READY_AFTER_MS,
  );

  useEffect(() => {
    if (!healthCheckFinished || ready) {
      return;
    }

    const timer = setTimeout(() => setReady(true), READY_AFTER_MS);

    return () => clearTimeout(timer);
  }, [healthCheckFinished, ready]);

  return (
    <div className="flex flex-col items-center justify-center h-full text-center space-y-4 md:space-y-8 min-h-[60vh]">
      <Panel
        border="double"
        className="max-w-[90%] md:max-w-2xl"
      >
        <h1 className="text-4xl md:text-8xl font-terminal mb-2 animate-pulse text-[#ffb000]">
          HELLO_WORLD
        </h1>
        <h2 className="text-sm md:text-2xl font-prime border-t border-b border-[#ffb000] py-2 md:py-4 mb-4 md:mb-6">
          SENIOR_FRONTEND_ENGINEER // BARCELONA
        </h2>
        <p className="text-xs md:text-base font-mono mb-6 md:mb-8 opacity-80 leading-loose text-left md:text-center">
          {`> ${ready ? 'PORTFOLIO INITIALIZED' : 'INITIALIZING PORTFOLIO SEQUENCE...'}`} <br />
          {`> ${ready ? 'SKILLS LOADED' : 'LOADING SKILLS...'}`} <br />
          <span className={ready ? 'text-green-500' : 'invisible'}>
            {'>'} STATUS: READY TO WORK
          </span>
        </p>

        <div className="flex flex-col md:flex-row justify-center gap-3 md:gap-6">
          <Button
            to="/projects"
            size="lg"
          >
            VIEW_PROJECTS
          </Button>
          <Button
            to="/chat"
            variant="outlined"
            size="lg"
          >
            TALK_TO_AI
          </Button>
        </div>
      </Panel>
    </div>
  );
};
