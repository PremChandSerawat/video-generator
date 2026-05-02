import { Alert, Box, CardContent, Grid, MenuItem, Tab, Tabs as MuiTabs, TextField, Typography } from '@mui/material';
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Actions, ArtifactCard, Button, Eyebrow, GlassPanel, HeroSection, Progress, StatusChip } from '../../components/ui';
import type { ModelCatalogItem, StudioProjectDetail } from '../../lib/studioState';
import { createDefaultScriptGenerationConfig, ScriptCreationComposer } from './ScriptCreationComposer';
import type { ScriptGenerationConfig, SendProjectPromptInput } from '../../../../../../packages/protocol/src/ipcContracts';

type ProjectDashboardTab = 'script' | 'characters' | 'scenes' | 'video' | 'chat';

type ProjectDashboardViewProps = {
  loading?: boolean;
  onBack: () => void;
  onBreakIntoScenes: (projectId: string, prompt?: string, modelId?: string) => void;
  onEdit: (projectId: string) => void;
  onGenerateCharacters: (projectId: string, prompt?: string, modelId?: string) => void;
  onGenerateScript: (projectId: string, prompt: string, config?: ScriptGenerationConfig, modelId?: string) => void;
  onOpenModels: () => void;
  onRenderVideo: (input: SendProjectPromptInput) => void;
  onSendPrompt: (input: SendProjectPromptInput) => void;
  onTextModelChange: (projectId: string, modelId: string) => void;
  previewTextAvailable?: boolean;
  project?: StudioProjectDetail;
  projectError?: string;
  textModels: ModelCatalogItem[];
};

const tabs: Array<{ id: ProjectDashboardTab; label: string }> = [
  { id: 'script', label: 'Story' },
  { id: 'characters', label: 'Characters' },
  { id: 'scenes', label: 'Scenes' },
  { id: 'video', label: 'Video' },
  { id: 'chat', label: 'Prompt History' }
];

