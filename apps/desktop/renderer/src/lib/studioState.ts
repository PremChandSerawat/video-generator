import { parseSafeResolution } from './renderSettings';
import { createModelCatalog } from './modelCatalog';
import type { JobProgressEvent, ModelDownloadProgressEvent, ProjectDetail, ProjectSummary } from '../../../../../packages/protocol/src/ipcContracts';

export type ModelStatus = 'available' | 'installing' | 'ready' | 'failed';
export type SceneStatus = 'pending' | 'generating' | 'generated' | 'failed';
export type JobStatus = 'queued' | 'running' | 'succeeded' | 'failed';
export type WorkflowPhase =
  | 'model_required'
  | 'scenes_pending'
  | 'generating'
  | 'review_required'
  | 'partially_approved'
  | 'ready_to_merge'
  | 'rendered'
  | 'failed';
export type WorkflowStepStatus = 'complete' | 'active' | 'pending' | 'blocked';
export type StudioWorkflowStep = {
  id: 'model' | 'generate' | 'review' | 'merge' | 'export';
  label: string;
  status: WorkflowStepStatus;
  detail: string;
};
export type SceneReviewStatus = {
  label: 'Draft' | 'Generating' | 'Needs Review' | 'Approved' | 'Failed' | 'Merged';
  status: 'draft' | 'rendering' | 'queued' | 'completed' | 'failed' | 'ready';
};

export type GeneratedClip = {
  id: string;
  url: string;
  mimeType: string;
  durationSeconds: number;
  posterUrl?: string;
  frameCount?: number;
  createdAt: string;
};

export type StudioModel = {
  id: string;
  name: string;
  framework: string;
  status: ModelStatus;
  description: string;
  source: 'demo' | 'local-plugin';
  version?: string;
  runtime?: string;
  installPath?: string;
  entry?: string;
  capabilities?: string[];
  resolutions?: string[];
  preferredHardware?: string[];
  minimumVramGb?: number;
  statusMessage?: string;
};

export type ModelCatalogModality = 'video' | 'image' | 'text';
export type ModelCatalogStatus = 'available' | 'needs-download' | 'downloading' | 'validating' | 'ready' | 'failed' | 'gated';
export type ModelCatalogInstallMode = 'template' | 'import-local' | 'open-page';

export type ModelCatalogItem = {
  id: string;
  name: string;
  modality: ModelCatalogModality;
  taskLabel: string;
  license: string;
  sourceUrl: string;
  runtime: string;
  framework: string;
  hardwareLabel: string;
  installMode: ModelCatalogInstallMode;
  recommended: boolean;
  templateFolder?: string;
  requiredLocalFiles?: string[];
  warnings: string[];
  status: ModelCatalogStatus;
  statusMessage: string;
  progressPercent?: number;
};

export type StudioScene = {
  id: string;
  title: string;
  summary: string;
  durationSeconds: number;
  status: SceneStatus;
  approved: boolean;
  clip?: GeneratedClip;
  error?: string;
};

export type StudioJob = {
  id: string;
  sceneId?: string;
  label: string;
  stage: string;
  status: JobStatus;
  progress: number;
  message: string;
  etaSeconds?: number;
  logs?: string[];
};

export type ModelSettings = {
  resolution: string;
  durationSeconds: number;
  stylePreset: string;
  seed: number;
  negativePrompt: string;
  hardwareMode: 'auto' | 'cpu' | 'gpu';
};

export type ExportSettings = {
  format: 'webm' | 'mp4';
  quality: 'draft' | 'standard' | 'high';
  resolution: string;
  destinationLabel: string;
  estimatedSizeMb: number;
};

export type SettingsValidation = {
  valid: boolean;
  messages: string[];
};

export type StudioView = 'workspace' | 'models' | 'projects' | 'project-dashboard' | 'gallery' | 'job-detail' | 'queue' | 'share';
export type ProductionStatus = 'draft' | 'rendering' | 'completed' | 'failed' | 'queued';
export type StudioProjectSummary = ProjectSummary;
export type StudioProjectDetail = ProjectDetail;

export type RenderGalleryItem = {
  id: string;
  title: string;
  status: ProductionStatus | 'in-progress';
  durationLabel: string;
  resolutionLabel: string;
  languageLabel: string;
  progress?: number;
};

export type BatchQueueJob = {
  id: string;
  name: string;
  priority: 'HIGH' | 'MED' | 'LOW';
  durationLabel: string;
  stage: string;
  formats: string[];
  etaLabel: string;
  status: 'rendering' | 'completed' | 'failed' | 'queued';
  progress: number;
};

export type PipelineStep = {
  id: string;
  label: string;
  status: 'complete' | 'active' | 'pending';
};

export type JobDetail = {
  id: string;
  title: string;
  statusLabel: string;
  timecode: string;
  durationLabel: string;
  pipeline: PipelineStep[];
  technicalManifest: Record<string, string>;
  sceneAnalysis: Array<{ id: string; timeRange: string; title: string; summary: string }>;
  stats: Array<{ label: string; value: string }>;
  systemLog: string;
};

