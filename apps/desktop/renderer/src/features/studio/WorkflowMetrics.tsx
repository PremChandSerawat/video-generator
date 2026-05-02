import { Badge, Progress } from '../../components/ui';
import type { StudioMetrics, StudioState } from '../../lib/studioState';

type WorkflowMetricsProps = {
  metrics: StudioMetrics;
  studio: StudioState;
};

export function WorkflowMetrics({ metrics, studio }: WorkflowMetricsProps) {
  return (
    <section className="status-strip" aria-label="Project generation status">
      <div className="status-chip status-chip-progress">
        <span>Scenes</span>
        <strong>{metrics.generatedScenes}/{metrics.totalScenes}</strong>
        <Progress value={metrics.progressPercent} label="Generated scene progress" />
      </div>
      <div className="status-chip">
        <span>Model</span>
        <strong>{metrics.modelReadyLabel}</strong>
        <small>{studio.models[0]?.framework}</small>
      </div>
      <div className="status-chip">
        <span>Queue</span>
        <strong>{metrics.runningJobs} active</strong>
        <small>local jobs</small>
      </div>
      <div className="status-chip">
        <span>Output</span>
        <Badge tone={studio.finalRender ? 'success' : 'neutral'}>{studio.finalRender ? 'Ready' : 'Not rendered'}</Badge>
      </div>
    </section>
  );
}
