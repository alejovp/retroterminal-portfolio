import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import {
  answerDriveNotReady,
  dosCommandMaxLength,
  dosErrorLines,
  dosPromptText,
  dosScrollbackLimit,
  initialDosShellState,
  runDosCommand,
} from '@/services/dos-shell';
import type { DosShellResult, DosShellState } from '@/services/dos-shell';
import './dos-prompt.css';

export interface DosPromptProps {
  diskInserted: boolean;
  focusSignal: number;
  onDriveRead: () => void;
  onBoot: () => void;
}

const startingLines = [...dosErrorLines, ''];

const bulbIconPath =
  'M2 0h3v1h-3zM1 1h1v1h-1zM5 1h1v1h-1zM0 2h1v1h-1zM6 2h1v1h-1zM0 3h1v1h-1zM3 3h1v1h-1zM6 3h1v1h-1zM0 4h1v1h-1zM3 4h1v1h-1zM6 4h1v1h-1zM1 5h1v1h-1zM3 5h1v1h-1zM5 5h1v1h-1zM2 6h1v1h-1zM4 6h1v1h-1zM2 7h3v1h-3zM2 8h3v1h-3zM3 9h1v1h-1z';

function keepNewestLines(lines: string[]): string[] {
  return lines.slice(-dosScrollbackLimit);
}

export const DosPrompt: React.FC<DosPromptProps> = ({
  diskInserted,
  focusSignal,
  onDriveRead,
  onBoot,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [shellState, setShellState] = useState<DosShellState>(initialDosShellState);
  const [lines, setLines] = useState<string[]>(startingLines);
  const [inputValue, setInputValue] = useState('');

  useLayoutEffect(() => {
    const scrollElement = scrollRef.current;

    if (scrollElement) {
      scrollElement.scrollTop = scrollElement.scrollHeight;
    }
  }, [lines]);

  useEffect(() => {
    inputRef.current?.focus();
  }, [focusSignal]);

  const reportResult = (result: DosShellResult) => {
    if (result.readsDriveA) {
      onDriveRead();
    }

    if (result.effect === 'boot') {
      onBoot();
    }
  };

  const runTypedLine = () => {
    const echoLine = `${dosPromptText(shellState.drive)}${inputValue}`;
    const result = runDosCommand(shellState, inputValue, diskInserted);

    if (result.effect === 'clear') {
      setLines([]);
    } else {
      setLines(keepNewestLines([...lines, echoLine, ...result.lines]));
    }

    setShellState(result.state);
    setInputValue('');
    reportResult(result);
  };

  const answerQuestion = (key: string) => {
    const result = answerDriveNotReady(shellState, key, diskInserted);

    if (result === null) {
      return;
    }

    const answeredLines = [...lines];
    const questionIndex = answeredLines.length - 1;

    answeredLines[questionIndex] = `${answeredLines[questionIndex]}${key}`;

    setLines(keepNewestLines([...answeredLines, ...result.lines]));
    setShellState(result.state);
    reportResult(result);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (shellState.pendingCommand !== null) {
      const isPlainCharacter =
        event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey;

      if (isPlainCharacter) {
        event.preventDefault();
        answerQuestion(event.key);
      }

      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      runTypedLine();
    }
  };

  const hintId = useId();
  const waitingForAnswer = shellState.pendingCommand !== null;
  let hint =
    'INSERT THE DISK, TYPE "A:" AND PRESS ENTER TO CHANGE DRIVE, THEN TYPE "PORTFOLIO" AND PRESS ENTER TO RUN IT';

  if (diskInserted) {
    hint =
      'TYPE "A:" AND PRESS ENTER TO CHANGE DRIVE, THEN TYPE "PORTFOLIO" AND PRESS ENTER TO RUN IT';
  }

  return (
    <div
      className="dos-prompt absolute inset-0 z-30 flex flex-col bg-[#0a0806] p-6 md:p-12 font-terminal text-lg md:text-2xl text-[#ffb000] cursor-text"
      onClick={() => inputRef.current?.focus()}
    >
      <div
        ref={scrollRef}
        className="dos-scroll flex-1"
      >
        <div
          role="log"
          className="dos-log"
        >
          {lines.map((line, lineIndex) => (
            <p
              key={lineIndex}
              className="dos-line"
            >
              {line}
            </p>
          ))}
        </div>

        <div
          className="dos-prompt-row"
          data-testid="dos-prompt-row"
          data-waiting={waitingForAnswer}
        >
          <span>{dosPromptText(shellState.drive)}</span>
          <span className="dos-input-field">
            <span
              className="dos-input-mirror"
              aria-hidden="true"
            >
              {inputValue}
            </span>
            <input
              ref={inputRef}
              className="dos-input"
              type="text"
              aria-label="DOS command"
              aria-describedby={hintId}
              value={inputValue}
              maxLength={dosCommandMaxLength}
              autoComplete="off"
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              onChange={(event) => setInputValue(event.target.value)}
              onKeyDown={handleKeyDown}
            />
          </span>
          <span
            className="dos-cursor"
            aria-hidden="true"
          />
        </div>
      </div>

      <p
        id={hintId}
        className="dos-hint text-sm md:text-lg opacity-60"
      >
        <svg
          className="dos-hint-icon"
          viewBox="0 0 7 10"
          aria-hidden="true"
          data-testid="dos-hint-icon"
        >
          <path d={bulbIconPath} />
        </svg>
        <span className="sr-only">Tip: </span>
        <span>{hint}</span>
      </p>
    </div>
  );
};