export function ProjectDashboardView({
  loading = false,
  onBack,
  onBreakIntoScenes,
  onEdit,
  onGenerateCharacters,
  onGenerateScript,
  onOpenModels,
  onRenderVideo,
  onSendPrompt,
  onTextModelChange,
  previewTextAvailable = false,
  project,
  projectError,
  textModels
}: ProjectDashboardViewProps) {
  const [activeTab, setActiveTab] = useState<ProjectDashboardTab>('script');
  const [prompt, setPrompt] = useState('');
  const latestScript = project?.scripts.at(-1);
  const selectedTextModelId = project?.settings.textModelId ?? textModels.find((model) => model.status === 'ready')?.id ?? textModels[0]?.id ?? '';
  const selectedTextModel = textModels.find((model) => model.id === selectedTextModelId);
  const selectedTextModelReady = canUseSelectedTextModel(selectedTextModel, previewTextAvailable);
  const initialScriptConfig = project ? {
    ...createDefaultScriptGenerationConfig(),
    language: project.settings.language,
    stylePreset: project.settings.stylePreset,
    ...project.settings.scriptConfig
  } : createDefaultScriptGenerationConfig();
  const finalVideoReady = project ? canPrepareFinalVideo(project) : false;
  const totalDuration = project?.scenes.reduce((total, scene) => total + scene.durationSeconds, 0) ?? 0;
  const progress = useMemo(() => {
    if (!project || project.scenes.length === 0) {
      return 0;
    }
    return Math.round((project.scenes.filter((scene) => scene.status === 'generated' || scene.approved).length / project.scenes.length) * 100);
  }, [project]);

  if (!project) {
    return (
      <GlassPanel>
        <Alert severity="info">Select or create a project to open its dashboard.</Alert>
        <Actions sx={{ mt: 2 }}>
          <Button type="button" variant="secondary" onClick={onBack}>Back to Projects</Button>
        </Actions>
      </GlassPanel>
    );
  }

  const submitPrompt = () => {
    const trimmedPrompt = prompt.trim();
    if (!trimmedPrompt) {
      return;
    }
    const target = activeTab === 'chat' ? 'general' : activeTab;
    if (target === 'video') {
      onRenderVideo({ projectId: project.id, prompt: trimmedPrompt, target, modelId: selectedTextModelId || undefined });
    } else {
      onSendPrompt({ projectId: project.id, prompt: trimmedPrompt, target, modelId: selectedTextModelId || undefined });
    }
    setPrompt('');
  };

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <HeroSection
        eyebrow="Project Dashboard"
        title={project.title}
        description={project.description || 'Create a story, characters, scenes, and final video from one local-first project workspace.'}
        actions={
          <>
          <StatusChip status={project.status}>{project.status}</StatusChip>
          <Button type="button" variant="ghost" onClick={onBack}>Projects</Button>
          <Button type="button" variant="secondary" onClick={() => onEdit(project.id)}>Edit</Button>
          </>
        }
      />

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 8 }}>
          <GlassPanel>
            <MuiTabs value={activeTab} onChange={(_event, value: ProjectDashboardTab) => setActiveTab(value)} aria-label="Project workflow tabs">
              {tabs.map((tab) => <Tab key={tab.id} label={tab.label} value={tab.id} />)}
            </MuiTabs>
            <Box sx={{ pt: 2 }}>
              {activeTab === 'script' ? (
                <Box sx={{ display: 'grid', gap: 2 }}>
                  <ScriptCreationComposer
                    initialConfig={initialScriptConfig}
                    latestScriptExists={Boolean(latestScript)}
                    loading={loading}
                    modelId={selectedTextModelId || undefined}
                    modelSelected={Boolean(selectedTextModelId)}
                    projectId={project.id}
                    projectTitle={project.title}
                    onGenerateScript={(input) => onGenerateScript(input.projectId, input.prompt, input.config, input.modelId)}
                  />
                  <WorkflowSection empty="No story yet. Configure the Story Writer above to generate a first draft." title="Story Versions">
                    {project.scripts.map((script) => (
                      <ArtifactCard key={script.id}>
                        <Typography component="strong" sx={{ fontWeight: 900 }}>{script.title}</Typography>
                        <Typography variant="caption" color="text.secondary">Version {script.version}</Typography>
                        <Typography color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }}>{formatStoryBodyForDisplay(script.body)}</Typography>
                      </ArtifactCard>
                    ))}
                  </WorkflowSection>
                </Box>
              ) : null}
              {activeTab === 'characters' ? (
                <WorkflowSection
                  actionLabel="Generate Characters"
                  disabled={loading || !selectedTextModelId}
                  empty="No characters yet. Generate cast prompts from the current story."
                  onAction={() => onGenerateCharacters(project.id, prompt || undefined, selectedTextModelId || undefined)}
                  title="Characters"
                >
                  {project.characters.map((character) => (
                    <ArtifactCard key={character.id}>
                      <Typography component="strong" sx={{ fontWeight: 900 }}>{character.name}</Typography>
                      <Typography variant="caption" color="text.secondary">{character.visualTraits.join(' · ')}</Typography>
                      <Typography color="text.secondary">{character.behavioralTraits.join(', ')}</Typography>
                    </ArtifactCard>
                  ))}
                </WorkflowSection>
              ) : null}
              {activeTab === 'scenes' ? (
                <WorkflowSection
                  actionLabel="Break Into Scenes"
                  disabled={loading || !selectedTextModelId}
                  empty="No scenes yet. Break the current story into production scenes."
                  onAction={() => onBreakIntoScenes(project.id, prompt || undefined, selectedTextModelId || undefined)}
                  title="Scenes"
                >
                  {project.scenes.map((scene) => (
                    <ArtifactCard key={scene.id}>
                      <Typography component="strong" sx={{ fontWeight: 900 }}>{scene.title}</Typography>
                      <Typography variant="caption" color="text.secondary">{scene.durationSeconds}s · {scene.status}</Typography>
                      <Typography color="text.secondary">{scene.summary}</Typography>
                    </ArtifactCard>
                  ))}
                </WorkflowSection>
              ) : null}
              {activeTab === 'video' ? (
                <WorkflowSection
                  actionLabel="Prepare Final Video"
                  disabled={loading || !selectedTextModelId || !finalVideoReady}
                  empty={project.scenes.length === 0 ? 'Create scenes first, then generate the final video record.' : 'Generate the current scenes before preparing the final video record.'}
                  onAction={() => onRenderVideo({ projectId: project.id, prompt: prompt || 'Render the final video from approved scenes.', target: 'video', modelId: selectedTextModelId || undefined })}
                  title="Final Video"
                >
                  {project.finalVideo ? (
                    <ArtifactCard>
                      <Typography component="strong" sx={{ fontWeight: 900 }}>Final preview</Typography>
                      <Typography variant="caption" color="text.secondary">{project.finalVideo.mimeType} · {project.finalVideo.durationSeconds}s</Typography>
                      <Typography color="text.secondary">Source: {formatFinalVideoSourceForDisplay(project.finalVideo.url)}</Typography>
                      {project.finalVideo.path ? <Typography color="text.secondary">Artifact path: {project.finalVideo.path}</Typography> : null}
                      <Actions>
                        <Box
                          component="a"
                          download={project.finalVideo.path?.split(/[\\/]/).at(-1) ?? getFinalVideoDownloadName(project.finalVideo.mimeType, project.finalVideo.url)}
                          href={project.finalVideo.url}
                          sx={{ color: 'primary.main', fontWeight: 900, textDecoration: 'none' }}
                        >
                          {formatFinalVideoDownloadLabel(project.finalVideo.mimeType, project.finalVideo.url)}
                        </Box>
                      </Actions>
                    </ArtifactCard>
                  ) : null}
                </WorkflowSection>
              ) : null}
              {activeTab === 'chat' ? (
                <WorkflowSection actionLabel="Save Prompt" disabled={loading || !prompt.trim() || !selectedTextModelId} empty="No prompts yet." onAction={submitPrompt} title="Prompt History">
                  {project.chatMessages.map((message) => (
                    <ArtifactCard tone={message.role === 'user' ? 'user' : message.role === 'assistant' ? 'assistant' : 'default'} key={message.id}>
                      <Typography component="strong" sx={{ fontWeight: 900 }}>{message.role}</Typography>
                      <Typography variant="caption" color="text.secondary">{message.intent ?? 'general'}</Typography>
                      <Typography color="text.secondary">{message.content}</Typography>
                    </ArtifactCard>
                  ))}
                </WorkflowSection>
              ) : null}
            </Box>
          </GlassPanel>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <GlassPanel>
            <CardContent sx={{ display: 'grid', gap: 1.75, p: 0, '&:last-child': { pb: 0 } }}>
              <Eyebrow>Workflow</Eyebrow>
              <Typography variant="h5">Project - Story - Characters - Scenes - Video</Typography>
              <Progress value={progress} label={`${project.title} workflow progress`} />
              <Grid component="dl" container spacing={1.25} sx={{ m: 0 }}>
                {[
                  ['Language', project.settings.language],
                  ['Format', `${project.settings.aspectRatio} · ${project.settings.resolution}`],
                  ['Duration', `${totalDuration}s`],
                  ['Seed', String(project.settings.seed)]
                ].map(([label, value]) => (
                  <Grid size={6} key={label} component="div" sx={{ borderRadius: 1.25, p: 1.25, bgcolor: '#31353c' }}>
                    <Typography component="dt" variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase' }}>{label}</Typography>
                    <Typography component="dd" sx={{ m: 0.5 }}>{value}</Typography>
                  </Grid>
                ))}
              </Grid>
              <TextField
                fullWidth
                label="Text model"
                select
                value={selectedTextModelId}
                onChange={(event) => onTextModelChange(project.id, event.target.value)}
                helperText={formatTextModelHelperText(selectedTextModel, previewTextAvailable)}
              >
                {textModels.map((model) => (
                  <MenuItem key={model.id} value={model.id}>
                    {model.name} · {model.status}
                  </MenuItem>
                ))}
              </TextField>
              {!selectedTextModelReady ? (
                <Alert
                  severity="warning"
                  action={<Button variant="secondary" type="button" onClick={onOpenModels}>Open Model Catalog</Button>}
                >
                  Select and install a ready text model to get real story responses. Qwen2.5 or Mistral can generate deterministic preview text until full GGUF inference is configured.
                </Alert>
              ) : null}
              {projectError ? <Alert severity="error">{projectError}</Alert> : null}
              <TextField
                fullWidth
                label="Follow-up prompt"
                minRows={5}
                multiline
                placeholder="Ask for a story rewrite, new characters, scene changes, or final video direction."
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
              />
              <Button disabled={loading || !prompt.trim() || !selectedTextModelId} type="button" variant="primary" onClick={submitPrompt}>Send Follow-up</Button>
            </CardContent>
          </GlassPanel>
        </Grid>
      </Grid>
    </Box>
  );
}

