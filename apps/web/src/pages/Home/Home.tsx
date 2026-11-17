import React from 'react';
import { MaskRevealSection } from './sections/MaskRevealSection/MaskRevealSection';
import { CallToActionSection } from './sections/CallToActionSection/CallToActionSection';
import { HeroSection } from './sections/HeroSection/HeroSection';
import { StackSection } from './sections/StackSection/StackSection';
import { StatementSection } from './sections/StatementSection/StatementSection';
import { StatsSection } from './sections/StatsSection/StatsSection';
import './home.css';

export const Home: React.FC = () => {
  return (
    <div className="home-scroll">
      <HeroSection />
      <StatementSection />
      <StackSection />
      <MaskRevealSection />
      <StatsSection />
      <CallToActionSection />
    </div>
  );
};
