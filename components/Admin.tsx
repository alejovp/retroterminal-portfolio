import React, { useState, useEffect } from 'react';
import { Project, AboutData } from '../types';
import {
    getProjects,
    saveProject,
    deleteProject,
    getAboutData,
    saveAboutData,
    loginUser,
    logoutUser,
    subscribeToAuth,
    seedDatabase,
    testConnection
} from '../services/cms';

const Admin: React.FC = () => {
    const [user, setUser] = useState<any>(null);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        // Safety timeout: If Firebase doesn't respond in 2 seconds, assume logged out
        const timeoutId = setTimeout(() => {
            if (loading) {
                console.warn("Auth check timed out - defaulting to login screen");
                setLoading(false);
            }
        }, 2000);

        const unsubscribe = subscribeToAuth((currentUser) => {
            clearTimeout(timeoutId);
            setUser(currentUser);
            setLoading(false);
        });
        return () => {
            clearTimeout(timeoutId);
            unsubscribe();
        };
    }, []);

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        try {
            await loginUser(email, password);
            // Subscription will update state
        } catch (err: any) {
            console.error("Login Error Details:", err);

            // Show the exact error to help debugging
            let displayMsg = 'UNKNOWN_ERROR';

            if (err.code === 'auth/invalid-credential') {
                displayMsg = 'INVALID_EMAIL_OR_PASSWORD';
            } else if (err.code === 'auth/user-not-found') {
                displayMsg = 'USER_NOT_FOUND_CHECK_CONSOLE';
            } else if (err.code === 'auth/wrong-password') {
                displayMsg = 'INCORRECT_PASSWORD';
            } else if (err.code === 'auth/operation-not-allowed') {
                displayMsg = 'ENABLE_EMAIL_AUTH_IN_FIREBASE_CONSOLE';
            } else if (err.code === 'auth/too-many-requests') {
                displayMsg = 'TOO_MANY_ATTEMPTS_TRY_LATER';
            } else {
                // Fallback to showing the raw message if we don't know the code
                displayMsg = `ERR: ${err.code || err.message}`;
            }

            setError(displayMsg);
        }
    };

    const handleLogout = () => {
        logoutUser();
    };

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center h-[50vh] font-['VT323']">
                <div className="text-[#ffb000] animate-pulse">
                    {'>'} ESTABLISHING_SECURE_LINK...
                </div>
                <div className="text-[#ffb000]/50 text-xs mt-2">
                    (WAITING_FOR_FIREBASE)
                </div>
            </div>
        );
    }

    if (!user) {
        return (
            <div className="flex flex-col items-center justify-center h-[50vh] font-['VT323']">
                <div className="border-2 border-red-500 p-8 bg-black/90 text-red-500 shadow-[0_0_20px_rgba(255,0,0,0.3)] min-w-[300px] max-w-md w-full">
                    <h2 className="text-3xl mb-4 animate-pulse text-center">RESTRICTED_AREA</h2>
                    <form onSubmit={handleLogin} className="flex flex-col gap-4">
                        {error && (
                            <div className="text-xs bg-red-900/50 p-2 border border-red-500 text-center font-mono break-words">
                                {error}
                            </div>
                        )}

                        <div>
                            <label className="block text-sm mb-1 opacity-70">USER_ID (EMAIL)</label>
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="w-full bg-red-900/10 border border-red-500 text-red-500 px-3 py-2 outline-hidden focus:bg-red-900/30 font-mono"
                                placeholder="admin@example.com"
                                autoFocus
                            />
                        </div>
                        <div>
                            <label className="block text-sm mb-1 opacity-70">SECURITY_KEY (PASSWORD)</label>
                            <input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full bg-red-900/10 border border-red-500 text-red-500 px-3 py-2 outline-hidden focus:bg-red-900/30 font-mono"
                                placeholder="••••••"
                            />
                        </div>
                        <button type="submit" className="bg-red-500 text-black font-bold py-2 mt-2 hover:bg-red-400 transition-colors">
                            AUTHENTICATE
                        </button>
                        <div className="text-[10px] text-red-500/50 text-center mt-2">
                            Ensure 'Email/Password' provider is enabled in Firebase Console
                        </div>
                    </form>
                </div>
            </div>
        );
    }

    return (
        <div className="relative">
            <div className="absolute top-0 right-0 -mt-2 flex items-center gap-4">
                <span className="text-xs text-[#ffb000]/50 font-mono hidden md:inline">USR: {user.email}</span>
                <button onClick={handleLogout} className="text-xs text-red-500 hover:text-red-400 border border-red-500 px-2 py-1 bg-red-900/10">
                    [TERMINATE_SESSION]
                </button>
            </div>
            <Dashboard />
        </div>
    );
};

