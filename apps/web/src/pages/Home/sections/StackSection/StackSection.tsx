import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { aboutQuery } from '@/services/queries';
import { splitIntoTwoRows } from './split-rows';
import './stack-section.css';

const SkillChips: React.FC<{ skills: string[] }> = ({ skills }) => {
  return (
    <>
      {skills.map((skill) => (
        <span
          key={skill}
          className="shrink-0 border border-[#ffb000] px-3 py-1.5 md:px-6 md:py-3 font-terminal text-lg md:text-4xl text-[#ffb000] bg-[#1a1815]/80"
        >
          {skill}
        </span>
      ))}
    </>
  );
};

const StackRow: React.FC<{ skills: string[]; direction: 'left' | 'right' }> = ({
  skills,
  direction,
}) => {
  return (
    <div
      className="stack-row flex gap-3 md:gap-6"
      data-direction={direction}
    >
      <SkillChips skills={skills} />
      <div
        className="stack-row-copy gap-3 md:gap-6"
        aria-hidden="true"
      >
        <SkillChips skills={skills} />
      </div>
    </div>
  );
};

export const StackSection: React.FC = () => {
  const query = useQuery(aboutQuery);
  const skills = query.data?.skills ?? [];

  if (skills.length === 0) {
    return null;
  }

  const [firstRow, secondRow] = splitIntoTwoRows(skills);

  return (
    <section
      data-section="stack"
      className="home-section stack-section flex flex-col justify-center gap-4 md:gap-8"
    >
      <StackRow
        skills={firstRow}
        direction="left"
      />
      <StackRow
        skills={secondRow}
        direction="right"
      />
    </section>
  );
};
