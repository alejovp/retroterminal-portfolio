import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { handleAdminError } from '@/services/admin-cache';
import { Alert } from '@/components/shared/Alert/Alert';
import { Button } from '@/components/shared/Button/Button';
import { ProjectsManager } from '@/components/admin/ProjectsManager/ProjectsManager';
import { AboutManager } from '@/components/admin/AboutManager/AboutManager';
import type { Guard } from '@/components/admin/types';

export const ContentEditor: React.FC = () => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'PROJECTS' | 'ABOUT'>('PROJECTS');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const showStatus = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 3000);
  };

  const guard: Guard = async (action) => {
    setErrorMsg('');
    try {
      return await action();
    } catch (err) {
      setErrorMsg(handleAdminError(queryClient, err));
      return undefined;
    }
  };

  return (
    <div className="font-mono text-sm pt-4 pb-8">
      <div className="flex justify-between items-center mb-6 border-b border-[#ffb000] pb-2">
        <h2 className="text-2xl font-terminal text-[#ffb000]">SYS.ADMIN_PANEL</h2>
      </div>

      <div className="flex gap-4 mb-6">
        <Button
          size="sm"
          variant={activeTab === 'PROJECTS' ? 'contained' : 'outlined'}
          onClick={() => setActiveTab('PROJECTS')}
        >
          DB.PROJECTS
        </Button>
        <Button
          size="sm"
          variant={activeTab === 'ABOUT' ? 'contained' : 'outlined'}
          onClick={() => setActiveTab('ABOUT')}
        >
          DB.BIO
        </Button>
      </div>

      {statusMsg && (
        <div className="mb-4">
          <Alert tone="success">
            {'>'} {statusMsg}
          </Alert>
        </div>
      )}

      {errorMsg && (
        <div className="mb-4">
          <Alert tone="error">{errorMsg}</Alert>
        </div>
      )}

      {activeTab === 'PROJECTS' ? (
        <ProjectsManager
          onStatus={showStatus}
          guard={guard}
        />
      ) : (
        <AboutManager
          onStatus={showStatus}
          guard={guard}
        />
      )}
    </div>
  );
};
