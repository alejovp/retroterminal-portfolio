import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { ProjectInput } from '@portfolio/shared/content-types';
import type { Project } from '@/types';
import { createProject, updateProject, deleteProject } from '@/services/admin';
import { adminLoadErrorLine, afterProjectWrite, handleAdminError } from '@/services/admin-cache';
import { projectsQuery } from '@/services/queries';
import { ApiError } from '@/services/api-error';
import { formatTags, parseTags } from '@/services/tags';
import { Alert } from '@/components/shared/Alert/Alert';
import { Button } from '@/components/shared/Button/Button';
import { ConfirmModal } from '@/components/shared/ConfirmModal/ConfirmModal';
import { Panel } from '@/components/shared/Panel/Panel';
import { TextArea } from '@/components/shared/TextArea/TextArea';
import { TextField } from '@/components/shared/TextField/TextField';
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
  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);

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
      siteLink: null,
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
      siteLink: editForm.siteLink?.trim() ? editForm.siteLink.trim() : null,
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

  const handleDelete = async (project: Project) => {
    setProjectToDelete(null);

    const done = await guard(async () => {
      await deleteProject(project.id);
      return true;
    });

    if (!done) {
      return;
    }

    await afterProjectWrite(queryClient);
    onStatus('PROJECT_ERASED');
  };

  if (editingId) {
    const formTitle = editingId === 'NEW' ? '>> NEW_ENTRY' : '>> EDIT_ENTRY';

    return (
      <Panel title={formTitle}>
        <div className="grid gap-4">
          <TextField
            id="project-title"
            label="TITLE"
            value={editForm.title || ''}
            onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
          />
          <TextField
            id="project-year"
            label="YEAR"
            value={editForm.year || ''}
            onChange={(e) => setEditForm({ ...editForm, year: e.target.value })}
          />
          <TextField
            id="project-order"
            label="ORDER"
            hint="-1000…1000"
            type="number"
            step={1}
            value={orderText}
            onChange={(e) => setOrderText(e.target.value)}
          />
          <TextArea
            id="project-description"
            label="DESCRIPTION"
            className="h-24"
            value={editForm.description || ''}
            onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
          />
          <TextField
            id="project-tags"
            label="TAGS"
            hint="Comma Separated"
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
          />
          <TextField
            id="project-site-link"
            label="SITE URL"
            hint="https://…, optional"
            value={editForm.siteLink || ''}
            onChange={(e) => setEditForm({ ...editForm, siteLink: e.target.value })}
          />
          <TextField
            id="project-link"
            label="SOURCE URL"
            hint="https://…, optional"
            value={editForm.link || ''}
            onChange={(e) => setEditForm({ ...editForm, link: e.target.value })}
          />
          <div className="flex gap-2 mt-2">
            <Button onClick={handleSave}>SAVE_CHANGES</Button>
            <Button
              variant="outlined"
              onClick={() => setEditingId(null)}
            >
              CANCEL
            </Button>
          </div>
        </div>
      </Panel>
    );
  }

  return (
    <div>
      {loadError && (
        <div className="mb-4">
          <Alert tone="error">{loadError}</Alert>
        </div>
      )}
      <Button
        variant="outlined"
        className="mb-4"
        onClick={handleNew}
      >
        + INITIALIZE_NEW_PROJECT
      </Button>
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
            <div className="flex gap-2">
              <Button
                variant="outlined"
                color="cyan"
                size="sm"
                onClick={() => handleEdit(p)}
              >
                [EDIT]
              </Button>
              <Button
                variant="outlined"
                color="danger"
                size="sm"
                onClick={() => setProjectToDelete(p)}
              >
                [DELETE]
              </Button>
            </div>
          </div>
        ))}
      </div>
      {projectToDelete && (
        <ConfirmModal
          title="CONFIRM_DELETION"
          message={`ERASE "${projectToDelete.title}" FROM THE ARCHIVE?`}
          confirmLabel="DELETE"
          color="danger"
          onConfirm={() => handleDelete(projectToDelete)}
          onCancel={() => setProjectToDelete(null)}
        />
      )}
    </div>
  );
};
