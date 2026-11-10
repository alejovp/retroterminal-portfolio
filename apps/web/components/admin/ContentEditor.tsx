import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Project, AboutData } from '../../types';
import type { ProjectInput } from '@portfolio/shared/content-types';
import { createProject, updateProject, deleteProject, saveAbout } from '../../services/admin';
import {
    adminLoadErrorLine,
    afterAboutSave,
    afterProjectWrite,
    canSaveAbout,
    handleAdminError,
} from '../../services/admin-cache';
import { aboutQuery, projectsQuery } from '../../services/queries';
import ErrorBox from './ErrorBox';
import { formatTags, parseTags } from './tags';
import { ApiError } from '../../services/api-error';

type Guard = <T>(action: () => Promise<T>) => Promise<T | undefined>;

const ContentEditor: React.FC = () => {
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
        <div className="font-mono text-sm pt-4">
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
                <ProjectsManager onStatus={showStatus} guard={guard} />
            ) : (
                <AboutManager onStatus={showStatus} guard={guard} />
            )}
        </div>
    );
};

interface ManagerProps {
    onStatus: (msg: string) => void;
    guard: Guard;
}

const ProjectsManager: React.FC<ManagerProps> = ({ onStatus, guard }) => {
    const queryClient = useQueryClient();
    const projectsResult = useQuery(projectsQuery);
    const projects = projectsResult.data ?? [];
    const [loadError, setLoadError] = useState('');

    useEffect(() => {
        setLoadError(adminLoadErrorLine(queryClient, projectsResult));
    }, [projectsResult.isError, projectsResult.error]);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editForm, setEditForm] = useState<Partial<Project>>({});
    const [orderText, setOrderText] = useState('0');
    const [tagsText, setTagsText] = useState('');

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
            sortOrder: 0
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
            sortOrder: Math.trunc(Number(orderText)) || 0
        };

        const saved = await guard(() =>
            editingId === 'NEW' ? createProject(input) : updateProject(editingId as string, input)
        );
        if (!saved) return;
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
            if (!done) return;
            await afterProjectWrite(queryClient);
            onStatus('PROJECT_ERASED');
        }
    };

    if (editingId) {
        return (
            <div className="border border-[#ffb000] p-4 bg-[#ffb000]/5">
                <h3 className="text-xl mb-4 text-[#ffb000]">{'>>'} {editingId === 'NEW' ? 'NEW_ENTRY' : 'EDIT_ENTRY'}</h3>
                <div className="grid gap-4">
                    <div>
                        <label className="block text-xs mb-1 opacity-70">TITLE</label>
                        <input
                            className="w-full bg-black border border-[#ffb000] p-2 text-[#ffb000]"
                            value={editForm.title || ''}
                            onChange={e => setEditForm({ ...editForm, title: e.target.value })}
                        />
                    </div>
                    <div>
                        <label className="block text-xs mb-1 opacity-70">YEAR</label>
                        <input
                            className="w-full bg-black border border-[#ffb000] p-2 text-[#ffb000]"
                            value={editForm.year || ''}
                            onChange={e => setEditForm({ ...editForm, year: e.target.value })}
                        />
                    </div>
                    <div>
                        <label className="block text-xs mb-1 opacity-70">ORDER <span className="opacity-60">(-1000…1000)</span></label>
                        <input
                            type="number"
                            className="w-full bg-black border border-[#ffb000] p-2 text-[#ffb000]"
                            step={1}
                            value={orderText}
                            onChange={e => setOrderText(e.target.value)}
                        />
                    </div>
                    <div>
                        <label className="block text-xs mb-1 opacity-70">DESCRIPTION</label>
                        <textarea
                            className="w-full bg-black border border-[#ffb000] p-2 text-[#ffb000] h-24"
                            value={editForm.description || ''}
                            onChange={e => setEditForm({ ...editForm, description: e.target.value })}
                        />
                    </div>
                    <div>
                        <label className="block text-xs mb-1 opacity-70">TAGS (Comma Separated)</label>
                        <input
                            className="w-full bg-black border border-[#ffb000] p-2 text-[#ffb000]"
                            value={tagsText}
                            onChange={e => setTagsText(e.target.value)}
                        />
                    </div>
                    <div>
                        <label className="block text-xs mb-1 opacity-70">LINK URL <span className="opacity-60">(https://…, optional)</span></label>
                        <input
                            className="w-full bg-black border border-[#ffb000] p-2 text-[#ffb000]"
                            value={editForm.link || ''}
                            onChange={e => setEditForm({ ...editForm, link: e.target.value })}
                        />
                    </div>
                    <div className="flex gap-2 mt-2">
                        <button onClick={handleSave} className="bg-[#ffb000] text-black px-4 py-2 font-bold hover:bg-[#ffcc00]">SAVE_CHANGES</button>
                        <button onClick={() => setEditingId(null)} className="border border-[#ffb000] text-[#ffb000] px-4 py-2 hover:bg-[#ffb000]/20">CANCEL</button>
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
            <button onClick={handleNew} className="mb-4 bg-[#ffb000]/20 text-[#ffb000] border border-[#ffb000] px-4 py-2 hover:bg-[#ffb000] hover:text-black transition-colors">
                + INITIALIZE_NEW_PROJECT
            </button>
            <div className="space-y-2">
                {projects.map(p => (
                    <div key={p.id} className="flex justify-between items-center border border-[#ffb000]/30 p-2 hover:bg-[#ffb000]/10">
                        <div>
                            <span className="font-bold text-[#ffb000]">{p.title}</span>
                            <span className="text-xs opacity-50 ml-2">[{p.year}]</span>
                        </div>
                        <div className="flex gap-2 text-xs">
                            <button onClick={() => handleEdit(p)} className="text-cyan-400 hover:underline">[EDIT]</button>
                            <button onClick={() => handleDelete(p.id)} className="text-red-400 hover:underline">[DELETE]</button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

const AboutManager: React.FC<ManagerProps> = ({ onStatus, guard }) => {
    const queryClient = useQueryClient();
    const aboutResult = useQuery(aboutQuery);
    const [loadError, setLoadError] = useState('');

    useEffect(() => {
        setLoadError(adminLoadErrorLine(queryClient, aboutResult));
    }, [aboutResult.isError, aboutResult.error]);
    const [rawBio, setRawBio] = useState('');
    const [rawSkills, setRawSkills] = useState('');
    const [loaded, setLoaded] = useState(false);

    useEffect(() => {
        if (loaded || aboutResult.data === undefined) return;
        setLoaded(true);
        if (!aboutResult.data) return;
        setRawBio(aboutResult.data.bio.join('\n\n'));
        setRawSkills(aboutResult.data.skills.join('\n'));
    }, [aboutResult.data, loaded]);

    const handleSave = async () => {
        const newData: AboutData = {
            bio: rawBio.split('\n\n').filter(s => s.trim()),
            skills: rawSkills.split('\n').filter(s => s.trim())
        };
        const saved = await guard(() => saveAbout(newData));
        if (!saved) return;
        await afterAboutSave(queryClient, saved);
        onStatus('BIO_CONFIG_UPDATED');
    };

    return (
        <div className="grid gap-6">
            {loadError && <ErrorBox message={loadError} />}
            <div>
                <label className="block text-[#ffb000] mb-2 font-bold">BIO_DATA (Separate paragraphs with double newlines)</label>
                <textarea
                    className="w-full h-64 bg-black border border-[#ffb000] p-4 text-[#ffb000] font-prime text-sm"
                    value={rawBio}
                    onChange={e => setRawBio(e.target.value)}
                />
            </div>
            <div>
                <label className="block text-[#ffb000] mb-2 font-bold">SKILLS_MATRIX (One per line)</label>
                <textarea
                    className="w-full h-48 bg-black border border-[#ffb000] p-4 text-[#ffb000] font-prime text-sm"
                    value={rawSkills}
                    onChange={e => setRawSkills(e.target.value)}
                />
            </div>
            <button onClick={handleSave} disabled={!canSaveAbout(aboutResult)} className="bg-[#ffb000] text-black px-8 py-3 font-terminal text-xl font-bold hover:bg-[#ffcc00] disabled:opacity-50">
                EXECUTE_UPDATE
            </button>
        </div>
    );
};

export default ContentEditor;
