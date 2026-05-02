import type { Character } from '../domain/character';
import type { Scene } from '../domain/scene';
import type { ModelPlugin, PromptPlan, RunManifest, SceneGenerationOutput } from '../plugins/modelPlugin';
import { buildPromptPlan } from './scenePlanner';
export type SceneGenerationJob = { id: string; projectId: string; sceneId: string; modelId: string; settings?: Record<string, unknown> };
export type RunSceneGenerationInput = { job: SceneGenerationJob; scene: Scene; characters: Character[]; model: ModelPlugin; outputDir: string; styleBible?: string };
export type SceneGenerationResult = SceneGenerationOutput & { promptPlan: PromptPlan };
export async function runSceneGeneration(input: RunSceneGenerationInput): Promise<SceneGenerationResult> {
  const health = await input.model.health();
  if (!health.ok) throw new Error(`Model ${input.model.manifest.id} is not healthy: ${health.message ?? 'unknown error'}`);
  const promptPlan = buildPromptPlan({ scene: input.scene, characters: input.characters, styleBible: input.styleBible });
  const output = await input.model.generateScene({ jobId: input.job.id, scene: input.scene, characters: input.characters, promptPlan, outputDir: input.outputDir });
  const runManifest: RunManifest = { ...output.runManifest, jobId: input.job.id, promptPlanId: promptPlan.id, model: { pluginId: input.model.manifest.id, pluginVersion: input.model.manifest.version, framework: input.model.manifest.framework } };
  return { ...output, runManifest, promptPlan };
}
