import { asc, desc, eq } from 'drizzle-orm';
import type { AboutData, Project, ProjectInput } from '@portfolio/shared/content-types';
import type { Db } from '../../db/client';
import { about, projects } from '../../db/schema';

export type ContentRepository = {
  listProjects(): Promise<Project[]>;
  createProject(input: ProjectInput): Promise<Project>;
  updateProject(id: string, input: ProjectInput): Promise<Project | null>;
  deleteProject(id: string): Promise<boolean>;
  getAbout(): Promise<AboutData | null>;
  saveAbout(data: AboutData): Promise<AboutData>;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const toProject = (row: typeof projects.$inferSelect): Project => ({
  id: row.id,
  title: row.title,
  description: row.description,
  tags: row.tags,
  link: row.link,
  siteLink: row.siteLink,
  year: row.year,
  sortOrder: row.sortOrder,
});

export function createContentRepository(db: Db): ContentRepository {
  return {
    async listProjects() {
      const rows = await db
        .select()
        .from(projects)
        .orderBy(asc(projects.sortOrder), desc(projects.createdAt));

      return rows.map(toProject);
    },

    async createProject(input) {
      const [row] = await db.insert(projects).values(input).returning();

      return toProject(row!);
    },

    async updateProject(id, input) {
      if (!UUID_PATTERN.test(id)) {
        return null;
      }

      const [row] = await db
        .update(projects)
        .set({ ...input, updatedAt: new Date() })
        .where(eq(projects.id, id))
        .returning();

      return row ? toProject(row) : null;
    },

    async deleteProject(id) {
      if (!UUID_PATTERN.test(id)) {
        return false;
      }

      const rows = await db
        .delete(projects)
        .where(eq(projects.id, id))
        .returning({ id: projects.id });

      return rows.length > 0;
    },

    async getAbout() {
      const [row] = await db.select().from(about).where(eq(about.id, 1));

      return row ? { bio: row.bio, skills: row.skills } : null;
    },

    async saveAbout(data) {
      const [row] = await db
        .insert(about)
        .values({ id: 1, bio: data.bio, skills: data.skills })
        .onConflictDoUpdate({
          target: about.id,
          set: { bio: data.bio, skills: data.skills, updatedAt: new Date() },
        })
        .returning();

      return { bio: row!.bio, skills: row!.skills };
    },
  };
}
