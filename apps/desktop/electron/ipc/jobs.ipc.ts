import type { IpcMain } from 'electron';
import { createHash } from 'node:crypto';
import type { BackendHttpClient } from '../../../../packages/backend-host/src/backendHttpClient';
import { EnqueueSceneGenerationSchema, MergeScenesSchema, RunLocalSceneGenerationSchema } from '../../../../packages/protocol/src/ipcContracts';

type JobBackend = Pick<BackendHttpClient, 'mergeScenes' | 'runLocalSceneGeneration'>;

export function registerJobIpc(ipcMain: IpcMain, jobs: JobBackend): void {
  ipcMain.handle('jobs:enqueueSceneGeneration', (_event, input) => {
    const parsed = EnqueueSceneGenerationSchema.parse(input);
    const now = new Date().toISOString();
    return {
      job: { id: createSceneJobId(parsed.projectId, parsed.sceneId, parsed.modelId), kind: 'scene-generation', status: 'queued', attempts: 0, createdAt: now, updatedAt: now },
      request: parsed
    };
  });
  ipcMain.handle('jobs:runLocalSceneGeneration', async (_event, input) => {
    const parsed = RunLocalSceneGenerationSchema.parse(input);
    return jobs.runLocalSceneGeneration(parsed);
  });
  ipcMain.handle('jobs:mergeScenes', (_event, input) => {
    const parsed = MergeScenesSchema.parse(input);
    return jobs.mergeScenes(parsed);
  });
}

function createSceneJobId(projectId: string, sceneId: string, modelId: string): string {
  return `job-generate-${sceneId}-${hashJobParts([projectId, modelId]).slice(0, 8)}`;
}

function createMergeJobId(projectId: string, timelineId: string, sceneIds: string[]): string {
  return `job-merge-${timelineId}-${hashJobParts([projectId, ...sceneIds]).slice(0, 8)}`;
}

function hashJobParts(parts: string[]): string {
  return createHash('sha256').update(parts.join('\u001f')).digest('hex');
}

