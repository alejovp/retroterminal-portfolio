import React from 'react';
import { Section } from '../types';

interface NavigationProps {
  activeSection: Section;
  onNavigate: (section: Section) => void;
}

const Navigation: React.FC<NavigationProps> = ({ activeSection, onNavigate }) => {
  const navItems = [
    { id: Section.HOME, label: 'SYS.ROOT' },
    { id: Section.PROJECTS, label: 'DIR.PROJ' },
    { id: Section.ABOUT, label: 'READ.ME' },
    { id: Section.TERMINAL, label: 'EXEC.AI' },
    { id: Section.ADMIN, label: 'SYS.CONFIG' },
  ];

  return (
    <nav className="relative z-10 flex flex-wrap justify-center gap-2 md:gap-4 p-2 md:p-4 border-b-2 border-[#ffb000] bg-[#1a1815] shadow-lg shadow-[#ffb000]/20">
      {navItems.map((item) => (
        <button
          key={item.id}
          onClick={() => onNavigate(item.id)}
          className={`
            px-3 py-1 md:px-6 md:py-2 
            font-['VT323'] text-base md:text-xl tracking-widest uppercase transition-all duration-200
            border border-[#ffb000]
            ${
              activeSection === item.id
                ? 'bg-[#ffb000] text-[#1a1815] font-bold shadow-[0_0_10px_#ffb000]'
                : 'bg-transparent text-[#ffb000] hover:bg-[#ffb000] hover:text-[#1a1815]'
            }
            ${item.id === Section.ADMIN ? 'opacity-50 hover:opacity-100 border-dashed' : ''}
          `}
        >
          [{item.label}]
        </button>
      ))}
    </nav>
  );
};

export default Navigation;