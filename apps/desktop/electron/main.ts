import { app, BrowserWindow, ipcMain, shell } from 'electron';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { BackendEventClient } from '../../../packages/backend-host/src/backendEventClient';
import { BackendHttpClient } from '../../../packages/backend-host/src/backendHttpClient';
import { BackendProcessSupervisor } from '../../../packages/backend-host/src/backendProcessSupervisor';
import { registerJobIpc } from './ipc/jobs.ipc';
import { registerModelIpc } from './ipc/models.ipc';
import { registerProjectIpc } from './ipc/projects.ipc';
import { registerSceneIpc } from './ipc/scenes.ipc';
import { registerScriptIpc } from './ipc/scripts.ipc';
let mainWindow: BrowserWindow | undefined;
const resolveModelTemplatePath = (templateId: string) =>
  app.isPackaged
    ? path.join(process.resourcesPath, 'model-plugins', templateId)
    : path.join(app.getAppPath(), 'plugins', 'models', templateId);
let backendSupervisor: BackendProcessSupervisor | undefined;
let backendEvents: BackendEventClient | undefined;
async function createWindow() {
  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  const rendererEntry = devServerUrl ?? pathToFileURL(path.join(app.getAppPath(), 'apps/desktop/dist/renderer/index.html')).toString();
  mainWindow = new BrowserWindow({ width: 1440, height: 960, minWidth: 1180, minHeight: 760, webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true } });
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalUrl(url)) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (url !== rendererEntry) {
      event.preventDefault();
    }
  });
  await mainWindow.loadURL(rendererEntry);
}
app.whenReady().then(async () => {
  backendSupervisor = new BackendProcessSupervisor({
    appPath: app.isPackaged ? process.resourcesPath : app.getAppPath(),
    packaged: app.isPackaged,
    userDataDir: app.getPath('userData')
  });
  await backendSupervisor.start();
  const backend = new BackendHttpClient({ baseUrl: backendSupervisor.baseUrl, token: backendSupervisor.token });
  registerProjectIpc(ipcMain, backend);
  registerScriptIpc(ipcMain);
  registerSceneIpc(ipcMain);
  registerJobIpc(ipcMain, backend);
  registerModelIpc(ipcMain, backend, resolveModelTemplatePath);
  backendEvents = new BackendEventClient({ baseUrl: backendSupervisor.baseUrl, getWebContents: () => mainWindow?.webContents, token: backendSupervisor.token });
  backendEvents.start();
  await createWindow();
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('before-quit', async () => { backendEvents?.stop(); await backendSupervisor?.stop(); });

function isSafeExternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'mailto:';
  } catch {
    return false;
  }
}
