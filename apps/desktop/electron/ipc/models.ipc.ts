import { dialog } from 'electron';
import type { IpcMain } from 'electron';
import type { BackendHttpClient } from '../../../../packages/backend-host/src/backendHttpClient';
import { InstallCatalogModelSchema, ValidateModelFolderSchema } from '../../../../packages/protocol/src/ipcContracts';

type ModelBackend = Pick<BackendHttpClient, 'downloadCatalogModel' | 'installCatalogModel' | 'installModelFromFolder' | 'listInstalledModels' | 'modelHealth'>;

export function registerModelIpc(ipcMain: IpcMain, models: ModelBackend, resolveCatalogTemplatePath: (templateId: string) => string): void {
  ipcMain.handle('models:listInstalled', async () => models.listInstalledModels());

  ipcMain.handle('models:chooseAndInstall', async () => {
    const selection = await dialog.showOpenDialog({
      title: 'Choose Local Model Plugin Folder',
      properties: ['openDirectory']
    });
    if (selection.canceled || selection.filePaths.length === 0) {
      return { ok: false, errors: ['Model selection cancelled.'] };
    }
    return models.installModelFromFolder({ folderPath: selection.filePaths[0] });
  });

  ipcMain.handle('models:validateFolder', async (_event, input) => {
    const parsed = ValidateModelFolderSchema.parse(input);
    return models.installModelFromFolder(parsed);
  });

  ipcMain.handle('models:installCatalogModel', async (_event, input) => {
    const parsed = InstallCatalogModelSchema.parse(input);
    return models.installCatalogModel(parsed, resolveCatalogTemplatePath);
  });

  ipcMain.handle('models:downloadCatalogModel', async (_event, input) => {
    const parsed = InstallCatalogModelSchema.parse(input);
    return models.downloadCatalogModel(parsed, resolveCatalogTemplatePath);
  });

  ipcMain.handle('models:health', async () => models.modelHealth());
}
