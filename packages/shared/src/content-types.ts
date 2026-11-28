export type Project = {
  id: string;
  title: string;
  description: string;
  tags: string[];
  link: string | null;
  siteLink: string | null;
  year: string;
  sortOrder: number;
};

export type ProjectInput = Omit<Project, 'id'>;

export type AboutData = {
  bio: string[];
  skills: string[];
};

export type SessionState = {
  authenticated: boolean;
};
