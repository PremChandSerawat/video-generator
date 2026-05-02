import { describe, expect, it } from 'vitest';
import { createModelInstallClient } from './modelInstallClient';

describe('model install client', () => {
  it('reports a clear folder-import error when only browser APIs are available', async () => {
    const client = createModelInstallClient({ fetchImpl: async () => { throw new Error('not running'); } });

    await expect(client.chooseAndInstall()).resolves.toEqual({
      ok: false,
      errors: ['Open the desktop Electron app to import local model folders.']
    });
  });

  it('does not probe localhost companion unless fallback is explicitly enabled', async () => {
    let fetchCalls = 0;
    const client = createModelInstallClient({
      fetchImpl: async () => {
        fetchCalls += 1;
        throw new Error('not running');
      }
    });

    await expect(client.health()).resolves.toEqual({ ok: false, errors: ['Open the desktop Electron app to manage local model services.'] });
    expect(fetchCalls).toBe(0);
  });

  it('uses localhost companion for catalog installs when Electron IPC is unavailable', async () => {
    const client = createModelInstallClient({
      companionUrl: 'http://127.0.0.1:9999',
      fetchImpl: async (input, init) => {
        expect(String(input)).toBe('http://127.0.0.1:9999/models/installCatalogModel');
        expect(init?.method).toBe('POST');
        return new Response(JSON.stringify({ ok: false, errors: ['Model files missing: weights/model_index.json'] }), { status: 422 });
      }
    });

    await expect(client.installCatalogModel({ templateId: 'wan2-1-t2v-1-3b' })).resolves.toEqual({
      ok: false,
      errors: ['Model files missing: weights/model_index.json']
    });
  });

  it('returns actionable companion errors for browser download attempts when unavailable', async () => {
    const client = createModelInstallClient({
      enableCompanionFallback: true,
      fetchImpl: async () => {
        throw new TypeError('Failed to fetch');
      }
    });

    await expect(client.downloadCatalogModel({ templateId: 'qwen2-5-7b' })).resolves.toEqual({
      ok: false,
      errors: ['Local companion is not available to download model files. Start the desktop app or companion service, then try again.']
    });
  });

  it('returns actionable companion errors for browser validation attempts when unavailable', async () => {
    const client = createModelInstallClient({
      enableCompanionFallback: true,
      fetchImpl: async () => {
        throw new TypeError('Failed to fetch');
      }
    });

    await expect(client.installCatalogModel({ templateId: 'qwen2-5-7b' })).resolves.toEqual({
      ok: false,
      errors: ['Local companion is not available to check local model files. Start the desktop app or companion service, then try again.']
    });
  });

  it('lists installed models through the localhost companion fallback', async () => {
    const client = createModelInstallClient({
      companionUrl: 'http://127.0.0.1:9999',
      fetchImpl: async (input) => {
        expect(String(input)).toBe('http://127.0.0.1:9999/models/listInstalled');
        return new Response(JSON.stringify([{ id: 'qwen2-5-7b', status: 'ready' }]), { status: 200 });
      }
    });

    await expect(client.listInstalled()).resolves.toEqual([{ id: 'qwen2-5-7b', status: 'ready' }]);
  });

  it('uses desktop IPC for catalog weight downloads when Electron is available', async () => {
    const client = createModelInstallClient({
      desktopApi: {
        chooseAndInstall: async () => ({ ok: false, errors: ['not used'] }),
        downloadCatalogModel: async (input) => ({ ok: false, errors: [`download ${input.templateId}`] }),
        health: async () => ({ ok: true, worker: { workerId: 'test', devices: [], frameworks: [] } }),
        installCatalogModel: async () => ({ ok: false, errors: ['not used'] }),
        listInstalled: async () => [],
        validateFolder: async () => ({ ok: false, errors: ['not used'] })
      }
    });

    await expect(client.downloadCatalogModel({ templateId: 'wan2-1-t2v-1-3b' })).resolves.toEqual({
      ok: false,
      errors: ['download wan2-1-t2v-1-3b']
    });
  });
});
