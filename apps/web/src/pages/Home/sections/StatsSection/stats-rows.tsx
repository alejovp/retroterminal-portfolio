import React from 'react';

export type StatTone = 'ok' | 'bad' | 'unknown';

export type StatRowData = {
  label: string;
  display: string;
  countTo?: number;
  countUnit?: 'whole' | 'tenths';
  suffix?: string;
  level?: number;
  tone?: StatTone;
};

export const StatValue: React.FC<{ row: StatRowData }> = ({ row }) => {
  if (row.countTo === undefined) {
    return (
      <span
        className="stats-value"
        data-tone={row.tone}
      >
        {row.display}
      </span>
    );
  }

  return (
    <span
      className="stats-value"
      data-tone={row.tone}
    >
      <span className="sr-only">{row.display}</span>
      <span
        aria-hidden="true"
        className="stats-count"
        data-count-to={row.countTo}
        data-count-unit={row.countUnit}
        data-suffix={row.suffix ?? ''}
      >
        {row.display}
      </span>
    </span>
  );
};

export const LevelBar: React.FC<{ level: number }> = ({ level }) => {
  return (
    <span
      aria-hidden="true"
      className="stats-bar"
      data-level={level}
    />
  );
};

export const StatRows: React.FC<{ rows: StatRowData[]; firstLineIndex: number }> = ({
  rows,
  firstLineIndex,
}) => {
  return (
    <dl className="stats-rows">
      {rows.map((row, rowIndex) => (
        <div
          key={row.label}
          className="stats-line stats-row"
          data-line={firstLineIndex + rowIndex}
        >
          <dt className="stats-label">{row.label}</dt>
          <dd className="stats-cell">
            <StatValue row={row} />
            {row.level !== undefined && <LevelBar level={row.level} />}
          </dd>
        </div>
      ))}
    </dl>
  );
};

export const ActivityChart: React.FC<{
  levels: number[];
  caption: string;
  lineIndex: number;
}> = ({ levels, caption, lineIndex }) => {
  return (
    <div
      className="stats-activity"
      data-line={lineIndex}
    >
      <div
        aria-hidden="true"
        className="stats-spark"
      >
        {levels.map((level, dayIndex) => (
          <span
            key={dayIndex}
            className="stats-spark-day"
            data-level={level}
          />
        ))}
      </div>
      <p className="stats-spark-caption">{caption}</p>
    </div>
  );
};

export const StatBlock: React.FC<{
  command: string;
  lineIndex: number;
  children: React.ReactNode;
}> = ({ command, lineIndex, children }) => {
  return (
    <div className="stats-block">
      <p
        className="stats-line stats-prompt font-terminal"
        data-line={lineIndex}
      >
        {`$ ${command}`}
      </p>
      {children}
    </div>
  );
};
