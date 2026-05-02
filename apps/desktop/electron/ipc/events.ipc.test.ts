import { describe, expect, it } from 'vitest';
import { EventBus } from '../../../../packages/backend-host/src/eventBus';
import { registerEventForwarding, toJobProgressEvent, toModelDownloadProgressEvent } from './events.ipc';

describe('event IPC forwarding', () => {
  it('maps backend job events to renderer progress payloads', () => {
    expect(toJobProgressEvent({ type: 'job.progress', jobId: 'job-generate-scene-1', sceneId: 'scene-1', stage: 'running', progress: 0.5, status: 'running', message: 'Rendering' })).toEqual({
      jobId: 'job-generate-scene-1',
      sceneId: 'scene-1',
      stage: 'running',
      progress: 50,
      status: 'running',
      message: 'Rendering'
    });
    expect(toJobProgressEvent({ type: 'job.completed', jobId: 'job-generate-scene-1', assetId: 'asset-1' })).toMatchObject({ status: 'succeeded', progress: 100 });
    expect(toJobProgressEvent({ type: 'model.installed', modelId: 'model-1' })).toBeUndefined();
  });

  it('maps backend model download events to renderer progress payloads', () => {
    expect(toModelDownloadProgressEvent({
      type: 'model.download.progress',
      templateId: 'flux-1-schnell',
      stage: 'downloading',
      progress: 0.42,
      message: 'Downloaded 1 of 3 files',
      file: 'model_index.json',
      downloadedFiles: 1,
      totalFiles: 3
    })).toEqual({
      templateId: 'flux-1-schnell',
      stage: 'downloading',
      progress: 42,
      message: 'Downloaded 1 of 3 files',
      file: 'model_index.json',
      downloadedFiles: 1,
      totalFiles: 3
    });
    expect(toModelDownloadProgressEvent({ type: 'job.completed', jobId: 'job-1' })).toBeUndefined();
  });

  it('subscribes once and sends progress over the allowlisted channel', () => {
    const events = new EventBus();
    const sent: Array<{ channel: string; payload: unknown }> = [];
    const unsubscribe = registerEventForwarding(events, () => ({
      send: (channel, payload) => sent.push({ channel, payload })
    }));

    events.publish({ type: 'job.progress', jobId: 'job-generate-scene-1', stage: 'queued', progress: 10, status: 'queued' });
    events.publish({ type: 'model.download.progress', templateId: 'flux-1-schnell', stage: 'downloading', progress: 25, message: 'Downloading model_index.json' });
    unsubscribe();
    events.publish({ type: 'job.progress', jobId: 'job-generate-scene-1', stage: 'running', progress: 25, status: 'running' });

    expect(sent).toEqual([
      { channel: 'jobs:progress', payload: { jobId: 'job-generate-scene-1', stage: 'queued', progress: 10, status: 'queued' } },
      { channel: 'models:progress', payload: { templateId: 'flux-1-schnell', stage: 'downloading', progress: 25, message: 'Downloading model_index.json' } }
    ]);
  });
});
