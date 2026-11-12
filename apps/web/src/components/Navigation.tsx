import React from 'react';
import { Link } from '@tanstack/react-router';

const navItems = [
  { to: '/', label: 'SYS.ROOT', short: 'ROOT' },
  { to: '/projects', label: 'DIR.PROJ', short: 'PROJ' },
  { to: '/about', label: 'READ.ME', short: 'ME' },
  { to: '/chat', label: 'EXEC.AI', short: 'AI' },
  { to: '/admin', label: 'SYS.CONFIG', short: 'CFG' },
] as const;

const Navigation: React.FC = () => {
  return (
    <nav className="relative z-10 flex flex-wrap justify-center gap-1 md:gap-4 p-2 md:p-4 border-b-2 border-[#ffb000] bg-[#1a1815] shadow-lg shadow-[#ffb000]/20">
      {navItems.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          activeOptions={{ exact: item.to === '/' }}
          className={`
            px-1.5 py-1 md:px-6 md:py-2
            font-terminal text-base md:text-xl tracking-normal md:tracking-widest uppercase transition-all duration-200
            border border-[#ffb000]
            ${item.to === '/admin' ? 'opacity-50 hover:opacity-100 border-dashed' : ''}
          `}
          activeProps={{
            className: 'bg-[#ffb000] text-[#1a1815] font-bold shadow-[0_0_10px_#ffb000]',
          }}
          inactiveProps={{
            className: 'bg-transparent text-[#ffb000] hover:bg-[#ffb000] hover:text-[#1a1815]',
          }}
        >
          <span className="md:hidden">[{item.short}]</span>
          <span className="hidden md:inline">[{item.label}]</span>
        </Link>
      ))}
    </nav>
  );
};

export default Navigation;
