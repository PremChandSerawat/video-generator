export type JobStatus = 'queued' | 'preparing' | 'running' | 'waiting_for_review' | 'succeeded' | 'failed' | 'cancelled';
export type JobKind = 'scene-generation' | 'scene-merge' | 'final-render' | 'model-download';
export type DurableJob = { id: string; kind: JobKind; status: JobStatus; attempts: number; leaseOwner?: string; leaseExpiresAt?: string; heartbeatAt?: string; createdAt: string; updatedAt: string };