export type VersionHistoryEntry = {
  id: string;
  label: string;
  timestamp: string;
  changes: Array<{ label: string; previous: string; current: string }>;
};

export type ShareSettings = {
  finalMasterLabel: string;
  durationLabel: string;
  bitrateLabel: string;
  codecLabel: string;
  permissions: 'restricted' | 'public' | 'password';
  linkExpiration: 'never' | '24h' | '7d';
  channelPresets: Array<{ id: string; label: string; detail: string; selected: boolean }>;
  activityLog: Array<{ id: string; label: string; detail: string }>;
};

export type StudioState = {
  activeView: StudioView;
  script: string;
  models: StudioModel[];
  modelCatalog: ModelCatalogItem[];
  selectedCatalogModelId?: string;
  selectedModelId?: string;
  selectedSceneId: string;
  modelSettings: ModelSettings;
  exportSettings: ExportSettings;
  scenes: StudioScene[];
  jobs: StudioJob[];
  projects: StudioProjectSummary[];
  projectError?: string;
  projectLoading: boolean;
  selectedProject?: StudioProjectDetail;
  selectedProjectId?: string;
  renders: RenderGalleryItem[];
  queueJobs: BatchQueueJob[];
  selectedJobId: string;
  jobDetail: JobDetail;
  versionHistory: VersionHistoryEntry[];
  shareSettings: ShareSettings;
  finalRender?: GeneratedClip;
  canGenerate: boolean;
};

export type StudioMetrics = {
  totalScenes: number;
  generatedScenes: number;
  approvedScenes: number;
  runningJobs: number;
  progressPercent: number;
  approvalPercent: number;
  modelReadyLabel: string;
  nextAction: string;
  primaryActionLabel: string;
  helperText: string;
  workflowPhase: WorkflowPhase;
  activeJob?: StudioJob & { etaLabel: string };
  settingsValid: boolean;
  settingMessages: string[];
};

export function createInitialStudioState(): StudioState {
  return deriveState({
    activeView: 'workspace',
    script: 'A detective enters a neon alley. A hidden signal appears on a rain-soaked wall. The chase begins.',
    models: [
      {
        id: 'fake-local-video-model',
        name: 'Deterministic Local Demo Model',
        framework: 'Canvas/WebM',
        status: 'available',
        source: 'demo',
        description: 'Offline demo model that renders a real local WebM clip from scene text.'
      }
    ],
    modelCatalog: createModelCatalog(),
    selectedCatalogModelId: 'wan2-1-t2v-1-3b',
    scenes: [
      {
        id: 'scene-1',
        title: 'Opening',
        summary: 'A detective enters a neon alley.',
        durationSeconds: 2,
        status: 'pending',
        approved: false
      },
      {
        id: 'scene-2',
        title: 'Discovery',
        summary: 'A hidden signal appears on a rain-soaked wall.',
        durationSeconds: 2,
        status: 'pending',
        approved: false
      },
      {
        id: 'scene-3',
        title: 'Chase',
        summary: 'The chase begins through reflective city streets.',
        durationSeconds: 2,
        status: 'pending',
        approved: false
      }
    ],
    selectedSceneId: 'scene-1',
    modelSettings: {
      resolution: '1024x576',
      durationSeconds: 2,
      stylePreset: 'noir cinematic',
      seed: 1234,
      negativePrompt: 'blur, flicker, distorted hands, unreadable text',
      hardwareMode: 'auto'
    },
    exportSettings: {
      format: 'webm',
      quality: 'standard',
      resolution: '1024x576',
      destinationLabel: 'Local downloads folder',
      estimatedSizeMb: 18
    },
    jobs: [],
    projects: createProjects(),
    projectLoading: false,
    renders: createRenders(),
    queueJobs: createQueueJobs(),
    selectedJobId: 'job-neon-drift',
    jobDetail: createJobDetail(),
    versionHistory: createVersionHistory(),
    shareSettings: createShareSettings(),
    canGenerate: false
  });
}

export function installDemoModel(state: StudioState): StudioState {
  return deriveState({
    ...state,
    selectedModelId: 'fake-local-video-model',
    models: state.models.map((model) =>
      model.id === 'fake-local-video-model' ? { ...model, status: 'ready', statusMessage: 'Demo model ready.' } : model
    ),
    jobs: upsertJob(state.jobs, {
      id: 'job-install-demo-model',
      label: 'Install deterministic demo model',
      stage: 'model_install',
      status: 'succeeded',
      progress: 100,
      message: 'Model installed and ready for offline generation.',
      logs: ['Validated local model manifest.', 'Warm-up completed with deterministic demo backend.']
    })
  });
}

export type InstalledLocalModelInput = {
  id: string;
  name: string;
  version: string;
  framework: string;
  runtime: string;
  installPath: string;
  entry: string;
  capabilities: string[];
  resolutions: string[];
  preferredHardware: string[];
  minimumVramGb: number;
  status: 'ready' | 'failed';
  statusMessage: string;
};

export function installLocalModelStarted(state: StudioState): StudioState {
  return deriveState({
    ...state,
    jobs: upsertJob(state.jobs, {
      id: 'job-install-local-model',
      label: 'Add local model plugin',
      stage: 'model_install',
      status: 'running',
      progress: 40,
      message: 'Waiting for local model folder validation...',
      etaSeconds: 3,
      logs: ['Opened native folder picker.', 'Looking for model.plugin.json.']
    })
  });
}

