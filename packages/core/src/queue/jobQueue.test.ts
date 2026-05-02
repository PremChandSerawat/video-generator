import { describe, expect, it } from 'vitest';
import { InMemoryJobQueue } from './jobQueue';
import type { DurableJob } from '../domain/job';

const queuedJob: DurableJob = {
  id: 'job-generate-scene-1',
  kind: 'scene-generation',
  status: 'queued',
  attempts: 0,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z'
};

describe('InMemoryJobQueue', () => {
  it('updates durable job state without duplicating deterministic job ids', () => {
    const queue = new InMemoryJobQueue();

    queue.enqueue(queuedJob);
    queue.enqueue({ ...queuedJob, status: 'running', attempts: 1, updatedAt: '2026-01-01T00:00:01.000Z' });
    const completed = queue.update(queuedJob.id, (job) => ({ ...job, status: 'succeeded', updatedAt: '2026-01-01T00:00:02.000Z' }));

    expect(queue.list()).toHaveLength(1);
    expect(completed?.status).toBe('succeeded');
    expect(queue.get(queuedJob.id)?.attempts).toBe(1);
  });
});