const Dashboard: React.FC = () => {
    const [activeTab, setActiveTab] = useState<'PROJECTS' | 'ABOUT'>('PROJECTS');
    const [statusMsg, setStatusMsg] = useState('');
    const [dbStatus, setDbStatus] = useState<'CHECKING' | 'ONLINE' | 'OFFLINE'>('CHECKING');

    useEffect(() => {
        const check = async () => {
            const isConnected = await testConnection();
            setDbStatus(isConnected ? 'ONLINE' : 'OFFLINE');
        };
        check();
    }, []);

    const showStatus = (msg: string) => {
        setStatusMsg(msg);
        setTimeout(() => setStatusMsg(''), 3000);
    };

    const handleSeed = async () => {
        if (confirm("WARNING: THIS WILL OVERWRITE DATA IN FIREBASE WITH DEFAULTS. PROCEED?")) {
            await seedDatabase();
            showStatus('DATABASE_SEEDED_SUCCESSFULLY');
            setTimeout(() => window.location.reload(), 1500);
        }
    };

    return (
        <div className="font-mono text-sm pt-4">
            <div className="flex justify-between items-center mb-6 border-b border-[#ffb000] pb-2">
                <h2 className="text-2xl font-['VT323'] text-[#ffb000]">SYS.ADMIN_PANEL</h2>
                <div className={`text-xs border px-2 py-1 ${dbStatus === 'ONLINE' ? 'border-green-500 text-green-500' : 'border-red-500 text-red-500 animate-pulse'}`}>
                    SYS.NET: {dbStatus}
                </div>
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
                <button
                    onClick={handleSeed}
                    className="px-4 py-1 border border-red-500 text-red-500 hover:bg-red-500 hover:text-black ml-auto"
                >
                    ! SEED_DB
                </button>
            </div>

            {statusMsg && (
                <div className="mb-4 p-2 bg-green-500/20 text-green-400 border border-green-500">
                    {'>'} {statusMsg}
                </div>
            )}

            {activeTab === 'PROJECTS' ? <ProjectsManager onStatus={showStatus} /> : <AboutManager onStatus={showStatus} />}
        </div>
    );
}

const ProjectsManager: React.FC<{ onStatus: (msg: string) => void }> = ({ onStatus }) => {
    const [projects, setProjects] = useState<Project[]>([]);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editForm, setEditForm] = useState<Partial<Project>>({});

    useEffect(() => {
        load();
    }, []);

    const load = async () => {
        const data = await getProjects();
        setProjects(data);
    };

    const handleEdit = (project: Project) => {
        setEditingId(project.id);
        setEditForm(project);
    };

    const handleNew = () => {
        setEditingId('NEW');
        setEditForm({
            id: Date.now().toString(),
            title: '',
            description: '',
            year: new Date().getFullYear().toString(),
            tags: [],
            link: ''
        });
    };

    const handleSave = async () => {
        if (!editForm.title || !editForm.description) return;

        const projectToSave = editForm as Project;
        await saveProject(projectToSave);
        await load();
        setEditingId(null);
        onStatus('PROJECT_WRITTEN_TO_DISK');
    };

    const handleDelete = async (id: string) => {
        if (confirm('CONFIRM DELETION?')) {
            await deleteProject(id);
            await load();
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
                            value={editForm.tags?.join(', ') || ''}
                            onChange={e => setEditForm({ ...editForm, tags: e.target.value.split(',').map(s => s.trim()) })}
                        />
                    </div>
                    <div>
                        <label className="block text-xs mb-1 opacity-70">LINK URL</label>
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

const AboutManager: React.FC<{ onStatus: (msg: string) => void }> = ({ onStatus }) => {
    const [data, setData] = useState<AboutData>({ bio: [], skills: [] });
    const [rawBio, setRawBio] = useState('');
    const [rawSkills, setRawSkills] = useState('');

    useEffect(() => {
        const load = async () => {
            const d = await getAboutData();
            setData(d);
            setRawBio(d.bio.join('\n\n'));
            setRawSkills(d.skills.join('\n'));
        };
        load();
    }, []);

    const handleSave = async () => {
        const newData: AboutData = {
            bio: rawBio.split('\n\n').filter(s => s.trim()),
            skills: rawSkills.split('\n').filter(s => s.trim())
        };
        await saveAboutData(newData);
        onStatus('BIO_CONFIG_UPDATED');
    };

    return (
        <div className="grid gap-6">
            <div>
                <label className="block text-[#ffb000] mb-2 font-bold">BIO_DATA (Separate paragraphs with double newlines)</label>
                <textarea
                    className="w-full h-64 bg-black border border-[#ffb000] p-4 text-[#ffb000] font-['Courier_Prime'] text-sm"
                    value={rawBio}
                    onChange={e => setRawBio(e.target.value)}
                />
            </div>
            <div>
                <label className="block text-[#ffb000] mb-2 font-bold">SKILLS_MATRIX (One per line)</label>
                <textarea
                    className="w-full h-48 bg-black border border-[#ffb000] p-4 text-[#ffb000] font-['Courier_Prime'] text-sm"
                    value={rawSkills}
                    onChange={e => setRawSkills(e.target.value)}
                />
            </div>
            <button onClick={handleSave} className="bg-[#ffb000] text-black px-8 py-3 font-['VT323'] text-xl font-bold hover:bg-[#ffcc00]">
                EXECUTE_UPDATE
            </button>
        </div>
    );
}

export default Admin;