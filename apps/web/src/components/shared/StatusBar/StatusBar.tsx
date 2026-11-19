import React from 'react';
import { useRouterState } from '@tanstack/react-router';
import { FullViewSwitch } from '@/components/shared/FullViewSwitch/FullViewSwitch';
import { MemoryReadout } from '@/components/shared/MemoryReadout/MemoryReadout';
import { ScrollEffectsSwitch } from '@/components/shared/ScrollEffectsSwitch/ScrollEffectsSwitch';
import { StatusSeparator } from '@/components/shared/StatusSeparator/StatusSeparator';

export const StatusBar: React.FC = () => {
  const onHome = useRouterState({ select: (state) => state.location.pathname === '/' });

  return (
    <div className="flex justify-between items-center text-[#ffb000]/60 font-mono text-[10px] md:text-xs mb-2 border-b border-[#ffb000]/20 pb-1">
      <span>/// SYSTEM_READY</span>
      <div className="flex items-center gap-2">
        {onHome && (
          <>
            <ScrollEffectsSwitch />
            <StatusSeparator className="scroll-effects-separator" />
          </>
        )}
        <MemoryReadout />
        <StatusSeparator />
        <FullViewSwitch />
      </div>
    </div>
  );
};