export function installLocalModelSucceeded(state: StudioState, installed: InstalledLocalModelInput): StudioState {
  const localModel: StudioModel = {
    id: installed.id,
    name: installed.name,
    version: installed.version,
    framework: installed.framework,
    runtime: installed.runtime,
    status: installed.status,
    source: 'local-plugin',
    description: `${installed.runtime}/${installed.framework} plugin with ${installed.capabilities.join(', ')} capability.`,
    installPath: installed.installPath,
    entry: installed.entry,
    capabilities: installed.capabilities,
    resolutions: installed.resolutions,
    preferredHardware: installed.preferredHardware,
    minimumVramGb: installed.minimumVramGb,
    statusMessage: installed.statusMessage
  };
  const installedCatalogModel = installed.status === 'ready'
    ? state.modelCatalog.find((model) => model.id === installed.id)
    : undefined;

  return deriveState({
    ...state,
    selectedModelId: installed.id,
    models: upsertModel(state.models, localModel),
    selectedCatalogModelId: installedCatalogModel ? installed.id : state.selectedCatalogModelId,
    modelCatalog: installedCatalogModel
      ? state.modelCatalog.map((model) => model.id === installed.id
        ? {
            ...model,
            status: 'ready',
            statusMessage: 'Installed locally and ready to use.',
            progressPercent: undefined
          }
        : model)
      : state.modelCatalog,
    jobs: upsertJob(state.jobs, {
      id: 'job-install-local-model',
      label: `Add ${installed.name}`,
      stage: 'model_install',
      status: installed.status === 'ready' ? 'succeeded' : 'failed',
      progress: 100,
      message: installed.statusMessage,
      logs: [`Validated ${installed.name} manifest.`, `Entry: ${installed.entry}`, `Folder: ${installed.installPath}`]
    })
  });
}

export function installLocalModelFailed(state: StudioState, message: string): StudioState {
  return deriveState({
    ...state,
    jobs: upsertJob(state.jobs, {
      id: 'job-install-local-model',
      label: 'Add local model plugin',
      stage: 'model_install',
      status: 'failed',
      progress: 100,
      message,
      logs: ['Model plugin validation failed.', message]
    })
  });
}

export function startSceneGeneration(state: StudioState, sceneId: string): StudioState {
  return deriveState({
    ...state,
    finalRender: undefined,
    scenes: state.scenes.map((scene) =>
      scene.id === sceneId ? { ...scene, status: 'generating', approved: false, error: undefined } : scene
    ),
    jobs: upsertJob(state.jobs, {
      id: `job-generate-${sceneId}`,
      sceneId,
      label: `Generate ${findSceneTitle(state, sceneId)}`,
      stage: 'scene_generation',
      status: 'running',
      progress: 35,
      message: 'Rendering local scene clip...',
      etaSeconds: 8,
      logs: ['Queued canvas renderer.', 'Encoding WebM preview frames.']
    })
  });
}

export function applyJobProgressEvent(state: StudioState, event: JobProgressEvent): StudioState {
  const sceneId = event.sceneId ?? extractSceneIdFromJobId(event.jobId);
  const existingJob = state.jobs.find((job) => job.id === event.jobId || (sceneId && job.sceneId === sceneId));
  const status = event.status === 'succeeded' ? 'succeeded' : event.status === 'failed' || event.status === 'cancelled' ? 'failed' : event.status === 'queued' ? 'queued' : 'running';
  const progress = Math.max(0, Math.min(100, Math.round(event.progress)));
  const message = event.message ?? existingJob?.message ?? 'Job progress updated.';
  return deriveState({
    ...state,
    jobs: upsertJob(state.jobs, {
      id: existingJob?.id ?? event.jobId,
      sceneId: sceneId ?? existingJob?.sceneId,
      label: existingJob?.label ?? (sceneId ? `Generate ${findSceneTitle(state, sceneId)}` : event.jobId),
      stage: event.stage,
      status,
      progress,
      message,
      etaSeconds: existingJob?.etaSeconds,
      logs: [...(existingJob?.logs ?? []), message].slice(-50)
    })
  });
}

export function applyModelDownloadProgressEvent(state: StudioState, event: ModelDownloadProgressEvent): StudioState {
  const status = getCatalogStatusForDownloadStage(event.stage);
  const progress = Math.max(0, Math.min(100, Math.round(event.progress)));
  return updateCatalogItem(state, event.templateId, {
    status,
    statusMessage: formatModelDownloadProgressMessage(event),
    progressPercent: status === 'ready' || status === 'failed' ? undefined : progress
  });
}

export function generateSceneSucceeded(state: StudioState, sceneId: string, clip: GeneratedClip): StudioState {
  return deriveState({
    ...state,
    finalRender: undefined,
    scenes: state.scenes.map((scene) => (scene.id === sceneId ? { ...scene, status: 'generated', clip, approved: false } : scene)),
    jobs: upsertJob(state.jobs, {
      id: `job-generate-${sceneId}`,
      sceneId,
      label: `Generate ${findSceneTitle(state, sceneId)}`,
      stage: 'scene_generation',
      status: 'succeeded',
      progress: 100,
      message: 'Scene clip generated locally.',
      logs: ['Rendered poster frame.', 'Encoded local WebM scene clip.']
    })
  });
}

