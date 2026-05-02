import { describe, expect, it } from 'vitest';
import { createSceneMergeManifest } from './sceneMerger';

describe('scene merge', () => {
  it('creates a deterministic merge manifest preserving scene order and render settings', () => {
    const manifest = createSceneMergeManifest({
      mergeGroupId: 'merge-1',
      outputAssetId: 'asset-merged',
      clips: [
        { id: 'clip-1', sceneId: 'scene-1', assetId: 'asset-1', order: 1, durationSeconds: 4 },
        { id: 'clip-2', sceneId: 'scene-2', assetId: 'asset-2', order: 2, durationSeconds: 5 }
      ],
      outputPath: 'renders/merge-1.mp4',
      transitions: [{ fromSceneId: 'scene-1', toSceneId: 'scene-2', type: 'crossfade', durationSeconds: 0.5 }],
      renderSettings: { resolution: '1920x1080', frameRate: 24, audioPolicy: 'normalize', codec: 'h264' }
    });

    expect(manifest.inputClipIds).toEqual(['clip-1', 'clip-2']);
    expect(manifest.sourceSceneIds).toEqual(['scene-1', 'scene-2']);
    expect(manifest.ffmpegPlan.args.join(' ')).toContain('crossfade');
    expect(manifest.renderSettings.audioPolicy).toBe('normalize');
  });
});
