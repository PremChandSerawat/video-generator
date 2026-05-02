import type { IpcMain } from 'electron';
import { describe, expect, it } from 'vitest';
import type { ProjectDetail } from '../../../../packages/protocol/src/ipcContracts';
import { registerProjectIpc } from './projects.ipc';

describe('project IPC handlers', () => {
  it('validates create payloads and returns persisted projects', async () => {
    const handlers = new Map<string, (event: unknown, input?: unknown) => unknown>();
    const ipcMain = {
      handle: (channel: string, handler: (event: unknown, input?: unknown) => unknown) => handlers.set(channel, handler)
    } as unknown as IpcMain;
    const savedProjects: ProjectDetail[] = [];
    const service = createFakeProjectBackend({
      createProject: async (input) => {
        const project = createProjectDetail({ title: input.title, description: input.description, settings: input.settings });
        savedProjects.push(project);
        return project;
      },
      listProjects: async () => savedProjects.map((project) => ({ id: project.id, title: project.title, description: project.description, status: project.status, createdAt: project.createdAt, updatedAt: project.updatedAt, updatedLabel: 'Updated recently', seed: String(project.settings.seed), durationLabel: '0:00', language: project.settings.language, formatLabel: '16:9 1024x576' }))
    });

    registerProjectIpc(ipcMain, service);
    const project = await handlers.get('projects:create')?.({}, { title: 'Neon Alley', description: 'Short', settings: { seed: 7 } });
    const projects = await handlers.get('projects:list')?.({});

    expect(project).toMatchObject({ title: 'Neon Alley', settings: expect.objectContaining({ seed: 7 }) });
    expect(projects).toEqual([expect.objectContaining({ title: 'Neon Alley' })]);
  });

  it('validates and forwards story-video workflow turns', async () => {
    const handlers = new Map<string, (event: unknown, input?: unknown) => unknown>();
    const ipcMain = {
      handle: (channel: string, handler: (event: unknown, input?: unknown) => unknown) => handlers.set(channel, handler)
    } as unknown as IpcMain;
    const service = createFakeProjectBackend({
      storyVideoTurn: async (input) => ({
        runId: 'graph-run-1',
        status: 'awaiting_user',
        projectId: input.projectId,
        threadId: input.threadId ?? `project:${input.projectId}:story-video`,
        currentStage: 'script',
        furthestStageReached: 'script',
        allowedActions: ['message', 'advance'],
        project: createProjectDetail({ id: input.projectId, settings: { scriptConfig: input.workflowVariables?.scriptConfig } })
      })
    });

    registerProjectIpc(ipcMain, service);
    const result = await handlers.get('projects:storyVideoTurn')?.({}, {
      projectId: 'project-1',
      action: 'message',
      message: 'A detective follows a signal.',
      textModelId: 'qwen2-5-7b',
      workflowVariables: {
        scriptConfig: {
          category: 'short-film',
          genre: 'thriller',
          tone: 'suspenseful',
          audience: 'young-adults',
          durationSeconds: 60,
          sceneCount: 5,
          structure: 'three-act',
          language: 'EN-US',
          stylePreset: 'neon noir',
          format: 'vertical-social',
          constraints: 'No voiceover.'
        }
      }
    });

    expect(result).toMatchObject({
      status: 'awaiting_user',
      currentStage: 'script',
      project: expect.objectContaining({
        settings: expect.objectContaining({ scriptConfig: expect.objectContaining({ genre: 'thriller' }) })
      })
    });
    expect(handlers.has('projects:generateScript')).toBe(false);
    expect(handlers.has('projects:sendPrompt')).toBe(false);
    expect(handlers.has('projects:runStoryVideoFlow')).toBe(false);
  });
});

type FakeProjectBackend = Parameters<typeof registerProjectIpc>[1];

function createFakeProjectBackend(overrides: Partial<FakeProjectBackend> = {}): FakeProjectBackend {
  return {
    createProject: async (input) => createProjectDetail({ title: input.title, description: input.description, settings: input.settings }),
    deleteProject: async () => ({ ok: true }),
    getProject: async (input) => createProjectDetail({ id: input.projectId }),
    listProjects: async () => [],
    storyVideoTurn: async (input) => ({
      runId: 'graph-run-1',
      status: 'awaiting_user',
      projectId: input.projectId,
      threadId: `project:${input.projectId}:story-video`,
      currentStage: 'script',
      furthestStageReached: 'script',
      allowedActions: ['message'],
      project: createProjectDetail({ id: input.projectId })
    }),
    updateProject: async (input) => createProjectDetail({ id: input.projectId, title: input.title }),
    ...overrides
  };
}

type ProjectDetailOverrides = Omit<Partial<ProjectDetail>, 'settings'> & { settings?: Partial<ProjectDetail['settings']> };

function createProjectDetail(overrides: ProjectDetailOverrides = {}): ProjectDetail {
  return {
    id: overrides.id ?? 'project-1',
    title: overrides.title ?? 'Project',
    description: overrides.description ?? '',
    status: overrides.status ?? 'draft',
    createdAt: overrides.createdAt ?? '2026-01-01T00:00:00.000Z',
    updatedAt: overrides.updatedAt ?? '2026-01-01T00:00:00.000Z',
    settings: { language: 'EN-US', aspectRatio: '16:9', resolution: '1024x576', seed: 1234, stylePreset: 'cinematic', ...overrides.settings },
    scripts: overrides.scripts ?? [],
    characters: overrides.characters ?? [],
    scenes: overrides.scenes ?? [],
    chatMessages: overrides.chatMessages ?? [],
    promptRuns: overrides.promptRuns ?? [],
    finalVideo: overrides.finalVideo
  };
}