export function selectScene(state: StudioState, sceneId: string): StudioState {
  if (!state.scenes.some((scene) => scene.id === sceneId)) {
    return state;
  }
  return { ...state, selectedSceneId: sceneId };
}

export function getSelectedScene(state: StudioState): StudioScene | undefined {
  return state.scenes.find((scene) => scene.id === state.selectedSceneId) ?? state.scenes[0];
}

export function approveScene(state: StudioState, sceneId: string): StudioState {
  return deriveState({
    ...state,
    scenes: state.scenes.map((scene) => (scene.id === sceneId && scene.clip ? { ...scene, approved: true } : scene))
  });
}

export function updateModelSettings(state: StudioState, settings: Partial<ModelSettings>): StudioState {
  return {
    ...state,
    modelSettings: {
      ...state.modelSettings,
      ...settings
    }
  };
}

export function updateExportSettings(state: StudioState, settings: Partial<Omit<ExportSettings, 'estimatedSizeMb'>>): StudioState {
  const exportSettings = {
    ...state.exportSettings,
    ...settings
  };

  return {
    ...state,
    exportSettings: {
      ...exportSettings,
      estimatedSizeMb: estimateExportSize(exportSettings)
    }
  };
}

export function getSettingsValidation(state: StudioState): SettingsValidation {
  const messages: string[] = [];
  if (!Number.isInteger(state.modelSettings.seed) || state.modelSettings.seed < 0) {
    messages.push('Seed must be 0 or greater.');
  }
  if (state.modelSettings.durationSeconds < 1 || state.modelSettings.durationSeconds > 12) {
    messages.push('Duration must be between 1 and 12 seconds.');
  }
  const resolution = parseSafeResolution(state.modelSettings.resolution);
  if (!resolution.ok) {
    messages.push(resolution.message);
  }

  return {
    valid: messages.length === 0,
    messages
  };
}

export function setActiveView(state: StudioState, activeView: StudioView): StudioState {
  return { ...state, activeView };
}

export function selectJob(state: StudioState, selectedJobId: string): StudioState {
  if (!state.queueJobs.some((job) => job.id === selectedJobId) && state.jobDetail.id !== selectedJobId) {
    return state;
  }
  return { ...state, activeView: 'job-detail', selectedJobId };
}

export function selectCatalogModel(state: StudioState, selectedCatalogModelId: string): StudioState {
  if (!state.modelCatalog.some((model) => model.id === selectedCatalogModelId)) {
    return state;
  }
  return { ...state, selectedCatalogModelId };
}

export function getModelCatalogByModality(state: StudioState, modality: ModelCatalogModality | 'all'): ModelCatalogItem[] {
  return modality === 'all' ? state.modelCatalog : state.modelCatalog.filter((model) => model.modality === modality);
}

export function markCatalogInstallStarted(state: StudioState, catalogModelId: string): StudioState {
  return updateCatalogItem(state, catalogModelId, {
    status: 'validating',
    statusMessage: 'Checking the local manifest and required model files...',
    progressPercent: 70
  });
}

export function markCatalogDownloadStarted(state: StudioState, catalogModelId: string): StudioState {
  return updateCatalogItem(state, catalogModelId, {
    status: 'downloading',
    statusMessage: 'Downloading the required model files into the local template folder...',
    progressPercent: 35
  });
}

export function markCatalogInstallSucceeded(state: StudioState, catalogModelId: string, installedModelId: string): StudioState {
  return updateCatalogItem(
    {
      ...state,
      selectedCatalogModelId: catalogModelId,
      selectedModelId: installedModelId
    },
    catalogModelId,
    {
      status: 'ready',
      statusMessage: 'Installed locally and ready to use.',
      progressPercent: undefined
    }
  );
}

export function markCatalogInstallFailed(state: StudioState, catalogModelId: string, message: string): StudioState {
  const missingFiles = isMissingLocalModelFileError(message);
  const catalogModel = state.modelCatalog.find((model) => model.id === catalogModelId);
  return updateCatalogItem(state, catalogModelId, {
    status: missingFiles ? 'needs-download' : 'failed',
    statusMessage: missingFiles
      ? formatMissingLocalModelFileMessage(catalogModel, message)
      : message,
    progressPercent: undefined
  });
}

export function filterRenders(state: StudioState, status: RenderGalleryItem['status'] | 'all'): RenderGalleryItem[] {
  return status === 'all' ? state.renders : state.renders.filter((render) => render.status === status);
}

export function getQueueSummary(state: StudioState): { total: number; rendering: number; failed: number; queued: number; completed: number } {
  return {
    total: state.queueJobs.length,
    rendering: state.queueJobs.filter((job) => job.status === 'rendering').length,
    failed: state.queueJobs.filter((job) => job.status === 'failed').length,
    queued: state.queueJobs.filter((job) => job.status === 'queued').length,
    completed: state.queueJobs.filter((job) => job.status === 'completed').length
  };
}

