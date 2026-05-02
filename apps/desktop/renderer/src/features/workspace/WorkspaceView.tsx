import { Box, Grid, Stack, Typography } from '@mui/material';
import { Button, FilterChip, GlassPanel, Progress, ShortcutHint, StatusChip, WorkflowStepper } from '../../components/ui';
import { Actions, Eyebrow, HeroSection, MetadataRow } from '../../components/ui';
import { getSceneReviewStatus } from '../../lib/studioState';
import type { ModelSettings, StudioMetrics, StudioModel, StudioScene, StudioWorkflowStep } from '../../lib/studioState';

type WorkspaceViewProps = {
  canGenerate: boolean;
  finalRenderAvailable: boolean;
  metrics: StudioMetrics;
  modelSettings: ModelSettings;
  models: StudioModel[];
  scenes: StudioScene[];
  selectedModelId?: string;
  selectedSceneId: string;
  workflowSteps: StudioWorkflowStep[];
  onApproveScene: (sceneId: string) => void;
  onFinalRender: () => void;
  onGenerateScene: (sceneId: string) => void;
  onInstallDemoModel: () => void;
  onOpenHistory: () => void;
  onOpenModels: () => void;
  onPrimaryAction: () => void;
  onSelectScene: (sceneId: string) => void;
};

