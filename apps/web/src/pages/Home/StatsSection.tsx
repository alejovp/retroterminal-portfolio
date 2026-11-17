import React, { useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { ChatStats, CodeStats } from '@portfolio/shared/stats';
import { buildInfo } from '@/services/build-info';
import { statsQuery } from '@/services/queries';
import {
  activityLevels,
  formatCount,
  formatRelativeTime,
  formatSeconds,
  formatShortCount,
  secondsCountUp,
  shortCountCountUp,
  todayVsAverageLevel,
} from '@/services/stats-format';
import { scrollToPanel, useScrollMotion, usePinnedPanelIndex } from '@/services/scroll-motion';
import { useArchiveStatus } from '@/services/use-archive-status';
import { ArchiveStatus } from '@/components/shared/ArchiveStatus/ArchiveStatus';
import {
  TerminalWindow,
  type TerminalWindowPanel,
} from '@/components/shared/TerminalWindow/TerminalWindow';
import { ActivityChart, StatBlock, StatRows, type StatRowData, type StatTone } from './stats-rows';
import './stats-section.css';

const NO_VALUE = '—';
const chatStatsLineCount = 5;
const codeStatsLineCount = 4;

function chatRows(chat: ChatStats, now: number): StatRowData[] {
  const today = chat.days[chat.days.length - 1];
  const averageThinking =
    chat.averageThinkingMs === null ? null : secondsCountUp(chat.averageThinkingMs);
  const tokensServed = shortCountCountUp(chat.tokensServed);

  const thinkingValues: number[] = [];

  for (const day of chat.days) {
    if (day.averageThinkingMs !== null) {
      thinkingValues.push(day.averageThinkingMs);
    }
  }

  let thinkingLevel = 0;

  if (today?.averageThinkingMs !== null && today?.averageThinkingMs !== undefined) {
    thinkingLevel = todayVsAverageLevel(today.averageThinkingMs, thinkingValues);
  }

  return [
    {
      label: 'questions answered',
      display: formatCount(chat.questionsAnswered),
      countTo: chat.questionsAnswered,
      level: todayVsAverageLevel(
        today?.questions ?? 0,
        chat.days.map((day) => day.questions),
      ),
    },
    {
      label: 'avg thinking',
      display: averageThinking?.display ?? formatSeconds(null),
      countTo: averageThinking?.countTo,
      countUnit: averageThinking?.unit,
      suffix: averageThinking?.suffix,
      level: thinkingLevel,
    },
    {
      label: 'tokens served',
      display: tokensServed?.display ?? formatShortCount(chat.tokensServed),
      countTo: tokensServed?.countTo,
      countUnit: tokensServed?.unit,
      suffix: tokensServed?.suffix,
      level: todayVsAverageLevel(
        today?.outputTokens ?? 0,
        chat.days.map((day) => day.outputTokens),
      ),
    },
    {
      label: 'last question',
      display: formatRelativeTime(chat.lastQuestionAt, now),
    },
  ];
}

function ciRow(code: CodeStats | null): StatRowData {
  if (code === null || code.ciStatus === 'unknown') {
    return { label: 'CI main', display: '● UNKNOWN', tone: 'unknown' };
  }

  if (code.ciStatus === 'passing') {
    return { label: 'CI main', display: '● PASSING', tone: 'ok' };
  }

  return { label: 'CI main', display: '● FAILING', tone: 'bad' };
}

function codeRows(code: CodeStats | null, now: number): StatRowData[] {
  if (code === null) {
    return [
      { label: 'commits', display: NO_VALUE },
      { label: 'last commit', display: NO_VALUE },
      ciRow(code),
    ];
  }

  return [
    { label: 'commits', display: formatCount(code.commits), countTo: code.commits },
    { label: 'last commit', display: formatRelativeTime(code.lastCommitAt, now) },
    ciRow(code),
  ];
}

function testsRow(testCount: number, code: CodeStats | null): StatRowData {
  const status = code?.ciStatus ?? 'unknown';
  let tone: StatTone | undefined;
  let mark = '';

  if (status === 'passing') {
    tone = 'ok';
    mark = ' ✓';
  }

  if (status === 'failing') {
    tone = 'bad';
    mark = ' ✗';
  }

  return {
    label: 'tests',
    display: `${testCount}${mark}`,
    countTo: testCount,
    suffix: mark,
    tone,
  };
}

function buildRows(code: CodeStats | null): StatRowData[] {
  const rows: StatRowData[] = [{ label: 'commit', display: buildInfo.commit }];

  if (buildInfo.builtOn !== null) {
    rows.push({ label: 'built', display: buildInfo.builtOn });
  }

  if (buildInfo.testCount !== null) {
    rows.push(testsRow(buildInfo.testCount, code));
  }

  return rows;
}

const ChatCardContent: React.FC<{
  chat: ChatStats | undefined;
  archiveStatus: React.ReactNode;
  now: number;
}> = ({ chat, archiveStatus, now }) => {
  if (chat === undefined) {
    return (
      <div className="stats-card-blocks">
        <StatBlock
          command="chat --stats"
          lineIndex={0}
        >
          {archiveStatus}
        </StatBlock>
        <StatBlock
          command="chat --activity 14d"
          lineIndex={chatStatsLineCount}
        >
          {archiveStatus}
        </StatBlock>
      </div>
    );
  }

  const levels = activityLevels(chat.days);
  const hasActivity = levels.some((level) => level > 0);
  let caption = 'no questions yet';

  if (hasActivity) {
    caption = 'questions / day · last 14 days';
  }

  return (
    <div className="stats-card-blocks">
      <StatBlock
        command="chat --stats"
        lineIndex={0}
      >
        <StatRows
          rows={chatRows(chat, now)}
          firstLineIndex={1}
        />
      </StatBlock>
      <StatBlock
        command="chat --activity 14d"
        lineIndex={chatStatsLineCount}
      >
        <ActivityChart
          levels={levels}
          caption={caption}
          lineIndex={chatStatsLineCount + 1}
        />
      </StatBlock>
    </div>
  );
};

const CodeCardContent: React.FC<{
  loaded: boolean;
  code: CodeStats | null;
  archiveStatus: React.ReactNode;
  now: number;
}> = ({ loaded, code, archiveStatus, now }) => {
  let codeBlock = archiveStatus;

  if (loaded) {
    codeBlock = (
      <StatRows
        rows={codeRows(code, now)}
        firstLineIndex={1}
      />
    );
  }

  return (
    <div className="stats-card-blocks">
      <StatBlock
        command="git log --stat"
        lineIndex={0}
      >
        {codeBlock}
      </StatBlock>
      <StatBlock
        command="cat build.info"
        lineIndex={codeStatsLineCount}
      >
        <StatRows
          rows={buildRows(code)}
          firstLineIndex={codeStatsLineCount + 1}
        />
      </StatBlock>
    </div>
  );
};

const StatsWindow: React.FC<{
  panels: TerminalWindowPanel[];
  sectionRef: React.RefObject<HTMLElement | null>;
  scrollMotion: boolean;
}> = ({ panels, sectionRef, scrollMotion }) => {
  const pinnedPanelIndex = usePinnedPanelIndex(sectionRef, scrollMotion);
  const live = <span className="stats-live">▮ live</span>;

  if (!scrollMotion) {
    return (
      <TerminalWindow
        className="stats-session"
        panels={panels}
        statusRight={live}
      />
    );
  }

  return (
    <TerminalWindow
      className="stats-session"
      panels={panels}
      mode="scroll"
      activeIndex={pinnedPanelIndex}
      onSelect={(index) => scrollToPanel(sectionRef.current, index)}
      statusRight={live}
    />
  );
};

export const StatsSection: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const scrollMotion = useScrollMotion();
  const query = useQuery(statsQuery);
  const status = useArchiveStatus(query, false);
  const now = query.dataUpdatedAt;

  let archiveStatus: React.ReactNode = null;

  if (status === 'waking' || status === 'offline') {
    archiveStatus = (
      <ArchiveStatus
        status={status}
        onRetry={() => query.refetch()}
      />
    );
  }

  const panels: TerminalWindowPanel[] = [
    {
      id: 'chat',
      title: 'CHAT',
      tab: 'chat',
      content: (
        <ChatCardContent
          chat={query.data?.chat}
          archiveStatus={archiveStatus}
          now={now}
        />
      ),
    },
    {
      id: 'code-build',
      title: 'CODE · BUILD',
      tab: 'code·build',
      content: (
        <CodeCardContent
          loaded={query.data !== undefined}
          code={query.data?.code ?? null}
          archiveStatus={archiveStatus}
          now={now}
        />
      ),
    },
  ];

  return (
    <section
      ref={sectionRef}
      data-section="stats"
      data-mode={scrollMotion ? 'scroll' : 'click'}
      className="home-section stats-section"
    >
      <div className="stats-frame flex flex-col justify-center gap-3 md:gap-4">
        <h2 className="font-terminal text-3xl md:text-6xl text-[#ffb000]">SYSTEM_STATISTICS</h2>
        <StatsWindow
          panels={panels}
          sectionRef={sectionRef}
          scrollMotion={scrollMotion}
        />
      </div>
    </section>
  );
};
