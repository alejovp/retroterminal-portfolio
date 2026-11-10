import { Project, AboutData } from '../types';
import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore, collection, getDocs, doc, setDoc, deleteDoc, getDoc } from "firebase/firestore";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged, User } from "firebase/auth";

// --- FIREBASE CONFIGURATION ---
const firebaseConfig = {
  apiKey: "AIzaSyCD7cDH1CrfQuDYiXSXqI_vuX0MZkRuxuY",
  authDomain: "retro-terminal-portafolio.firebaseapp.com",
  projectId: "retro-terminal-portafolio",
  storageBucket: "retro-terminal-portafolio.firebasestorage.app",
  messagingSenderId: "662208510625",
  appId: "1:662208510625:web:904ad5b258c0237c79cee0",
  measurementId: "G-PVQYQDL53G"
};

// Check if config is set (checking against the placeholder value)
const isConfigured = firebaseConfig.apiKey !== "YOUR_API_KEY_HERE";

// Initialize Firebase only if configured
let db: any;
let auth: any;

if (isConfigured) {
    try {
        // Prevent "Firebase App named '[DEFAULT]' already exists" error during hot reloads
        const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
        
        try {
            db = getFirestore(app);
            console.log("Firestore Initialized");
        } catch (dbError) {
            console.error("Firestore Initialization Error:", dbError);
        }

        try {
            auth = getAuth(app);
            console.log("Auth Initialized");
        } catch (authError) {
            console.error("Auth Initialization Error:", authError);
        }

        console.log("Firebase App Initialized Successfully.");
    } catch (error) {
        console.error("Firebase Core Initialization Error:", error);
    }
} else {
    console.warn("Firebase config missing. Using local fallback mode.");
}

// --- AUTH METHODS ---

export const loginUser = async (email: string, pass: string) => {
    if (!auth) throw new Error("Firebase Auth not configured or failed to initialize");
    return signInWithEmailAndPassword(auth, email, pass);
};

export const logoutUser = async () => {
    if (!auth) return;
    return signOut(auth);
};

export const subscribeToAuth = (callback: (user: User | null) => void) => {
    if (!auth) {
        // If auth is not configured, we simulate a "logged out" state immediately
        // so the UI doesn't get stuck in a loading state.
        console.warn("Auth not initialized, returning null user.");
        callback(null);
        return () => {};
    }
    
    // Return the unsubscribe function from Firebase
    return onAuthStateChanged(auth, (user) => {
        // Pass the user (or null) to the callback
        callback(user);
    }, (error) => {
        console.error("Auth State Change Error:", error);
        callback(null);
    });
};

// --- SYSTEM DIAGNOSTICS ---
export const testConnection = async (): Promise<boolean> => {
    if (!isConfigured || !db) return false;
    try {
        // Try to read the 'about' doc, just to see if we can reach the server
        await getDoc(doc(db, "content", "ping")); 
        return true;
    } catch (e) {
        console.error("Connection Test Failed:", e);
        return false;
    }
};

// --- DEFAULT / FALLBACK DATA ---
const DEFAULT_PROJECTS: Project[] = [
  {
    id: '1',
    title: 'NEURAL_NET_VISUALIZER',
    description: 'A 3D interactive tool for visualizing neural network weights using WebGL.',
    tags: ['React', 'Three.js', 'TensorFlow.js'],
    year: '2023',
    link: '#',
    sortOrder: 0
  },
  {
    id: '2',
    title: 'CRYPTO_TICKER_V1',
    description: 'Real-time cryptocurrency dashboard styled like a 1980s Bloomberg terminal.',
    tags: ['WebSocket', 'D3.js', 'Node.js'],
    year: '2022',
    link: '#',
    sortOrder: 0
  },
  {
    id: '3',
    title: 'RETRO_OS',
    description: 'A web-based operating system mimicking Windows 95 UI paradigms.',
    tags: ['CSS3', 'React', 'TypeScript'],
    year: '2024',
    link: '#',
    sortOrder: 0
  }
];

const DEFAULT_ABOUT: AboutData = {
    bio: [
        "I am a passionate developer with a knack for building immersive web experiences. My background spans across traditional software engineering and creative coding.",
        "Inspired by the golden age of computing, I strive to bring a touch of retro-futurism to modern web applications. Whether it's optimizing backend infrastructure or crafting 3D visualizations, I code with precision and style."
    ],
    skills: [
        "JavaScript / TypeScript",
        "React / Next.js",
        "Three.js / WebGL",
        "Node.js / Python",
        "Generative AI Integration",
        "UI/UX Design"
    ]
};

// --- API METHODS ---

export const seedDatabase = async (): Promise<void> => {
    if (!isConfigured || !db) {
        alert("Firebase not configured.");
        return;
    }
    
    try {
        // Upload Projects
        for (const p of DEFAULT_PROJECTS) {
            await setDoc(doc(db, "projects", p.id), p);
        }
        
        // Upload About
        await setDoc(doc(db, "content", "about"), DEFAULT_ABOUT);
        
        console.log("Database seeded successfully");
    } catch (error) {
        console.error("Error seeding database:", error);
        throw error;
    }
};

export const getProjects = async (): Promise<Project[]> => {
    if (!isConfigured || !db) {
        console.warn("Firebase not configured or failed to initialize. Serving local default data.");
        return DEFAULT_PROJECTS;
    }

    try {
        const querySnapshot = await getDocs(collection(db, "projects"));
        const projects: Project[] = [];
        querySnapshot.forEach((doc) => {
            projects.push(doc.data() as Project);
        });
        
        // If DB is empty, return defaults
        if (projects.length === 0) return DEFAULT_PROJECTS;
        
        return projects;
    } catch (error) {
        console.error("Error fetching projects from Firebase:", error);
        return DEFAULT_PROJECTS;
    }
};

export const saveProject = async (project: Project): Promise<void> => {
    if (!isConfigured || !db) {
        alert("Cannot save: Firebase credentials not configured in services/cms.ts or Firestore failed to load.");
        return;
    }
    
    try {
        await setDoc(doc(db, "projects", project.id), project);
    } catch (error) {
        console.error("Error saving project:", error);
        throw error;
    }
};

export const deleteProject = async (id: string): Promise<void> => {
    if (!isConfigured || !db) {
        alert("Cannot delete: Firebase credentials not configured or Firestore failed to load.");
        return;
    }

    try {
        await deleteDoc(doc(db, "projects", id));
    } catch (error) {
        console.error("Error deleting project:", error);
        throw error;
    }
}

export const getAboutData = async (): Promise<AboutData> => {
    if (!isConfigured || !db) {
        return DEFAULT_ABOUT;
    }

    try {
        const docRef = doc(db, "content", "about");
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
            return docSnap.data() as AboutData;
        } else {
            return DEFAULT_ABOUT;
        }
    } catch (error) {
        console.error("Error fetching about data:", error);
        return DEFAULT_ABOUT;
    }
};

export const saveAboutData = async (data: AboutData): Promise<void> => {
    if (!isConfigured || !db) {
        alert("Cannot save: Firebase credentials not configured or Firestore failed to load.");
        return;
    }

    try {
        await setDoc(doc(db, "content", "about"), data);
    } catch (error) {
        console.error("Error saving about data:", error);
        throw error;
    }
};