import type { IpcMain } from 'electron';
import { CreateScriptVersionSchema } from '../../../../packages/protocol/src/ipcContracts';
export function registerScriptIpc(ipcMain: IpcMain): void { ipcMain.handle('scripts:createVersion', (_event, input) => { const parsed = CreateScriptVersionSchema.parse(input); return { id: `script-${Date.now()}`, version: 1, ...parsed, createdAt: new Date().toISOString() }; }); }
