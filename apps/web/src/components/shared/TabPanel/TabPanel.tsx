import React, { useId, useRef, useState } from 'react';
import './tab-panel.css';

export type TabPanelItem = {
  id: string;
  title: string;
  tab: string;
  content: React.ReactNode;
};

export type TabPanelNavigation = 'tabs' | 'scroll';

export interface TabPanelProps {
  panels: TabPanelItem[];
  navigation?: TabPanelNavigation;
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

export const TabPanel: React.FC<TabPanelProps> = ({
  panels,
  navigation = 'tabs',
  activeIndex,
  onSelect,
  statusRight,
  className,
}) => {
  const idPrefix = useId();
  const tabButtons = useRef<(HTMLButtonElement | null)[]>([]);
  const [ownActiveIndex, setOwnActiveIndex] = useState(0);
  const currentIndex = activeIndex ?? ownActiveIndex;
  const hasTabs = panels.length > 1;
  const classes = ['tab-panel'];

  if (className) {
    classes.push(className);
  }

  function selectPanel(index: number) {
    if (activeIndex === undefined && navigation === 'tabs') {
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
      data-navigation={navigation}
    >
      <div className="tab-panel-viewport">
        <div
          className="tab-panel-track"
          data-active-index={currentIndex}
        >
          {panels.map((panel, index) => {
            const isActive = index === currentIndex;

            return (
              <section
                key={panel.id}
                id={`${idPrefix}-panel-${index}`}
                role={hasTabs ? 'tabpanel' : undefined}
                aria-labelledby={hasTabs ? `${idPrefix}-tab-${index}` : undefined}
                inert={navigation === 'tabs' && !isActive}
                className="tab-panel-item"
                data-item-index={index}
                data-active={isActive ? 'true' : undefined}
              >
                <h3 className="tab-panel-item-title">{panel.title}</h3>
                {panel.content}
              </section>
            );
          })}
        </div>
      </div>
      {(hasTabs || statusRight) && (
        <div className="tab-panel-bar">
          {hasTabs && (
            <div
              role="tablist"
              className="tab-panel-tabs"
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
                    className="tab-panel-tab"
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
          )}
          {statusRight && <span className="tab-panel-status-right">{statusRight}</span>}
        </div>
      )}
    </div>
  );
};
