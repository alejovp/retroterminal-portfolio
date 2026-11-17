import React, { useId, useRef, useState } from 'react';
import './terminal-window.css';

export type TerminalWindowPanel = {
  id: string;
  title: string;
  tab: string;
  content: React.ReactNode;
};

export type TerminalWindowMode = 'click' | 'scroll';

export interface TerminalWindowProps {
  panels: TerminalWindowPanel[];
  mode?: TerminalWindowMode;
  activeIndex?: number;
  onSelect?: (index: number) => void;
  statusRight?: React.ReactNode;
  className?: string;
}

const nextIndexForKey: Record<string, (index: number, count: number) => number> = {
  ArrowRight: (index, count) => (index + 1) % count,
  ArrowLeft: (index, count) => (index - 1 + count) % count,
  Home: () => 0,
  End: (_index, count) => count - 1,
};

export const TerminalWindow: React.FC<TerminalWindowProps> = ({
  panels,
  mode = 'click',
  activeIndex,
  onSelect,
  statusRight,
  className,
}) => {
  const idPrefix = useId();
  const tabButtons = useRef<(HTMLButtonElement | null)[]>([]);
  const [ownActiveIndex, setOwnActiveIndex] = useState(0);
  const currentIndex = activeIndex ?? ownActiveIndex;
  const classes = ['terminal-window'];

  if (className) {
    classes.push(className);
  }

  function selectPanel(index: number) {
    if (activeIndex === undefined && mode === 'click') {
      setOwnActiveIndex(index);
    }

    onSelect?.(index);
  }

  function moveWithKeyboard(event: React.KeyboardEvent, index: number) {
    const findNextIndex = nextIndexForKey[event.key];

    if (!findNextIndex) {
      return;
    }

    event.preventDefault();

    const nextIndex = findNextIndex(index, panels.length);

    tabButtons.current[nextIndex]?.focus();
    selectPanel(nextIndex);
  }

  return (
    <div
      className={classes.join(' ')}
      data-mode={mode}
    >
      <div className="terminal-window-viewport">
        <div className="terminal-window-track">
          {panels.map((panel, index) => {
            const isActive = index === currentIndex;

            return (
              <section
                key={panel.id}
                id={`${idPrefix}-panel-${index}`}
                role="tabpanel"
                aria-labelledby={`${idPrefix}-tab-${index}`}
                inert={mode === 'click' && !isActive}
                className="terminal-window-card"
                data-card-index={index}
                data-active={isActive ? 'true' : undefined}
              >
                <h3 className="terminal-window-card-title">{panel.title}</h3>
                {panel.content}
              </section>
            );
          })}
        </div>
      </div>
      <div className="terminal-window-statusbar">
        <div
          role="tablist"
          className="terminal-window-tabs"
        >
          {panels.map((panel, index) => {
            const isActive = index === currentIndex;

            return (
              <button
                key={panel.id}
                ref={(button) => {
                  tabButtons.current[index] = button;
                }}
                id={`${idPrefix}-tab-${index}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-controls={`${idPrefix}-panel-${index}`}
                tabIndex={isActive ? 0 : -1}
                className="terminal-window-tab"
                data-tab-index={index}
                data-active={isActive ? 'true' : undefined}
                onClick={() => selectPanel(index)}
                onKeyDown={(event) => moveWithKeyboard(event, index)}
              >
                {`[${index}] ${panel.tab}`}
              </button>
            );
          })}
        </div>
        {statusRight && <span className="terminal-window-status-right">{statusRight}</span>}
      </div>
    </div>
  );
};
