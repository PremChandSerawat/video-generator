import { Badge, Button, Card, EmptyState, PanelHeader, Progress, Toolbar } from '../../components/ui';
import type { ExportSettings, GeneratedClip, StudioJob } from '../../lib/studioState';

type RenderMonitorProps = {
  exportSettings: ExportSettings;
  jobs: StudioJob[];
  finalRender?: GeneratedClip;
  onOpenExport: () => void;
};

export function RenderMonitor({ exportSettings, jobs, finalRender, onOpenExport }: RenderMonitorProps) {
  const activeJob = jobs.find((job) => job.status === 'running' || job.status === 'queued');
  const completedJobs = jobs.filter((job) => job.status !== 'running' && job.status !== 'queued');

  return (
    <Card id="render">
      <PanelHeader
        title="Render Dashboard"
        description="Track active jobs, inspect recent history, and prepare the final export."
        action={
          <Button variant="primary" type="button" disabled={!finalRender} onClick={onOpenExport} title={!finalRender ? 'Merge approved scenes before exporting.' : undefined}>
            Export Settings
          </Button>
        }
      />
      {jobs.length === 0 ? <EmptyState title="Queue is empty">Install a model, then generate a scene to see active render telemetry.</EmptyState> : null}

      <div className="render-dashboard">
        <article className="active-job-card">
          <p className="eyebrow">Active job</p>
          {activeJob ? (
            <>
              <div className="job-row">
                <div>
                  <strong>{activeJob.label}</strong>
                  <small>{activeJob.stage.replaceAll('_', ' ')}</small>
                </div>
                <Badge tone="warning">{activeJob.status}</Badge>
              </div>
              <p>{activeJob.message}</p>
              <Progress value={activeJob.progress} label={`${activeJob.label} progress`} />
              <small>{activeJob.etaSeconds ? `About ${activeJob.etaSeconds}s remaining` : 'Estimating time remaining'}</small>
            </>
          ) : (
            <EmptyState title="No active job">The local queue is idle. Generate or merge scenes to see live progress.</EmptyState>
          )}
        </article>

        <article className="export-card">
          <p className="eyebrow">Export preset</p>
          <dl className="metadata-list">
            <div>
              <dt>Format</dt>
              <dd>{exportSettings.format.toUpperCase()}</dd>
            </div>
            <div>
              <dt>Quality</dt>
              <dd>{exportSettings.quality}</dd>
            </div>
            <div>
              <dt>Resolution</dt>
              <dd>{exportSettings.resolution}</dd>
            </div>
            <div>
              <dt>Est. size</dt>
              <dd>{exportSettings.estimatedSizeMb} MB</dd>
            </div>
          </dl>
        </article>
      </div>

      <div className="job-list">
        {completedJobs.map((job) => (
          <article className="job-card" key={job.id}>
            <div className="job-row">
              <div>
                <strong>{job.label}</strong>
                <small>{job.stage.replaceAll('_', ' ')}</small>
              </div>
              <Badge tone={job.status === 'succeeded' ? 'success' : job.status === 'failed' ? 'danger' : 'warning'}>
                {job.status}
              </Badge>
            </div>
            <p>{job.message}</p>
            <Progress value={job.progress} label={`${job.label} progress`} />
            <details>
              <summary>Job details</summary>
              <ul>
                {(job.logs ?? [job.message]).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </details>
            <Toolbar>
              <Button variant="ghost" type="button" disabled title="Logs are embedded in the job details for the local demo.">
                View Logs
              </Button>
              <Button variant="ghost" type="button" disabled title="Completed demo jobs cannot be cancelled.">
                Cancel
              </Button>
            </Toolbar>
          </article>
        ))}
      </div>
      {finalRender?.mimeType.startsWith('video/') ? (
        <Card className="final-render">
          <h3>Final Render Preview</h3>
          <video controls src={finalRender.url} title="Final rendered video preview" />
          <dl className="metadata-list">
            <div>
              <dt>Format</dt>
              <dd>{finalRender.mimeType}</dd>
            </div>
            <div>
              <dt>Duration</dt>
              <dd>{finalRender.durationSeconds}s</dd>
            </div>
          </dl>
          <Toolbar>
            <a className="download-link" href={finalRender.url} download="local-video-studio-preview.webm">
              Download generated video
            </a>
            <Button variant="ghost" type="button" disabled>
              Open Folder
            </Button>
          </Toolbar>
        </Card>
      ) : null}
    </Card>
  );
}
