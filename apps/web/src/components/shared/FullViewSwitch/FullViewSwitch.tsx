import React from 'react';
import { ExpandIcon } from '@/components/shared/icons/ExpandIcon';
import { onOffStates } from '@/services/saved-switch';
import { useSavedSwitch } from '@/services/use-saved-switch';
import { fullViewStorageKey } from './full-view';

export const FullViewSwitch: React.FC = () => {
  const {
    switchState: lightState,
    switchOn: fullViewOn,
    toggleSwitch: toggleFullView,
  } = useSavedSwitch({
    storageKey: fullViewStorageKey,
    attributeName: 'data-full-view',
    states: onOffStates,
    defaultState: 'off',
  });

  let buttonClassName = 'text-[#ffb000] drop-shadow-[0_0_4px_#ffb000]';

  if (!fullViewOn) {
    buttonClassName = 'text-inherit';
  }

  return (
    <button
      type="button"
      aria-label="Full view"
      title="Full view"
      aria-pressed={fullViewOn}
      data-light={lightState}
      className={`flex items-center px-2 py-1.5 -my-1.5 leading-none hover:text-[#ffb000] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#ffb000] cursor-pointer ${buttonClassName}`}
      onClick={toggleFullView}
    >
      <ExpandIcon size="sm" />
    </button>
  );
};
