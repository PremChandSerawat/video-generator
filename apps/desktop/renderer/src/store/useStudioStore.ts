import { useStore } from 'zustand';
import { createStore, type StoreApi } from 'zustand/vanilla';
import { generateLocalFinalPreview, generateLocalSceneVideo } from '../lib/localVideoGenerator';
import { createModelInstallClient, type ModelInstallClient } from '../lib/modelInstallClient';
import { createProjectClient, projectToSummary, type ProjectClient } from '../lib/projectClient';
import {
  approveScene,
  createInitialStudioState,
  finalRenderFailed,
  finalRenderStarted,
  finalRenderSucceeded,
  generateSceneFailed,
  generateSceneSucceeded,
  getStudioMetrics,
  installDemoModel,
  installLocalModelFailed,
  installLocalModelStarted,
  installLocalModelSucceeded,
  markCatalogDownloadStarted,
  markCatalogInstallFailed,
  markCatalogInstallStarted,
  markCatalogInstallSucceeded,
  applyJobProgressEvent,
  applyModelDownloadProgressEvent,
  selectCatalogModel,
  selectScene,
  setActiveView,
  startSceneGeneration,
  updateExportSettings,
  type ExportSettings,
  type GeneratedClip,
  type InstalledLocalModelInput,
  type ModelSettings,
  type ModelCatalogStatus,
  type StudioScene,
  type StudioState,
  type StudioView
} from '../lib/studioState';
import type { CreateProjectInput, ProjectDetail, ScriptGenerationConfig, SendProjectPromptInput, StoryVideoTurnInput, UpdateProjectInput } from '../../../../../packages/protocol/src/ipcContracts';

type DesktopApi = Window['videoApp'];

type StudioStoreUiState = {
  commandPaletteOpen: boolean;
  companionAvailable: boolean;
  exportModalOpen: boolean;
  projectDialogMode?: 'create' | 'edit';
  projectDialogOpen: boolean;
  versionHistoryOpen: boolean;
};

export type StudioStoreDependencies = {
  createInstallClient: () => ModelInstallClient;
  createProjectClient: () => ProjectClient;
  downloadClip: (clip: GeneratedClip, format: ExportSettings['format']) => void;
  generateFinalClip: (scenes: StudioScene[]) => Promise<GeneratedClip>;
  generateSceneClip: (scene: StudioScene, settings: ModelSettings) => Promise<GeneratedClip>;
  getDesktopApi: () => DesktopApi | undefined;
  openExternal: (url: string) => void;
};

export type StudioStore = StudioState & StudioStoreUiState & {
  breakProjectIntoScenes: (projectId: string, prompt?: string, modelId?: string) => Promise<void>;
  closeProjectDialog: () => void;
  createProject: (input: CreateProjectInput) => Promise<void>;
  deleteProject: (projectId: string) => Promise<void>;
  approveSceneById: (sceneId: string) => void;
  downloadCatalogModel: (catalogModelId: string) => Promise<void>;
  downloadFinalRender: () => void;
  generateAll: () => Promise<void>;
  generateFinalRender: () => Promise<void>;
  generateScene: (sceneId: string) => Promise<void>;
  installCatalogModel: (catalogModelId: string) => Promise<void>;
  installDemoModel: () => void;
  installLocalModel: () => Promise<void>;
  installLocalModelSucceeded: (model: InstalledLocalModelInput) => void;
  generateProjectCharacters: (projectId: string, prompt?: string, modelId?: string) => Promise<void>;
  generateProjectScript: (projectId: string, prompt: string, config?: ScriptGenerationConfig, modelId?: string) => Promise<void>;
  loadProjects: () => Promise<void>;
  openCreateProjectDialog: () => void;
  openEditProjectDialog: (projectId: string) => Promise<void>;
  openProject: (projectId: string) => Promise<void>;
  refreshInstalledModels: () => Promise<void>;
  refreshCompanionHealth: () => Promise<void>;
  reset: () => void;
  runPrimaryAction: () => void;
  selectCatalogModelById: (catalogModelId: string) => void;
  selectNextUnapprovedScene: () => void;
  selectSceneById: (sceneId: string) => void;
  sendProjectPrompt: (input: SendProjectPromptInput) => Promise<void>;
  setProjectTextModel: (projectId: string, modelId: string) => Promise<void>;
  setCommandPaletteOpen: (open: boolean) => void;
  setExportModalOpen: (open: boolean) => void;
  setVersionHistoryOpen: (open: boolean) => void;
  setView: (view: StudioView) => void;
  applyJobProgress: (event: Parameters<typeof applyJobProgressEvent>[1]) => void;
  applyModelDownloadProgress: (event: Parameters<typeof applyModelDownloadProgressEvent>[1]) => void;
  updateExportSettings: (settings: Partial<Omit<ExportSettings, 'estimatedSizeMb'>>) => void;
  updateProject: (input: UpdateProjectInput) => Promise<void>;
};