export function WorkspaceView({
  canGenerate,
  finalRenderAvailable,
  metrics,
  modelSettings,
  models,
  scenes,
  selectedModelId,
  selectedSceneId,
  workflowSteps,
  onApproveScene,
  onFinalRender,
  onGenerateScene,
  onInstallDemoModel,
  onOpenHistory,
  onOpenModels,
  onPrimaryAction,
  onSelectScene
}: WorkspaceViewProps) {
  const selectedScene = scenes.find((scene) => scene.id === selectedSceneId) ?? scenes[0];
  const generatedScenes = scenes.filter((scene) => scene.status === 'generated').length;
  const approvedScenes = scenes.filter((scene) => scene.approved).length;
  const allApproved = approvedScenes === scenes.length;
  const selectedModel = models.find((model) => model.id === selectedModelId) ?? models[0];
  const modelRequired = metrics.workflowPhase === 'model_required';
  const primaryActionLabel = modelRequired ? 'Choose Model' : metrics.primaryActionLabel;
  const primaryActionDisabled = metrics.workflowPhase === 'generating' || (!modelRequired && !metrics.settingsValid);
  const runPrimaryAction = () => {
    if (modelRequired) {
      onOpenModels();
      return;
    }
    onPrimaryAction();
  };

  return (
    <Stack sx={{ gap: 2 }}>
      <HeroSection
        eyebrow="Creation Workspace"
        title={primaryActionLabel}
        description={metrics.helperText}
        actions={
          <>
          <Button variant="ghost" type="button" disabled title="Project save is not connected yet.">
            Save
          </Button>
          <Button variant="ghost" type="button" onClick={onOpenHistory}>
            History
          </Button>
          <Button variant="primary" type="button" disabled={primaryActionDisabled} onClick={runPrimaryAction} title={primaryActionDisabled ? metrics.helperText : undefined}>
            {primaryActionLabel} <ShortcutHint>P</ShortcutHint>
          </Button>
          </>
        }
      />

      <WorkflowStepper steps={workflowSteps} />

      {!canGenerate ? (
        <GlassPanel sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'minmax(260px, 1fr) minmax(320px, 1.2fr) auto' }, gap: 2, alignItems: 'center' }}>
          <Box>
            <Eyebrow>Model Setup Required</Eyebrow>
            <Typography variant="h5">Start with a local model</Typography>
            <Typography color="text.secondary">{metrics.helperText} The model catalog explains license, hardware, and required local files before you generate.</Typography>
          </Box>
          <Stack component="ol" sx={{ gap: 1, m: 0, p: 0, listStyle: 'none' }}>
            {[
              ['Choose a model source', 'Open the catalog or import a local plugin folder.'],
              ['Validate local files', 'Confirm the manifest, weights, runtime, and hardware requirements.'],
              ['Generate your scenes', 'Return here when a model is ready to create clips.']
            ].map(([title, detail], index) => (
              <Box component="li" key={title} sx={{ display: 'grid', gap: 0.35, borderRadius: 1.25, p: 1.25, bgcolor: index === 0 ? '#31353c' : '#1c2026', boxShadow: index === 0 ? 'inset 3px 0 0 #00f2ff' : undefined }}>
                <Typography component="strong" sx={{ fontWeight: 900 }}>{title}</Typography>
                <Typography variant="caption" color="text.secondary">{detail}</Typography>
              </Box>
            ))}
          </Stack>
          <Actions>
            <Button variant="secondary" type="button" onClick={onInstallDemoModel}>Use Demo Model</Button>
            <Button variant="primary" type="button" onClick={onOpenModels}>Open Model Catalog</Button>
            <Button variant="ghost" type="button" disabled title="Validation happens after selecting or importing a model.">Validate Files</Button>
          </Actions>
        </GlassPanel>
      ) : null}

      <Grid container spacing={2} sx={{ alignItems: 'flex-start' }}>
        <Grid size={{ xs: 12, lg: 3.5 }}>
        <GlassPanel>
          <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 1.5, mb: 1.75 }}>
            <Box>
              <Eyebrow>Ideation Canvas</Eyebrow>
              <Typography variant="h5">Concept Brainstorming</Typography>
            </Box>
            <Button variant="ghost" type="button" disabled title="Concept refresh is not connected yet.">Refresh</Button>
          </Stack>
          <Stack sx={{ gap: 1.25 }}>
            {['Neon Noir Cyberpunk', 'Solar Flare Minimalism', 'Ethereal Forest'].map((idea) => (
              <Box key={idea} sx={{ borderRadius: 1.25, p: 1.5, bgcolor: '#31353c' }}>
                <Typography component="strong" sx={{ fontWeight: 900 }}>{idea}</Typography>
                <Typography color="text.secondary">{idea === 'Neon Noir Cyberpunk' ? 'High contrast rain-slicked streets with anamorphic flares.' : idea === 'Solar Flare Minimalism' ? 'Bleached whites, organic textures, and dream-like light leaks.' : 'Bioluminescent flora with particles and shallow depth of field.'}</Typography>
              </Box>
            ))}
          </Stack>
          <Stack sx={{ gap: 1, my: 1.5, borderRadius: 1.25, p: 1.5, bgcolor: '#31353c' }}>
            <Typography color="text.secondary">Ensure the transition between scenes 2 and 3 feels fluid. Focus on the amber lighting shift.</Typography>
            <Typography color="text.secondary">Seed #{modelSettings.seed} is locked for deterministic local previews.</Typography>
          </Stack>
          <Stack sx={{ gap: 1.25 }}>
            {scenes.map((scene, index) => {
              const sceneStatus = getSceneReviewStatus(scene, finalRenderAvailable);
              return (
                <Box
                  component="button"
                  key={scene.id}
                  onClick={() => onSelectScene(scene.id)}
                  sx={{
                    display: 'grid',
                    gap: 0.75,
                    width: '100%',
                    border: 0,
                    borderRadius: 1.25,
                    p: 1.5,
                    color: 'text.primary',
                    bgcolor: scene.id === selectedSceneId ? '#31353c' : '#262a31',
                    boxShadow: scene.id === selectedSceneId ? 'inset 3px 0 0 #00f2ff' : undefined,
                    textAlign: 'left',
                    cursor: 'pointer'
                  }}
                  type="button"
                >
                  <Typography variant="caption" color="text.secondary">SCN {String(index + 1).padStart(2, '0')}</Typography>
                  <Typography component="strong" sx={{ fontWeight: 900 }}>{scene.title}</Typography>
                  <Typography color="text.secondary">{scene.summary}</Typography>
                  <StatusChip status={sceneStatus.status}>{sceneStatus.label}</StatusChip>
                </Box>
              );
            })}
          </Stack>
        </GlassPanel>
        </Grid>

        <Grid size={{ xs: 12, lg: 5 }}>
        <GlassPanel>
          <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 1.5, mb: 1.75 }}>
            <Box>
              <Eyebrow>Live Engine</Eyebrow>
              <Typography variant="h5">{selectedScene.title}</Typography>
            </Box>
            <StatusChip status={metrics.workflowPhase === 'generating' ? 'rendering' : metrics.workflowPhase === 'rendered' ? 'ready' : 'active'}>
              {metrics.primaryActionLabel}
            </StatusChip>
          </Stack>
          <Box sx={{ display: 'grid', placeItems: 'center', minHeight: 340, borderRadius: 1.75, background: 'linear-gradient(135deg, rgb(0 242 255 / 18%), transparent 48%), radial-gradient(circle at 50% 50%, rgb(255 185 90 / 16%), transparent 34%), #10141a' }}>
            {selectedScene.clip?.mimeType.startsWith('video/') ? (
              <video controls poster={selectedScene.clip.posterUrl} src={selectedScene.clip.url} title={`${selectedScene.title} generated clip`} />
            ) : (
              <Stack sx={{ alignItems: 'center', gap: 1.25, color: 'text.secondary' }}>
                <Typography color="primary" sx={{ fontSize: '2rem' }}>play_arrow</Typography>
                <Typography component="strong" sx={{ fontWeight: 900 }}>00:04 / 00:15</Typography>
              </Stack>
            )}
          </Box>
          <Grid container spacing={1} sx={{ my: 1.5 }}>
            {scenes.map((scene) => (
              <Grid size={4} key={scene.id}>
                <Box component="button" onClick={() => onSelectScene(scene.id)} type="button" sx={{ width: '100%', border: '1px solid', borderColor: scene.id === selectedSceneId ? '#00f2ff' : 'rgb(132 148 149 / 16%)', borderRadius: 1.1, p: 0.5, bgcolor: '#181c22', cursor: 'pointer' }}>
                  {scene.clip?.posterUrl ? <Box component="img" alt="" src={scene.clip.posterUrl} sx={{ width: '100%', aspectRatio: '16 / 9', borderRadius: 0.9, objectFit: 'cover' }} /> : <Box component="span" sx={{ display: 'grid', placeItems: 'center', width: '100%', aspectRatio: '16 / 9', borderRadius: 0.9, color: 'primary.main', bgcolor: '#31353c', fontWeight: 900 }}>{scene.title.slice(0, 2)}</Box>}
                </Box>
              </Grid>
            ))}
          </Grid>
          <Actions>
            <Button
              variant="secondary"
              type="button"
              disabled={!canGenerate || selectedScene.status === 'generating'}
              onClick={() => onGenerateScene(selectedScene.id)}
              title={!canGenerate ? 'Choose a ready local model before generating scenes.' : undefined}
            >
              {selectedScene.status === 'generated' ? 'Regenerate Scene' : 'Generate Scene'}
            </Button>
            <Button
              variant="secondary"
              type="button"
              disabled={!selectedScene.clip || selectedScene.approved}
              onClick={() => onApproveScene(selectedScene.id)}
              title={!selectedScene.clip ? 'Generate this scene before approval.' : selectedScene.approved ? 'This scene is already approved.' : undefined}
            >
              Approve Scene <ShortcutHint>Enter</ShortcutHint>
            </Button>
            <Button variant="secondary" type="button" disabled={!allApproved} onClick={onFinalRender} title={!allApproved ? 'Approve every generated scene before merge.' : undefined}>
              Merge Sequence
            </Button>
          </Actions>
        </GlassPanel>
        </Grid>

        <Grid size={{ xs: 12, lg: 3.5 }}>
        <GlassPanel sx={{ display: 'grid', gap: 2 }}>
          <Eyebrow>Control Rail</Eyebrow>
          <Box component="section">
            <Typography variant="h6">Master Settings</Typography>
            <Actions>
              <FilterChip active disabled title="Current render resolution.">{modelSettings.resolution}</FilterChip>
              <FilterChip disabled title="Current scene duration.">{modelSettings.durationSeconds}s</FilterChip>
              <FilterChip disabled title="Current hardware mode.">{modelSettings.hardwareMode.toUpperCase()}</FilterChip>
            </Actions>
          </Box>
          <Box component="section">
            <Typography variant="h6">Local Model</Typography>
            <Stack sx={{ gap: 0.75, borderRadius: 1.25, p: 1.5, bgcolor: '#31353c' }}>
              <Typography component="strong" sx={{ fontWeight: 900 }}>{selectedModel?.name ?? 'No model selected'}</Typography>
              <Typography color="text.secondary">{selectedModel?.statusMessage ?? selectedModel?.description ?? 'Add a local model plugin to generate scenes.'}</Typography>
              <Actions>
                {selectedModel?.source ? <FilterChip active disabled title="Selected model source.">{selectedModel.source === 'local-plugin' ? 'PLUGIN' : 'DEMO'}</FilterChip> : null}
                {selectedModel?.framework ? <FilterChip disabled title="Selected model framework.">{selectedModel.framework}</FilterChip> : null}
                {selectedModel?.minimumVramGb ? <FilterChip disabled title="Minimum VRAM requirement.">{selectedModel.minimumVramGb}GB VRAM</FilterChip> : null}
              </Actions>
            </Stack>
          </Box>
          <Box component="section">
            <Typography variant="h6">Audio Engine</Typography>
            {['Aria (AI Dub): Narrator Tone: Warm Cinematic', 'Midnight Pulse: Ambient Synth - 120bpm'].map((item) => {
              const [title, detail] = item.split(': ');
              return <Stack key={item} sx={{ gap: 0.35, borderRadius: 1.25, p: 1.5, mt: 1, bgcolor: '#31353c' }}><Typography component="strong" sx={{ fontWeight: 900 }}>{title}</Typography><Typography color="text.secondary">{detail}</Typography></Stack>;
            })}
          </Box>
          <Box component="section">
            <Typography variant="h6">Queue Status</Typography>
            <Stack sx={{ gap: 0.75, borderRadius: 1.25, p: 1.5, bgcolor: '#31353c' }}>
              <Typography component="strong" sx={{ fontWeight: 900 }}>Sequence_01_Main</Typography>
              <Typography color="text.secondary">{metrics.activeJob?.message ?? metrics.helperText}</Typography>
              <Progress value={metrics.progressPercent || generatedScenes * 33} label="Sequence generation progress" />
              <Typography variant="caption" color="text.secondary">{generatedScenes}/{scenes.length} generated · {approvedScenes}/{scenes.length} approved</Typography>
            </Stack>
          </Box>
        </GlassPanel>
        </Grid>
      </Grid>
    </Stack>
  );
}
