import React from 'react';

export const HeroSection: React.FC = () => {
  return (
    <section
      data-section="hero"
      className="home-section flex flex-col items-center justify-center text-center gap-4 md:gap-6"
    >
      <h1 className="hero-title font-terminal text-6xl md:text-9xl text-[#ffb000] tracking-wider">
        HELLO_WORLD
      </h1>
      <p className="hero-tagline font-prime text-base md:text-2xl opacity-90">
        A portfolio built as a working retro terminal.
      </p>
      <p className="hero-hint font-mono text-xs md:text-sm opacity-60 mt-8 md:mt-16">SCROLL ↓</p>
    </section>
  );
};
