import type { IpcMain } from 'electron';
import type { BackendHttpClient } from '../../../../packages/backend-host/src/backendHttpClient';
import {
  CreateProjectSchema,
  ProjectIdSchema,
  StoryVideoTurnSchema,
  UpdateProjectSchema
} from '../../../../packages/protocol/src/ipcContracts';

type ProjectBackend = Pick<
  BackendHttpClient,
  | 'createProject'
  | 'deleteProject'
  | 'getProject'
  | 'listProjects'
  | 'storyVideoTurn'
  | 'updateProject'
>;

export function registerProjectIpc(ipcMain: IpcMain, projects: ProjectBackend): void {
  ipcMain.handle('projects:list', () => projects.listProjects());

  ipcMain.handle('projects:get', (_event, input) => {
    const parsed = ProjectIdSchema.parse(input);
    return projects.getProject(parsed);
  });

  ipcMain.handle('projects:create', (_event, input) => {
    const parsed = CreateProjectSchema.parse(input);
    return projects.createProject(parsed);
  });

  ipcMain.handle('projects:update', (_event, input) => {
    const parsed = UpdateProjectSchema.parse(input);
    return projects.updateProject(parsed);
  });

  ipcMain.handle('projects:delete', (_event, input) => {
    const parsed = ProjectIdSchema.parse(input);
    return projects.deleteProject(parsed);
  });

  ipcMain.handle('projects:storyVideoTurn', (_event, input) => {
    const parsed = StoryVideoTurnSchema.parse(input);
    return projects.storyVideoTurn(parsed);
  });
}
