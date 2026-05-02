import path from 'node:path';
export type StorageRoots = { userDataDir: string; projectDir?: string; modelDir?: string };
export function resolveProjectAssetPath(roots: StorageRoots, projectId: string, parts: string[]): string { const base = roots.projectDir ?? path.join(roots.userDataDir, 'projects', projectId); return path.join(base, 'assets', ...parts); }
export function resolveModelPath(roots: StorageRoots, modelId: string): string { return path.join(roots.modelDir ?? path.join(roots.userDataDir, 'models'), modelId); }
