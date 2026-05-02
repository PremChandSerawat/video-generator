import { describe, expect, it } from 'vitest';
import {
  createInitialStudioState,
  approveScene,
  finalRenderSucceeded,
  filterRenders,
  generateSceneSucceeded,
  getQueueSummary,
  getModelCatalogByModality,
  getSceneReviewStatus,
  getSelectedScene,
  getStudioMetrics,
  getStudioWorkflowSteps,
  getSettingsValidation,
  installDemoModel,
  installLocalModelFailed,
  installLocalModelStarted,
  installLocalModelSucceeded,
  markCatalogDownloadStarted,
  markCatalogInstallFailed,
  markCatalogInstallStarted,
  markCatalogInstallSucceeded,
  applyModelDownloadProgressEvent,
  selectScene,
  updateExportSettings,
  updateModelSettings,
  startSceneGeneration,
  applyJobProgressEvent,
  type ModelCatalogItem
} from './studioState';

const testClip = {
  id: 'clip-test',
  url: 'blob://clip-test',
  mimeType: 'video/webm',
  durationSeconds: 2,
  posterUrl: 'data:image/svg+xml,poster',
  frameCount: 48,
  createdAt: '2026-01-01T00:00:00.000Z'
};

describe('studio UI state', () => {
  it('enables generation only after a local model is installed', () => {
    const initial = createInitialStudioState();
    expect(initial.models[0].status).toBe('available');
    expect(initial.canGenerate).toBe(false);

    const installed = installDemoModel(initial);
    expect(installed.models[0].status).toBe('ready');
    expect(installed.canGenerate).toBe(true);
  });

  it('adds a validated local plugin model and reports install failures', () => {
    const installing = installLocalModelStarted(createInitialStudioState());
    expect(installing.jobs[0].status).toBe('running');
    expect(installing.canGenerate).toBe(false);

    const installed = installLocalModelSucceeded(installing, {
      id: 'stable-video-diffusion-local',
      name: 'Stable Video Diffusion',
      version: '1.0.0',
      framework: 'diffusers',
      runtime: 'python',
      installPath: 'C:/models/stable-video-diffusion',
      entry: 'adapter.py',
      capabilities: ['scene-video'],
      resolutions: ['1024x576'],
      preferredHardware: ['cuda'],
      minimumVramGb: 8,
      status: 'ready',
      statusMessage: 'Model validated and ready.'
    });

    expect(installed.selectedModelId).toBe('stable-video-diffusion-local');
    expect(installed.models[0].source).toBe('local-plugin');
    expect(installed.models[0].installPath).toContain('stable-video-diffusion');
    expect(installed.canGenerate).toBe(true);

    const failed = installLocalModelFailed(createInitialStudioState(), 'Plugin entry file not found: adapter.py');
    expect(failed.jobs[0].status).toBe('failed');
    expect(getStudioMetrics(failed).workflowPhase).toBe('failed');
  });

  it('marks matching catalog templates ready when a local model is already installed', () => {
    const state = createInitialStudioState();

    const installed = installLocalModelSucceeded(state, {
      id: 'qwen2-5-7b',
      name: 'Qwen2.5 7B',
      version: '1.0.0',
      framework: 'custom',
      runtime: 'python',
      installPath: 'C:/models/qwen2-5-7b',
      entry: 'adapter.py',
      capabilities: ['text-generation'],
      resolutions: ['1x1'],
      preferredHardware: ['cpu'],
      minimumVramGb: 0,
      status: 'ready',
      statusMessage: 'Model validated and ready.'
    });

    const qwen = installed.modelCatalog.find((model) => model.id === 'qwen2-5-7b');
    expect(qwen?.status).toBe('ready');
    expect(qwen?.statusMessage).toBe('Installed locally and ready to use.');
    expect(installed.selectedCatalogModelId).toBe('qwen2-5-7b');
  });

  it('moves a scene through generating to generated with a video asset', () => {
    const ready = installDemoModel(createInitialStudioState());
    const running = startSceneGeneration(ready, 'scene-1');
    expect(running.scenes[0].status).toBe('generating');
    expect(running.jobs[0].stage).toBe('scene_generation');

    const completed = generateSceneSucceeded(running, 'scene-1', {
      id: 'clip-1',
      url: 'blob://clip-1',
      mimeType: 'video/webm',
      durationSeconds: 2,
      createdAt: '2026-01-01T00:00:00.000Z'
    });

    expect(completed.scenes[0].status).toBe('generated');
    expect(completed.scenes[0].clip?.mimeType).toBe('video/webm');
    expect(completed.jobs[0].status).toBe('succeeded');
  });

  it('applies backend progress events to the matching scene job', () => {
    const ready = installDemoModel(createInitialStudioState());
    const running = startSceneGeneration(ready, 'scene-1');

    const updated = applyJobProgressEvent(running, {
      jobId: 'job-generate-scene-1',
      sceneId: 'scene-1',
      stage: 'python_worker',
      progress: 72,
      status: 'running',
      message: 'Diffusion step 18/25'
    });

    expect(updated.jobs[0]).toMatchObject({
      id: 'job-generate-scene-1',
      sceneId: 'scene-1',
      stage: 'python_worker',
      progress: 72,
      status: 'running',
      message: 'Diffusion step 18/25'
    });
    expect(updated.jobs[0].logs?.at(-1)).toBe('Diffusion step 18/25');
  });

  it('summarizes production dashboard metrics for the studio shell', () => {
    const initial = createInitialStudioState();
    const metrics = getStudioMetrics(initial);

    expect(metrics.totalScenes).toBe(3);
    expect(metrics.generatedScenes).toBe(0);
    expect(metrics.progressPercent).toBe(0);
    expect(metrics.modelReadyLabel).toBe('Model not installed');
    expect(metrics.nextAction).toBe('Install local model');
  });

  it('tracks selected scene, approval, model settings, and next action', () => {
    const ready = installDemoModel(createInitialStudioState());
    const selected = selectScene(ready, 'scene-2');
    expect(getSelectedScene(selected)?.id).toBe('scene-2');

    const tuned = updateModelSettings(selected, {
      resolution: '1280x720',
      durationSeconds: 4,
      stylePreset: 'cinematic',
      seed: 42,
      negativePrompt: 'blur, flicker',
      hardwareMode: 'gpu'
    });
    expect(tuned.modelSettings.seed).toBe(42);
    expect(tuned.modelSettings.hardwareMode).toBe('gpu');

    const withClip = generateSceneSucceeded(tuned, 'scene-2', {
      id: 'clip-2',
      url: 'blob://clip-2',
      mimeType: 'video/webm',
      durationSeconds: 4,
      createdAt: '2026-01-01T00:00:00.000Z'
    });
    expect(getStudioMetrics(withClip).nextAction).toBe('Review generated scenes');

    const approved = approveScene(withClip, 'scene-2');
    expect(getSelectedScene(approved)?.approved).toBe(true);
  });

  it('invalidates a final render when a scene is regenerated', () => {
    const ready = installDemoModel(createInitialStudioState());
    const rendered = finalRenderSucceeded(ready, {
      id: 'final-clip',
      url: 'blob://final',
      mimeType: 'video/webm',
      durationSeconds: 6,
      createdAt: '2026-01-01T00:00:00.000Z'
    });

    const regenerating = startSceneGeneration(rendered, 'scene-1');
    expect(regenerating.finalRender).toBeUndefined();
    expect(regenerating.scenes[0].approved).toBe(false);
  });

  it('reports workflow phases, approval progress, and helper copy for review states', () => {
    const ready = installDemoModel(createInitialStudioState());
    expect(getStudioMetrics(ready).workflowPhase).toBe('scenes_pending');
    expect(getStudioMetrics(ready).primaryActionLabel).toBe('Generate Scenes');

    const generated = ready.scenes.reduce(
      (state, scene, index) => generateSceneSucceeded(state, scene.id, { ...testClip, id: `clip-${index + 1}` }),
      ready
    );
    const generatedMetrics = getStudioMetrics(generated);
    expect(generatedMetrics.workflowPhase).toBe('review_required');
    expect(generatedMetrics.approvedScenes).toBe(0);
    expect(generatedMetrics.approvalPercent).toBe(0);
    expect(generatedMetrics.primaryActionLabel).toBe('Review Next Scene');
    expect(generatedMetrics.helperText).toContain('Review each generated scene');

    const approved = generated.scenes.reduce((state, scene) => approveScene(state, scene.id), generated);
    const approvedMetrics = getStudioMetrics(approved);
    expect(approvedMetrics.workflowPhase).toBe('ready_to_merge');
    expect(approvedMetrics.approvedScenes).toBe(3);
    expect(approvedMetrics.approvalPercent).toBe(100);
    expect(approvedMetrics.primaryActionLabel).toBe('Merge Approved');
  });

  it('maps workflow phases into user-facing creation steps', () => {
    const initial = createInitialStudioState();
    expect(getStudioWorkflowSteps(initial).map((step) => `${step.label}:${step.status}`)).toEqual([
      'Choose Model:active',
      'Generate Scenes:blocked',
      'Review:pending',
      'Merge:pending',
      'Export:pending'
    ]);

    const ready = installDemoModel(initial);
    expect(getStudioWorkflowSteps(ready).map((step) => `${step.label}:${step.status}`)).toEqual([
      'Choose Model:complete',
      'Generate Scenes:active',
      'Review:pending',
      'Merge:pending',
      'Export:pending'
    ]);

    const generated = ready.scenes.reduce(
      (state, scene, index) => generateSceneSucceeded(state, scene.id, { ...testClip, id: `clip-${index + 1}` }),
      ready
    );
    const approved = generated.scenes.reduce((state, scene) => approveScene(state, scene.id), generated);
    const rendered = finalRenderSucceeded(approved, { ...testClip, id: 'final-render' });
    expect(getStudioWorkflowSteps(rendered).map((step) => `${step.label}:${step.status}`)).toEqual([
      'Choose Model:complete',
      'Generate Scenes:complete',
      'Review:complete',
      'Merge:complete',
      'Export:active'
    ]);
  });

  it('normalizes scene review labels for the creation workflow', () => {
    const ready = installDemoModel(createInitialStudioState());
    expect(getSceneReviewStatus(ready.scenes[0], false)).toEqual({ label: 'Draft', status: 'draft' });

    const running = startSceneGeneration(ready, 'scene-1');
    expect(getSceneReviewStatus(running.scenes[0], false)).toEqual({ label: 'Generating', status: 'rendering' });

    const generated = generateSceneSucceeded(running, 'scene-1', testClip);
    expect(getSceneReviewStatus(generated.scenes[0], false)).toEqual({ label: 'Needs Review', status: 'queued' });

    const approved = approveScene(generated, 'scene-1');
    expect(getSceneReviewStatus(approved.scenes[0], false)).toEqual({ label: 'Approved', status: 'completed' });

    const rendered = finalRenderSucceeded(approved, { ...testClip, id: 'final-render' });
    expect(getSceneReviewStatus(rendered.scenes[0], Boolean(rendered.finalRender))).toEqual({ label: 'Merged', status: 'ready' });
  });

  it('tracks production affordance state for posters, export settings, active jobs, and setting validation', () => {
    const initial = createInitialStudioState();
    expect(initial.exportSettings).toEqual({
      format: 'webm',
      quality: 'standard',
      resolution: '1024x576',
      destinationLabel: 'Local downloads folder',
      estimatedSizeMb: 18
    });

    const ready = installDemoModel(initial);
    const running = startSceneGeneration(ready, 'scene-1');
    const runningMetrics = getStudioMetrics(running);
    expect(runningMetrics.activeJob?.label).toBe('Generate Opening');
    expect(runningMetrics.activeJob?.etaLabel).toBe('about 8s remaining');

    const generated = generateSceneSucceeded(running, 'scene-1', testClip);
    expect(generated.scenes[0].clip?.posterUrl).toContain('data:image');
    expect(generated.scenes[0].clip?.frameCount).toBe(48);

    const exportReady = updateExportSettings(generated, { quality: 'high', resolution: '1920x1080' });
    expect(exportReady.exportSettings.quality).toBe('high');
    expect(exportReady.exportSettings.estimatedSizeMb).toBeGreaterThan(generated.exportSettings.estimatedSizeMb);

    const invalid = updateModelSettings(exportReady, { seed: -1, durationSeconds: 0 });
    expect(getSettingsValidation(invalid).valid).toBe(false);
    expect(getSettingsValidation(invalid).messages).toContain('Seed must be 0 or greater.');
    expect(getSettingsValidation(invalid).messages).toContain('Duration must be between 1 and 12 seconds.');
  });

  it('seeds Stitch production views with projects, renders, queue, job detail, versions, and share settings', () => {
    const state = createInitialStudioState();

    expect(state.activeView).toBe('workspace');
    expect(state.projects.some((project) => project.status === 'rendering')).toBe(true);
    expect(filterRenders(state, 'completed').every((render) => render.status === 'completed')).toBe(true);
    expect(getQueueSummary(state)).toEqual({
      total: 4,
      rendering: 1,
      failed: 1,
      queued: 1,
      completed: 1
    });
    expect(state.selectedJobId).toBe('job-neon-drift');
    expect(state.jobDetail.pipeline.map((step) => step.label)).toEqual(['Story', 'Scene', 'Actor', 'Voice', 'Render', 'Merge']);
    expect(state.versionHistory[0].changes[0].label).toBe('AI Script & Dialogue');
    expect(state.shareSettings.channelPresets.some((preset) => preset.selected && preset.label === 'YouTube 4K Ultra')).toBe(true);
  });

  it('seeds a real model catalog with source URLs, licenses, and all required modalities', () => {
    const state = createInitialStudioState();
    expect(state.activeView).toBe('workspace');

    const catalog = state.modelCatalog;
    expect(catalog).toHaveLength(4);
    expect(catalog.every((model) => model.sourceUrl.startsWith('https://'))).toBe(true);
    expect(catalog.every((model) => model.license.length > 0)).toBe(true);
    expect(catalog.every((model) => model.installMode === 'template')).toBe(true);
    expect(catalog.every((model) => model.templateFolder && model.requiredLocalFiles?.length)).toBe(true);
    expect(catalog.some((model) => model.id === 'wan2-1-t2v-1-3b' && model.modality === 'video')).toBe(true);
    expect(catalog.some((model) => model.id === 'tiny-stable-diffusion' && model.modality === 'image')).toBe(true);
    expect(catalog.some((model) => model.id === 'qwen2-5-7b' && model.modality === 'text')).toBe(true);
    expect(catalog.find((model) => model.id === 'wan2-1-t2v-1-3b')?.requiredLocalFiles).toEqual(['weights/model_index.json']);
    expect(catalog.find((model) => model.id === 'wan2-1-t2v-1-3b')?.framework).toBe('Diffusers');
    expect(catalog.find((model) => model.id === 'wan2-1-t2v-1-3b')?.hardwareLabel).toContain('8 GB VRAM minimum');
    expect(catalog.find((model) => model.id === 'qwen2-5-7b')?.sourceUrl).toContain('Qwen2.5-7B-Instruct-Q4_K_M-GGUF');
    expect(catalog.find((model) => model.id === 'qwen2-5-7b')?.framework).toBe('Custom plugin');
    expect(catalog.find((model) => model.id === 'mistral-7b-instruct')?.sourceUrl).toContain('Mistral-7B-Instruct-v0.3-Q4_K_M-GGUF');
    expect(catalog.find((model) => model.id === 'tiny-stable-diffusion')?.sourceUrl).toContain('tiny-stable-diffusion-pipe');
    expect(catalog.some((model) => model.id === 'flux-1-schnell' || model.id === 'ltx-video' || model.id === 'qwen-image' || model.id === 'llama-3-1')).toBe(false);

    const modalities = new Set<ModelCatalogItem['modality']>(catalog.map((model) => model.modality));
    expect(modalities).toEqual(new Set(['video', 'image', 'text']));
    expect(getModelCatalogByModality(state, 'video').every((model) => model.modality === 'video')).toBe(true);
    expect(getModelCatalogByModality(state, 'all')).toHaveLength(catalog.length);
  });

  it('tracks catalog view routing and honest install states without fake ready status', () => {
    const state = createInitialStudioState();
    const modelsView = selectScene({ ...state, activeView: 'models' }, state.selectedSceneId);
    expect(modelsView.activeView).toBe('models');

    const validating = markCatalogInstallStarted(modelsView, 'wan2-1-t2v-1-3b');
    expect(validating.modelCatalog.find((model) => model.id === 'wan2-1-t2v-1-3b')?.status).toBe('validating');
    expect(validating.modelCatalog.find((model) => model.id === 'wan2-1-t2v-1-3b')?.progressPercent).toBe(70);

    const downloading = markCatalogDownloadStarted(modelsView, 'wan2-1-t2v-1-3b');
    const downloadingWan = downloading.modelCatalog.find((model) => model.id === 'wan2-1-t2v-1-3b');
    expect(downloadingWan?.status).toBe('downloading');
    expect(downloadingWan?.progressPercent).toBe(35);
    expect(downloadingWan?.statusMessage).toContain('Downloading');

    const progressUpdated = applyModelDownloadProgressEvent(downloading, {
      templateId: 'wan2-1-t2v-1-3b',
      stage: 'downloading',
      progress: 58,
      message: 'Downloaded 2 of 5 files',
      file: 'unet/diffusion_pytorch_model.safetensors',
      downloadedFiles: 2,
      totalFiles: 5
    });
    const progressWan = progressUpdated.modelCatalog.find((model) => model.id === 'wan2-1-t2v-1-3b');
    expect(progressWan?.status).toBe('downloading');
    expect(progressWan?.progressPercent).toBe(58);
    expect(progressWan?.statusMessage).toContain('Downloaded 2 of 5 files');

    const progressValidating = applyModelDownloadProgressEvent(progressUpdated, {
      templateId: 'wan2-1-t2v-1-3b',
      stage: 'validating',
      progress: 95,
      message: 'Validating downloaded model files'
    });
    const validatingWan = progressValidating.modelCatalog.find((model) => model.id === 'wan2-1-t2v-1-3b');
    expect(validatingWan?.status).toBe('validating');
    expect(validatingWan?.progressPercent).toBe(95);

    const needsDownload = markCatalogInstallFailed(progressValidating, 'wan2-1-t2v-1-3b', 'Model files missing: weights/model.safetensors');
    const wan = needsDownload.modelCatalog.find((model) => model.id === 'wan2-1-t2v-1-3b');
    expect(wan?.status).toBe('needs-download');
    expect(wan?.progressPercent).toBeUndefined();
    expect(wan?.statusMessage).toContain('Wan2.1 T2V 1.3B Diffusers is not installed yet');
    expect(wan?.statusMessage).toContain('weights/model.safetensors');
    expect(needsDownload.canGenerate).toBe(false);

    const qwenNeedsDownload = markCatalogInstallFailed(progressValidating, 'qwen2-5-7b', 'Model files missing: weights/model.gguf');
    const qwenNeedsDownloadModel = qwenNeedsDownload.modelCatalog.find((model) => model.id === 'qwen2-5-7b');
    expect(qwenNeedsDownloadModel?.status).toBe('needs-download');
    expect(qwenNeedsDownloadModel?.statusMessage).toBe('Qwen2.5 7B is not installed yet. Missing `weights/model.gguf`. Choose Set up model to download it, or place the file in the template folder and check again.');

    const downloadFailed = markCatalogInstallFailed(progressValidating, 'qwen2-5-7b', 'Could not download qwen2.5-7b-instruct-q4_k_m.gguf from Hugging Face with curl: connection reset');
    const qwen = downloadFailed.modelCatalog.find((model) => model.id === 'qwen2-5-7b');
    expect(qwen?.status).toBe('failed');
    expect(qwen?.statusMessage).toContain('Could not download qwen2.5-7b-instruct-q4_k_m.gguf');

    const ready = markCatalogInstallSucceeded(needsDownload, 'tiny-stable-diffusion', 'tiny-stable-diffusion');
    expect(ready.modelCatalog.find((model) => model.id === 'tiny-stable-diffusion')?.status).toBe('ready');
    expect(ready.selectedModelId).toBe('tiny-stable-diffusion');
  });
});
