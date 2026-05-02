import type { Character } from './character';
import type { Scene } from './scene';
import type { ScriptVersion } from './script';
import type { ScriptGenerationConfig } from '../../../protocol/src/ipcContracts';

export type ProjectStatus = 'draft' | 'queued' | 'rendering' | 'completed' | 'failed';

export type ProjectSettings = {
  language: string;
  aspectRatio: string;
  resolution: string;
  seed: number;
  stylePreset: string;
  textModelId?: string;
  scriptConfig?: ScriptGenerationConfig;
};

export type FinalVideo = {
  id: string;
  projectId: string;
  url: string;
  mimeType: string;
  durationSeconds: number;
  createdAt: string;
};

export type ChatMessageRole = 'user' | 'assistant' | 'system' | 'tool';
export type PromptTarget = 'script' | 'characters' | 'scenes' | 'video' | 'general';
export type PromptOperation =
  | 'generate_script'
  | 'revise_script'
  | 'generate_characters'
  | 'break_into_scenes'
  | 'regenerate_scene'
  | 'render_video'
  | 'general_note';

export type ChatMessage = {
  id: string;
  projectId: string;
  threadId: string;
  role: ChatMessageRole;
  content: string;
  intent?: PromptTarget;
  createdAt: string;
};

export type PromptRun = {
  id: string;
  projectId: string;
  messageId: string;
  operation: PromptOperation;
  inputArtifactIds: string[];
  outputArtifactIds: string[];
  status: 'queued' | 'running' | 'succeeded' | 'failed';
  modelId?: string;
  error?: string;
  createdAt: string;
  completedAt?: string;
};

export type Project = {
  id: string;
  title: string;
  description: string;
  status: ProjectStatus;
  createdAt: string;
  updatedAt: string;
  settings: ProjectSettings;
  scripts: ScriptVersion[];
  characters: Character[];
  scenes: Scene[];
  chatMessages: ChatMessage[];
  promptRuns: PromptRun[];
  finalVideo?: FinalVideo;
};

export type ProjectSummary = Pick<Project, 'id' | 'title' | 'description' | 'status' | 'createdAt' | 'updatedAt'> & {
  language: string;
  formatLabel: string;
  durationLabel: string;
  seed: string;
  updatedLabel: string;
  progress?: number;
};
