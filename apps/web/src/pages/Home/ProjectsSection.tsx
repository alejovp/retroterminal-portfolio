import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { projectsQuery } from '@/services/queries';
import { useArchiveStatus } from '@/services/use-archive-status';
import { ArchiveStatus } from '@/components/shared/ArchiveStatus/ArchiveStatus';
import { ProjectCard } from '@/components/content/ProjectCard/ProjectCard';

export const pinFromCardCount = 3;

const maxFeaturedProjects = 4;

const SectionHeading: React.FC = () => {
  return (
    <h2 className="font-terminal text-3xl md:text-6xl text-[#ffb000] mb-6 md:mb-10">
      SELECTED_WORK
    </h2>
  );
};

export const ProjectsSection: React.FC = () => {
  const query = useQuery(projectsQuery);
  const projects = query.data ?? [];
  const status = useArchiveStatus(query, query.data !== undefined && projects.length === 0);

  if (status === 'waking' || status === 'offline') {
    return (
      <section
        data-section="projects"
        data-pinned="false"
        className="home-section flex flex-col justify-center"
      >
        <SectionHeading />
        <ArchiveStatus
          status={status}
          onRetry={() => query.refetch()}
        />
      </section>
    );
  }

  const featuredProjects = projects.slice(0, maxFeaturedProjects);

  if (featuredProjects.length === 0) {
    return null;
  }

  const pinned = featuredProjects.length >= pinFromCardCount;

  return (
    <section
      data-section="projects"
      data-pinned={String(pinned)}
      className="home-section projects-section"
      style={{ '--card-count': featuredProjects.length } as React.CSSProperties}
    >
      <div className="projects-frame flex flex-col justify-center">
        <SectionHeading />
        <div className="projects-track flex gap-4 md:gap-8 pb-4">
          {featuredProjects.map((project) => (
            <div
              key={project.id}
              className="w-[80cqw] md:w-[40cqw] shrink-0"
            >
              <ProjectCard project={project} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
