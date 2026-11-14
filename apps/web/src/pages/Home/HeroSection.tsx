import React from 'react';

const heroBandNumbers = [1, 2, 3, 4, 5, 6];

export const HeroSection: React.FC = () => {
  return (
    <section
      data-section="hero"
      className="home-section flex flex-col items-center justify-center text-center gap-4 md:gap-6"
    >
      <h1 className="hero-title relative font-terminal text-6xl md:text-9xl text-[#ffb000] tracking-wider">
        <span className="sr-only">HELLO_WORLD</span>
        <span
          className="hero-title-sizer"
          aria-hidden="true"
        >
          HELLO_WORLD
        </span>
        {heroBandNumbers.map((bandNumber) => (
          <span
            key={bandNumber}
            className="hero-band"
            aria-hidden="true"
          >
            HELLO_WORLD
          </span>
        ))}
      </h1>
      <p className="hero-tagline font-prime text-base md:text-2xl opacity-90">
        A portfolio built as a working retro computer.
      </p>
      <p className="hero-hint font-mono text-xs md:text-sm opacity-60 mt-8 md:mt-16">SCROLL ↓</p>
    </section>
  );
};
