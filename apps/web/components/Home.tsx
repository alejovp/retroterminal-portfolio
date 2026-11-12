import React, { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { healthQuery } from '../services/queries';

const READY_AFTER_MS = 2500;

const Home: React.FC = () => {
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
      <div className="relative p-4 md:p-8 border-2 md:border-4 border-[#ffb000] border-double bg-[#1a1815]/80 backdrop-blur-sm max-w-[90%] md:max-w-2xl">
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
          <Link
            to="/projects"
            className="px-6 py-2 md:px-8 md:py-3 bg-[#ffb000] text-[#1a1815] font-bold font-terminal text-xl md:text-2xl hover:bg-[#ffcc00] hover:scale-105 transition-transform"
          >
            VIEW_PROJECTS
          </Link>
          <Link
            to="/chat"
            className="px-6 py-2 md:px-8 md:py-3 border border-[#ffb000] text-[#ffb000] font-bold font-terminal text-xl md:text-2xl hover:bg-[#ffb000]/20 hover:scale-105 transition-transform"
          >
            TALK_TO_AI
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Home;
