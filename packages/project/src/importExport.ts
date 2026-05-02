import type { ProjectBundleManifest } from './projectBundle';
export function validateProjectBundle(manifest: ProjectBundleManifest): boolean { return manifest.schemaVersion === 1 && manifest.relativeAssetPaths.every((path) => !path.startsWith('..')); }
