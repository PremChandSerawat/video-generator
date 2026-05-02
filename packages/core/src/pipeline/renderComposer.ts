import { createSceneMergeManifest, type MergeRenderSettings, type SceneClip, type SceneTransition } from './sceneMerger';
export function createFinalRenderPlan(input: { timelineId: string; clips: SceneClip[]; outputPath: string; renderSettings: MergeRenderSettings; transitions: SceneTransition[] }) {
  return createSceneMergeManifest({ mergeGroupId: `final-${input.timelineId}`, outputAssetId: `asset-final-${input.timelineId}`, clips: input.clips, outputPath: input.outputPath, renderSettings: input.renderSettings, transitions: input.transitions });
}
