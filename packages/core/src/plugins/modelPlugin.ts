import type { Character } from '../domain/character';
import type { Scene } from '../domain/scene';
import type { AssetRecord } from '../../../assets/src/provenance';
import type { ModelPluginManifest } from '../../../protocol/src/pluginManifest';

export type PromptPlan = { id: string; version: number; sceneId: string; prompt: string; negativePrompt: string; continuity: { characterRefs: string[]; styleBible?: string; location?: string }; seedPolicy: 'fixed' | 'randomized' };
export type RunManifest = { id: string; jobId: string; promptPlanId: string; model: { pluginId: string; pluginVersion: string; framework: string }; runtime: { backend: 'cuda' | 'metal' | 'directml' | 'cpu'; deviceId: string }; parameters: Record<string, unknown>; sourceAssetHashes: string[] };
export type SceneGenerationInput = { jobId: string; scene: Scene; characters: Character[]; promptPlan: PromptPlan; outputDir: string };
export type SceneGenerationOutput = { asset: AssetRecord; runManifest: RunManifest };
export type ModelPlugin = { manifest: ModelPluginManifest; health: () => Promise<{ ok: boolean; message?: string }>; generateScene: (input: SceneGenerationInput) => Promise<SceneGenerationOutput>; cancel?: (jobId: string) => Promise<void> };
