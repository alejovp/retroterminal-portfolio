import React, { useEffect, useState } from 'react';
import { getAboutData } from '../services/cms';
import { AboutData } from '../types';

const About: React.FC = () => {
    const [data, setData] = useState<AboutData | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const result = await getAboutData();
                setData(result);
            } catch (e) {
                console.error(e);
            } finally {
                setLoading(false);
            }
        }
        fetchData();
    }, []);

    if (loading || !data) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="font-['VT323'] text-xl md:text-2xl animate-pulse text-[#ffb000]">
                    {'>'} DECRYPTING_BIO_FILE...
                </div>
            </div>
        );
    }

    return (
        <div className="max-w-3xl mx-auto border border-[#ffb000] bg-[#1a1815]/90 p-4 md:p-8 shadow-2xl backdrop-blur-sm relative z-10">
            <h2 className="text-2xl md:text-4xl font-['VT323'] mb-4 md:mb-6 border-b border-dashed border-[#ffb000] pb-2">{'>'} ABOUT_ME</h2>
            <div className="font-['Courier_Prime'] space-y-4 md:space-y-6 text-sm md:text-lg leading-relaxed">
                {data.bio.map((paragraph, idx) => (
                    <p key={idx}>{paragraph}</p>
                ))}

                <div className="mt-6 md:mt-8 p-3 md:p-4 bg-[#ffb000]/10 border border-[#ffb000]">
                    <h3 className="font-bold mb-2 text-lg md:text-xl font-['VT323']">SKILL_MATRIX:</h3>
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