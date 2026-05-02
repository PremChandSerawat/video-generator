import { z } from 'zod';
import { ModelPluginManifestSchema } from './pluginManifest';

export const ProjectStatusSchema = z.enum(['draft', 'queued', 'rendering', 'completed', 'failed']);

export const scriptCategoryOptions = ['short-film', 'social-reel', 'trailer', 'explainer', 'advertisement', 'music-video'] as const;
export const scriptGenreOptions = ['drama', 'comedy', 'action', 'thriller', 'sci-fi', 'fantasy', 'documentary', 'horror', 'romance', 'educational'] as const;
export const scriptToneOptions = ['cinematic', 'suspenseful', 'hopeful', 'comedic', 'dramatic', 'inspiring', 'mysterious', 'energetic'] as const;
export const scriptAudienceOptions = ['general', 'kids', 'teens', 'young-adults', 'professionals', 'families'] as const;
export const scriptStructureOptions = ['three-act', 'hero-journey', 'problem-solution', 'montage', 'episodic', 'single-moment'] as const;
export const scriptFormatOptions = ['standard-video', 'vertical-social', 'dialogue-light', 'voiceover', 'silent-visual', 'shot-list'] as const;

export const ScriptGenerationConfigSchema = z.object({
  category: z.enum(scriptCategoryOptions),
  genre: z.enum(scriptGenreOptions),
  tone: z.enum(scriptToneOptions).default('cinematic'),
  audience: z.enum(scriptAudienceOptions).default('general'),
  durationSeconds: z.number().int().min(15).max(600).default(60),
  sceneCount: z.number().int().min(1).max(12).default(4),
  structure: z.enum(scriptStructureOptions).default('three-act'),
  language: z.string().trim().min(1).default('EN-US'),
  stylePreset: z.string().trim().min(1).default('cinematic'),
  format: z.enum(scriptFormatOptions).default('standard-video'),
  constraints: z.string().trim().max(1000).default('')
});

export const ProjectSettingsSchema = z.object({
  language: z.string().min(1).default('EN-US'),
  aspectRatio: z.string().min(1).default('16:9'),
  resolution: z.string().min(1).default('1024x576'),
  seed: z.number().int().nonnegative().default(1234),
  stylePreset: z.string().min(1).default('cinematic'),
  textModelId: z.string().min(1).optional(),
  scriptConfig: ScriptGenerationConfigSchema.optional()
});

export const ProjectSummarySchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string(),
  status: ProjectStatusSchema,
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  updatedLabel: z.string().min(1),
  seed: z.string().min(1),
  durationLabel: z.string().min(1),
  language: z.string().min(1),
  formatLabel: z.string().min(1),
  progress: z.number().min(0).max(100).optional()
});

export const ProjectScriptSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  title: z.string().min(1),
  body: z.string().min(1),
  parentVersionId: z.string().optional(),
  version: z.number().int().positive(),
  promptRunId: z.string().optional(),
  createdAt: z.string().min(1)
});

export const ProjectCharacterSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  name: z.string().min(1),
  visualTraits: z.array(z.string()),
  behavioralTraits: z.array(z.string()),
  promptRunId: z.string().optional(),
  referenceAssetIds: z.array(z.string()).optional(),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1)
});

export const ProjectSceneSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  scriptVersionId: z.string().optional(),
  title: z.string().min(1),
  summary: z.string().min(1),
  order: z.number().int().nonnegative(),
  durationSeconds: z.number().positive(),
  status: z.enum(['pending', 'generating', 'generated', 'failed']),
  approved: z.boolean(),
  promptRunId: z.string().optional(),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1)
});

export const ChatMessageSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  threadId: z.string().min(1),
  role: z.enum(['user', 'assistant', 'system', 'tool']),
  content: z.string().min(1),
  intent: z.enum(['script', 'characters', 'scenes', 'video', 'general']).optional(),
  createdAt: z.string().min(1)
});

export const PromptRunSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  messageId: z.string().min(1),
  operation: z.enum(['generate_script', 'revise_script', 'generate_characters', 'break_into_scenes', 'regenerate_scene', 'render_video', 'general_note']),
  inputArtifactIds: z.array(z.string()),
  outputArtifactIds: z.array(z.string()),
  status: z.enum(['queued', 'running', 'succeeded', 'failed']),
  modelId: z.string().optional(),
  error: z.string().optional(),
  createdAt: z.string().min(1),
  completedAt: z.string().optional()
});

