import { describe, expect, it } from 'vitest';
import {
  ModelHealthResultSchema,
  ModelInstallResultSchema,
  RunLocalSceneGenerationSchema,
  InstallCatalogModelSchema,
  ScriptGenerationConfigSchema,
  StoryVideoTurnSchema,
  ValidateModelFolderSchema,
  allowedIpcChannels
} from './ipcContracts';

describe('local model IPC contracts', () => {
  it('allows local model install, health, and generation channels', () => {
    expect(allowedIpcChannels).toContain('models:chooseAndInstall');
    expect(allowedIpcChannels).toContain('models:validateFolder');
    expect(allowedIpcChannels).toContain('models:installCatalogModel');
    expect(allowedIpcChannels).toContain('models:downloadCatalogModel');
    expect(allowedIpcChannels).toContain('models:health');
    expect(allowedIpcChannels).toContain('jobs:runLocalSceneGeneration');
  });

  it('validates folder and generation request payloads', () => {
    expect(ValidateModelFolderSchema.parse({ folderPath: 'C:/models/plugin' }).folderPath).toBe('C:/models/plugin');
    expect(InstallCatalogModelSchema.parse({ templateId: 'wan2-1-t2v-1-3b' }).templateId).toBe('wan2-1-t2v-1-3b');
    expect(() => InstallCatalogModelSchema.parse({ templateId: '../plugins/models/wan2-1-t2v-1-3b' })).toThrow();
    expect(
      RunLocalSceneGenerationSchema.parse({
        projectId: 'project-1',
        scene: { id: 'scene-1', title: 'Opening', summary: 'Neon alley', durationSeconds: 2 },
        modelId: 'stable-video-diffusion-local',
        settings: { seed: 1234 }
      }).settings.seed
    ).toBe(1234);
  });

  it('validates structured script generation config payloads', () => {
    const config = ScriptGenerationConfigSchema.parse({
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
    });

    expect(config).toMatchObject({ category: 'short-film', genre: 'thriller', sceneCount: 5 });
    expect(() => ScriptGenerationConfigSchema.parse({ category: 'short-film', genre: 'thriller', sceneCount: 0 })).toThrow();
    expect(
      StoryVideoTurnSchema.parse({
        projectId: 'project-1',
        action: 'message',
        message: 'A detective follows a signal.',
        textModelId: 'qwen2-5-7b',
        workflowVariables: { scriptConfig: config }
      }).workflowVariables.scriptConfig?.genre
    ).toBe('thriller');
  });

  it('allows only the single story-video workflow IPC channel', () => {
    expect(allowedIpcChannels).toContain('projects:storyVideoTurn');
    expect(allowedIpcChannels).not.toContain('projects:generateScript');
    expect(allowedIpcChannels).not.toContain('projects:generateCharacters');
    expect(allowedIpcChannels).not.toContain('projects:breakIntoScenes');
    expect(allowedIpcChannels).not.toContain('projects:sendPrompt');
    expect(allowedIpcChannels).not.toContain('projects:runStoryVideoFlow');
  });

  it('validates install and health results returned to the renderer', () => {
    const install = ModelInstallResultSchema.parse({
      ok: true,
      manifest: {
        id: 'stable-video-diffusion-local',
        name: 'Stable Video Diffusion',
        version: '1.0.0',
        schemaVersion: 1,
        pluginApiVersion: '1.x',
        runtime: 'python',
        framework: 'diffusers',
        entry: 'adapter.py',
        capabilities: ['scene-video'],
        permissions: ['read-model-files'],
        supportedMedia: { maxDurationSeconds: 8, frameRates: [24], resolutions: ['1024x576'] },
        hardware: { preferred: ['cpu'], minimumVramGb: 0 },
        lifecycle: ['validate', 'generate', 'health'],
        checksums: [],
        license: 'test',
        signed: true,
        inputs: { prompt: 'string' },
        outputs: { clip: 'video/mp4' }
      },
      model: {
        id: 'stable-video-diffusion-local',
        name: 'Stable Video Diffusion',
        version: '1.0.0',
        framework: 'diffusers',
        runtime: 'python',
        installPath: 'C:/models/plugin',
        entry: 'adapter.py',
        capabilities: ['scene-video'],
        resolutions: ['1024x576'],
        preferredHardware: ['cpu'],
        minimumVramGb: 0,
        status: 'ready',
        statusMessage: 'Model validated and ready.'
      }
    });
    expect(install.ok).toBe(true);

    const health = ModelHealthResultSchema.parse({
      ok: true,
      worker: { workerId: 'video-runner-local', devices: [{ id: 'cpu-0', backend: 'cpu', vramGb: 0 }], frameworks: ['diffusers'] }
    });
    expect(health.ok).toBe(true);
  });
});
