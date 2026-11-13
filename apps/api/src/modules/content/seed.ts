import type { Db } from '../../db/client';
import { about, projects } from '../../db/schema';
import { SAMPLE_ABOUT, SAMPLE_PROJECTS } from './sample-data';

export async function seedContent(db: Db): Promise<'seeded' | 'skipped'> {
  return db.transaction(async (tx) => {
    const [existingProject] = await tx.select({ id: projects.id }).from(projects).limit(1);
    const [existingAbout] = await tx.select({ id: about.id }).from(about).limit(1);

    if (existingProject || existingAbout) {
      return 'skipped';
    }

    await tx.insert(projects).values(SAMPLE_PROJECTS);
    await tx.insert(about).values({ id: 1, ...SAMPLE_ABOUT });

    return 'seeded';
  });
}