export function generateSceneFailed(state: StudioState, sceneId: string, message: string): StudioState {
  return deriveState({
    ...state,
    scenes: state.scenes.map((scene) => (scene.id === sceneId ? { ...scene, status: 'failed', error: message } : scene)),
    jobs: upsertJob(state.jobs, {
      id: `job-generate-${sceneId}`,
      sceneId,
      label: `Generate ${findSceneTitle(state, sceneId)}`,
      stage: 'scene_generation',
      status: 'failed',
      progress: 100,
      message,
      logs: ['Renderer failed.', message]
    })
  });
}

export function finalRenderSucceeded(state: StudioState, clip: GeneratedClip): StudioState {
  return deriveState({
    ...state,
    finalRender: clip,
    jobs: upsertJob(state.jobs, {
      id: 'job-final-render',
      label: 'Merge scenes and export final video',
      stage: 'scene_merge_final_render',
      status: 'succeeded',
      progress: 100,
      message: 'Final preview video rendered locally.',
      logs: ['Merged approved scene clips.', 'Created downloadable preview asset.']
    })
  });
}

export function finalRenderStarted(state: StudioState): StudioState {
  return deriveState({
    ...state,
    finalRender: undefined,
    jobs: upsertJob(state.jobs, {
      id: 'job-final-render',
      label: 'Merge scenes and export final video',
      stage: 'scene_merge_final_render',
      status: 'running',
      progress: 25,
      message: 'Merging approved scenes into the final preview...',
      etaSeconds: Math.max(2, state.scenes.filter((scene) => scene.approved).reduce((total, scene) => total + scene.durationSeconds, 0)),
      logs: ['Queued approved scene clips for final merge.']
    })
  });
}

export function finalRenderFailed(state: StudioState, message: string): StudioState {
  return deriveState({
    ...state,
    jobs: upsertJob(state.jobs, {
      id: 'job-final-render',
      label: 'Merge scenes and export final video',
      stage: 'scene_merge_final_render',
      status: 'failed',
      progress: 100,
      message,
      logs: ['Final render merge failed.', message]
    })
  });
}

export function getStudioMetrics(state: StudioState): StudioMetrics {
  const totalScenes = state.scenes.length;
  const generatedScenes = state.scenes.filter((scene) => scene.status === 'generated').length;
  const runningJobs = state.jobs.filter((job) => job.status === 'running' || job.status === 'queued').length;
  const modelReady = state.models.some((model) => model.status === 'ready');
  const generatedButUnapproved = state.scenes.some((scene) => scene.status === 'generated' && !scene.approved);
  const approvedScenes = state.scenes.filter((scene) => scene.approved).length;
  const failed = state.scenes.some((scene) => scene.status === 'failed') || state.jobs.some((job) => job.status === 'failed');
  const progressPercent = totalScenes === 0 ? 0 : Math.round((generatedScenes / totalScenes) * 100);
  const approvalPercent = totalScenes === 0 ? 0 : Math.round((approvedScenes / totalScenes) * 100);
  const activeJob = state.jobs.find((job) => job.status === 'running' || job.status === 'queued');
  const validation = getSettingsValidation(state);
  const workflowPhase: WorkflowPhase = failed
      ? 'failed'
      : !modelReady
        ? 'model_required'
      : runningJobs > 0
        ? 'generating'
        : state.finalRender
          ? 'rendered'
          : generatedButUnapproved && approvedScenes > 0
            ? 'partially_approved'
            : generatedButUnapproved
              ? 'review_required'
              : generatedScenes < totalScenes
                ? 'scenes_pending'
                : approvedScenes === totalScenes
                  ? 'ready_to_merge'
                  : 'review_required';
  const nextAction = getNextAction(workflowPhase);

  return {
    totalScenes,
    generatedScenes,
    approvedScenes,
    runningJobs,
    progressPercent,
    approvalPercent,
    modelReadyLabel: modelReady ? 'Local model ready' : 'Model not installed',
    nextAction,
    primaryActionLabel: getPrimaryActionLabel(workflowPhase),
    helperText: getHelperText(workflowPhase),
    workflowPhase,
    activeJob: activeJob ? { ...activeJob, etaLabel: formatEta(activeJob.etaSeconds) } : undefined,
    settingsValid: validation.valid,
    settingMessages: validation.messages
  };
}

