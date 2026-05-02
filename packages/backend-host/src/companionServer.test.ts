import path from 'node:path';
import fs from 'node:fs/promises';
import os from 'node:os';
import { afterEach, describe, expect, it } from 'vitest';
import { CompanionServer } from './companionServer';
import { createServiceContainer } from './serviceContainer';

let server: CompanionServer | undefined;

afterEach(async () => {
  await server?.stop();
  server = undefined;
});

describe('CompanionServer', () => {
  it('exposes health for allowed browser origins', async () => {
    server = new CompanionServer(createServiceContainer(), {
      allowedOrigins: ['http://127.0.0.1:5173'],
      port: 18727,
      resolveModelTemplatePath: (templateId) => path.resolve('plugins', 'models', templateId)
    });
    await server.start();

    const response = await fetch('http://127.0.0.1:18727/health', {
      headers: { Origin: 'http://127.0.0.1:5173' }
    });

    await expect(response.json()).resolves.toMatchObject({ ok: true, service: 'video-generator-companion' });
  });

  it('installs catalog models through trusted template ids and reports missing weights honestly', async () => {
    const templateDir = await fs.mkdtemp(path.join(os.tmpdir(), 'video-companion-missing-weights-'));
    const wanDir = path.resolve('plugins', 'models', 'wan2-1-t2v-1-3b');
    await fs.copyFile(path.join(wanDir, 'model.plugin.json'), path.join(templateDir, 'model.plugin.json'));
    await fs.copyFile(path.join(wanDir, 'adapter.py'), path.join(templateDir, 'adapter.py'));

    server = new CompanionServer(createServiceContainer(), {
      allowedOrigins: ['http://127.0.0.1:5173'],
      port: 18728,
      resolveModelTemplatePath: (templateId) => templateId === 'wan2-1-t2v-1-3b' ? templateDir : path.resolve('plugins', 'models', templateId)
    });
    await server.start();

    const response = await fetch('http://127.0.0.1:18728/models/installCatalogModel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'http://127.0.0.1:5173' },
      body: JSON.stringify({ templateId: 'wan2-1-t2v-1-3b' })
    });

    expect(response.status).toBe(422);
    await expect(response.json()).resolves.toMatchObject({ ok: false, errors: ['Model files missing: weights/model_index.json'] });
  });

  it('lists already-valid catalog template models for startup sync', async () => {
    const templateRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'video-companion-installed-models-'));
    const templateDir = path.join(templateRoot, 'startup-model');
    await fs.mkdir(path.join(templateDir, 'weights'), { recursive: true });
    await fs.writeFile(path.join(templateDir, 'adapter.py'), 'def generate(): pass\n');
    await fs.writeFile(path.join(templateDir, 'weights', 'model.gguf'), 'ready');
    await fs.writeFile(path.join(templateDir, 'model.plugin.json'), JSON.stringify({
      id: 'startup-model',
      name: 'Startup Model',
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
      localFileMinimumBytes: { 'weights/model.gguf': 5 },
      inputs: { prompt: 'string' },
      outputs: { text: 'text/plain' }
    }));
    server = new CompanionServer(createServiceContainer(), {
      allowedOrigins: ['http://127.0.0.1:5173'],
      port: 18729,
      resolveModelTemplatePath: (templateId) => path.join(templateRoot, templateId)
    });
    await server.start();

    const response = await fetch('http://127.0.0.1:18729/models/listInstalled', {
      headers: { Origin: 'http://127.0.0.1:5173' }
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'startup-model', status: 'ready' })
    ]));
  });

  it('streams model download progress events to browser companion clients', async () => {
    const services = createServiceContainer();
    server = new CompanionServer(services, {
      allowedOrigins: ['http://127.0.0.1:5173'],
      port: 18730,
      resolveModelTemplatePath: (templateId) => path.resolve('plugins', 'models', templateId)
    });
    await server.start();

    const response = await fetch('http://127.0.0.1:18730/events', {
      headers: { Origin: 'http://127.0.0.1:5173' }
    });
    expect(response.status).toBe(200);

    const reader = response.body?.getReader();
    expect(reader).toBeDefined();
    services.events.publish({
      type: 'model.download.progress',
      templateId: 'flux-1-schnell',
      stage: 'downloading',
      progress: 0.64,
      message: 'Downloaded model files',
      downloadedFiles: 3,
      totalFiles: 4
    });

    const decoder = new TextDecoder();
    let streamed = '';
    for (let attempt = 0; attempt < 3 && !streamed.includes('model.download.progress'); attempt += 1) {
      const chunk = await reader!.read();
      streamed += chunk.value ? decoder.decode(chunk.value) : '';
    }
    await reader?.cancel();

    expect(streamed).toContain('event: model.download.progress');
    expect(streamed).toContain('"templateId":"flux-1-schnell"');
    expect(streamed).toContain('"progress":64');
  });
});
