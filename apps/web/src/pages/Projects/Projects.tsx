import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { projectsQuery } from '@/services/queries';
import { useArchiveStatus } from '@/services/use-archive-status';
import { ArchiveStatus } from '@/components/shared/ArchiveStatus/ArchiveStatus';
import { ProjectCard } from '@/components/content/ProjectCard/ProjectCard';

export const Projects: React.FC = () => {
  const query = useQuery(projectsQuery);
  const projects = query.data ?? [];
  const status = useArchiveStatus(query, query.data !== undefined && projects.length === 0);

  if (status === 'waking' || status === 'offline') {
    return (
      <ArchiveStatus
        status={status}
        onRetry={() => query.refetch()}
      />
    );
  }

  if (query.isPending) {
    return <div className="h-64" />;
  }

  if (projects.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="font-terminal text-xl md:text-2xl text-[#ffb000]">NO_RECORDS_FOUND.</div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-8 pb-8">
      {projects.map((project) => (
        <ProjectCard
          key={project.id}
          project={project}
        />
      ))}
    </div>
  );
};
