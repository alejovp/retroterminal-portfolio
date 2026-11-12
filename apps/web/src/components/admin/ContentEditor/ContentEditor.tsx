import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { handleAdminError } from '@/services/admin-cache';
import { ErrorBox } from '@/components/admin/ErrorBox/ErrorBox';
import { ProjectsManager } from '@/components/admin/ProjectsManager/ProjectsManager';
import { AboutManager } from '@/components/admin/AboutManager/AboutManager';
import type { Guard } from '@/components/admin/manager-props';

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
        <button
          onClick={() => setActiveTab('PROJECTS')}
          className={`px-4 py-1 border ${activeTab === 'PROJECTS' ? 'bg-[#ffb000] text-black' : 'text-[#ffb000]'}`}
        >
          DB.PROJECTS
        </button>
        <button
          onClick={() => setActiveTab('ABOUT')}
          className={`px-4 py-1 border ${activeTab === 'ABOUT' ? 'bg-[#ffb000] text-black' : 'text-[#ffb000]'}`}
        >
          DB.BIO
        </button>
      </div>

      {statusMsg && (
        <div className="mb-4 p-2 bg-green-500/20 text-green-400 border border-green-500">
          {'>'} {statusMsg}
        </div>
      )}

      {errorMsg && (
        <div className="mb-4">
          <ErrorBox message={errorMsg} />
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
