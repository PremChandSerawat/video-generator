import { Badge, Button, Progress } from '../../components/ui';
import type { StudioMetrics } from '../../lib/studioState';

type ProjectHeaderProps = {
  canGenerate: boolean;
  modelInstalled: boolean;
  metrics: StudioMetrics;
  onInstallModel: () => void;
  onPrimaryAction: () => void;
};

export function ProjectHeader({ canGenerate, modelInstalled, metrics, onInstallModel, onPrimaryAction }: ProjectHeaderProps) {
  return (
    <header className="studio-header">
      <div className="project-title">
        <p className="eyebrow">Project workspace</p>
        <h1>Neon Detective</h1>
      </div>
      <div className="command-status" aria-label="Current project state">
        <div className="command-chip command-chip-progress">
          <span>Scenes</span>
          <strong>{metrics.generatedScenes}/{metrics.totalScenes}</strong>
          <Progress value={metrics.progressPercent} label="Scene generation progress" />
        </div>
        <div className="command-chip command-chip-progress">
          <span>Approved</span>
          <strong>{metrics.approvedScenes}/{metrics.totalScenes}</strong>
          <Progress value={metrics.approvalPercent} label="Scene approval progress" />
        </div>
        <div className="command-chip">
          <span>Model</span>
          <strong>{metrics.modelReadyLabel}</strong>
        </div>
        <div className="command-chip">
          <span>Output</span>
          <Badge tone={metrics.workflowPhase === 'rendered' ? 'success' : 'neutral'}>
            {metrics.workflowPhase === 'rendered' ? 'Ready' : metrics.workflowPhase}
          </Badge>
        </div>
      </div>
      <div className="header-actions">
        <Button variant="secondary" type="button" onClick={onInstallModel}>
          {modelInstalled ? 'Validate Model' : 'Install Model'}
        </Button>
        <Button variant="primary" type="button" disabled={!canGenerate} onClick={onPrimaryAction}>
          {metrics.primaryActionLabel}
        </Button>
      </div>
      <p className="command-helper">{metrics.helperText}</p>
    </header>
  );
}
