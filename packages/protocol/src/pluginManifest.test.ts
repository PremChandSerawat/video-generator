import { describe, expect, it } from 'vitest';
import { validateModelPluginManifest } from './pluginManifest';

describe('model plugin manifest contract', () => {
  it('accepts signed local plugins with lifecycle hooks and media constraints', () => {
    const result = validateModelPluginManifest({
      id: 'stable-video-diffusion-local',
      name: 'Stable Video Diffusion',
      version: '1.0.0',
      schemaVersion: 1,
      pluginApiVersion: '1.x',
      runtime: 'python',
      framework: 'diffusers',
      entry: 'adapter.py',
      capabilities: ['image-to-video', 'scene-video'],
      permissions: ['read-model-files', 'write-artifacts'],
      supportedMedia: { maxDurationSeconds: 8, frameRates: [24, 30], resolutions: ['1024x576'] },
      hardware: { preferred: ['cuda', 'metal'], minimumVramGb: 8 },
      lifecycle: ['install', 'validate', 'load', 'warmup', 'generate', 'cancel', 'unload', 'health'],
      checksums: ['sha256:model-file'],
      license: 'custom-research',
      signed: true,
      inputs: { prompt: 'string' },
      outputs: { clip: 'video/mp4' }
    });

    expect(result.ok).toBe(true);
  });

  it('preserves optional local download metadata for catalog-managed installs', () => {
    const result = validateModelPluginManifest({
      id: 'qwen-gguf',
      name: 'Qwen GGUF',
      version: '1.0.0',
      schemaVersion: 1,
      pluginApiVersion: '1.x',
      runtime: 'python',
      framework: 'custom',
      entry: 'adapter.py',
      capabilities: ['text-generation'],
      permissions: ['read-model-files'],
      supportedMedia: { maxDurationSeconds: 1, frameRates: [1], resolutions: ['1x1'] },
      hardware: { preferred: ['cpu'], minimumVramGb: 0 },
      lifecycle: ['install', 'validate', 'generate', 'health'],
      checksums: ['sha256:download-required'],
      license: 'Apache 2.0',
      signed: true,
      sourceUrl: 'https://huggingface.co/example/qwen-gguf',
      requiresHuggingFaceAuth: true,
      localFiles: ['weights/model.gguf'],
      localFileMinimumBytes: { 'weights/model.gguf': 1024 },
      downloadFiles: [{ repoFile: 'qwen-q4_k_m.gguf', localFile: 'weights/model.gguf' }],
      inputs: { prompt: 'string' },
      outputs: { text: 'text/plain' }
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.manifest.requiresHuggingFaceAuth).toBe(true);
    expect(result.manifest.downloadFiles).toEqual([{ repoFile: 'qwen-q4_k_m.gguf', localFile: 'weights/model.gguf' }]);
    expect(result.manifest.localFileMinimumBytes?.['weights/model.gguf']).toBe(1024);
  });

  it('rejects unsigned production plugins outside developer mode', () => {
    const result = validateModelPluginManifest({
      id: 'unsafe',
      name: 'Unsafe',
      version: '1.0.0',
      schemaVersion: 1,
      pluginApiVersion: '1.x',
      runtime: 'python',
      framework: 'onnx',
      entry: 'adapter.py',
      capabilities: ['scene-video'],
      permissions: ['read-model-files'],
      supportedMedia: { maxDurationSeconds: 4, frameRates: [24], resolutions: ['512x512'] },
      hardware: { preferred: ['cpu'], minimumVramGb: 0 },
      lifecycle: ['validate', 'generate', 'cancel', 'health'],
      checksums: [],
      license: 'unknown',
      signed: false,
      inputs: { prompt: 'string' },
      outputs: { clip: 'video/mp4' }
    });

    expect(result.ok).toBe(false);
    expect(result.errors).toContain('Plugin must be signed unless developer mode is enabled.');
  });
});
