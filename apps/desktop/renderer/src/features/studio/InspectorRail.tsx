import { ModelManager } from '../model-manager/ModelManager';
import { RenderMonitor } from '../render-monitor/RenderMonitor';
import type { ExportSettings, GeneratedClip, StudioJob, StudioModel, ModelSettings } from '../../lib/studioState';

type InspectorRailProps = {
  models: StudioModel[];
  selectedModelId?: string;
  modelSettings: ModelSettings;
  exportSettings: ExportSettings;
  validationMessages: string[];
  jobs: StudioJob[];
  finalRender?: GeneratedClip;
  onInstallModel: () => void;
  onOpenExport: () => void;
  onModelSettingsChange: (settings: Partial<ModelSettings>) => void;
};

export function InspectorRail({
  models,
  selectedModelId,
  modelSettings,
  exportSettings,
  validationMessages,
  jobs,
  finalRender,
  onInstallModel,
  onOpenExport,
  onModelSettingsChange
}: InspectorRailProps) {
  return (
    <div className="ops-column">
      <ModelManager
        models={models}
        selectedModelId={selectedModelId}
        modelSettings={modelSettings}
        validationMessages={validationMessages}
        onInstallModel={onInstallModel}
        onModelSettingsChange={onModelSettingsChange}
      />
      <RenderMonitor exportSettings={exportSettings} finalRender={finalRender} jobs={jobs} onOpenExport={onOpenExport} />
    </div>
  );
}
