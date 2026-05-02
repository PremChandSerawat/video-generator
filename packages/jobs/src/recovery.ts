import type { DurableJob } from '../../core/src/domain/job';
import { recoverStaleJobs } from './jobStateMachine';
export function recoverJobsOnStartup(jobs: DurableJob[], now = new Date()): DurableJob[] { return recoverStaleJobs(jobs, now, 30_000); }
