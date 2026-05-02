import { beforeEach, describe, expect, it } from 'vitest';
import { createStudioStore } from './useStudioStore';
import type { GeneratedClip, InstalledLocalModelInput } from '../lib/studioState';
import type { ScriptGenerationConfig } from '../../../../../packages/protocol/src/ipcContracts';

const installedModel: InstalledLocalModelInput = {
  id: 'tiny-stable-diffusion',
  name: 'Tiny Stable Diffusion Pipeline',
  version: '1.0.0',
  framework: 'diffusers',
  runtime: 'python',
  installPath: 'C:/models/tiny-stable-diffusion',
  entry: 'adapter.py',
  capabilities: ['text-to-image'],
  resolutions: ['1024x1024'],
  preferredHardware: ['cuda'],
  minimumVramGb: 8,
  status: 'ready',
  statusMessage: 'Model validated and ready.'
};

const testClip: GeneratedClip = {
  id: 'clip-test',
  url: 'blob://clip-test',
  mimeType: 'video/webm',
  durationSeconds: 2,
  createdAt: '2026-01-01T00:00:00.000Z'
};

describe('studio Zustand store', () => {
  beforeEach(() => {
    createStudioStore({
      createInstallClient: () => ({
        chooseAndInstall: async () => ({ ok: true, model: installedModel, manifest: {} as never }),
        downloadCatalogModel: async () => ({ ok: true, model: installedModel, manifest: {} as never }),
        health: async () => ({ ok: true, worker: { workerId: 'test', devices: [], frameworks: [] } }),
        installCatalogModel: async () => ({ ok: false, errors: ['Model files missing: weights/model_index.json'] }),
        listInstalled: async () => []
      }),
      generateSceneClip: async () => testClip,
      generateFinalClip: async () => ({ ...testClip, id: 'final-test' }),
      getDesktopApi: () => undefined,
      openExternal: () => undefined,
      downloadClip: () => undefined
    }).getState().reset();
  });

  it('routes views and scene selection through store actions', () => {
    const store = createStudioStore();

    store.getState().setView('models');
    store.getState().selectSceneById('scene-2');

    expect(store.getState().activeView).toBe('models');
    expect(store.getState().selectedSceneId).toBe('scene-2');
  });

  it('installs local models through the injected install client', async () => {
    const store = createStudioStore({
      createInstallClient: () => ({
        chooseAndInstall: async () => ({ ok: true, model: installedModel, manifest: {} as never }),
        downloadCatalogModel: async () => ({ ok: false, errors: ['not used'] }),
        health: async () => ({ ok: true, worker: { workerId: 'test', devices: [], frameworks: [] } }),
        installCatalogModel: async () => ({ ok: false, errors: ['not used'] }),
        listInstalled: async () => []
      })
    });

    await store.getState().installLocalModel();

    expect(store.getState().selectedModelId).toBe('tiny-stable-diffusion');
    expect(store.getState().canGenerate).toBe(true);
  });

  it('installs the deterministic demo model for offline end-to-end previews', async () => {
    const store = createStudioStore();

    store.getState().installDemoModel();

    expect(store.getState().selectedModelId).toBe('fake-local-video-model');
    expect(store.getState().models.find((model) => model.id === 'fake-local-video-model')?.status).toBe('ready');
    expect(store.getState().canGenerate).toBe(true);
  });

  it('marks catalog templates as needs-download when weights are missing', async () => {
    const store = createStudioStore({
      createInstallClient: () => ({
        chooseAndInstall: async () => ({ ok: false, errors: ['not used'] }),
        downloadCatalogModel: async () => ({ ok: false, errors: ['not used'] }),
        health: async () => ({ ok: true, worker: { workerId: 'test', devices: [], frameworks: [] } }),
        installCatalogModel: async () => ({ ok: false, errors: ['Model files missing: weights/model_index.json'] }),
        listInstalled: async () => []
      })
    });

    await store.getState().installCatalogModel('wan2-1-t2v-1-3b');

    const wan = store.getState().modelCatalog.find((model) => model.id === 'wan2-1-t2v-1-3b');
    expect(wan?.status).toBe('needs-download');
    expect(wan?.statusMessage).toContain('Wan2.1 T2V 1.3B Diffusers is not installed yet');
  });

  it('downloads catalog model weights and selects the validated model', async () => {
    const store = createStudioStore({
      createInstallClient: () => ({
        chooseAndInstall: async () => ({ ok: false, errors: ['not used'] }),
        downloadCatalogModel: async () => ({ ok: true, model: installedModel, manifest: {} as never }),
        health: async () => ({ ok: true, worker: { workerId: 'test', devices: [], frameworks: [] } }),
        installCatalogModel: async () => ({ ok: false, errors: ['not used'] }),
        listInstalled: async () => []
      })
    });

    await store.getState().downloadCatalogModel('tiny-stable-diffusion');

    expect(store.getState().selectedModelId).toBe('tiny-stable-diffusion');
    expect(store.getState().modelCatalog.find((model) => model.id === 'tiny-stable-diffusion')?.status).toBe('ready');
  });

  it('shows final render progress immediately while merging approved scenes', async () => {
    let finishMerge!: (clip: GeneratedClip) => void;
    const mergeStarted = new Promise<GeneratedClip>((resolve) => {
      finishMerge = resolve;
    });
    const store = createStudioStore({
      generateFinalClip: async () => mergeStarted
    });
    store.getState().installDemoModel();
    store.setState((current) => ({
      scenes: current.scenes.map((scene) => ({
        ...scene,
        status: 'generated',
        approved: true,
        clip: { ...testClip, id: `clip-${scene.id}` }
      }))
    }));

    const mergePromise = store.getState().generateFinalRender();

    expect(store.getState().activeView).toBe('workspace');
    expect(store.getState().jobs.find((job) => job.id === 'job-final-render')).toMatchObject({
      status: 'running',
      message: 'Merging approved scenes into the final preview...'
    });
    finishMerge({ ...testClip, id: 'final-test' });
    await mergePromise;
    expect(store.getState().activeView).toBe('share');
    expect(store.getState().finalRender?.id).toBe('final-test');
  });

  it('syncs already-installed catalog models on startup refresh', async () => {
    const store = createStudioStore({
      createInstallClient: () => ({
        chooseAndInstall: async () => ({ ok: false, errors: ['not used'] }),
        downloadCatalogModel: async () => ({ ok: false, errors: ['not used'] }),
        health: async () => ({ ok: true, worker: { workerId: 'test', devices: [], frameworks: [] } }),
        installCatalogModel: async () => ({ ok: false, errors: ['not used'] }),
        listInstalled: async () => [installedModel]
      })
    });

    await store.getState().refreshInstalledModels();

    expect(store.getState().selectedModelId).toBe('tiny-stable-diffusion');
    expect(store.getState().canGenerate).toBe(true);
    expect(store.getState().modelCatalog.find((model) => model.id === 'tiny-stable-diffusion')?.status).toBe('ready');
  });

  it('does not download or validate catalog models that are already ready', async () => {
    let downloadCalls = 0;
    let validationCalls = 0;
    const store = createStudioStore({
      createInstallClient: () => ({
        chooseAndInstall: async () => ({ ok: false, errors: ['not used'] }),
        downloadCatalogModel: async () => {
          downloadCalls += 1;
          return { ok: false, errors: ['should not download ready model'] };
        },
        health: async () => ({ ok: true, worker: { workerId: 'test', devices: [], frameworks: [] } }),
        installCatalogModel: async () => {
          validationCalls += 1;
          return { ok: false, errors: ['should not validate ready model'] };
        },
        listInstalled: async () => [installedModel]
      })
    });

    await store.getState().refreshInstalledModels();
    await store.getState().downloadCatalogModel('tiny-stable-diffusion');
    await store.getState().installCatalogModel('tiny-stable-diffusion');

    expect(downloadCalls).toBe(0);
    expect(validationCalls).toBe(0);
    expect(store.getState().modelCatalog.find((model) => model.id === 'tiny-stable-diffusion')?.status).toBe('ready');
  });

  it('generates a scene with injected local generation', async () => {
    const store = createStudioStore({
      generateSceneClip: async () => testClip
    });
    store.getState().installLocalModelSucceeded(installedModel);

    await store.getState().generateScene('scene-1');

    const scene = store.getState().scenes.find((candidate) => candidate.id === 'scene-1');
    expect(scene?.status).toBe('generated');
    expect(scene?.clip?.id).toBe('clip-test');
  });

  it('exposes backend progress events as observable studio job updates', () => {
    const store = createStudioStore();
    store.getState().installLocalModelSucceeded(installedModel);

    store.getState().applyJobProgress({
      jobId: 'job-generate-scene-2',
      sceneId: 'scene-2',
      stage: 'python_worker',
      progress: 45,
      status: 'running',
      message: 'Loading pipeline'
    });

    expect(store.getState().jobs[0]).toMatchObject({ id: 'job-generate-scene-2', sceneId: 'scene-2', progress: 45, message: 'Loading pipeline' });
  });

  it('exposes model download progress events as live catalog updates', () => {
    const store = createStudioStore();

    store.getState().applyModelDownloadProgress({
      templateId: 'tiny-stable-diffusion',
      stage: 'downloading',
      progress: 64,
      message: 'Downloaded 3 of 4 files',
      file: 'model_index.json',
      downloadedFiles: 3,
      totalFiles: 4
    });

    const imageModel = store.getState().modelCatalog.find((model) => model.id === 'tiny-stable-diffusion');
    expect(imageModel?.status).toBe('downloading');
    expect(imageModel?.progressPercent).toBe(64);
    expect(imageModel?.statusMessage).toContain('Downloaded 3 of 4 files');
  });

  it('passes the selected text model through project prompt actions', async () => {
    let receivedModelId: string | undefined;
    const store = createStudioStore({
      createProjectClient: () => ({
        create: async () => { throw new Error('not used'); },
        delete: async () => ({ ok: true }),
        get: async () => undefined,
        list: async () => [],
        storyVideoTurn: async (input) => {
          receivedModelId = input.textModelId;
          return { runId: 'graph-run-1', status: 'awaiting_user', projectId: input.projectId, threadId: `project:${input.projectId}:story-video`, currentStage: 'script', furthestStageReached: 'script', allowedActions: ['message'], project: {
            id: input.projectId,
            title: 'Prompt Project',
            description: '',
            status: 'draft',
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
            settings: { language: 'EN-US', aspectRatio: '16:9', resolution: '1024x576', seed: 1, stylePreset: 'cinematic', textModelId: input.textModelId },
            scripts: [],
            characters: [],
            scenes: [],
            chatMessages: [],
            promptRuns: []
          } };
        },
        update: async () => { throw new Error('not used'); }
      })
    });

    await store.getState().sendProjectPrompt({ projectId: 'project-text', prompt: 'Help me revise', target: 'general', modelId: 'qwen2-5-7b' });

    expect(receivedModelId).toBe('qwen2-5-7b');
    expect(store.getState().selectedProject?.settings.textModelId).toBe('qwen2-5-7b');
  });

  it('passes script generation config through project script actions', async () => {
    const scriptConfig = {
      category: 'short-film',
      genre: 'thriller',
      tone: 'suspenseful',
      audience: 'young-adults',
      durationSeconds: 60,
      sceneCount: 5,
      structure: 'three-act',
      language: 'EN-US',
      stylePreset: 'neon noir',
      format: 'vertical-social',
      constraints: 'No voiceover.'
    } as const;
    let receivedConfig: ScriptGenerationConfig | undefined;
    const store = createStudioStore({
      createProjectClient: () => ({
        create: async () => { throw new Error('not used'); },
        delete: async () => ({ ok: true }),
        get: async () => undefined,
        list: async () => [],
        storyVideoTurn: async (input) => {
          receivedConfig = input.workflowVariables?.scriptConfig;
          return { runId: 'graph-run-1', status: 'awaiting_user', projectId: input.projectId, threadId: `project:${input.projectId}:story-video`, currentStage: 'script', furthestStageReached: 'script', allowedActions: ['message'], project: {
            id: input.projectId,
            title: 'Prompt Project',
            description: '',
            status: 'draft',
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
            settings: { language: 'EN-US', aspectRatio: '16:9', resolution: '1024x576', seed: 1, stylePreset: 'cinematic', textModelId: input.textModelId, scriptConfig: input.workflowVariables?.scriptConfig },
            scripts: [],
            characters: [],
            scenes: [],
            chatMessages: [],
            promptRuns: []
          } };
        },
        update: async () => { throw new Error('not used'); }
      })
    });

    await store.getState().generateProjectScript('project-text', 'Write the script.', scriptConfig, 'qwen2-5-7b');

    expect(receivedConfig).toEqual(scriptConfig);
    expect(store.getState().selectedProject?.settings.scriptConfig).toEqual(scriptConfig);
  });
});