export const FinalVideoSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  url: z.string().min(1),
  path: z.string().min(1).optional(),
  mimeType: z.string().min(1),
  durationSeconds: z.number().positive(),
  createdAt: z.string().min(1)
});

export const ProjectDetailSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string(),
  status: ProjectStatusSchema,
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  settings: ProjectSettingsSchema,
  scripts: z.array(ProjectScriptSchema),
  characters: z.array(ProjectCharacterSchema),
  scenes: z.array(ProjectSceneSchema),
  chatMessages: z.array(ChatMessageSchema),
  promptRuns: z.array(PromptRunSchema),
  finalVideo: FinalVideoSchema.optional()
});

export const ProjectIdSchema = z.object({
  projectId: z.string().min(1)
});

export const CreateProjectSchema = z.object({
  title: z.string().trim().min(1),
  description: z.string().trim().default(''),
  settings: ProjectSettingsSchema.partial().default({})
});

export const UpdateProjectSchema = z.object({
  projectId: z.string().min(1),
  title: z.string().trim().min(1).optional(),
  description: z.string().trim().optional(),
  status: ProjectStatusSchema.optional(),
  settings: ProjectSettingsSchema.partial().optional()
});

export const GenerateProjectScriptSchema = z.object({
  projectId: z.string().min(1),
  prompt: z.string().trim().min(1),
  modelId: z.string().min(1).optional(),
  config: ScriptGenerationConfigSchema.optional()
});

export const GenerateProjectCharactersSchema = z.object({
  projectId: z.string().min(1),
  prompt: z.string().trim().min(1).optional(),
  modelId: z.string().min(1).optional()
});

export const BreakProjectIntoScenesSchema = z.object({
  projectId: z.string().min(1),
  prompt: z.string().trim().min(1).optional(),
  modelId: z.string().min(1).optional()
});

export const SendProjectPromptSchema = z.object({
  projectId: z.string().min(1),
  prompt: z.string().trim().min(1),
  target: z.enum(['script', 'characters', 'scenes', 'video', 'general']).default('general'),
  modelId: z.string().min(1).optional()
});

export const RunStoryVideoFlowSchema = z.object({
  projectId: z.string().min(1),
  prompt: z.string().trim().min(1),
  config: ScriptGenerationConfigSchema.optional(),
  textModelId: z.string().min(1).optional(),
  videoModelId: z.string().min(1).optional(),
  renderNow: z.boolean().default(true)
});

export const WorkflowStageSchema = z.enum(['script', 'characters', 'scenes', 'render', 'review', 'finalize']);
export const WorkflowActionSchema = z.enum(['message', 'revise', 'approve', 'advance', 'render', 'finalize', 'navigate']);
export const WorkflowNavigationSchema = z.enum(['back', 'forward', 'goto']);

export const StoryVideoWorkflowVariablesSchema = z.object({
  scriptConfig: ScriptGenerationConfigSchema.optional(),
  projectSettingsPatch: ProjectSettingsSchema.partial().optional(),
  renderSettings: z.record(z.string(), z.unknown()).optional()
}).default({});

export const StoryVideoTurnSchema = z.object({
  projectId: z.string().min(1),
  threadId: z.string().min(1).optional(),
  action: WorkflowActionSchema.optional(),
  message: z.string().trim().optional(),
  workflowVariables: StoryVideoWorkflowVariablesSchema,
  navigation: WorkflowNavigationSchema.optional(),
  targetStage: WorkflowStageSchema.optional(),
  textModelId: z.string().min(1).optional(),
  videoModelId: z.string().min(1).optional(),
  edits: z.record(z.string(), z.unknown()).default({}),
  approvals: z.record(z.string(), z.unknown()).default({})
});

