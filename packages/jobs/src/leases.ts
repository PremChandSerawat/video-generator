export type WorkerLease = { jobId: string; workerId: string; expiresAt: string };
export function isLeaseExpired(lease: WorkerLease, now = new Date()): boolean { return new Date(lease.expiresAt).getTime() <= now.getTime(); }
