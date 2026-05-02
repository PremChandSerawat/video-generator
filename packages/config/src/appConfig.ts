import path from 'node:path';
export type AppConfig = { userDataDir: string; modelDir: string; cacheDir: string; developerMode: boolean };
export function createDefaultConfig(userDataDir: string): AppConfig { return { userDataDir, modelDir: path.join(userDataDir, 'models'), cacheDir: path.join(userDataDir, 'cache'), developerMode: false }; }