export const StoryVideoTurnResultSchema = z.object({
  runId: z.string().min(1),
  status: z.enum(['awaiting_user', 'running', 'completed', 'failed']),
  project: ProjectDetailSchema,
  projectId: z.string().min(1),
  threadId: z.string().min(1),
  currentStage: WorkflowStageSchema,
  furthestStageReached: WorkflowStageSchema,
  allowedActions: z.array(z.string()),
  navigation: z.object({
    canGoBack: z.boolean(),
    canGoForward: z.boolean()
  }).optional(),
  promptRunId: z.string().optional(),
  scriptVersionId: z.string().optional(),
  sceneCount: z.number().int().nonnegative().optional(),
  finalVideoId: z.string().optional(),
  lastPromptRefs: z.record(z.string(), z.object({ promptId: z.string(), promptVersion: z.string() })).optional()
});

export const CreateScriptVersionSchema = z.object({
  projectId: z.string().min(1),
  title: z.string().min(1),
  body: z.string().min(1),
  parentVersionId: z.string().optional()
});

export const EnqueueSceneGenerationSchema = z.object({
  projectId: z.string().min(1),
  sceneId: z.string().min(1),
  modelId: z.string().min(1),
  settings: z.record(z.string(), z.unknown()).default({})
});

export const ValidateModelFolderSchema = z.object({
  folderPath: z.string().min(1)
});

export const InstallCatalogModelSchema = z.object({
  templateId: z.string().min(1).regex(/^[a-z0-9][a-z0-9-]*$/)
});

export const LocalModelSummarySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  version: z.string().min(1),
  framework: z.string().min(1),
  runtime: z.string().min(1),
  installPath: z.string().min(1),
  entry: z.string().min(1),
  capabilities: z.array(z.string()),
  resolutions: z.array(z.string()),
  preferredHardware: z.array(z.string()),
  minimumVramGb: z.number().nonnegative(),
  status: z.enum(['ready', 'failed']),
  statusMessage: z.string()
});

export const ModelInstallResultSchema = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), model: LocalModelSummarySchema, manifest: ModelPluginManifestSchema }),
  z.object({ ok: z.literal(false), errors: z.array(z.string()).min(1) })
]);

export const ModelHealthResultSchema = z.discriminatedUnion('ok', [
  z.object({
    ok: z.literal(true),
    worker: z.object({
      workerId: z.string(),
      devices: z.array(z.object({ id: z.string(), backend: z.enum(['cuda', 'metal', 'directml', 'cpu']), vramGb: z.number().nonnegative() })),
      frameworks: z.array(z.string())
    })
  }),
  z.object({ ok: z.literal(false), errors: z.array(z.string()).min(1) })
]);

export const RunLocalSceneGenerationSchema = z.object({
  projectId: z.string().min(1),
  scene: z.object({
    id: z.string().min(1),
    title: z.string().min(1),
    summary: z.string().min(1),
    durationSeconds: z.number().positive()
  }),
  modelId: z.string().min(1),
  settings: z.record(z.string(), z.unknown()).default({})
});

export const LocalGenerationResultSchema = z.discriminatedUnion('ok', [
  z.object({
    ok: z.literal(true),
    clip: z.object({
      id: z.string().min(1),
      url: z.string().min(1),
      mimeType: z.string().min(1),
      durationSeconds: z.number().positive(),
      posterUrl: z.string().optional(),
      frameCount: z.number().positive().optional(),
      createdAt: z.string().min(1)
    }),
    artifact: z.object({
      assetId: z.string().min(1),
      path: z.string().min(1),
      sha256: z.string().min(1)
    })
  }),
  z.object({ ok: z.literal(false), errors: z.array(z.string()).min(1) })
]);

export const MergeScenesSchema = z.object({
  projectId: z.string().min(1),
  timelineId: z.string().min(1),
  sceneIds: z.array(z.string().min(1)).min(1),
  transition: z.string().default('cut')
});

