import React from 'react';
import type { Project } from '@/types';

interface ProjectCardProps {
  project: Project;
}

export const ProjectCard: React.FC<ProjectCardProps> = ({ project }) => {
  return (
    <div className="group relative border border-[#ffb000] bg-[#1a1815] p-4 md:p-6 transition-all hover:-translate-y-1 md:hover:-translate-y-2 hover:shadow-[4px_4px_0px_#ffb000] md:hover:shadow-[8px_8px_0px_#ffb000]">
      <div className="absolute top-0 right-0 p-1 md:p-2 text-[10px] md:text-xs border-b border-l border-[#ffb000] font-mono opacity-60">
        ID: {project.year}-{project.id.slice(0, 8)}
      </div>

      <h3 className="text-xl md:text-2xl font-terminal mb-2 md:mb-4 group-hover:underline decoration-2 underline-offset-4">
        {project.title}
      </h3>

      <p className="font-prime text-xs md:text-sm mb-4 md:mb-6 leading-relaxed opacity-90">
        {project.description}
      </p>

      <div className="flex flex-wrap gap-2 mb-4 md:mb-6">
        {project.tags.map((tag, index) => (
          <span
            key={`${index}-${tag}`}
            className="text-[10px] md:text-xs border border-[#ffb000]/50 px-2 py-1 bg-[#ffb000]/10"
          >
            {tag}
          </span>
        ))}
      </div>

      {project.link ? (
        <a
          href={project.link}
          className="inline-block w-full text-center border border-dashed border-[#ffb000] py-2 hover:bg-[#ffb000] hover:text-[#1a1815] transition-colors font-terminal text-base md:text-lg"
        >
          {'>'} ACCESS_SOURCE
        </a>
      ) : (
        <span className="inline-block w-full text-center border border-dashed border-[#ffb000] py-2 opacity-40 font-terminal text-base md:text-lg">
          {'>'} ACCESS_SOURCE
        </span>
      )}
    </div>
  );
};
