export type ProjectBundleManifest = { projectId: string; schemaVersion: 1; relativeAssetPaths: string[]; exportedAt: string };
export function createProjectBundleManifest(projectId: string, relativeAssetPaths: string[]): ProjectBundleManifest { return { projectId, schemaVersion: 1, relativeAssetPaths, exportedAt: new Date(0).toISOString() }; }