export function getStudioWorkflowSteps(state: StudioState): StudioWorkflowStep[] {
  const metrics = getStudioMetrics(state);
  const modelReady = state.models.some((model) => model.status === 'ready');
  const allGenerated = metrics.totalScenes > 0 && metrics.generatedScenes === metrics.totalScenes;
  const allApproved = metrics.totalScenes > 0 && metrics.approvedScenes === metrics.totalScenes;
  const hasFinalRender = Boolean(state.finalRender);

  return [
    {
      id: 'model',
      label: 'Choose Model',
      status: modelReady ? 'complete' : 'active',
      detail: modelReady ? 'Local model ready' : 'Select or import a local model'
    },
    {
      id: 'generate',
      label: 'Generate Scenes',
      status: !modelReady ? 'blocked' : allGenerated ? 'complete' : metrics.workflowPhase === 'generating' || metrics.workflowPhase === 'scenes_pending' ? 'active' : 'pending',
      detail: `${metrics.generatedScenes}/${metrics.totalScenes} generated`
    },
    {
      id: 'review',
      label: 'Review',
      status: allApproved ? 'complete' : metrics.workflowPhase === 'review_required' || metrics.workflowPhase === 'partially_approved' ? 'active' : 'pending',
      detail: `${metrics.approvedScenes}/${metrics.totalScenes} approved`
    },
    {
      id: 'merge',
      label: 'Merge',
      status: hasFinalRender ? 'complete' : metrics.workflowPhase === 'ready_to_merge' ? 'active' : 'pending',
      detail: hasFinalRender ? 'Final render created' : allApproved ? 'Ready to merge' : 'Approve scenes first'
    },
    {
      id: 'export',
      label: 'Export',
      status: metrics.workflowPhase === 'rendered' ? 'active' : 'pending',
      detail: hasFinalRender ? 'Ready to download' : 'Waiting for final render'
    }
  ];
}

export function getSceneReviewStatus(scene: StudioScene, hasFinalRender: boolean): SceneReviewStatus {
  if (scene.status === 'failed') {
    return { label: 'Failed', status: 'failed' };
  }
  if (scene.status === 'generating') {
    return { label: 'Generating', status: 'rendering' };
  }
  if (hasFinalRender && scene.approved) {
    return { label: 'Merged', status: 'ready' };
  }
  if (scene.approved) {
    return { label: 'Approved', status: 'completed' };
  }
  if (scene.status === 'generated') {
    return { label: 'Needs Review', status: 'queued' };
  }
  return { label: 'Draft', status: 'draft' };
}

function estimateExportSize(settings: Pick<ExportSettings, 'format' | 'quality' | 'resolution'>): number {
  const [width = 1024, height = 576] = settings.resolution.split('x').map((part) => Number.parseInt(part, 10));
  const pixelFactor = Math.max(0.75, (width * height) / (1024 * 576));
  const qualityFactor = settings.quality === 'draft' ? 0.6 : settings.quality === 'high' ? 1.8 : 1;
  const formatFactor = settings.format === 'mp4' ? 1.15 : 1;
  return Math.round(18 * pixelFactor * qualityFactor * formatFactor);
}

function formatEta(etaSeconds?: number): string {
  if (!etaSeconds) {
    return 'estimating time remaining';
  }
  return `about ${etaSeconds}s remaining`;
}

function getNextAction(phase: WorkflowPhase): string {
  switch (phase) {
    case 'model_required':
      return 'Install local model';
    case 'generating':
      return 'Wait for generation';
    case 'review_required':
    case 'partially_approved':
      return 'Review generated scenes';
    case 'ready_to_merge':
      return 'Merge final video';
    case 'rendered':
      return 'Export video';
    case 'failed':
      return 'Resolve failed job';
    case 'scenes_pending':
    default:
      return 'Generate scenes';
  }
}

function getPrimaryActionLabel(phase: WorkflowPhase): string {
  switch (phase) {
    case 'model_required':
      return 'Install Model';
    case 'generating':
      return 'Rendering...';
    case 'review_required':
    case 'partially_approved':
      return 'Review Next Scene';
    case 'ready_to_merge':
      return 'Merge Approved';
    case 'rendered':
      return 'Export Video';
    case 'failed':
      return 'Review Failure';
    case 'scenes_pending':
    default:
      return 'Generate Scenes';
  }
}

function getHelperText(phase: WorkflowPhase): string {
  switch (phase) {
    case 'model_required':
      return 'Install a local model to unlock scene generation.';
    case 'generating':
      return 'Local rendering is running. Wait for the current job to finish.';
    case 'review_required':
    case 'partially_approved':
      return 'Review each generated scene before merging the final video.';
    case 'ready_to_merge':
      return 'All generated scenes are approved and ready to merge.';
    case 'rendered':
      return 'Final render is ready to export.';
    case 'failed':
      return 'A generation job failed. Review the error before continuing.';
    case 'scenes_pending':
    default:
      return 'Generate local clips for each scene.';
  }
}

function createProjects(): StudioProjectSummary[] {
  return [
    {
      id: 'project-midnight-heist',
      title: 'The Midnight Heist: Sequence 04',
      description: 'Neon-noir action short with a local render pipeline.',
      status: 'rendering',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T02:00:00.000Z',
      updatedLabel: 'Edited 2 hours ago',
      seed: '948201103',
      durationLabel: '0:45',
      language: 'EN-US',
      formatLabel: '21:9 Ultra',
      progress: 64
    },
    {
      id: 'project-nebula-drift',
      title: 'Nebula Drift: Part I',
      description: 'Space opera proof of concept.',
      status: 'completed',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T05:00:00.000Z',
      updatedLabel: 'Rendered 5 hours ago',
      seed: '002139442',
      durationLabel: '1:12',
      language: 'Global',
      formatLabel: '4K HQ'
    },
    {
      id: 'project-vector-distortion',
      title: 'Vector Distortion V3',
      description: 'Glitch-art scene generation experiment.',
      status: 'failed',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-03T00:00:00.000Z',
      updatedLabel: '3 days ago',
      seed: 'Render Error',
      durationLabel: '--',
      language: 'JP',
      formatLabel: 'Retry required'
    },
    {
      id: 'project-untitled',
      title: 'Untitled Experiment',
      description: 'Draft project waiting for prompt input.',
      status: 'draft',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      updatedLabel: 'Just now',
      seed: 'Pending',
      durationLabel: '0:15',
      language: 'EN',
      formatLabel: 'Draft'
    }
  ];
}

