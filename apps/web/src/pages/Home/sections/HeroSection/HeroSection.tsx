import React from 'react';
import './hero-section.css';

export const HeroSection: React.FC = () => {
  return (
    <section
      data-section="hero"
      className="home-section hero-section"
    >
      <div className="hero-frame relative">
        <div className="hero-content flex flex-col items-center text-center gap-4 md:gap-6">
          <h1 className="mt-auto font-terminal text-6xl md:text-9xl text-[#ffb000] tracking-wider">
            HELLO_WORLD
          </h1>
          <p className="font-prime text-base md:text-2xl opacity-90">
            My portfolio, built as a working retro computer.
          </p>
          <p className="mt-auto font-mono font-bold text-xs md:text-sm opacity-70 motion-safe:animate-pulse">
            SCROLL ↓
          </p>
        </div>
        <span
          className="hero-scan-track"
          aria-hidden="true"
        >
          <span className="hero-scan-line" />
        </span>
      </div>
    </section>
  );
};