const uiInitialState: StudioStoreUiState = {
  commandPaletteOpen: false,
  companionAvailable: false,
  exportModalOpen: false,
  projectDialogOpen: false,
  versionHistoryOpen: false
};

export function createStudioStore(dependencyOverrides: Partial<StudioStoreDependencies> = {}): StoreApi<StudioStore> {
  const dependencies = createDependencies(dependencyOverrides);

  return createStore<StudioStore>((set, get) => ({
    ...createInitialStudioState(),
    ...uiInitialState,
    breakProjectIntoScenes: async (projectId, prompt, modelId) => {
      await runWorkflowTurn(set, async () => dependencies.createProjectClient().storyVideoTurn({ projectId, action: 'advance', message: prompt ?? 'Break the script into production-ready scenes.', textModelId: modelId, workflowVariables: {} }));
    },
    closeProjectDialog: () => set({ projectDialogOpen: false, projectDialogMode: undefined }),
    createProject: async (input) => {
      set({ projectLoading: true, projectError: undefined });
      try {
        const project = await dependencies.createProjectClient().create(input);
        await updateSelectedProject(set, project, { activeView: 'project-dashboard', projectDialogOpen: false, projectDialogMode: undefined });
      } catch (error) {
        set({ projectError: getErrorMessage(error), projectLoading: false });
      }
    },
    deleteProject: async (projectId) => {
      set({ projectLoading: true, projectError: undefined });
      try {
        await dependencies.createProjectClient().delete({ projectId });
        set((current) => ({
          projects: current.projects.filter((project) => project.id !== projectId),
          selectedProject: current.selectedProjectId === projectId ? undefined : current.selectedProject,
          selectedProjectId: current.selectedProjectId === projectId ? undefined : current.selectedProjectId,
          activeView: current.selectedProjectId === projectId ? 'projects' : current.activeView,
          projectLoading: false
        }));
      } catch (error) {
        set({ projectError: getErrorMessage(error), projectLoading: false });
      }
    },
    approveSceneById: (sceneId) => {
      set((current) => {
        const approved = approveScene(current, sceneId);
        const nextReviewScene = approved.scenes.find((scene) => scene.status === 'generated' && !scene.approved);
        return nextReviewScene ? selectScene(approved, nextReviewScene.id) : approved;
      });
    },
    applyJobProgress: (event) => {
      set((current) => applyJobProgressEvent(current, event));
    },
    applyModelDownloadProgress: (event) => {
      set((current) => applyModelDownloadProgressEvent(current, event));
    },
    downloadCatalogModel: async (catalogModelId) => {
      const catalogModel = get().modelCatalog.find((model) => model.id === catalogModelId);
      if (!catalogModel?.templateFolder || shouldSkipCatalogDownload(catalogModel.status)) {
        return;
      }
      set((current) => markCatalogDownloadStarted(current, catalogModelId));
      const result = await dependencies.createInstallClient().downloadCatalogModel({ templateId: catalogModel.templateFolder });
      if (result.ok) {
        set((current) => markCatalogInstallSucceeded(installLocalModelSucceeded(current, result.model), catalogModelId, result.model.id));
        return;
      }
      set((current) => markCatalogInstallFailed(current, catalogModelId, result.errors.join(' ')));
    },
    downloadFinalRender: () => {
      const { exportSettings, finalRender } = get();
      if (!finalRender) {
        return;
      }
      dependencies.downloadClip(finalRender, exportSettings.format);
      set({ exportModalOpen: false });
    },
    generateAll: async () => {
      const sceneIds = get().scenes.map((scene) => scene.id);
      for (const sceneId of sceneIds) {
        const scene = get().scenes.find((candidate) => candidate.id === sceneId);
        if (scene?.status !== 'generated') {
          await get().generateScene(sceneId);
        }
      }
    },
    generateFinalRender: async () => {
      set((current) => ({ ...finalRenderStarted(current), activeView: 'workspace' }));
      try {
        const clip = await dependencies.generateFinalClip(get().scenes);
        set((current) => ({ ...finalRenderSucceeded(current, clip), activeView: 'share' }));
      } catch (error) {
        set((current) => finalRenderFailed(current, error instanceof Error ? error.message : 'Final render merge failed.'));
      }
    },
    generateScene: async (sceneId) => {
      const state = get();
      const scene = state.scenes.find((candidate) => candidate.id === sceneId);
      const metrics = getStudioMetrics(state);
      if (!scene || !state.canGenerate || !metrics.settingsValid) {
        return;
      }

      set((current) => ({ ...startSceneGeneration(current, sceneId), activeView: 'workspace' }));
      try {
        const current = get();
        const selectedModel = current.models.find((model) => model.id === current.selectedModelId);
        const api = dependencies.getDesktopApi();
        const localPluginResult = selectedModel?.source === 'local-plugin' && api
          ? await api.jobs.runLocalSceneGeneration({
              projectId: 'project-obsidian',
              scene,
              modelId: selectedModel.id,
              settings: current.modelSettings
            })
          : undefined;
        if (localPluginResult && !localPluginResult.ok) {
          throw new Error(localPluginResult.errors.join(' '));
        }
        const clip = localPluginResult?.ok ? localPluginResult.clip : await dependencies.generateSceneClip(scene, current.modelSettings);
        set((currentState) => generateSceneSucceeded(currentState, sceneId, clip));
      } catch (error) {
        set((current) => generateSceneFailed(current, sceneId, error instanceof Error ? error.message : 'Generation failed.'));
      }
    },
    installCatalogModel: async (catalogModelId) => {
      const catalogModel = get().modelCatalog.find((model) => model.id === catalogModelId);
      if (!catalogModel) {
        return;
      }
      if (catalogModel.installMode !== 'template' || !catalogModel.templateFolder) {
        dependencies.openExternal(catalogModel.sourceUrl);
        return;
      }
      if (shouldSkipCatalogValidation(catalogModel.status)) {
        return;
      }

      set((current) => markCatalogInstallStarted(current, catalogModelId));
      const result = await dependencies.createInstallClient().installCatalogModel({ templateId: catalogModel.templateFolder });
      if (result.ok) {
        set((current) => markCatalogInstallSucceeded(installLocalModelSucceeded(current, result.model), catalogModelId, result.model.id));
        return;
      }
      set((current) => markCatalogInstallFailed(current, catalogModelId, result.errors.join(' ')));
    },
    installDemoModel: () => {
      set((current) => installDemoModel(current));
    },
    installLocalModel: async () => {
      set((current) => installLocalModelStarted(current));
      const result = await dependencies.createInstallClient().chooseAndInstall();
      if (result.ok) {
        set((current) => installLocalModelSucceeded(current, result.model));
        return;
      }
      set((current) => installLocalModelFailed(current, result.errors.join(' ')));
    },
    installLocalModelSucceeded: (model) => {
      set((current) => installLocalModelSucceeded(current, model));
    },
    generateProjectCharacters: async (projectId, prompt, modelId) => {
      await runWorkflowTurn(set, async () => dependencies.createProjectClient().storyVideoTurn({ projectId, action: 'advance', message: prompt ?? 'Create characters for this project.', textModelId: modelId, workflowVariables: {} }));
    },
    generateProjectScript: async (projectId, prompt, config, modelId) => {
      await runWorkflowTurn(set, async () => dependencies.createProjectClient().storyVideoTurn({
        projectId,
        action: 'message',
        message: prompt,
        textModelId: modelId,
        videoModelId: modelId,
        workflowVariables: config ? { scriptConfig: config } : {}
      }));
    },
    loadProjects: async () => {
      set({ projectLoading: true, projectError: undefined });
      try {
        const projects = await dependencies.createProjectClient().list();
        set({ projects, projectLoading: false });
      } catch (error) {
        set({ projectError: getErrorMessage(error), projectLoading: false });
      }
    },
    openCreateProjectDialog: () => set({ projectDialogOpen: true, projectDialogMode: 'create' }),
    openEditProjectDialog: async (projectId) => {
      set({ projectLoading: true, projectError: undefined });
      try {
        const project = await dependencies.createProjectClient().get({ projectId });
        if (!project) {
          throw new Error('Project not found.');
        }
        await updateSelectedProject(set, project, { projectDialogOpen: true, projectDialogMode: 'edit' });
      } catch (error) {
        set({ projectError: getErrorMessage(error), projectLoading: false });
      }
    },
    openProject: async (projectId) => {
      set({ projectLoading: true, projectError: undefined });
      try {
        const project = await dependencies.createProjectClient().get({ projectId });
        if (!project) {
          throw new Error('Project not found.');
        }
        await updateSelectedProject(set, project, { activeView: 'project-dashboard' });
      } catch (error) {
        set({ projectError: getErrorMessage(error), projectLoading: false });
      }
    },
    refreshInstalledModels: async () => {
      const installedModels = await dependencies.createInstallClient().listInstalled();
      if (installedModels.length === 0) {
        return;
      }
      set((current) => installedModels.reduce<StudioState>((nextState, model) => {
        const withInstalledModel = installLocalModelSucceeded(nextState, model);
        return withInstalledModel.modelCatalog.some((catalogModel) => catalogModel.id === model.id)
          ? markCatalogInstallSucceeded(withInstalledModel, model.id, model.id)
          : withInstalledModel;
      }, current));
    },
    refreshCompanionHealth: async () => {
      if (dependencies.getDesktopApi()) {
        set({ companionAvailable: true });
        return;
      }
      const result = await dependencies.createInstallClient().health();
      set({ companionAvailable: result.ok });
    },
    reset: () => {
      set({ ...createInitialStudioState(), ...uiInitialState });
    },
    runPrimaryAction: () => {
      const metrics = getStudioMetrics(get());
      if (metrics.nextAction === 'Install local model') {
        void get().installLocalModel();
        return;
      }
      if (metrics.nextAction === 'Merge final video' || metrics.nextAction === 'Export video') {
        if (metrics.nextAction === 'Export video' && get().finalRender) {
          set({ activeView: 'share', exportModalOpen: true });
          return;
        }
        set({ activeView: 'workspace' });
        void get().generateFinalRender();
        return;
      }
      if (metrics.nextAction === 'Review generated scenes') {
        set({ activeView: 'workspace' });
        get().selectNextUnapprovedScene();
        return;
      }
      set({ activeView: 'workspace' });
      void get().generateAll();
    },
    selectCatalogModelById: (catalogModelId) => {
      set((current) => selectCatalogModel(current, catalogModelId));
    },
    selectNextUnapprovedScene: () => {
      const nextReviewScene = get().scenes.find((scene) => scene.status === 'generated' && !scene.approved);
      if (nextReviewScene) {
        set((current) => selectScene(current, nextReviewScene.id));
      }
    },
    selectSceneById: (sceneId) => {
      set((current) => selectScene(current, sceneId));
    },
    sendProjectPrompt: async (input) => {
      await runWorkflowTurn(set, async () => dependencies.createProjectClient().storyVideoTurn(mapPromptToWorkflowTurn(input)));
    },
    setProjectTextModel: async (projectId, modelId) => {
      await get().updateProject({ projectId, settings: { textModelId: modelId } });
    },
    setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
    setExportModalOpen: (open) => set({ exportModalOpen: open }),
    setVersionHistoryOpen: (open) => set({ versionHistoryOpen: open }),
    setView: (view) => {
      set((current) => setActiveView(current, view));
    },
    updateExportSettings: (settings) => {
      set((current) => updateExportSettings(current, settings));
    },
    updateProject: async (input) => {
      set({ projectLoading: true, projectError: undefined });
      try {
        const project = await dependencies.createProjectClient().update(input);
        await updateSelectedProject(set, project, { projectDialogOpen: false, projectDialogMode: undefined });
      } catch (error) {
        set({ projectError: getErrorMessage(error), projectLoading: false });
      }
    }
  }));
}

