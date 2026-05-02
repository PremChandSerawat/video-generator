import type { WebContents } from 'electron';
import type { EventBus } from '../../../../packages/backend-host/src/eventBus';
import type { JobProgressEvent, ModelDownloadProgressEvent } from '../../../../packages/protocol/src/ipcContracts';
import type { AppEvent } from '../../../../packages/shared/src/events';

export type WebContentsLike = Pick<WebContents, 'send'>;

export function registerEventForwarding(events: EventBus, getWebContents: () => WebContentsLike | undefined): () => void {
  return events.subscribe((event) => {
    const webContents = getWebContents();
    const jobPayload = toJobProgressEvent(event);
    if (jobPayload) {
      webContents?.send('jobs:progress', jobPayload);
    }
    const modelPayload = toModelDownloadProgressEvent(event);
    if (modelPayload) {
      webContents?.send('models:progress', modelPayload);
    }
  });
}

export function toJobProgressEvent(event: AppEvent): JobProgressEvent | undefined {
  if (event.type === 'job.progress') {
    return {
      jobId: event.jobId,
      sceneId: event.sceneId,
      stage: event.stage,
      progress: normalizeProgress(event.progress),
      status: event.status,
      message: event.message
    };
  }
  if (event.type === 'job.completed') {
    return { jobId: event.jobId, stage: 'completed', progress: 100, status: 'succeeded', message: event.assetId ? `Artifact committed: ${event.assetId}` : 'Job completed.' };
  }
  if (event.type === 'job.failed') {
    return { jobId: event.jobId, stage: 'failed', progress: 100, status: 'failed', message: event.reason };
  }
  return undefined;
}

export function toModelDownloadProgressEvent(event: AppEvent): ModelDownloadProgressEvent | undefined {
  if (event.type !== 'model.download.progress') {
    return undefined;
  }
  return {
    templateId: event.templateId,
    stage: event.stage,
    progress: normalizeProgress(event.progress),
    message: event.message,
    file: event.file,
    downloadedFiles: event.downloadedFiles,
    totalFiles: event.totalFiles
  };
}

function normalizeProgress(progress: number): number {
  const percent = progress <= 1 ? progress * 100 : progress;
  return Math.max(0, Math.min(100, Math.round(percent)));
}
