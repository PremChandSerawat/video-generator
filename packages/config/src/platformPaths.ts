import path from 'node:path';
export type PlatformPathConfig = { userDataDir: string; modelsDir: string; cacheDir: string; logsDir: string; projectsDir: string };
export function createPlatformPathConfig(userDataDir: string): PlatformPathConfig { return { userDataDir, modelsDir: path.join(userDataDir, 'models'), cacheDir: path.join(userDataDir, 'cache'), logsDir: path.join(userDataDir, 'logs'), projectsDir: path.join(userDataDir, 'projects') }; }