const defaultStore = createStudioStore();

export function useStudioStore<T>(selector: (state: StudioStore) => T): T {
  return useStore(defaultStore, selector);
}

function createDependencies(overrides: Partial<StudioStoreDependencies>): StudioStoreDependencies {
  const getDesktopApi = overrides.getDesktopApi ?? (() => (typeof window === 'undefined' ? undefined : window.videoApp));
  return {
    createInstallClient: overrides.createInstallClient ?? (() => createModelInstallClient({ desktopApi: getDesktopApi()?.models })),
    createProjectClient: overrides.createProjectClient ?? (() => createProjectClient({ desktopApi: getDesktopApi()?.projects })),
    downloadClip: overrides.downloadClip ?? ((clip, format) => {
      if (typeof document === 'undefined') {
        return;
      }
      const download = document.createElement('a');
      download.href = clip.url;
      download.download = `local-video-studio-preview.${format}`;
      download.click();
    }),
    generateFinalClip: overrides.generateFinalClip ?? generateLocalFinalPreview,
    generateSceneClip: overrides.generateSceneClip ?? generateLocalSceneVideo,
    getDesktopApi,
    openExternal: overrides.openExternal ?? ((url) => {
      if (typeof window !== 'undefined') {
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    })
  };
}

function updateSelectedProject(
  set: StoreApi<StudioStore>['setState'],
  project: ProjectDetail,
  extraState: Partial<StudioStore> = {}
): void {
  set((current) => ({
    ...extraState,
    projects: upsertProjectSummary(current.projects, projectToSummary(project)),
    selectedProject: project,
    selectedProjectId: project.id,
    projectLoading: false,
    projectError: undefined
  }));
}

async function runProjectAction(set: StoreApi<StudioStore>['setState'], action: () => Promise<ProjectDetail>): Promise<void> {
  set({ projectLoading: true, projectError: undefined });
  try {
    await updateSelectedProject(set, await action());
  } catch (error) {
    set({ projectError: getErrorMessage(error), projectLoading: false });
  }
}

async function runWorkflowTurn(set: StoreApi<StudioStore>['setState'], action: () => Promise<{ project: ProjectDetail }>): Promise<void> {
  set({ projectLoading: true, projectError: undefined });
  try {
    const result = await action();
    await updateSelectedProject(set, result.project);
  } catch (error) {
    set({ projectError: getErrorMessage(error), projectLoading: false });
  }
}

function mapPromptToWorkflowTurn(input: SendProjectPromptInput): StoryVideoTurnInput {
  const action = input.target === 'video' ? 'render' : 'message';
  return {
    projectId: input.projectId,
    action,
    message: input.prompt,
    textModelId: input.modelId,
    videoModelId: input.target === 'video' ? input.modelId : undefined,
    workflowVariables: {}
  };
}

function upsertProjectSummary(projects: StudioStore['projects'], project: StudioStore['projects'][number]): StudioStore['projects'] {
  const exists = projects.some((existing) => existing.id === project.id);
  return exists ? projects.map((existing) => (existing.id === project.id ? project : existing)) : [project, ...projects];
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Project operation failed.';
}

function shouldSkipCatalogDownload(status: ModelCatalogStatus): boolean {
  switch (status) {
    case 'ready':
    case 'downloading':
    case 'validating':
    case 'gated':
      return true;
    case 'available':
    case 'needs-download':
    case 'failed':
      return false;
    default: {
      const exhaustiveStatus: never = status;
      return exhaustiveStatus;
    }
  }
}

function shouldSkipCatalogValidation(status: ModelCatalogStatus): boolean {
  switch (status) {
    case 'ready':
    case 'downloading':
    case 'validating':
    case 'gated':
      return true;
    case 'available':
    case 'needs-download':
    case 'failed':
      return false;
    default: {
      const exhaustiveStatus: never = status;
      return exhaustiveStatus;
    }
  }
}
