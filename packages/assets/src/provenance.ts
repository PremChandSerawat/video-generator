export type MediaMetadata = { width?: number; height?: number; durationSeconds?: number; frameRate?: number; codec?: string; colorSpace?: string; audioLayout?: string };
export type AssetProvenance = { sourceJobId: string; sourceStage: string; parentAssetIds: string[]; promptPlanVersion?: number; modelPluginId?: string; runtimeBackend?: string; command?: string };
export type AssetRecord = { id: string; projectId: string; kind: 'video' | 'image' | 'audio' | 'manifest' | 'model' | 'text'; path: string; sha256: string; metadata: MediaMetadata; provenance: AssetProvenance; createdAt: string };
