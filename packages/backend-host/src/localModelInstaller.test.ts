import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PluginRegistry } from '../../core/src/plugins/pluginRegistry';
import { LocalModelInstaller } from './localModelInstaller';

describe('LocalModelInstaller', () => {
  it('validates and registers a plugin folder with a model.plugin.json manifest', async () => {
    const plugins = new PluginRegistry();
    const installer = new LocalModelInstaller(plugins);

    const result = await installer.installFromFolder(path.resolve('plugins/models/stable-video-diffusion'));

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.model.id).toBe('stable-video-diffusion-local');
    expect(result.model.status).toBe('ready');
    expect(result.model.capabilities).toContain('scene-video');
    expect(plugins.resolve('stable-video-diffusion-local').manifest.name).toBe('Stable Video Diffusion');
  });

  it('rejects folders without a readable manifest', async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'video-model-missing-manifest-'));
    const installer = new LocalModelInstaller(new PluginRegistry());

    const result = await installer.installFromFolder(tempDir);

    expect(result.ok).toBe(false);
    if (result.ok) {
      return;
    }
    expect(result.errors[0]).toContain('Could not read model.plugin.json');
  });

  it('rejects catalog templates until required local model files exist', async () => {
    const templateDir = await fs.mkdtemp(path.join(os.tmpdir(), 'video-model-missing-weights-'));
    const wanDir = path.resolve('plugins/models/wan2-1-t2v-1-3b');
    await fs.copyFile(path.join(wanDir, 'model.plugin.json'), path.join(templateDir, 'model.plugin.json'));
    await fs.copyFile(path.join(wanDir, 'adapter.py'), path.join(templateDir, 'adapter.py'));

    const installer = new LocalModelInstaller(new PluginRegistry());
    const result = await installer.installFromFolder(templateDir);

    expect(result.ok).toBe(false);
    if (result.ok) {
      return;
    }
    expect(result.errors).toContain('Model files missing: weights/model_index.json');
  });

  it('rejects undersized required model files as incomplete downloads', async () => {
    const templateDir = await fs.mkdtemp(path.join(os.tmpdir(), 'video-model-incomplete-weights-'));
    await fs.mkdir(path.join(templateDir, 'weights'), { recursive: true });
    await fs.writeFile(path.join(templateDir, 'adapter.py'), 'def generate(): pass\n');
    await fs.writeFile(path.join(templateDir, 'weights', 'model.gguf'), 'tiny');
    await fs.writeFile(path.join(templateDir, 'model.plugin.json'), JSON.stringify({
      id: 'incomplete-model',
      name: 'Incomplete Model',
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
      checksums: [],
      license: 'Apache 2.0',
      signed: true,
      localFiles: ['weights/model.gguf'],
      localFileMinimumBytes: { 'weights/model.gguf': 1024 },
      inputs: { prompt: 'string' },
      outputs: { text: 'text/plain' }
    }));

    const installer = new LocalModelInstaller(new PluginRegistry());
    const result = await installer.installFromFolder(templateDir);

    expect(result.ok).toBe(false);
    if (result.ok) {
      return;
    }
    expect(result.errors[0]).toContain('Model file incomplete: weights/model.gguf');
    expect(result.errors[0]).toContain('expected at least 1 KB');
  });

  it('downloads catalog weights into the template weights folder before validation', async () => {
    const templateDir = await fs.mkdtemp(path.join(os.tmpdir(), 'video-model-download-'));
    await fs.writeFile(path.join(templateDir, 'adapter.py'), 'def generate(): pass\n');
    await fs.writeFile(path.join(templateDir, 'model.plugin.json'), JSON.stringify({
      id: 'download-test-model',
      name: 'Download Test Model',
      version: '1.0.0',
      schemaVersion: 1,
      pluginApiVersion: '1.x',
      runtime: 'python',
      framework: 'diffusers',
      entry: 'adapter.py',
      capabilities: ['text-to-image'],
      permissions: ['read-model-files'],
      supportedMedia: { maxDurationSeconds: 1, frameRates: [1], resolutions: ['1024x1024'] },
      hardware: { preferred: ['cpu'], minimumVramGb: 0 },
      lifecycle: ['install', 'validate', 'generate', 'health'],
      checksums: [],
      license: 'Apache 2.0',
      signed: true,
      sourceUrl: 'https://huggingface.co/example/download-test-model',
      localFiles: ['weights/model_index.json'],
      inputs: { prompt: 'string' },
      outputs: { image: 'image/png' }
    }));
    const installer = new LocalModelInstaller(new PluginRegistry(), {
      runCommand: async (_command, args) => {
        expect(args).toContain('example/download-test-model');
        const targetDir = args.at(-1);
        expect(targetDir).toBe(path.join(templateDir, 'weights'));
        if (!targetDir) {
          throw new Error('Missing target dir');
        }
        await fs.mkdir(targetDir, { recursive: true });
        await fs.writeFile(path.join(targetDir, 'model_index.json'), '{}');
        return { exitCode: 0, stdout: 'downloaded', stderr: '' };
      }
    });

    const result = await installer.downloadWeightsAndInstall(templateDir);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.model.id).toBe('download-test-model');
    expect(result.model.status).toBe('ready');
  });

  it('does not report a stale undersized GGUF file as a completed download', async () => {
    const templateDir = await fs.mkdtemp(path.join(os.tmpdir(), 'video-model-stale-gguf-'));
    await fs.mkdir(path.join(templateDir, 'weights'), { recursive: true });
    await fs.writeFile(path.join(templateDir, 'adapter.py'), 'def generate(): pass\n');
    await fs.writeFile(path.join(templateDir, 'weights', 'model.gguf'), 'partial');
    await fs.writeFile(path.join(templateDir, 'model.plugin.json'), JSON.stringify({
      id: 'stale-gguf-model',
      name: 'Stale GGUF Model',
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
      checksums: [],
      license: 'Apache 2.0',
      signed: true,
      sourceUrl: 'https://huggingface.co/example/stale-gguf-model',
      localFiles: ['weights/model.gguf'],
      localFileMinimumBytes: { 'weights/model.gguf': 1024 },
      inputs: { prompt: 'string' },
      outputs: { text: 'text/plain' }
    }));
    const progressStages: string[] = [];
    const progressMessages: string[] = [];
    const installer = new LocalModelInstaller(new PluginRegistry(), {
      runCommand: async () => ({ exitCode: 0, stdout: 'already cached', stderr: '' })
    });

    const result = await installer.downloadWeightsAndInstall(templateDir, (event) => {
      progressStages.push(event.stage);
      progressMessages.push(event.message);
    });

    expect(result.ok).toBe(false);
    expect(progressStages.at(-1)).toBe('failed');
    expect(progressMessages.at(-1)).toContain('Model file incomplete: weights/model.gguf');
    expect(progressMessages).not.toContain('Model weights downloaded and plugin validated.');
  });

  it('disables Hugging Face Xet transfers for app-managed downloads', async () => {
    const templateDir = await fs.mkdtemp(path.join(os.tmpdir(), 'video-model-disable-xet-'));
    await fs.writeFile(path.join(templateDir, 'adapter.py'), 'def generate(): pass\n');
    await fs.writeFile(path.join(templateDir, 'model.plugin.json'), JSON.stringify({
      id: 'disable-xet-model',
      name: 'Disable Xet Model',
      version: '1.0.0',
      schemaVersion: 1,
      pluginApiVersion: '1.x',
      runtime: 'python',
      framework: 'diffusers',
      entry: 'adapter.py',
      capabilities: ['text-to-image'],
      permissions: ['read-model-files'],
      supportedMedia: { maxDurationSeconds: 1, frameRates: [1], resolutions: ['1024x1024'] },
      hardware: { preferred: ['cpu'], minimumVramGb: 0 },
      lifecycle: ['install', 'validate', 'generate', 'health'],
      checksums: [],
      license: 'Apache 2.0',
      signed: true,
      sourceUrl: 'https://huggingface.co/example/disable-xet-model',
      localFiles: ['weights/model_index.json'],
      inputs: { prompt: 'string' },
      outputs: { image: 'image/png' }
    }));
    const installer = new LocalModelInstaller(new PluginRegistry(), {
      runCommand: async (command, args) => {
        expect(command).toBe('python');
        expect(args[1]).toContain('HF_HUB_DISABLE_XET');
        expect(args[1].indexOf('HF_HUB_DISABLE_XET')).toBeLessThan(args[1].indexOf('huggingface_hub'));
        const targetDir = args.at(-1);
        if (!targetDir) {
          throw new Error('Missing target dir');
        }
        await fs.mkdir(targetDir, { recursive: true });
        await fs.writeFile(path.join(targetDir, 'model_index.json'), '{}');
        return { exitCode: 0, stdout: 'downloaded', stderr: '' };
      }
    });

    const result = await installer.downloadWeightsAndInstall(templateDir);

    expect(result.ok).toBe(true);
  });

  it('falls back to curl when the huggingface_hub Python package is missing', async () => {
    const templateDir = await fs.mkdtemp(path.join(os.tmpdir(), 'video-model-missing-hub-'));
    await fs.writeFile(path.join(templateDir, 'adapter.py'), 'def generate(): pass\n');
    await fs.writeFile(path.join(templateDir, 'model.plugin.json'), JSON.stringify({
      id: 'missing-hub-model',
      name: 'Missing Hub Model',
      version: '1.0.0',
      schemaVersion: 1,
      pluginApiVersion: '1.x',
      runtime: 'python',
      framework: 'diffusers',
      entry: 'adapter.py',
      capabilities: ['text-to-image'],
      permissions: ['read-model-files'],
      supportedMedia: { maxDurationSeconds: 1, frameRates: [1], resolutions: ['1024x1024'] },
      hardware: { preferred: ['cpu'], minimumVramGb: 0 },
      lifecycle: ['install', 'validate', 'generate', 'health'],
      checksums: [],
      license: 'Apache 2.0',
      signed: true,
      sourceUrl: 'https://huggingface.co/example/missing-hub-model',
      localFiles: ['weights/model_index.json'],
      inputs: { prompt: 'string' },
      outputs: { image: 'image/png' }
    }));
    const installer = new LocalModelInstaller(new PluginRegistry(), {
      listHuggingFaceFiles: async () => ['model_index.json'],
      runCommand: async (command, args) => {
        if (command === 'python') {
          return { exitCode: 1, stdout: '', stderr: "ModuleNotFoundError: No module named 'huggingface_hub'" };
        }
        expect(command).toMatch(/curl/);
        expect(args).toContain('--continue-at');
        const outputIndex = args.indexOf('--output');
        const targetFile = args[outputIndex + 1];
        await fs.writeFile(targetFile, '{}');
        return { exitCode: 0, stdout: '', stderr: '' };
      }
    });

    const result = await installer.downloadWeightsAndInstall(templateDir);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.model.id).toBe('missing-hub-model');
  });

  it('normalizes a downloaded GGUF file to the required local model path', async () => {
    const templateDir = await fs.mkdtemp(path.join(os.tmpdir(), 'video-model-gguf-normalize-'));
    await fs.writeFile(path.join(templateDir, 'adapter.py'), 'def generate(): pass\n');
    await fs.writeFile(path.join(templateDir, 'model.plugin.json'), JSON.stringify({
      id: 'gguf-normalize-model',
      name: 'GGUF Normalize Model',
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
      checksums: [],
      license: 'Apache 2.0',
      signed: true,
      sourceUrl: 'https://huggingface.co/example/gguf-normalize-model',
      localFiles: ['weights/model.gguf'],
      localFileMinimumBytes: { 'weights/model.gguf': 4 },
      inputs: { prompt: 'string' },
      outputs: { text: 'text/plain' }
    }));
    const installer = new LocalModelInstaller(new PluginRegistry(), {
      runCommand: async (_command, args) => {
        const targetDir = args.at(-1);
        if (!targetDir) {
          throw new Error('Missing target dir');
        }
        await fs.mkdir(targetDir, { recursive: true });
        await fs.writeFile(path.join(targetDir, 'qwen2.5-7b-instruct-q4_k_m.gguf'), 'gguf');
        return { exitCode: 0, stdout: 'downloaded', stderr: '' };
      }
    });

    const result = await installer.downloadWeightsAndInstall(templateDir);

    expect(result.ok).toBe(true);
    await expect(fs.readFile(path.join(templateDir, 'weights', 'model.gguf'), 'utf-8')).resolves.toBe('gguf');
  });

  it('normalizes existing GGUF downloads when checking local files', async () => {
    const templateDir = await fs.mkdtemp(path.join(os.tmpdir(), 'video-model-existing-gguf-normalize-'));
    await fs.mkdir(path.join(templateDir, 'weights'), { recursive: true });
    await fs.writeFile(path.join(templateDir, 'adapter.py'), 'def generate(): pass\n');
    await fs.writeFile(path.join(templateDir, 'weights', 'qwen2.5-7b-instruct-q4_k_m.gguf'), 'gguf');
    await fs.writeFile(path.join(templateDir, 'model.plugin.json'), JSON.stringify({
      id: 'existing-gguf-normalize-model',
      name: 'Existing GGUF Normalize Model',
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
      checksums: [],
      license: 'Apache 2.0',
      signed: true,
      localFiles: ['weights/model.gguf'],
      localFileMinimumBytes: { 'weights/model.gguf': 4 },
      inputs: { prompt: 'string' },
      outputs: { text: 'text/plain' }
    }));
    const installer = new LocalModelInstaller(new PluginRegistry());

    const result = await installer.installFromFolder(templateDir);

    expect(result.ok).toBe(true);
    await expect(fs.readFile(path.join(templateDir, 'weights', 'model.gguf'), 'utf-8')).resolves.toBe('gguf');
  });

  it('uses Python repo listing before curl when regular Hub listing is reset', async () => {
    const templateDir = await fs.mkdtemp(path.join(os.tmpdir(), 'video-model-python-list-'));
    await fs.writeFile(path.join(templateDir, 'adapter.py'), 'def generate(): pass\n');
    await fs.writeFile(path.join(templateDir, 'model.plugin.json'), JSON.stringify({
      id: 'python-list-model',
      name: 'Python List Model',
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
      checksums: [],
      license: 'Apache 2.0',
      signed: true,
      sourceUrl: 'https://huggingface.co/example/python-list-model',
      localFiles: ['weights/model.gguf'],
      localFileMinimumBytes: { 'weights/model.gguf': 4 },
      inputs: { prompt: 'string' },
      outputs: { text: 'text/plain' }
    }));
    const pythonScripts: string[] = [];
    const installer = new LocalModelInstaller(new PluginRegistry(), {
      listHuggingFaceFiles: async () => {
        throw new Error('fetch failed');
      },
      runCommand: async (command, args) => {
        if (command === 'python') {
          pythonScripts.push(String(args[1]));
          if (String(args[1]).includes('snapshot_download')) {
            return { exitCode: 1, stdout: '', stderr: 'httpx.ConnectError: [WinError 10054] connection reset' };
          }
          return { exitCode: 0, stdout: JSON.stringify(['qwen2.5-7b-instruct-q4_k_m.gguf']), stderr: '' };
        }
        expect(command).toMatch(/curl/);
        const outputIndex = args.indexOf('--output');
        const targetFile = args[outputIndex + 1];
        await fs.writeFile(targetFile, 'gguf');
        return { exitCode: 0, stdout: '', stderr: '' };
      }
    });

    const result = await installer.downloadWeightsAndInstall(templateDir);

    expect(result.ok).toBe(true);
    expect(pythonScripts.some((script) => script.includes('HfApi'))).toBe(true);
    await expect(fs.readFile(path.join(templateDir, 'weights', 'model.gguf'), 'utf-8')).resolves.toBe('gguf');
  });

  it('falls back to curl when huggingface_hub cannot download files', async () => {
    const templateDir = await fs.mkdtemp(path.join(os.tmpdir(), 'video-model-curl-fallback-'));
    await fs.writeFile(path.join(templateDir, 'adapter.py'), 'def generate(): pass\n');
    await fs.writeFile(path.join(templateDir, 'model.plugin.json'), JSON.stringify({
      id: 'curl-fallback-model',
      name: 'Curl Fallback Model',
      version: '1.0.0',
      schemaVersion: 1,
      pluginApiVersion: '1.x',
      runtime: 'python',
      framework: 'diffusers',
      entry: 'adapter.py',
      capabilities: ['text-to-image'],
      permissions: ['read-model-files'],
      supportedMedia: { maxDurationSeconds: 1, frameRates: [1], resolutions: ['1024x1024'] },
      hardware: { preferred: ['cpu'], minimumVramGb: 0 },
      lifecycle: ['install', 'validate', 'generate', 'health'],
      checksums: [],
      license: 'Apache 2.0',
      signed: true,
      sourceUrl: 'https://huggingface.co/example/curl-fallback-model',
      localFiles: ['weights/model_index.json'],
      inputs: { prompt: 'string' },
      outputs: { image: 'image/png' }
    }));
    const installer = new LocalModelInstaller(new PluginRegistry(), {
      listHuggingFaceFiles: async (repoId) => {
        expect(repoId).toBe('example/curl-fallback-model');
        return ['model_index.json'];
      },
      runCommand: async (command, args) => {
        if (command === 'python') {
          return {
            exitCode: 1,
            stdout: '',
            stderr: 'httpx.ConnectError: [WinError 10054] An existing connection was forcibly closed by the remote host'
          };
        }
        expect(command).toMatch(/curl/);
        const outputIndex = args.indexOf('--output');
        const targetFile = args[outputIndex + 1];
        expect(targetFile).toBe(path.join(templateDir, 'weights', 'model_index.json'));
        await fs.writeFile(targetFile, '{}');
        return { exitCode: 0, stdout: '', stderr: '' };
      }
    });

    const result = await installer.downloadWeightsAndInstall(templateDir);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.model.id).toBe('curl-fallback-model');
  });

  it('emits progressive download stages while fetching catalog weights', async () => {
    const templateDir = await fs.mkdtemp(path.join(os.tmpdir(), 'video-model-progress-'));
    await fs.writeFile(path.join(templateDir, 'adapter.py'), 'def generate(): pass\n');
    await fs.writeFile(path.join(templateDir, 'model.plugin.json'), JSON.stringify({
      id: 'progress-model',
      name: 'Progress Model',
      version: '1.0.0',
      schemaVersion: 1,
      pluginApiVersion: '1.x',
      runtime: 'python',
      framework: 'diffusers',
      entry: 'adapter.py',
      capabilities: ['text-to-image'],
      permissions: ['read-model-files'],
      supportedMedia: { maxDurationSeconds: 1, frameRates: [1], resolutions: ['1024x1024'] },
      hardware: { preferred: ['cpu'], minimumVramGb: 0 },
      lifecycle: ['install', 'validate', 'generate', 'health'],
      checksums: [],
      license: 'Apache 2.0',
      signed: true,
      sourceUrl: 'https://huggingface.co/example/progress-model',
      localFiles: ['weights/model_index.json'],
      inputs: { prompt: 'string' },
      outputs: { image: 'image/png' }
    }));
    const progressEvents: Array<{ stage: string; progress: number; message: string; file?: string; downloadedFiles?: number; totalFiles?: number }> = [];
    const installer = new LocalModelInstaller(new PluginRegistry(), {
      listHuggingFaceFiles: async () => ['model_index.json', 'unet/model.safetensors'],
      runCommand: async (command, args) => {
        if (command === 'python') {
          return {
            exitCode: 1,
            stdout: '',
            stderr: 'httpx.ConnectError: [WinError 10054] An existing connection was forcibly closed by the remote host'
          };
        }
        const outputIndex = args.indexOf('--output');
        const targetFile = args[outputIndex + 1];
        await fs.mkdir(path.dirname(targetFile), { recursive: true });
        await fs.writeFile(targetFile, '{}');
        return { exitCode: 0, stdout: '', stderr: '' };
      }
    });

    const result = await installer.downloadWeightsAndInstall(templateDir, (event) => progressEvents.push(event));

    expect(result.ok).toBe(true);
    expect(progressEvents.map((event) => event.stage)).toEqual(expect.arrayContaining(['preparing', 'listing', 'downloading', 'validating', 'ready']));
    const downloadEvents = progressEvents.filter((event) => event.stage === 'downloading');
    expect(downloadEvents).toEqual(expect.arrayContaining([
      expect.objectContaining({ file: 'model_index.json', downloadedFiles: 1, totalFiles: 2 }),
      expect.objectContaining({ file: 'unet/model.safetensors', downloadedFiles: 2, totalFiles: 2 })
    ]));
    expect(downloadEvents.at(-1)?.progress).toBeGreaterThan(downloadEvents[0].progress);
    expect(progressEvents.at(-1)).toMatchObject({ stage: 'ready', progress: 100 });
  });

  it('uses curl to list repo files when the injected lister throws', async () => {
    const templateDir = await fs.mkdtemp(path.join(os.tmpdir(), 'video-model-curl-list-fallback-'));
    await fs.writeFile(path.join(templateDir, 'adapter.py'), 'def generate(): pass\n');
    await fs.writeFile(path.join(templateDir, 'model.plugin.json'), JSON.stringify({
      id: 'curl-list-fallback-model',
      name: 'Curl List Fallback Model',
      version: '1.0.0',
      schemaVersion: 1,
      pluginApiVersion: '1.x',
      runtime: 'python',
      framework: 'diffusers',
      entry: 'adapter.py',
      capabilities: ['text-to-image'],
      permissions: ['read-model-files'],
      supportedMedia: { maxDurationSeconds: 1, frameRates: [1], resolutions: ['1024x1024'] },
      hardware: { preferred: ['cpu'], minimumVramGb: 0 },
      lifecycle: ['install', 'validate', 'generate', 'health'],
      checksums: [],
      license: 'Apache 2.0',
      signed: true,
      sourceUrl: 'https://huggingface.co/example/curl-list-fallback-model',
      localFiles: ['weights/model_index.json'],
      inputs: { prompt: 'string' },
      outputs: { image: 'image/png' }
    }));
    const installer = new LocalModelInstaller(new PluginRegistry(), {
      listHuggingFaceFiles: async () => {
        throw new Error('fetch failed');
      },
      runCommand: async (command, args) => {
        if (command === 'python') {
          return {
            exitCode: 1,
            stdout: '',
            stderr: 'httpx.ConnectError: [WinError 10054] An existing connection was forcibly closed by the remote host'
          };
        }
        expect(command).toMatch(/curl/);
        const urlArg = args.find((arg) => typeof arg === 'string' && arg.includes('huggingface.co/api/models'));
        if (urlArg) {
          expect(urlArg).toContain('huggingface.co/api/models/example/curl-list-fallback-model');
          return {
            exitCode: 0,
            stdout: JSON.stringify({ siblings: [{ rfilename: 'model_index.json' }] }),
            stderr: ''
          };
        }
        const outputIndex = args.indexOf('--output');
        const targetFile = args[outputIndex + 1];
        expect(targetFile).toBe(path.join(templateDir, 'weights', 'model_index.json'));
        await fs.writeFile(targetFile, '{}');
        return { exitCode: 0, stdout: '', stderr: '' };
      }
    });

    const result = await installer.downloadWeightsAndInstall(templateDir);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.model.id).toBe('curl-list-fallback-model');
  });

  it('skips Hub metadata siblings when downloading weights via curl fallback', async () => {
    const templateDir = await fs.mkdtemp(path.join(os.tmpdir(), 'video-model-skip-gitattributes-'));
    await fs.writeFile(path.join(templateDir, 'adapter.py'), 'def generate(): pass\n');
    await fs.writeFile(path.join(templateDir, 'model.plugin.json'), JSON.stringify({
      id: 'skip-metadata-model',
      name: 'Skip Metadata Model',
      version: '1.0.0',
      schemaVersion: 1,
      pluginApiVersion: '1.x',
      runtime: 'python',
      framework: 'diffusers',
      entry: 'adapter.py',
      capabilities: ['text-to-image'],
      permissions: ['read-model-files'],
      supportedMedia: { maxDurationSeconds: 1, frameRates: [1], resolutions: ['1024x1024'] },
      hardware: { preferred: ['cpu'], minimumVramGb: 0 },
      lifecycle: ['install', 'validate', 'generate', 'health'],
      checksums: [],
      license: 'Apache 2.0',
      signed: true,
      sourceUrl: 'https://huggingface.co/example/skip-metadata-model',
      localFiles: ['weights/model_index.json'],
      inputs: { prompt: 'string' },
      outputs: { image: 'image/png' }
    }));
    const installer = new LocalModelInstaller(new PluginRegistry(), {
      listHuggingFaceFiles: async () => ['.gitattributes', 'assets/logo.png', 'model_index.json'],
      runCommand: async (command, args) => {
        if (command === 'python') {
          return {
            exitCode: 1,
            stdout: '',
            stderr: 'httpx.ConnectError: [WinError 10054] An existing connection was forcibly closed by the remote host'
          };
        }
        expect(command).toMatch(/curl/);
        if (args.includes('--output')) {
          expect(args).toContain('--http1.1');
          const url = String(args.at(-1));
          expect(url).toContain('resolve/main/model_index.json');
          expect(url).not.toContain('.gitattributes');
          expect(url).not.toContain('assets');
          const outputIndex = args.indexOf('--output');
          const targetFile = args[outputIndex + 1];
          expect(targetFile).toBe(path.join(templateDir, 'weights', 'model_index.json'));
          await fs.writeFile(targetFile, '{}');
          return { exitCode: 0, stdout: '', stderr: '' };
        }
        return { exitCode: 0, stdout: '', stderr: '' };
      }
    });

    const result = await installer.downloadWeightsAndInstall(templateDir);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.model.id).toBe('skip-metadata-model');
  });

  it('uses manifest-pinned download files when Hugging Face repo listing is unavailable', async () => {
    const templateDir = await fs.mkdtemp(path.join(os.tmpdir(), 'video-model-pinned-download-'));
    await fs.writeFile(path.join(templateDir, 'adapter.py'), 'def generate(): pass\n');
    await fs.writeFile(path.join(templateDir, 'model.plugin.json'), JSON.stringify({
      id: 'pinned-download-model',
      name: 'Pinned Download Model',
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
      checksums: [],
      license: 'Apache 2.0',
      signed: true,
      sourceUrl: 'https://huggingface.co/example/pinned-download-model',
      localFiles: ['weights/model.gguf'],
      localFileMinimumBytes: { 'weights/model.gguf': 4 },
      downloadFiles: [{ repoFile: 'pinned-q4_k_m.gguf', localFile: 'weights/model.gguf' }],
      inputs: { prompt: 'string' },
      outputs: { text: 'text/plain' }
    }));
    const progressMessages: string[] = [];
    const installer = new LocalModelInstaller(new PluginRegistry(), {
      listHuggingFaceFiles: async () => {
        throw new Error('curl: (35) Recv failure: Connection was reset');
      },
      runCommand: async (command, args) => {
        if (command === 'python') {
          return { exitCode: 1, stdout: '', stderr: 'httpx.ConnectError: [WinError 10054] connection reset' };
        }
        expect(command).toMatch(/curl/);
        expect(args.at(-1)).toBe('https://huggingface.co/example/pinned-download-model/resolve/main/pinned-q4_k_m.gguf');
        const outputIndex = args.indexOf('--output');
        const targetFile = args[outputIndex + 1];
        expect(targetFile).toBe(path.join(templateDir, 'weights', 'model.gguf'));
        await fs.mkdir(path.dirname(targetFile), { recursive: true });
        await fs.writeFile(targetFile, 'gguf');
        return { exitCode: 0, stdout: '', stderr: '' };
      }
    });

    const result = await installer.downloadWeightsAndInstall(templateDir, (event) => progressMessages.push(event.message));

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.model.id).toBe('pinned-download-model');
    expect(progressMessages.some((message) => message.includes('using manifest-pinned files'))).toBe(true);
    await expect(fs.readFile(path.join(templateDir, 'weights', 'model.gguf'), 'utf-8')).resolves.toBe('gguf');
  });

  it('emits byte-level curl progress for pinned GGUF downloads', async () => {
    const templateDir = await fs.mkdtemp(path.join(os.tmpdir(), 'video-model-pinned-progress-'));
    await fs.writeFile(path.join(templateDir, 'adapter.py'), 'def generate(): pass\n');
    await fs.writeFile(path.join(templateDir, 'model.plugin.json'), JSON.stringify({
      id: 'pinned-progress-model',
      name: 'Pinned Progress Model',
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
      checksums: [],
      license: 'Apache 2.0',
      signed: true,
      sourceUrl: 'https://huggingface.co/example/pinned-progress-model',
      localFiles: ['weights/model.gguf'],
      localFileMinimumBytes: { 'weights/model.gguf': 4 },
      downloadFiles: [{ repoFile: 'qwen2.5-7b-instruct-q4_k_m.gguf', localFile: 'weights/model.gguf' }],
      inputs: { prompt: 'string' },
      outputs: { text: 'text/plain' }
    }));
    const progressEvents: Array<{ stage: string; progress: number; message: string; file?: string }> = [];
    const installer = new LocalModelInstaller(new PluginRegistry(), {
      runCommand: async (command, args, onOutput) => {
        if (command === 'python') {
          return { exitCode: 1, stdout: '', stderr: 'httpx.ConnectError: [WinError 10054] connection reset' };
        }
        expect(args).toContain('--progress-meter');
        onOutput?.('\r 42  4768M   42  2002M    0     0  10.0M      0  0:07:56  0:03:20  0:04:36 10.0M', 'stderr');
        const outputIndex = args.indexOf('--output');
        const targetFile = args[outputIndex + 1];
        await fs.mkdir(path.dirname(targetFile), { recursive: true });
        await fs.writeFile(targetFile, 'gguf');
        return { exitCode: 0, stdout: '', stderr: '' };
      }
    });

    const result = await installer.downloadWeightsAndInstall(templateDir, (event) => progressEvents.push(event));

    expect(result.ok).toBe(true);
    expect(progressEvents).toEqual(expect.arrayContaining([
      expect.objectContaining({
        stage: 'downloading',
        progress: 53,
        file: 'qwen2.5-7b-instruct-q4_k_m.gguf -> weights/model.gguf'
      })
    ]));
  });

  it('returns an actionable network error when Hugging Face fallback download also fails', async () => {
    const templateDir = await fs.mkdtemp(path.join(os.tmpdir(), 'video-model-network-error-'));
    await fs.writeFile(path.join(templateDir, 'adapter.py'), 'def generate(): pass\n');
    await fs.writeFile(path.join(templateDir, 'model.plugin.json'), JSON.stringify({
      id: 'network-error-model',
      name: 'Network Error Model',
      version: '1.0.0',
      schemaVersion: 1,
      pluginApiVersion: '1.x',
      runtime: 'python',
      framework: 'diffusers',
      entry: 'adapter.py',
      capabilities: ['text-to-image'],
      permissions: ['read-model-files'],
      supportedMedia: { maxDurationSeconds: 1, frameRates: [1], resolutions: ['1024x1024'] },
      hardware: { preferred: ['cpu'], minimumVramGb: 0 },
      lifecycle: ['install', 'validate', 'generate', 'health'],
      checksums: [],
      license: 'Apache 2.0',
      signed: true,
      sourceUrl: 'https://huggingface.co/example/network-error-model',
      localFiles: ['weights/model_index.json'],
      inputs: { prompt: 'string' },
      outputs: { image: 'image/png' }
    }));
    const installer = new LocalModelInstaller(new PluginRegistry(), {
      listHuggingFaceFiles: async () => ['model_index.json'],
      runCommand: async () => ({
        exitCode: 1,
        stdout: '',
        stderr: 'httpx.ConnectError: [WinError 10054] An existing connection was forcibly closed by the remote host'
      })
    });

    const result = await installer.downloadWeightsAndInstall(templateDir);

    expect(result.ok).toBe(false);
    if (result.ok) {
      return;
    }
    expect(result.errors[0]).toContain('Could not download model_index.json');
    expect(result.errors[0]).toContain('curl');
  });

  it('returns an actionable Hugging Face access error for gated model files', async () => {
    const templateDir = await fs.mkdtemp(path.join(os.tmpdir(), 'video-model-hf-401-'));
    await fs.writeFile(path.join(templateDir, 'adapter.py'), 'def generate(): pass\n');
    await fs.writeFile(path.join(templateDir, 'model.plugin.json'), JSON.stringify({
      id: 'hf-401-model',
      name: 'HF 401 Model',
      version: '1.0.0',
      schemaVersion: 1,
      pluginApiVersion: '1.x',
      runtime: 'python',
      framework: 'diffusers',
      entry: 'adapter.py',
      capabilities: ['text-to-image'],
      permissions: ['read-model-files'],
      supportedMedia: { maxDurationSeconds: 1, frameRates: [1], resolutions: ['1024x1024'] },
      hardware: { preferred: ['cpu'], minimumVramGb: 0 },
      lifecycle: ['install', 'validate', 'generate', 'health'],
      checksums: [],
      license: 'Apache 2.0',
      signed: true,
      sourceUrl: 'https://huggingface.co/black-forest-labs/FLUX.1-schnell',
      localFiles: ['weights/model_index.json'],
      inputs: { prompt: 'string' },
      outputs: { image: 'image/png' }
    }));
    const installer = new LocalModelInstaller(new PluginRegistry(), {
      listHuggingFaceFiles: async () => ['model_index.json'],
      runCommand: async () => ({
        exitCode: 22,
        stdout: '',
        stderr: 'curl: (22) The requested URL returned error: 401'
      })
    });

    const result = await installer.downloadWeightsAndInstall(templateDir);

    expect(result.ok).toBe(false);
    if (result.ok) {
      return;
    }
    expect(result.errors[0]).toContain('Hugging Face denied access to black-forest-labs/FLUX.1-schnell');
    expect(result.errors[0]).toContain('accept any access terms');
    expect(result.errors[0]).toContain('hf auth login');
    expect(result.errors[0]).toContain('.env.local');
  });

  it('stops before network download when an auth-required model has no token', async () => {
    const previousEnv = {
      HF_TOKEN: process.env.HF_TOKEN,
      HUGGING_FACE_HUB_TOKEN: process.env.HUGGING_FACE_HUB_TOKEN,
      HF_HUB_TOKEN: process.env.HF_HUB_TOKEN,
      HF_TOKEN_PATH: process.env.HF_TOKEN_PATH,
      HF_ENV_PATH: process.env.HF_ENV_PATH,
      HF_HOME: process.env.HF_HOME,
      USERPROFILE: process.env.USERPROFILE,
      HOME: process.env.HOME,
      APPDATA: process.env.APPDATA
    };
    const isolatedHome = await fs.mkdtemp(path.join(os.tmpdir(), 'video-model-no-hf-token-home-'));
    delete process.env.HF_TOKEN;
    delete process.env.HUGGING_FACE_HUB_TOKEN;
    delete process.env.HF_HUB_TOKEN;
    process.env.HF_TOKEN_PATH = path.join(isolatedHome, 'missing-token');
    process.env.HF_ENV_PATH = path.join(isolatedHome, 'missing-env-file');
    process.env.HF_HOME = path.join(isolatedHome, 'hf-home');
    process.env.USERPROFILE = isolatedHome;
    process.env.HOME = isolatedHome;
    process.env.APPDATA = isolatedHome;
    const templateDir = await fs.mkdtemp(path.join(os.tmpdir(), 'video-model-auth-required-'));
    await fs.writeFile(path.join(templateDir, 'adapter.py'), 'def generate(): pass\n');
    await fs.writeFile(path.join(templateDir, 'model.plugin.json'), JSON.stringify({
      id: 'auth-required-model',
      name: 'Auth Required Model',
      version: '1.0.0',
      schemaVersion: 1,
      pluginApiVersion: '1.x',
      runtime: 'python',
      framework: 'diffusers',
      entry: 'adapter.py',
      capabilities: ['text-to-image'],
      permissions: ['read-model-files'],
      supportedMedia: { maxDurationSeconds: 1, frameRates: [1], resolutions: ['1024x1024'] },
      hardware: { preferred: ['cpu'], minimumVramGb: 0 },
      lifecycle: ['install', 'validate', 'generate', 'health'],
      checksums: [],
      license: 'Apache 2.0',
      signed: true,
      sourceUrl: 'https://huggingface.co/black-forest-labs/FLUX.1-schnell',
      requiresHuggingFaceAuth: true,
      localFiles: ['weights/model_index.json'],
      inputs: { prompt: 'string' },
      outputs: { image: 'image/png' }
    }));
    let commandCalls = 0;
    const installer = new LocalModelInstaller(new PluginRegistry(), {
      runCommand: async () => {
        commandCalls += 1;
        return { exitCode: 1, stdout: '', stderr: 'should not run' };
      }
    });

    try {
      const result = await installer.downloadWeightsAndInstall(templateDir);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.errors[0]).toContain('Hugging Face access is required for black-forest-labs/FLUX.1-schnell');
        expect(result.errors[0]).toContain('hf auth login');
      }
      expect(commandCalls).toBe(0);
    } finally {
      for (const [key, value] of Object.entries(previousEnv)) {
        if (value === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = value;
        }
      }
    }
  });

  it('passes Hugging Face token to curl downloads when configured', async () => {
    const previousToken = process.env.HF_TOKEN;
    process.env.HF_TOKEN = 'test-token';
    const templateDir = await fs.mkdtemp(path.join(os.tmpdir(), 'video-model-hf-token-'));
    await fs.writeFile(path.join(templateDir, 'adapter.py'), 'def generate(): pass\n');
    await fs.writeFile(path.join(templateDir, 'model.plugin.json'), JSON.stringify({
      id: 'hf-token-model',
      name: 'HF Token Model',
      version: '1.0.0',
      schemaVersion: 1,
      pluginApiVersion: '1.x',
      runtime: 'python',
      framework: 'diffusers',
      entry: 'adapter.py',
      capabilities: ['text-to-image'],
      permissions: ['read-model-files'],
      supportedMedia: { maxDurationSeconds: 1, frameRates: [1], resolutions: ['1024x1024'] },
      hardware: { preferred: ['cpu'], minimumVramGb: 0 },
      lifecycle: ['install', 'validate', 'generate', 'health'],
      checksums: [],
      license: 'Apache 2.0',
      signed: true,
      sourceUrl: 'https://huggingface.co/example/hf-token-model',
      localFiles: ['weights/model_index.json'],
      inputs: { prompt: 'string' },
      outputs: { image: 'image/png' }
    }));
    const installer = new LocalModelInstaller(new PluginRegistry(), {
      listHuggingFaceFiles: async () => ['model_index.json'],
      runCommand: async (command, args) => {
        if (command === 'python') {
          return {
            exitCode: 1,
            stdout: '',
            stderr: 'httpx.ConnectError: [WinError 10054] An existing connection was forcibly closed by the remote host'
          };
        }
        expect(args).toContain('--header');
        expect(args).toContain('Authorization: Bearer test-token');
        const outputIndex = args.indexOf('--output');
        const targetFile = args[outputIndex + 1];
        await fs.writeFile(targetFile, '{}');
        return { exitCode: 0, stdout: '', stderr: '' };
      }
    });

    try {
      const result = await installer.downloadWeightsAndInstall(templateDir);
      expect(result.ok).toBe(true);
    } finally {
      if (previousToken === undefined) {
        delete process.env.HF_TOKEN;
      } else {
        process.env.HF_TOKEN = previousToken;
      }
    }
  });

  it('uses the Hugging Face CLI token file for curl downloads', async () => {
    const previousToken = process.env.HF_TOKEN;
    const previousHubToken = process.env.HUGGING_FACE_HUB_TOKEN;
    const previousShortHubToken = process.env.HF_HUB_TOKEN;
    const previousTokenPath = process.env.HF_TOKEN_PATH;
    const previousEnvPath = process.env.HF_ENV_PATH;
    delete process.env.HF_TOKEN;
    delete process.env.HUGGING_FACE_HUB_TOKEN;
    delete process.env.HF_HUB_TOKEN;
    const tokenDir = await fs.mkdtemp(path.join(os.tmpdir(), 'video-model-hf-token-file-'));
    const tokenPath = path.join(tokenDir, 'token');
    process.env.HF_TOKEN_PATH = tokenPath;
    process.env.HF_ENV_PATH = path.join(tokenDir, 'missing-env-file');
    await fs.writeFile(tokenPath, 'file-token\n');
    const templateDir = await fs.mkdtemp(path.join(os.tmpdir(), 'video-model-hf-token-file-template-'));
    await fs.writeFile(path.join(templateDir, 'adapter.py'), 'def generate(): pass\n');
    await fs.writeFile(path.join(templateDir, 'model.plugin.json'), JSON.stringify({
      id: 'hf-token-file-model',
      name: 'HF Token File Model',
      version: '1.0.0',
      schemaVersion: 1,
      pluginApiVersion: '1.x',
      runtime: 'python',
      framework: 'diffusers',
      entry: 'adapter.py',
      capabilities: ['text-to-image'],
      permissions: ['read-model-files'],
      supportedMedia: { maxDurationSeconds: 1, frameRates: [1], resolutions: ['1024x1024'] },
      hardware: { preferred: ['cpu'], minimumVramGb: 0 },
      lifecycle: ['install', 'validate', 'generate', 'health'],
      checksums: [],
      license: 'Apache 2.0',
      signed: true,
      sourceUrl: 'https://huggingface.co/example/hf-token-file-model',
      localFiles: ['weights/model_index.json'],
      inputs: { prompt: 'string' },
      outputs: { image: 'image/png' }
    }));
    const installer = new LocalModelInstaller(new PluginRegistry(), {
      listHuggingFaceFiles: async () => ['model_index.json'],
      runCommand: async (command, args) => {
        if (command === 'python') {
          return {
            exitCode: 1,
            stdout: '',
            stderr: 'httpx.ConnectError: [WinError 10054] An existing connection was forcibly closed by the remote host'
          };
        }
        expect(args).toContain('--header');
        expect(args).toContain('Authorization: Bearer file-token');
        const outputIndex = args.indexOf('--output');
        const targetFile = args[outputIndex + 1];
        await fs.writeFile(targetFile, '{}');
        return { exitCode: 0, stdout: '', stderr: '' };
      }
    });

    try {
      const result = await installer.downloadWeightsAndInstall(templateDir);
      expect(result.ok).toBe(true);
    } finally {
      if (previousToken === undefined) {
        delete process.env.HF_TOKEN;
      } else {
        process.env.HF_TOKEN = previousToken;
      }
      if (previousHubToken === undefined) {
        delete process.env.HUGGING_FACE_HUB_TOKEN;
      } else {
        process.env.HUGGING_FACE_HUB_TOKEN = previousHubToken;
      }
      if (previousShortHubToken === undefined) {
        delete process.env.HF_HUB_TOKEN;
      } else {
        process.env.HF_HUB_TOKEN = previousShortHubToken;
      }
      if (previousTokenPath === undefined) {
        delete process.env.HF_TOKEN_PATH;
      } else {
        process.env.HF_TOKEN_PATH = previousTokenPath;
      }
      if (previousEnvPath === undefined) {
        delete process.env.HF_ENV_PATH;
      } else {
        process.env.HF_ENV_PATH = previousEnvPath;
      }
    }
  });

  it('uses HF_TOKEN from an env file for curl downloads', async () => {
    const previousEnvPath = process.env.HF_ENV_PATH;
    const previousToken = process.env.HF_TOKEN;
    const previousHubToken = process.env.HUGGING_FACE_HUB_TOKEN;
    const previousShortHubToken = process.env.HF_HUB_TOKEN;
    delete process.env.HF_TOKEN;
    delete process.env.HUGGING_FACE_HUB_TOKEN;
    delete process.env.HF_HUB_TOKEN;
    const envDir = await fs.mkdtemp(path.join(os.tmpdir(), 'video-model-hf-env-file-'));
    process.env.HF_ENV_PATH = path.join(envDir, '.env.local');
    await fs.writeFile(process.env.HF_ENV_PATH, 'HF_TOKEN="env-file-token"\n');
    const templateDir = await fs.mkdtemp(path.join(os.tmpdir(), 'video-model-hf-env-file-template-'));
    await fs.writeFile(path.join(templateDir, 'adapter.py'), 'def generate(): pass\n');
    await fs.writeFile(path.join(templateDir, 'model.plugin.json'), JSON.stringify({
      id: 'hf-env-file-model',
      name: 'HF Env File Model',
      version: '1.0.0',
      schemaVersion: 1,
      pluginApiVersion: '1.x',
      runtime: 'python',
      framework: 'diffusers',
      entry: 'adapter.py',
      capabilities: ['text-to-image'],
      permissions: ['read-model-files'],
      supportedMedia: { maxDurationSeconds: 1, frameRates: [1], resolutions: ['1024x1024'] },
      hardware: { preferred: ['cpu'], minimumVramGb: 0 },
      lifecycle: ['install', 'validate', 'generate', 'health'],
      checksums: [],
      license: 'Apache 2.0',
      signed: true,
      sourceUrl: 'https://huggingface.co/example/hf-env-file-model',
      localFiles: ['weights/model_index.json'],
      inputs: { prompt: 'string' },
      outputs: { image: 'image/png' }
    }));
    const installer = new LocalModelInstaller(new PluginRegistry(), {
      listHuggingFaceFiles: async () => ['model_index.json'],
      runCommand: async (command, args) => {
        if (command === 'python') {
          return {
            exitCode: 1,
            stdout: '',
            stderr: 'httpx.ConnectError: [WinError 10054] An existing connection was forcibly closed by the remote host'
          };
        }
        expect(args).toContain('--header');
        expect(args).toContain('Authorization: Bearer env-file-token');
        const outputIndex = args.indexOf('--output');
        const targetFile = args[outputIndex + 1];
        await fs.writeFile(targetFile, '{}');
        return { exitCode: 0, stdout: '', stderr: '' };
      }
    });

    try {
      const result = await installer.downloadWeightsAndInstall(templateDir);
      expect(result.ok).toBe(true);
    } finally {
      if (previousEnvPath === undefined) {
        delete process.env.HF_ENV_PATH;
      } else {
        process.env.HF_ENV_PATH = previousEnvPath;
      }
      if (previousToken === undefined) {
        delete process.env.HF_TOKEN;
      } else {
        process.env.HF_TOKEN = previousToken;
      }
      if (previousHubToken === undefined) {
        delete process.env.HUGGING_FACE_HUB_TOKEN;
      } else {
        process.env.HUGGING_FACE_HUB_TOKEN = previousHubToken;
      }
      if (previousShortHubToken === undefined) {
        delete process.env.HF_HUB_TOKEN;
      } else {
        process.env.HF_HUB_TOKEN = previousShortHubToken;
      }
    }
  });
});
