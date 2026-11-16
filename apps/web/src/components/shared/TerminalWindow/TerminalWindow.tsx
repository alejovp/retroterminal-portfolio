import React from 'react';
import './terminal-window.css';

export type TerminalWindowCard = {
  id: string;
  title: string;
  tab: string;
  content: React.ReactNode;
};

export interface TerminalWindowProps {
  cards: TerminalWindowCard[];
  activeIndex?: number;
  statusRight?: React.ReactNode;
  className?: string;
}

export const TerminalWindow: React.FC<TerminalWindowProps> = ({
  cards,
  activeIndex = 0,
  statusRight,
  className,
}) => {
  const classes = ['terminal-window'];

  if (className) {
    classes.push(className);
  }

  return (
    <div className={classes.join(' ')}>
      <div className="terminal-window-viewport">
        <div className="terminal-window-track">
          {cards.map((card, index) => (
            <section
              key={card.id}
              className="terminal-window-card"
              data-card-index={index}
            >
              <h3 className="terminal-window-card-title">{card.title}</h3>
              {card.content}
            </section>
          ))}
        </div>
      </div>
      <div className="terminal-window-statusbar">
        <div className="terminal-window-tabs">
          {cards.map((card, index) => (
            <span
              key={card.id}
              className="terminal-window-tab"
              data-tab-index={index}
              data-active={index === activeIndex ? 'true' : undefined}
            >
              {`[${index}] ${card.tab}`}
            </span>
          ))}
        </div>
        {statusRight && <span className="terminal-window-status-right">{statusRight}</span>}
      </div>
    </div>
  );
};
