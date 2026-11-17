import React from 'react';
import { splitWords } from './split-words';
import './statement-section.css';

export const statement =
  'I build fast, accessible interfaces with React and TypeScript, and I care about the details you feel but never notice.';

export const StatementSection: React.FC = () => {
  const words = splitWords(statement);

  return (
    <section
      data-section="statement"
      className="home-section statement-section"
    >
      <div className="statement-frame flex items-center justify-center">
        <p className="font-prime text-2xl md:text-5xl leading-snug md:leading-tight max-w-[22ch] text-[#ffb000]">
          {words.map((word, wordIndex) => (
            <React.Fragment key={`${word}-${wordIndex}`}>
              {wordIndex > 0 && ' '}
              <span className="statement-word">{word}</span>
            </React.Fragment>
          ))}
        </p>
      </div>
    </section>
  );
};