function createRenders(): RenderGalleryItem[] {
  return [
    {
      id: 'render-cyber-organic',
      title: 'Cyber-Organic Flow #12',
      status: 'in-progress',
      durationLabel: '00:45',
      resolutionLabel: '4K Ultra',
      languageLabel: 'EN-US',
      progress: 68
    },
    {
      id: 'render-last-voyager',
      title: 'The Last Voyager - Scene 04',
      status: 'completed',
      durationLabel: '01:24',
      resolutionLabel: '4K High',
      languageLabel: 'Multi (4)'
    },
    {
      id: 'render-neon-rainfall',
      title: 'Neon Rainfall - Atmospheric Test',
      status: 'completed',
      durationLabel: '00:15',
      resolutionLabel: '1080p Max',
      languageLabel: 'JP'
    },
    {
      id: 'render-red-planet',
      title: 'Red Planet Expedition - Trailer',
      status: 'completed',
      durationLabel: '02:40',
      resolutionLabel: '4K Ultra',
      languageLabel: 'EN, ES'
    }
  ];
}

function createQueueJobs(): BatchQueueJob[] {
  return [
    {
      id: 'job-neon-drift',
      name: 'Neon_Drift_V2_Master',
      priority: 'HIGH',
      durationLabel: '00:45',
      stage: 'Upscaling',
      formats: ['ProRes 444', 'H.264'],
      etaLabel: '04m 12s',
      status: 'rendering',
      progress: 64
    },
    {
      id: 'job-stellar-void',
      name: 'Stellar_Void_Final_Cut',
      priority: 'MED',
      durationLabel: '02:15',
      stage: 'Audio Sync',
      formats: ['MOV'],
      etaLabel: '--',
      status: 'completed',
      progress: 100
    },
    {
      id: 'job-quantum-tunnel',
      name: 'Quantum_Tunnel_Teaser',
      priority: 'HIGH',
      durationLabel: '00:15',
      stage: 'Frame Gen',
      formats: ['MP4'],
      etaLabel: 'FAILED',
      status: 'failed',
      progress: 100
    },
    {
      id: 'job-architect-time',
      name: 'Architect_Of_Time_V4',
      priority: 'LOW',
      durationLabel: '05:00',
      stage: 'Pending',
      formats: ['H.265'],
      etaLabel: '~45m',
      status: 'queued',
      progress: 0
    }
  ];
}

function createJobDetail(): JobDetail {
  return {
    id: 'job-neon-drift',
    title: 'Project Obsidian - Sequence 04',
    statusLabel: 'Final Review',
    timecode: '02:14:15',
    durationLabel: '03:45:00',
    pipeline: [
      { id: 'story', label: 'Story', status: 'complete' },
      { id: 'scene', label: 'Scene', status: 'complete' },
      { id: 'actor', label: 'Actor', status: 'complete' },
      { id: 'voice', label: 'Voice', status: 'complete' },
      { id: 'render', label: 'Render', status: 'active' },
      { id: 'merge', label: 'Merge', status: 'pending' }
    ],
    technicalManifest: {
      Resolution: '4K (3840x2160)',
      'Frame Rate': '24 FPS',
      Encoding: 'ProRes 422 HQ',
      'Color Space': 'Rec. 709'
    },
    sceneAnalysis: [
      {
        id: 'analysis-1',
        timeRange: '00:00 - 00:12',
        title: 'The Departure',
        summary: 'The core reactor began to pulse with an ethereal glow.'
      },
      {
        id: 'analysis-2',
        timeRange: '00:12 - 00:45',
        title: "Ava's Realization",
        summary: 'Ava stared into the void of the jumpgate as calculations confirmed.'
      },
      {
        id: 'analysis-3',
        timeRange: '00:45 - 01:20',
        title: 'Into the Drift',
        summary: 'Acceleration pressed her into the seat while the latent drive hummed.'
      }
    ],
    stats: [
      { label: 'Total Compute Time', value: '04:12:45' },
      { label: 'Frames Generated', value: '8,640' },
      { label: 'AI Optimization Score', value: '98.4%' }
    ],
    systemLog: "Frame 1,240 rendering anomaly detected in 'Global Lighting'. Auto-retry succeeded on attempt #2."
  };
}

