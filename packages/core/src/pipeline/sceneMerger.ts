export type SceneClip = { id: string; sceneId: string; assetId: string; order: number; durationSeconds: number; trimStartSeconds?: number; trimEndSeconds?: number };
export type SceneTransition = { fromSceneId: string; toSceneId: string; type: 'cut' | 'crossfade' | 'fade' | string; durationSeconds: number };
export type MergeRenderSettings = { resolution: string; frameRate: number; audioPolicy: 'keep' | 'normalize' | 'mute'; codec: 'h264' | 'h265' | 'prores' | string; colorSpace?: string };
export type SceneMergeManifest = { id: string; outputAssetId: string; inputClipIds: string[]; sourceSceneIds: string[]; renderSettings: MergeRenderSettings; transitions: SceneTransition[]; ffmpegPlan: { executable: 'ffmpeg'; args: string[] } };
export function createSceneMergeManifest(input: { mergeGroupId: string; outputAssetId: string; clips: SceneClip[]; outputPath: string; transitions: SceneTransition[]; renderSettings: MergeRenderSettings }): SceneMergeManifest {
  const orderedClips = [...input.clips].sort((a, b) => a.order - b.order);
  const args = [...orderedClips.flatMap((clip) => ['-i', clip.assetId]), '-filter_complex', buildFilterGraph(orderedClips, input.transitions), '-r', String(input.renderSettings.frameRate), '-s', input.renderSettings.resolution, '-c:v', input.renderSettings.codec, input.renderSettings.audioPolicy === 'normalize' ? '-af' : '', input.renderSettings.audioPolicy === 'normalize' ? 'loudnorm' : '', input.outputPath].filter(Boolean);
  return { id: input.mergeGroupId, outputAssetId: input.outputAssetId, inputClipIds: orderedClips.map((clip) => clip.id), sourceSceneIds: orderedClips.map((clip) => clip.sceneId), transitions: input.transitions, renderSettings: input.renderSettings, ffmpegPlan: { executable: 'ffmpeg', args } };
}
function buildFilterGraph(clips: SceneClip[], transitions: SceneTransition[]): string {
  if (clips.length <= 1) return '[0:v]setpts=PTS-STARTPTS[v]';
  const transitionText = transitions.map((transition) => `${transition.type}:${transition.durationSeconds}s`).join(',');
  return `[0:v][1:v]xfade=transition=${transitionText || 'cut'}[v]`;
}
