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
import { Alert } from '@/components/shared/Alert/Alert';
import { Button } from '@/components/shared/Button/Button';
import { TextArea } from '@/components/shared/TextArea/TextArea';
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
      {loadError && <Alert tone="error">{loadError}</Alert>}
      <TextArea
        id="about-bio"
        label="BIO_DATA"
        hint="Separate paragraphs with double newlines"
        className="h-64"
        value={rawBio}
        onChange={(e) => setRawBio(e.target.value)}
      />
      <TextArea
        id="about-skills"
        label="SKILLS_MATRIX"
        hint="One per line"
        className="h-48"
        value={rawSkills}
        onChange={(e) => setRawSkills(e.target.value)}
      />
      <Button
        size="lg"
        onClick={handleSave}
        disabled={!canSaveAbout(aboutResult)}
      >
        EXECUTE_UPDATE
      </Button>
    </div>
  );
};
