import type { AboutData, ProjectInput } from '@portfolio/shared/content-types';

export const SAMPLE_PROJECTS: ProjectInput[] = [
  {
    title: 'NEURAL_NET_VISUALIZER',
    description: 'A 3D interactive tool for visualizing neural network weights using WebGL.',
    tags: ['React', 'Three.js', 'TensorFlow.js'],
    year: '2023',
    link: null,
    siteLink: null,
    sortOrder: 0,
  },
  {
    title: 'CRYPTO_TICKER_V1',
    description: 'Real-time cryptocurrency dashboard styled like a 1980s Bloomberg terminal.',
    tags: ['WebSocket', 'D3.js', 'Node.js'],
    year: '2022',
    link: null,
    siteLink: null,
    sortOrder: 1,
  },
  {
    title: 'RETRO_OS',
    description: 'A web-based operating system mimicking Windows 95 UI paradigms.',
    tags: ['CSS3', 'React', 'TypeScript'],
    year: '2024',
    link: null,
    siteLink: null,
    sortOrder: 2,
  },
];

export const SAMPLE_ABOUT: AboutData = {
  bio: [
    'I am a passionate developer with a knack for building immersive web experiences. My background spans across traditional software engineering and creative coding.',
    "Inspired by the golden age of computing, I strive to bring a touch of retro-futurism to modern web applications. Whether it's optimizing backend infrastructure or crafting 3D visualizations, I code with precision and style.",
  ],
  skills: [
    'JavaScript / TypeScript',
    'React / Next.js',
    'Three.js / WebGL',
    'Node.js / Python',
    'Generative AI Integration',
    'UI/UX Design',
  ],
};
