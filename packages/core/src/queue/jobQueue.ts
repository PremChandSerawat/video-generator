import type { DurableJob } from '../domain/job';
export class InMemoryJobQueue {
  private readonly jobs: DurableJob[] = [];
  enqueue(job: DurableJob): DurableJob { const existingIndex = this.jobs.findIndex((existing) => existing.id === job.id); if (existingIndex === -1) { this.jobs.push(job); return job; } this.jobs[existingIndex] = job; return job; }
  get(id: string): DurableJob | undefined { return this.jobs.find((job) => job.id === id); }
  update(id: string, update: (job: DurableJob) => DurableJob): DurableJob | undefined { const existing = this.get(id); if (!existing) return undefined; return this.enqueue(update(existing)); }
  next(): DurableJob | undefined { return this.jobs.find((job) => job.status === 'queued'); }
  list(): DurableJob[] { return [...this.jobs]; }
}
