import React, { useEffect, useState } from 'react';
import { Project } from '../types';
import { getProjects } from '../services/cms';

const Projects: React.FC = () => {
    const [projects, setProjects] = useState<Project[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const data = await getProjects();
                setProjects(data);
            } catch (e) {
                console.error("Failed to load projects", e);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, []);

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="font-['VT323'] text-xl md:text-2xl animate-pulse text-[#ffb000]">
                    {'>'} DOWNLOADING_DATABANKS...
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
                        ID: {project.year}-{project.id}
                    </div>

                    <h3 className="text-xl md:text-2xl font-['VT323'] mb-2 md:mb-4 group-hover:underline decoration-2 underline-offset-4">
                        {project.title}
                    </h3>

                    <p className="font-['Courier_Prime'] text-xs md:text-sm mb-4 md:mb-6 leading-relaxed opacity-90">
                        {project.description}
                    </p>

                    <div className="flex flex-wrap gap-2 mb-4 md:mb-6">
                        {project.tags.map(tag => (
                            <span key={tag} className="text-[10px] md:text-xs border border-[#ffb000]/50 px-2 py-1 bg-[#ffb000]/10">
                                {tag}
                            </span>
                        ))}
                    </div>

                    <a
                        href={project.link || '#'}
                        className="inline-block w-full text-center border border-dashed border-[#ffb000] py-2 hover:bg-[#ffb000] hover:text-[#1a1815] transition-colors font-['VT323'] text-base md:text-lg"
                    >
                        {'>'} ACCESS_SOURCE
                    </a>
                </div>
            ))}
        </div>
    );
};

export default Projects;