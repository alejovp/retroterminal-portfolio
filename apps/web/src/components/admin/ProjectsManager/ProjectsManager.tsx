import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { ProjectInput } from '@portfolio/shared/content-types';
import type { Project } from '@/types';
import { createProject, updateProject, deleteProject } from '@/services/admin';
import { adminLoadErrorLine, afterProjectWrite, handleAdminError } from '@/services/admin-cache';
import { projectsQuery } from '@/services/queries';
import { ApiError } from '@/services/api-error';
import { formatTags, parseTags } from '@/services/tags';
import { ErrorBox } from '@/components/admin/ErrorBox/ErrorBox';
import type { ManagerProps } from '@/components/admin/types';

export const ProjectsManager: React.FC<ManagerProps> = ({ onStatus, guard }) => {
  const queryClient = useQueryClient();
  const projectsResult = useQuery(projectsQuery);
  const projects = projectsResult.data ?? [];
  const { isError, error } = projectsResult;
  const loadError = adminLoadErrorLine({ isError, error });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<Project>>({});
  const [orderText, setOrderText] = useState('0');
  const [tagsText, setTagsText] = useState('');

  useEffect(() => {
    if (isError) {
      handleAdminError(queryClient, error);
    }
  }, [queryClient, isError, error]);

  const handleEdit = (project: Project) => {
    setEditingId(project.id);
    setEditForm(project);
    setOrderText(String(project.sortOrder));
    setTagsText(formatTags(project.tags));
  };

  const handleNew = () => {
    setEditingId('NEW');
    setOrderText('0');
    setTagsText('');
    setEditForm({
      title: '',
      description: '',
      year: new Date().getFullYear().toString(),
      tags: [],
      link: null,
      sortOrder: 0,
    });
  };

  const handleSave = async () => {
    if (!editForm.title || !editForm.description) {
      await guard(() => Promise.reject(new ApiError('INVALID_INPUT')));
      return;
    }

    const input: ProjectInput = {
      title: editForm.title,
      description: editForm.description,
      year: editForm.year ?? '',
      tags: parseTags(tagsText),
      link: editForm.link?.trim() ? editForm.link.trim() : null,
      sortOrder: Math.trunc(Number(orderText)) || 0,
    };

    const saved = await guard(() =>
      editingId === 'NEW' ? createProject(input) : updateProject(editingId as string, input),
    );
    if (!saved) {
      return;
    }
    await afterProjectWrite(queryClient);
    setEditingId(null);
    onStatus('PROJECT_WRITTEN_TO_DISK');
  };

  const handleDelete = async (id: string) => {
    if (confirm('CONFIRM DELETION?')) {
      const done = await guard(async () => {
        await deleteProject(id);
        return true;
      });
      if (!done) {
        return;
      }
      await afterProjectWrite(queryClient);
      onStatus('PROJECT_ERASED');
    }
  };

  if (editingId) {
    return (
      <div className="border border-[#ffb000] p-4 bg-[#ffb000]/5">
        <h3 className="text-xl mb-4 text-[#ffb000]">
          {'>>'} {editingId === 'NEW' ? 'NEW_ENTRY' : 'EDIT_ENTRY'}
        </h3>
        <div className="grid gap-4">
          <div>
            <label
              htmlFor="project-title"
              className="block text-xs mb-1 opacity-70"
            >
              TITLE
            </label>
            <input
              id="project-title"
              className="w-full bg-black border border-[#ffb000] p-2 text-[#ffb000]"
              value={editForm.title || ''}
              onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
            />
          </div>
          <div>
            <label
              htmlFor="project-year"
              className="block text-xs mb-1 opacity-70"
            >
              YEAR
            </label>
            <input
              id="project-year"
              className="w-full bg-black border border-[#ffb000] p-2 text-[#ffb000]"
              value={editForm.year || ''}
              onChange={(e) => setEditForm({ ...editForm, year: e.target.value })}
            />
          </div>
          <div>
            <label
              htmlFor="project-order"
              className="block text-xs mb-1 opacity-70"
            >
              ORDER <span className="opacity-60">(-1000…1000)</span>
            </label>
            <input
              id="project-order"
              type="number"
              className="w-full bg-black border border-[#ffb000] p-2 text-[#ffb000]"
              step={1}
              value={orderText}
              onChange={(e) => setOrderText(e.target.value)}
            />
          </div>
          <div>
            <label
              htmlFor="project-description"
              className="block text-xs mb-1 opacity-70"
            >
              DESCRIPTION
            </label>
            <textarea
              id="project-description"
              className="w-full bg-black border border-[#ffb000] p-2 text-[#ffb000] h-24"
              value={editForm.description || ''}
              onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
            />
          </div>
          <div>
            <label
              htmlFor="project-tags"
              className="block text-xs mb-1 opacity-70"
            >
              TAGS (Comma Separated)
            </label>
            <input
              id="project-tags"
              className="w-full bg-black border border-[#ffb000] p-2 text-[#ffb000]"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
            />
          </div>
          <div>
            <label
              htmlFor="project-link"
              className="block text-xs mb-1 opacity-70"
            >
              LINK URL <span className="opacity-60">(https://…, optional)</span>
            </label>
            <input
              id="project-link"
              className="w-full bg-black border border-[#ffb000] p-2 text-[#ffb000]"
              value={editForm.link || ''}
              onChange={(e) => setEditForm({ ...editForm, link: e.target.value })}
            />
          </div>
          <div className="flex gap-2 mt-2">
            <button
              onClick={handleSave}
              className="bg-[#ffb000] text-black px-4 py-2 font-bold hover:bg-[#ffcc00]"
            >
              SAVE_CHANGES
            </button>
            <button
              onClick={() => setEditingId(null)}
              className="border border-[#ffb000] text-[#ffb000] px-4 py-2 hover:bg-[#ffb000]/20"
            >
              CANCEL
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      {loadError && (
        <div className="mb-4">
          <ErrorBox message={loadError} />
        </div>
      )}
      <button
        onClick={handleNew}
        className="mb-4 bg-[#ffb000]/20 text-[#ffb000] border border-[#ffb000] px-4 py-2 hover:bg-[#ffb000] hover:text-black transition-colors"
      >
        + INITIALIZE_NEW_PROJECT
      </button>
      <div className="space-y-2">
        {projects.map((p) => (
          <div
            key={p.id}
            className="flex justify-between items-center border border-[#ffb000]/30 p-2 hover:bg-[#ffb000]/10"
          >
            <div>
              <span className="font-bold text-[#ffb000]">{p.title}</span>
              <span className="text-xs opacity-50 ml-2">[{p.year}]</span>
            </div>
            <div className="flex gap-2 text-xs">
              <button
                onClick={() => handleEdit(p)}
                className="text-cyan-400 hover:underline"
              >
                [EDIT]
              </button>
              <button
                onClick={() => handleDelete(p.id)}
                className="text-red-400 hover:underline"
              >
                [DELETE]
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
