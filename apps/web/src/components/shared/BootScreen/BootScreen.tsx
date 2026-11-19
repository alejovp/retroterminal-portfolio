import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { healthQuery } from '@/services/queries';
import './boot-screen.css';

export interface BootScreenProps {
  onFinished: () => void;
  diskInserted?: boolean;
  lineIntervalMs?: number;
  archiveTimeoutMs?: number;
  finishDelayMs?: number;
}

const biosLines = [
  'AVP-2026 SYSTEM BIOS v1.0',
  'MEMORY TEST ........ 64K OK',
  'DISPLAY ............ AMBER CRT OK',
];

const archiveLineIndex = biosLines.length;
const bootingLine = 'BOOTING PORTFOLIO_';
const keysThatDoNotSkip = new Set(['Tab', 'Shift', 'Control', 'Alt', 'Meta']);

type ArchiveResult = 'connecting' | 'ok' | 'still-waking';

function archiveLineText(result: ArchiveResult): string {
  if (result === 'ok') {
    return 'ARCHIVE SERVICE .... OK';
  }

  if (result === 'still-waking') {
    return 'ARCHIVE SERVICE .... STILL WAKING';
  }

  return 'ARCHIVE SERVICE .... CONNECTING...';
}

export const BootScreen: React.FC<BootScreenProps> = ({
  onFinished,
  diskInserted = true,
  lineIntervalMs = 250,
  archiveTimeoutMs = 4000,
  finishDelayMs = 400,
}) => {
  const health = useQuery(healthQuery);
  const [visibleLineCount, setVisibleLineCount] = useState(1);
  const [timedOut, setTimedOut] = useState(false);
  const [bootingShown, setBootingShown] = useState(false);
  const finishedRef = useRef(false);

  let archiveResult: ArchiveResult = 'connecting';

  if (health.isSuccess) {
    archiveResult = 'ok';
  } else if (health.isError || timedOut) {
    archiveResult = 'still-waking';
  }

  const finish = useCallback(() => {
    if (finishedRef.current) {
      return;
    }

    finishedRef.current = true;
    onFinished();
  }, [onFinished]);

  useEffect(() => {
    const timer = setTimeout(() => setTimedOut(true), archiveTimeoutMs);

    return () => clearTimeout(timer);
  }, [archiveTimeoutMs]);

  useEffect(() => {
    if (visibleLineCount > archiveLineIndex) {
      return;
    }

    const timer = setTimeout(() => setVisibleLineCount((count) => count + 1), lineIntervalMs);

    return () => clearTimeout(timer);
  }, [visibleLineCount, lineIntervalMs]);

  const archiveLineVisible = visibleLineCount > archiveLineIndex;
  const [archiveShownConnecting, setArchiveShownConnecting] = useState(false);

  if (archiveLineVisible && archiveResult === 'connecting' && !archiveShownConnecting) {
    setArchiveShownConnecting(true);
  }

  useEffect(() => {
    if (!archiveLineVisible || archiveResult === 'connecting' || bootingShown) {
      return;
    }

    let delayBeforeBooting = lineIntervalMs;

    if (archiveShownConnecting) {
      delayBeforeBooting = 0;
    }

    const timer = setTimeout(() => setBootingShown(true), delayBeforeBooting);

    return () => clearTimeout(timer);
  }, [archiveLineVisible, archiveResult, archiveShownConnecting, bootingShown, lineIntervalMs]);

  useEffect(() => {
    if (!bootingShown) {
      return;
    }

    const timer = setTimeout(finish, finishDelayMs);

    return () => clearTimeout(timer);
  }, [bootingShown, finish, finishDelayMs]);

  useEffect(() => {
    const skipOnKey = (event: KeyboardEvent) => {
      if (keysThatDoNotSkip.has(event.key)) {
        return;
      }

      if (event.target instanceof Element && event.target.closest('button')) {
        return;
      }

      finish();
    };

    window.addEventListener('keydown', skipOnKey);

    return () => window.removeEventListener('keydown', skipOnKey);
  }, [finish]);

  const lines = biosLines.slice(0, visibleLineCount);

  if (archiveLineVisible) {
    lines.push(archiveLineText(archiveResult));
  }

  if (bootingShown && diskInserted) {
    lines.push(bootingLine);
  }

  return (
    <div
      role="status"
      className="boot-screen absolute inset-0 z-30 bg-[#0a0806] p-6 md:p-12 font-terminal text-lg md:text-2xl text-[#ffb000] cursor-default"
      onClick={finish}
    >
      <span className="sr-only">Starting up</span>
      <div aria-hidden="true">
        {lines.map((line, lineIndex) => (
          <p
            key={line}
            className="boot-line"
            data-last={lineIndex === lines.length - 1}
          >
            {line}
          </p>
        ))}
      </div>
    </div>
  );
};
