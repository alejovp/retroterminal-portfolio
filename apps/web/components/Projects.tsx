import React, { useEffect, useState } from 'react';
import { Project } from '../types';
import { getProjects } from '../services/content';
import { loadWithStatus, LoadStatus } from '../services/load-state';
import ArchiveStatus from './ArchiveStatus';

const Projects: React.FC = () => {
    const [projects, setProjects] = useState<Project[]>([]);
    const [status, setStatus] = useState<LoadStatus | 'done'>('loading');
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let active = true;
        let offline = false;
        setStatus('loading');
        loadWithStatus(getProjects, (s) => {
            if (s === 'offline') offline = true;
            if (active) setStatus(s);
        }).then((data) => {
            if (!active || offline) return;
            setProjects(data ?? []);
            setStatus('done');
        });
        return () => {
            active = false;
        };
    }, [attempt]);

    if (status === 'loading') {
        return <div className="h-64" />;
    }

    if (status === 'waking' || status === 'offline') {
        return <ArchiveStatus status={status} onRetry={() => setAttempt((n) => n + 1)} />;
    }

    if (projects.length === 0) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="font-terminal text-xl md:text-2xl text-[#ffb000]">
                    NO_RECORDS_FOUND.
                </div>
            </div>
        );
    }

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-8">
            {projects.map((project) => (
                <div
                    key={project.id}
                    className="group relative border border-[#ffb000] bg-[#1a1815] p-4 md:p-6 transition-all hover:-translate-y-1 md:hover:-translate-y-2 hover:shadow-[4px_4px_0px_#ffb000] md:hover:shadow-[8px_8px_0px_#ffb000]"
                >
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
                            <span key={`${index}-${tag}`} className="text-[10px] md:text-xs border border-[#ffb000]/50 px-2 py-1 bg-[#ffb000]/10">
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
            ))}
        </div>
    );
};

export default Projects;