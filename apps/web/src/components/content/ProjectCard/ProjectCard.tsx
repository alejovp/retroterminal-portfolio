import React from 'react';
import type { Project } from '@/types';
import { Button } from '@/components/shared/Button/Button';
import { Tag } from '@/components/shared/Tag/Tag';

interface ProjectCardProps {
  project: Project;
}

export const ProjectCard: React.FC<ProjectCardProps> = ({ project }) => {
  return (
    <div className="@container group relative border border-[#ffb000] bg-[#1a1815] p-4 md:p-6 transition-all hover:-translate-y-1 md:hover:-translate-y-2 hover:shadow-[4px_4px_0px_#ffb000] md:hover:shadow-[8px_8px_0px_#ffb000]">
      <div className="absolute top-0 right-0 p-1 md:p-2 text-[10px] md:text-xs border-b border-l border-[#ffb000] font-mono opacity-60">
        ID: {project.year}-{project.id.slice(0, 8)}
      </div>

      <h3 className="text-xl md:text-2xl font-terminal mt-2 mb-2 md:mb-4 group-hover:underline decoration-2 underline-offset-4">
        {project.title}
      </h3>

      <p className="font-prime text-xs md:text-sm mb-4 md:mb-6 leading-relaxed opacity-90">
        {project.description}
      </p>

      <div className="flex flex-wrap gap-2 mb-4 md:mb-6">
        {project.tags.map((tag, index) => (
          <Tag key={`${index}-${tag}`}>{tag}</Tag>
        ))}
      </div>

      {(project.siteLink || project.link) && (
        <div className="flex flex-col @md:flex-row gap-2">
          {project.siteLink && (
            <Button
              href={project.siteLink}
              openInNewTab
              variant="outlined"
              fullWidth
            >
              {'>'} LAUNCH_SITE
            </Button>
          )}
          {project.link && (
            <Button
              href={project.link}
              openInNewTab
              variant="outlined"
              fullWidth
            >
              {'>'} ACCESS_SOURCE
            </Button>
          )}
        </div>
      )}
    </div>
  );
};
