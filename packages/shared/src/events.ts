export type AppEvent =
  | { type: 'job.progress'; jobId: string; sceneId?: string; stage: string; progress: number; status?: 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled'; message?: string }
  | { type: 'job.completed'; jobId: string; assetId?: string }
  | { type: 'job.failed'; jobId: string; reason: string }
  | {
      type: 'model.download.progress';
      templateId: string;
      stage: 'preparing' | 'listing' | 'downloading' | 'validating' | 'ready' | 'failed';
      progress: number;
      message: string;
      file?: string;
      downloadedFiles?: number;
      totalFiles?: number;
    }
  | { type: 'model.installed'; modelId: string };
export type EventHandler<T extends AppEvent = AppEvent> = (event: T) => void;
