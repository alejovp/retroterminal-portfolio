import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { AboutData } from '@/types';
import { saveAbout } from '@/services/admin';
import {
  adminLoadErrorLine,
  afterAboutSave,
  canSaveAbout,
  handleAdminError,
} from '@/services/admin-cache';
import { aboutQuery } from '@/services/queries';
import { ErrorBox } from '@/components/admin/ErrorBox/ErrorBox';
import type { ManagerProps } from '@/components/admin/types';

export const AboutManager: React.FC<ManagerProps> = ({ onStatus, guard }) => {
  const queryClient = useQueryClient();
  const aboutResult = useQuery(aboutQuery);
  const { isError, error } = aboutResult;
  const loadError = adminLoadErrorLine({ isError, error });
  const [rawBio, setRawBio] = useState('');
  const [rawSkills, setRawSkills] = useState('');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (isError) {
      handleAdminError(queryClient, error);
    }
  }, [queryClient, isError, error]);

  if (!loaded && aboutResult.data !== undefined) {
    setLoaded(true);
    if (aboutResult.data) {
      setRawBio(aboutResult.data.bio.join('\n\n'));
      setRawSkills(aboutResult.data.skills.join('\n'));
    }
  }

  const handleSave = async () => {
    const newData: AboutData = {
      bio: rawBio.split('\n\n').filter((s) => s.trim()),
      skills: rawSkills.split('\n').filter((s) => s.trim()),
    };
    const saved = await guard(() => saveAbout(newData));
    if (!saved) {
      return;
    }
    await afterAboutSave(queryClient, saved);
    onStatus('BIO_CONFIG_UPDATED');
  };

  return (
    <div className="grid gap-6">
      {loadError && <ErrorBox message={loadError} />}
      <div>
        <label
          htmlFor="about-bio"
          className="block text-[#ffb000] mb-2 font-bold"
        >
          BIO_DATA (Separate paragraphs with double newlines)
        </label>
        <textarea
          id="about-bio"
          className="w-full h-64 bg-black border border-[#ffb000] p-4 text-[#ffb000] font-prime text-sm"
          value={rawBio}
          onChange={(e) => setRawBio(e.target.value)}
        />
      </div>
      <div>
        <label
          htmlFor="about-skills"
          className="block text-[#ffb000] mb-2 font-bold"
        >
          SKILLS_MATRIX (One per line)
        </label>
        <textarea
          id="about-skills"
          className="w-full h-48 bg-black border border-[#ffb000] p-4 text-[#ffb000] font-prime text-sm"
          value={rawSkills}
          onChange={(e) => setRawSkills(e.target.value)}
        />
      </div>
      <button
        onClick={handleSave}
        disabled={!canSaveAbout(aboutResult)}
        className="bg-[#ffb000] text-black px-8 py-3 font-terminal text-xl font-bold hover:bg-[#ffcc00] disabled:opacity-50"
      >
        EXECUTE_UPDATE
      </button>
    </div>
  );
};
