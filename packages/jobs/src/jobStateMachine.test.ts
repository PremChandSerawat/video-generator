import { describe, expect, it } from 'vitest';
import { createJob, heartbeatJob, markJobRunning, recoverStaleJobs } from './jobStateMachine';

describe('durable job state machine', () => {
  it('uses leases and heartbeats to recover stale running jobs', () => {
    const job = markJobRunning(createJob('job-1', 'scene-generation'), 'worker-1', new Date('2026-01-01T00:00:00.000Z'));
    const fresh = heartbeatJob(job, new Date('2026-01-01T00:00:05.000Z'));

    const recovered = recoverStaleJobs([fresh], new Date('2026-01-01T00:01:10.000Z'), 30_000);

    expect(recovered[0].status).toBe('queued');
    expect(recovered[0].attempts).toBe(1);
    expect(recovered[0].leaseOwner).toBeUndefined();
  });
});