function WorkflowSection({
  actionLabel,
  children,
  disabled = false,
  empty,
  onAction,
  title
}: {
  actionLabel?: string;
  children: ReactNode;
  disabled?: boolean;
  empty: string;
  onAction?: () => void;
  title: string;
}) {
  const hasContent = Array.isArray(children) ? children.length > 0 : Boolean(children);
  return (
    <Box component="section" sx={{ display: 'grid', gap: 1.75 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1.5, alignItems: 'flex-start' }}>
        <Box>
          <Eyebrow>{title}</Eyebrow>
          <Typography variant="h5" component="h2">{title}</Typography>
        </Box>
        {actionLabel && onAction ? <Button type="button" variant="secondary" disabled={disabled} onClick={onAction}>{actionLabel}</Button> : null}
      </Box>
      <Box sx={{ display: 'grid', gap: 1.25 }}>
        {hasContent ? children : <Typography variant="caption" color="text.secondary">{empty}</Typography>}
      </Box>
    </Box>
  );
}

export function formatStoryBodyForDisplay(body: string): string {
  const lines = body.split('\n');
  const promptStart = lines.findIndex((line) => line.startsWith('Prompt: '));
  if (promptStart === -1) {
    return body;
  }
  const firstScene = lines.findIndex((line, index) => index > promptStart && /^Scene\s+\d+:/i.test(line.trim()));
  if (firstScene === -1) {
    return body;
  }
  return [...lines.slice(0, promptStart), ...lines.slice(firstScene)]
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function canPrepareFinalVideo(project: StudioProjectDetail): boolean {
  return project.scenes.length > 0 && project.scenes.every((scene) => scene.status === 'generated' || scene.approved);
}

export function canUseSelectedTextModel(model: ModelCatalogItem | undefined, previewTextAvailable: boolean): boolean {
  return Boolean(model && (model.status === 'ready' || previewTextAvailable));
}

export function formatTextModelHelperText(model: ModelCatalogItem | undefined, previewTextAvailable: boolean): string {
  if (!model) {
    return 'Install or select a text-generation model.';
  }
  if (model.status !== 'ready' && previewTextAvailable) {
    return `${model.taskLabel} · Browser preview mode is using deterministic text until this model is installed.`;
  }
  return `${model.taskLabel} · ${model.statusMessage}`;
}

export function formatFinalVideoSourceForDisplay(url: string): string {
  if (url.startsWith('data:application/json')) {
    return 'Preview manifest ready for download';
  }
  if (url.startsWith('blob:')) {
    return 'Browser video preview ready';
  }
  if (url.startsWith('local://')) {
    return 'Local render record ready';
  }
  return url;
}

function formatFinalVideoDownloadLabel(mimeType: string, url: string): string {
  return isManifestFinalVideo(mimeType, url) ? 'Download Preview Manifest' : 'Download Media';
}

function getFinalVideoDownloadName(mimeType: string, url: string): string {
  return isManifestFinalVideo(mimeType, url) ? 'final-preview.json' : 'final-preview.webm';
}

function isManifestFinalVideo(mimeType: string, url: string): boolean {
  return mimeType === 'application/json' || url.startsWith('data:application/json');
}
