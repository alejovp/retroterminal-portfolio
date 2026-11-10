import React, { useEffect, useState } from 'react';
import { getAbout } from '../services/content';
import { loadWithStatus, LoadStatus } from '../services/load-state';
import { AboutData } from '../types';
import ArchiveStatus from './ArchiveStatus';

const About: React.FC = () => {
    const [data, setData] = useState<AboutData | null>(null);
    const [status, setStatus] = useState<LoadStatus | 'done'>('loading');
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let active = true;
        let offline = false;
        setStatus('loading');
        loadWithStatus(getAbout, (s) => {
            if (s === 'offline') offline = true;
            if (active) setStatus(s);
        }).then((result) => {
            if (!active || offline) return;
            setData(result ?? null);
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

    if (!data) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="font-terminal text-xl md:text-2xl text-[#ffb000]">
                    NO_RECORDS_FOUND.
                </div>
            </div>
        );
    }

    return (
        <div className="max-w-3xl mx-auto border border-[#ffb000] bg-[#1a1815]/90 p-4 md:p-8 shadow-2xl backdrop-blur-sm relative z-10">
            <h2 className="text-2xl md:text-4xl font-terminal mb-4 md:mb-6 border-b border-dashed border-[#ffb000] pb-2">{'>'} ABOUT_ME</h2>
            <div className="font-prime space-y-4 md:space-y-6 text-sm md:text-lg leading-relaxed">
                {data.bio.map((paragraph, idx) => (
                    <p key={idx}>{paragraph}</p>
                ))}

                <div className="mt-6 md:mt-8 p-3 md:p-4 bg-[#ffb000]/10 border border-[#ffb000]">
                    <h3 className="font-bold mb-2 text-lg md:text-xl font-terminal">SKILL_MATRIX:</h3>
                    <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs md:text-sm">
                        {data.skills.map((skill, idx) => (
                            <li key={idx} className="flex items-center">
                                <span className="mr-2 text-[#ffb000]">{'>'}</span>
                                {skill}
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </div>
    );
};

export default About;