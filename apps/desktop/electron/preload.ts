import { contextBridge, ipcRenderer } from 'electron';
import type {
  CreateProjectInput,
  CreateScriptVersionInput,
  EnqueueSceneGenerationInput,
  JobProgressEvent,
  ModelDownloadProgressEvent,
  MergeScenesInput,
  RunLocalSceneGenerationInput,
  InstallCatalogModelInput,
  ProjectIdInput,
  StoryVideoTurnInput,
  WorkflowProgressEvent,
  UpdateProjectInput,
  ValidateModelFolderInput
} from '../../../packages/protocol/src/ipcContracts';

const api = {
  projects: {
    list: () => ipcRenderer.invoke('projects:list'),
    get: (input: ProjectIdInput) => ipcRenderer.invoke('projects:get', input),
    create: (input: CreateProjectInput) => ipcRenderer.invoke('projects:create', input),
    update: (input: UpdateProjectInput) => ipcRenderer.invoke('projects:update', input),
    delete: (input: ProjectIdInput) => ipcRenderer.invoke('projects:delete', input),
    storyVideoTurn: (input: StoryVideoTurnInput) => ipcRenderer.invoke('projects:storyVideoTurn', input)
  },
  workflows: {
    onProgress: (handler: (event: WorkflowProgressEvent) => void) => {
      const listener = (_event: unknown, payload: WorkflowProgressEvent) => handler(payload);
      ipcRenderer.on('workflow:progress', listener);
      return () => ipcRenderer.off('workflow:progress', listener);
    }
  },
  scripts: { createVersion: (input: CreateScriptVersionInput) => ipcRenderer.invoke('scripts:createVersion', input) },
  jobs: {
    enqueueSceneGeneration: (input: EnqueueSceneGenerationInput) => ipcRenderer.invoke('jobs:enqueueSceneGeneration', input),
    runLocalSceneGeneration: (input: RunLocalSceneGenerationInput) => ipcRenderer.invoke('jobs:runLocalSceneGeneration', input),
    mergeScenes: (input: MergeScenesInput) => ipcRenderer.invoke('jobs:mergeScenes', input),
    onProgress: (handler: (event: JobProgressEvent) => void) => {
      const listener = (_event: unknown, payload: JobProgressEvent) => handler(payload);
      ipcRenderer.on('jobs:progress', listener);
      return () => ipcRenderer.off('jobs:progress', listener);
    }
  },
  models: {
    listInstalled: () => ipcRenderer.invoke('models:listInstalled'),
    chooseAndInstall: () => ipcRenderer.invoke('models:chooseAndInstall'),
    validateFolder: (input: ValidateModelFolderInput) => ipcRenderer.invoke('models:validateFolder', input),
    installCatalogModel: (input: InstallCatalogModelInput) => ipcRenderer.invoke('models:installCatalogModel', input),
    downloadCatalogModel: (input: InstallCatalogModelInput) => ipcRenderer.invoke('models:downloadCatalogModel', input),
    onProgress: (handler: (event: ModelDownloadProgressEvent) => void) => {
      const listener = (_event: unknown, payload: ModelDownloadProgressEvent) => handler(payload);
      ipcRenderer.on('models:progress', listener);
      return () => ipcRenderer.off('models:progress', listener);
    },
    health: () => ipcRenderer.invoke('models:health')
  }
};
contextBridge.exposeInMainWorld('videoApp', api);
export type VideoAppApi = typeof api;
