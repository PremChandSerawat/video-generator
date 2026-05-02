/// <reference types="vite/client" />

import type {
  CreateProjectInput,
  CreateScriptVersionInput,
  EnqueueSceneGenerationInput,
  JobProgressEvent,
  ModelDownloadProgressEvent,
  InstallCatalogModelInput,
  LocalGenerationResult,
  LocalModelSummary,
  MergeScenesInput,
  ModelHealthResult,
  ModelInstallResult,
  ProjectDetail,
  ProjectIdInput,
  ProjectSummary,
  RunLocalSceneGenerationInput,
  StoryVideoTurnInput,
  StoryVideoTurnResult,
  UpdateProjectInput,
  ValidateModelFolderInput,
  WorkflowProgressEvent
} from '../../../../packages/protocol/src/ipcContracts';

declare global {
  type LatentStudioDebugSnapshot = {
    activeView: string;
    companionAvailable: boolean;
    desktopApiAvailable: boolean;
    previewTextAvailable: boolean;
    projectError?: string;
    projectLoading: boolean;
    selectedProjectId?: string;
    selectedTextModel?: {
      id: string;
      name: string;
      status: string;
      statusMessage: string;
      taskLabel: string;
      usableForPreview: boolean;
    };
    textModels: Array<{
      id: string;
      name: string;
      status: string;
      statusMessage: string;
      taskLabel: string;
    }>;
  };

  interface Window {
    latentStudioDebug?: {
      getSnapshot: () => LatentStudioDebugSnapshot;
    };
    videoApp?: {
      projects: {
        list: () => Promise<ProjectSummary[]>;
        get: (input: ProjectIdInput) => Promise<ProjectDetail | undefined>;
        create: (input: CreateProjectInput) => Promise<ProjectDetail>;
        update: (input: UpdateProjectInput) => Promise<ProjectDetail>;
        delete: (input: ProjectIdInput) => Promise<{ ok: true }>;
        storyVideoTurn: (input: StoryVideoTurnInput) => Promise<StoryVideoTurnResult>;
      };
      workflows: {
        onProgress: (handler: (event: WorkflowProgressEvent) => void) => () => void;
      };
      scripts: {
        createVersion: (input: CreateScriptVersionInput) => Promise<unknown>;
      };
      jobs: {
        enqueueSceneGeneration: (input: EnqueueSceneGenerationInput) => Promise<unknown>;
        runLocalSceneGeneration: (input: RunLocalSceneGenerationInput) => Promise<LocalGenerationResult>;
        mergeScenes: (input: MergeScenesInput) => Promise<unknown>;
        onProgress: (handler: (event: JobProgressEvent) => void) => () => void;
      };
      models: {
        listInstalled: () => Promise<LocalModelSummary[]>;
        chooseAndInstall: () => Promise<ModelInstallResult>;
        validateFolder: (input: ValidateModelFolderInput) => Promise<ModelInstallResult>;
        installCatalogModel: (input: InstallCatalogModelInput) => Promise<ModelInstallResult>;
        downloadCatalogModel: (input: InstallCatalogModelInput) => Promise<ModelInstallResult>;
        onProgress?: (handler: (event: ModelDownloadProgressEvent) => void) => () => void;
        health: () => Promise<ModelHealthResult>;
      };
    };
  }
}