export type CreateScriptVersionInput = z.infer<typeof CreateScriptVersionSchema>;
export type ProjectStatus = z.infer<typeof ProjectStatusSchema>;
export type ScriptGenerationConfig = z.infer<typeof ScriptGenerationConfigSchema>;
export type ProjectSettings = z.infer<typeof ProjectSettingsSchema>;
export type ProjectSummary = z.infer<typeof ProjectSummarySchema>;
export type ProjectScript = z.infer<typeof ProjectScriptSchema>;
export type ProjectCharacter = z.infer<typeof ProjectCharacterSchema>;
export type ProjectScene = z.infer<typeof ProjectSceneSchema>;
export type ChatMessage = z.infer<typeof ChatMessageSchema>;
export type PromptRun = z.infer<typeof PromptRunSchema>;
export type FinalVideo = z.infer<typeof FinalVideoSchema>;
export type ProjectDetail = z.infer<typeof ProjectDetailSchema>;
export type ProjectIdInput = z.infer<typeof ProjectIdSchema>;
export type CreateProjectInput = z.infer<typeof CreateProjectSchema>;
export type UpdateProjectInput = z.infer<typeof UpdateProjectSchema>;
export type GenerateProjectScriptInput = z.infer<typeof GenerateProjectScriptSchema>;
export type GenerateProjectCharactersInput = z.infer<typeof GenerateProjectCharactersSchema>;
export type BreakProjectIntoScenesInput = z.infer<typeof BreakProjectIntoScenesSchema>;
export type SendProjectPromptInput = z.infer<typeof SendProjectPromptSchema>;
export type RunStoryVideoFlowInput = z.infer<typeof RunStoryVideoFlowSchema>;
export type WorkflowStage = z.infer<typeof WorkflowStageSchema>;
export type StoryVideoWorkflowVariables = {
  scriptConfig?: ScriptGenerationConfig;
  projectSettingsPatch?: Partial<ProjectSettings>;
  renderSettings?: Record<string, unknown>;
};
export type StoryVideoTurnInput = {
  projectId: string;
  threadId?: string;
  action?: z.infer<typeof WorkflowActionSchema>;
  message?: string;
  workflowVariables?: StoryVideoWorkflowVariables;
  navigation?: z.infer<typeof WorkflowNavigationSchema>;
  targetStage?: WorkflowStage;
  textModelId?: string;
  videoModelId?: string;
  edits?: Record<string, unknown>;
  approvals?: Record<string, unknown>;
};
export type StoryVideoTurnResult = z.infer<typeof StoryVideoTurnResultSchema>;
export type EnqueueSceneGenerationInput = z.infer<typeof EnqueueSceneGenerationSchema>;
export type ValidateModelFolderInput = z.infer<typeof ValidateModelFolderSchema>;
export type InstallCatalogModelInput = z.infer<typeof InstallCatalogModelSchema>;
export type LocalModelSummary = z.infer<typeof LocalModelSummarySchema>;
export type ModelInstallResult = z.infer<typeof ModelInstallResultSchema>;
export type ModelHealthResult = z.infer<typeof ModelHealthResultSchema>;
export type RunLocalSceneGenerationInput = z.infer<typeof RunLocalSceneGenerationSchema>;
export type LocalGenerationResult = z.infer<typeof LocalGenerationResultSchema>;
export type MergeScenesInput = z.infer<typeof MergeScenesSchema>;

export type JobProgressEvent = { jobId: string; sceneId?: string; stage: string; progress: number; status?: 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled'; message?: string };
export type WorkflowProgressEvent = { projectId: string; runId?: string; stage: string; progress: number; message?: string };
export type ModelDownloadProgressStage = 'preparing' | 'listing' | 'downloading' | 'validating' | 'ready' | 'failed';
export type ModelDownloadProgressEvent = {
  templateId: string;
  stage: ModelDownloadProgressStage;
  progress: number;
  message: string;
  file?: string;
  downloadedFiles?: number;
  totalFiles?: number;
};

export const allowedIpcChannels = [
  'projects:list',
  'projects:get',
  'projects:create',
  'projects:update',
  'projects:delete',
  'projects:storyVideoTurn',
  'scripts:createVersion',
  'jobs:enqueueSceneGeneration',
  'jobs:runLocalSceneGeneration',
  'jobs:mergeScenes',
  'models:listInstalled',
  'models:chooseAndInstall',
  'models:validateFolder',
  'models:installCatalogModel',
  'models:downloadCatalogModel',
  'models:health',
  'jobs:progress',
  'workflow:progress',
  'models:progress'
] as const;
export type IpcChannel = (typeof allowedIpcChannels)[number];

export function isAllowedIpcChannel(channel: string): channel is IpcChannel {
  return allowedIpcChannels.includes(channel as IpcChannel);
}