function createVersionHistory(): VersionHistoryEntry[] {
  return [
    {
      id: 'version-4-2',
      label: 'V4.2 Master',
      timestamp: '00:24',
      changes: [
        {
          label: 'AI Script & Dialogue',
          previous: 'The city was quiet, almost too quiet for a Friday night in the neon district.',
          current: 'Silence hung heavy over the neon district, a static charge before the synthetic storm.'
        },
        {
          label: 'Dubbing Profiles',
          previous: 'English (Neutral) v2.1_atlas',
          current: 'English (Cinematic) v3.0_atlas_final'
        },
        {
          label: 'Style Profile',
          previous: 'Ethereal Forest',
          current: 'Neon Noir'
        },
        {
          label: 'Render Settings',
          previous: '1920 x 1080 @ 24 fps',
          current: '3840 x 2160 @ 60 fps'
        }
      ]
    }
  ];
}

function createShareSettings(): ShareSettings {
  return {
    finalMasterLabel: 'FINAL MASTER',
    durationLabel: '02:45:12',
    bitrateLabel: '150 Mbps',
    codecLabel: 'ProRes 4444 XQ',
    permissions: 'restricted',
    linkExpiration: 'never',
    channelPresets: [
      { id: 'imax', label: 'IMAX Master', detail: '12-bit - Linear - 8K', selected: false },
      { id: 'youtube', label: 'YouTube 4K Ultra', detail: 'Rec.709 - H.264 - 60fps', selected: true },
      { id: 'tiktok', label: 'TikTok Vertical', detail: '9:16 - 1080p - Optimized', selected: false }
    ],
    activityLog: [
      { id: 'activity-export', label: 'Export Successful', detail: 'Preset: YouTube 4K - 12 mins ago' },
      { id: 'activity-expired', label: 'Share Link Expired', detail: 'Target: client_vfx_review - 1 hour ago' },
      { id: 'activity-published', label: 'Asset Published', detail: 'TikTok Vertical - 3 hours ago' }
    ]
  };
}

function deriveState(state: Omit<StudioState, 'canGenerate'> & { canGenerate?: boolean }): StudioState {
  const readyModel = state.models.some((model) => model.status === 'ready');
  const generating = state.scenes.some((scene) => scene.status === 'generating');
  return { ...state, canGenerate: readyModel && !generating };
}

function findSceneTitle(state: StudioState, sceneId: string): string {
  return state.scenes.find((scene) => scene.id === sceneId)?.title ?? sceneId;
}

function upsertJob(jobs: StudioJob[], job: StudioJob): StudioJob[] {
  const existingIndex = jobs.findIndex((existing) => existing.id === job.id);
  if (existingIndex === -1) {
    return [job, ...jobs];
  }
  return jobs.map((existing) => (existing.id === job.id ? job : existing));
}

function upsertModel(models: StudioModel[], model: StudioModel): StudioModel[] {
  const existingIndex = models.findIndex((existing) => existing.id === model.id);
  if (existingIndex === -1) {
    return [model, ...models];
  }
  return models.map((existing) => (existing.id === model.id ? model : existing));
}

function extractSceneIdFromJobId(jobId: string): string | undefined {
  const match = /^job-generate-(scene-[^-]+)(?:-|$)/.exec(jobId);
  return match?.[1];
}

function updateCatalogItem(state: StudioState, modelId: string, updates: Partial<ModelCatalogItem>): StudioState {
  return {
    ...state,
    modelCatalog: state.modelCatalog.map((model) => (model.id === modelId ? { ...model, ...updates } : model))
  };
}

function getCatalogStatusForDownloadStage(stage: ModelDownloadProgressEvent['stage']): ModelCatalogStatus {
  if (stage === 'validating') {
    return 'validating';
  }
  if (stage === 'ready') {
    return 'ready';
  }
  if (stage === 'failed') {
    return 'failed';
  }
  return 'downloading';
}

function formatModelDownloadProgressMessage(event: ModelDownloadProgressEvent): string {
  const countSuffix = typeof event.downloadedFiles === 'number' && typeof event.totalFiles === 'number'
    ? ` (${event.downloadedFiles}/${event.totalFiles})`
    : '';
  const fileSuffix = event.file ? ` — ${event.file}` : '';
  return `${event.message}${countSuffix}${fileSuffix}`;
}

function isMissingLocalModelFileError(message: string): boolean {
  return /Model files missing:|Required model file must stay inside|Plugin entry file not found:/i.test(message);
}

function formatMissingLocalModelFileMessage(model: ModelCatalogItem | undefined, message: string): string {
  const missingFiles = extractMissingLocalFiles(message);
  if (missingFiles.length > 0) {
    const fileList = missingFiles.map((file) => `\`${file}\``).join(', ');
    const modelName = model?.name ?? 'This model';
    return `${modelName} is not installed yet. Missing ${fileList}. Choose Set up model to download it, or place the file in the template folder and check again.`;
  }
  if (/Plugin entry file not found:/i.test(message)) {
    return 'This model template is missing its adapter file. Reinstall or restore the template, then check again.';
  }
  return 'Required model files are missing. Choose Set up model to download them, or restore the files and check again.';
}

function extractMissingLocalFiles(message: string): string[] {
  const files = new Set<string>();
  for (const match of message.matchAll(/Model files missing:\s*(\S+)/gi)) {
    const file = match[1]?.trim();
    if (file) {
      files.add(file);
    }
  }
  return [...files];
}
