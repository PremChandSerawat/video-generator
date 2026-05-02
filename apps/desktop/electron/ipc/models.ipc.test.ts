import type { IpcMain } from 'electron';
import { describe, expect, it, vi } from 'vitest';
import type { BackendHttpClient } from '../../../../packages/backend-host/src/backendHttpClient';
import type { ModelInstallResult } from '../../../../packages/protocol/src/ipcContracts';
import { registerModelIpc } from './models.ipc';

vi.mock('electron', () => ({
  dialog: { showOpenDialog: vi.fn() }
}));

describe('model IPC handlers', () => {
  it('forwards catalog downloads to the Python backend client', async () => {
    const handlers = new Map<string, (event: unknown, input?: unknown) => unknown>();
    const installResult: ModelInstallResult = {
      ok: true,
      manifest: {} as never,
      model: {
        id: 'flux-1-schnell',
        name: 'FLUX.1 schnell',
        version: '1.0.0',
        framework: 'diffusers',
        runtime: 'python',
        installPath: 'C:/models/flux-1-schnell',
        entry: 'adapter.py',
        capabilities: ['text-to-image'],
        resolutions: ['1024x1024'],
        preferredHardware: ['cuda'],
        minimumVramGb: 8,
        status: 'ready',
        statusMessage: 'Model validated and ready.'
      }
    };
    const backend = {
      downloadCatalogModel: async (input, resolveCatalogTemplatePath) => {
        expect(resolveCatalogTemplatePath(input.templateId)).toBe('C:/templates/flux-1-schnell');
        return installResult;
      },
      installCatalogModel: async () => installResult,
      installModelFromFolder: async () => installResult,
      listInstalledModels: async () => [],
      modelHealth: async () => ({ ok: true, worker: { workerId: 'test', devices: [], frameworks: [] } })
    } satisfies Pick<BackendHttpClient, 'downloadCatalogModel' | 'installCatalogModel' | 'installModelFromFolder' | 'listInstalledModels' | 'modelHealth'>;
    const ipcMain = {
      handle: (channel: string, handler: (event: unknown, input?: unknown) => unknown) => handlers.set(channel, handler)
    } as unknown as IpcMain;

    registerModelIpc(ipcMain, backend, (templateId) => `C:/templates/${templateId}`);
    const result = await handlers.get('models:downloadCatalogModel')?.({}, { templateId: 'flux-1-schnell' });

    expect(result).toBe(installResult);
  });
});
