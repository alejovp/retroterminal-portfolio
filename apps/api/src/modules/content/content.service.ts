import type { AboutData, Project, ProjectInput } from '@portfolio/shared/content-types';
import { NotFoundError } from '../../shared/http/api-errors';
import type { ContentRepository } from './content.repository';

export type ContentService = {
  listProjects(): Promise<Project[]>;
  getAbout(): Promise<AboutData>;
  createProject(input: ProjectInput): Promise<Project>;
  updateProject(id: string, input: ProjectInput): Promise<Project>;
  deleteProject(id: string): Promise<void>;
  saveAbout(data: AboutData): Promise<AboutData>;
};

export function createContentService(repository: ContentRepository): ContentService {
  return {
    listProjects() {
      return repository.listProjects();
    },
    async getAbout() {
      const about = await repository.getAbout();
      if (!about) {
        throw new NotFoundError();
      }

      return about;
    },
    createProject(input) {
      return repository.createProject(input);
    },
    async updateProject(id, input) {
      const project = await repository.updateProject(id, input);
      if (!project) {
        throw new NotFoundError();
      }

      return project;
    },
    async deleteProject(id) {
      const deleted = await repository.deleteProject(id);
      if (!deleted) {
        throw new NotFoundError();
      }
    },
    saveAbout(data) {
      return repository.saveAbout(data);
    },
  };
}
