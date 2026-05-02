import { Badge, Button, Card, HelpText, PanelHeader } from '../../components/ui';
import type { ModelSettings, StudioModel } from '../../lib/studioState';

type ModelManagerProps = {
  models: StudioModel[];
  selectedModelId?: string;
  modelSettings: ModelSettings;
  validationMessages: string[];
  onInstallModel: () => void;
  onModelSettingsChange: (settings: Partial<ModelSettings>) => void;
};

export function ModelManager({ models, selectedModelId, modelSettings, validationMessages, onInstallModel, onModelSettingsChange }: ModelManagerProps) {
  return (
    <Card id="models">
      <PanelHeader title="Model Manager" description="Install, validate, warm up, and switch local model plugins." />
      <div className="model-requirements" aria-label="Model requirements">
        <div>
          <span>Runtime</span>
          <strong>Python worker or Canvas demo</strong>
        </div>
        <div>
          <span>VRAM target</span>
          <strong>4 GB recommended</strong>
        </div>
        <div>
          <span>Output</span>
          <strong>Scene WebM + poster</strong>
        </div>
      </div>
      <div className="model-list">
        {models.map((model) => (
          <article className="model-card" key={model.id}>
            <div>
              <strong>{model.name}</strong>
              <p>{model.statusMessage ?? model.description}</p>
              <small>{model.runtime ? `${model.runtime} / ${model.framework}` : model.framework}</small>
              {model.installPath ? <small>{model.installPath}</small> : null}
            </div>
            <Badge tone={model.status === 'ready' ? 'success' : model.status === 'failed' ? 'danger' : 'neutral'}>
              {model.status}
            </Badge>
          </article>
        ))}
      </div>

      <div className="settings-grid" aria-label="Generation settings">
        <label>
          Resolution
          <select value={modelSettings.resolution} onChange={(event) => onModelSettingsChange({ resolution: event.target.value })}>
            <option value="1024x576">1024 x 576</option>
            <option value="1280x720">1280 x 720</option>
            <option value="1920x1080">1920 x 1080</option>
          </select>
          <HelpText>Higher resolutions increase render time and export size.</HelpText>
        </label>
        <label>
          Style
          <select value={modelSettings.stylePreset} onChange={(event) => onModelSettingsChange({ stylePreset: event.target.value })}>
            <option value="noir cinematic">Noir cinematic</option>
            <option value="documentary">Documentary</option>
            <option value="anime">Anime</option>
          </select>
          <HelpText>Applies a deterministic visual prompt modifier to each local scene render.</HelpText>
        </label>
        <label>
          Seed
          <input
            type="number"
            value={modelSettings.seed}
            onChange={(event) => onModelSettingsChange({ seed: Number(event.target.value) })}
          />
          <HelpText>Use the same seed to reproduce generated previews.</HelpText>
        </label>
        <label>
          Duration
          <input
            max={12}
            min={1}
            type="number"
            value={modelSettings.durationSeconds}
            onChange={(event) => onModelSettingsChange({ durationSeconds: Number(event.target.value) })}
          />
          <HelpText>Demo generation supports 1-12 seconds per scene.</HelpText>
        </label>
        <label>
          Hardware
          <select value={modelSettings.hardwareMode} onChange={(event) => onModelSettingsChange({ hardwareMode: event.target.value as ModelSettings['hardwareMode'] })}>
            <option value="auto">Auto</option>
            <option value="gpu">GPU</option>
            <option value="cpu">CPU</option>
          </select>
          <HelpText>Auto selects the fastest local path available in the packaged app.</HelpText>
        </label>
        <label className="settings-wide">
          Negative Prompt
          <input
            value={modelSettings.negativePrompt}
            onChange={(event) => onModelSettingsChange({ negativePrompt: event.target.value })}
          />
          <HelpText>Describe artifacts to avoid, such as blur, flicker, or unreadable text.</HelpText>
        </label>
      </div>
      {validationMessages.length > 0 ? (
        <div className="validation-panel" role="alert">
          <strong>Settings need attention</strong>
          <ul>
            {validationMessages.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </div>
      ) : (
        <HelpText>Settings validated for local demo generation.</HelpText>
      )}

      <Button variant="secondary" type="button" onClick={onInstallModel}>
        {selectedModelId ? 'Add or Re-validate Local Model' : 'Add Local Model'}
      </Button>
    </Card>
  );
}
