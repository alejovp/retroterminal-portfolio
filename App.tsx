import React, { useState } from 'react';
import { Section } from './types';
import ThreeScene from './components/ThreeScene';
import Navigation from './components/Navigation';
import Home from './components/Home';
import Projects from './components/Projects';
import TerminalChat from './components/TerminalChat';
import About from './components/About';
import Admin from './components/Admin';

const App: React.FC = () => {
  const [activeSection, setActiveSection] = useState<Section>(Section.HOME);

  const renderContent = () => {
    switch (activeSection) {
      case Section.HOME:
        return <Home onNavigate={setActiveSection} />;
      case Section.PROJECTS:
        return <Projects />;
      case Section.ABOUT:
        return <About />;
      case Section.TERMINAL:
        return <TerminalChat />;
      case Section.ADMIN:
        return <Admin />;
      default:
        return <Home onNavigate={setActiveSection} />;
    }
  };

  return (
    <div className="w-full h-screen bg-[#050505] flex items-center justify-center p-2 overflow-hidden">

      {/* MONITOR CHASSIS */}
      <div className="relative w-full h-full max-w-[1600px] bg-[#222] rounded-[30px] md:rounded-[40px] shadow-[0_0_0_2px_#111,0_20px_50px_rgba(0,0,0,0.5)] flex flex-col overflow-hidden">

        {/* Chassis Texture & Lighting */}
        <div className="absolute inset-0 pointer-events-none opacity-20 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] mix-blend-overlay"></div>
        <div className="absolute inset-0 pointer-events-none shadow-[inset_2px_2px_5px_rgba(255,255,255,0.1),inset_-2px_-2px_10px_rgba(0,0,0,0.5)] rounded-[inherit]"></div>

        {/* SCREEN APERTURE */}
        <div className="relative flex-1 mx-3 mt-3 mb-14 md:mx-12 md:mt-12 md:mb-20 bg-[#0a0806] rounded-[20px] md:rounded-[32px] overflow-hidden shadow-[inset_0_0_40px_rgba(0,0,0,0.9)] border-[4px] border-[#151515]">

          {/* 3D Background */}
          <ThreeScene />

          {/* SCREEN GLASS EFFECTS */}
          <div className="absolute inset-0 pointer-events-none z-40 rounded-[inherit]">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_50%,rgba(0,0,0,0.6)_100%)]"></div>
            <div className="scanline"></div>
            <div className="absolute inset-0 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] z-10 bg-[length:100%_4px,6px_100%] pointer-events-none"></div>
            <div className="absolute top-0 right-0 w-[80%] h-[60%] bg-gradient-to-b from-white/[0.03] to-transparent rounded-bl-[100%] blur-2xl transform skew-x-12"></div>
            <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-[0.05] mix-blend-overlay"></div>
          </div>

          {/* CONTENT LAYER */}
          <div className="relative z-10 w-full h-full flex flex-col crt-flicker">
            <header className="shrink-0 px-4 pt-4 pb-2 md:px-6 md:pt-6">
              <div className="flex justify-between items-center text-[#ffb000]/60 font-mono text-[10px] md:text-xs mb-2 border-b border-[#ffb000]/20 pb-1">
                <span>/// SYSTEM_READY</span>
                <span>MEM: 64KB</span>
              </div>
              <Navigation activeSection={activeSection} onNavigate={setActiveSection} />
            </header>

            <main className="flex-1 overflow-y-auto p-4 md:p-8 scrollbar-thin scrollbar-thumb-[#ffb000] scrollbar-track-transparent">
              <div className="container mx-auto pb-8">
                {renderContent()}
              </div>
            </main>
          </div>
        </div>

        {/* CHASSIS CHIN CONTROLS */}
        <div className="absolute bottom-5 right-8 md:bottom-8 md:right-16 z-50 flex items-center gap-3">
          <div className="flex flex-col items-center gap-1">
            <div className="w-8 h-1 bg-[#111] rounded-full shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]"></div>
            <span className="text-[6px] text-[#444] font-bold tracking-widest">BRT</span>
          </div>
          <div className="h-6 w-px bg-[#333]"></div>
          <div className="relative flex items-center gap-2">
            <div className="w-2 h-2 md:w-3 md:h-3 rounded-full bg-[#ff3300] shadow-[0_0_8px_#ff3300] animate-pulse relative z-10 border border-[#800]"></div>
            <span className="text-[8px] md:text-[10px] text-[#666] font-sans font-bold tracking-[0.2em] drop-shadow-[0_1px_0_rgba(255,255,255,0.1)]">PWR</span>
          </div>
        </div>

        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 md:bottom-8 z-50">
          <div className="flex flex-col items-center">
            <div className="w-16 h-0.5 bg-[#1a1a1a] mt-1"></div>
            <div className="text-[#555] text-[10px] md:text-sm font-bold font-sans tracking-[0.4em] drop-shadow-[0_1px_0_rgba(255,255,255,0.1)] shadow-black">
              AVP-2026
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default App;