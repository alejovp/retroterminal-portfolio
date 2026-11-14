import React from 'react';
import { CallToActionSection } from './CallToActionSection';
import { HeroSection } from './HeroSection';
import { ProjectsSection } from './ProjectsSection';
import { StackSection } from './StackSection';
import { StatementSection } from './StatementSection';
import './home-scroll.css';

export const Home: React.FC = () => {
  return (
    <div className="home-scroll">
      <HeroSection />
      <StatementSection />
      <StackSection />
      <ProjectsSection />
      <CallToActionSection />
    </div>
  );
};
