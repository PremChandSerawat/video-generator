import type { ModelPluginManifest } from '../../../protocol/src/pluginManifest';
export type ModelInstallation = { id: string; manifest: ModelPluginManifest; installPath: string; installedAt: string; enabled: boolean };
