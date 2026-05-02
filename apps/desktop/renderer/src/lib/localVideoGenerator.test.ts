import { describe, expect, it } from 'vitest';
import { generateLocalFinalPreview, generateLocalSceneVideo } from './localVideoGenerator';
import type { StudioScene } from './studioState';

const scene: StudioScene = {
  id: 'scene-1',
  title: 'Opening',
  summary: 'A detective enters a neon alley.',
  durationSeconds: 2,
  status: 'pending',
  approved: false
};

describe('local video generator fallback', () => {
  it('returns deterministic manifest metadata for identical scene settings', async () => {
    const first = await generateLocalSceneVideo(scene, { resolution: '1024x576', durationSeconds: 2, stylePreset: 'noir', seed: 1234 });
    const second = await generateLocalSceneVideo(scene, { resolution: '1024x576', durationSeconds: 2, stylePreset: 'noir', seed: 1234 });

    expect(first.id).toBe(second.id);
    expect(first.url).toBe(second.url);
    expect(first.createdAt).toBe(second.createdAt);
  });

  it('can create an instant final preview without waiting for browser recording', async () => {
    const originalDocument = globalThis.document;
    const originalMediaRecorder = globalThis.MediaRecorder;
    let mediaRecorderConstructed = false;

    globalThis.document = {
      createElement: () => ({
        captureStream: () => ({ getTracks: () => [] }),
        getContext: () => null,
        height: 0,
        width: 0
      })
    } as unknown as Document;
    globalThis.MediaRecorder = class {
      static isTypeSupported() {
        return true;
      }

      constructor() {
        mediaRecorderConstructed = true;
      }
    } as unknown as typeof MediaRecorder;

    try {
      const clip = await generateLocalFinalPreview([{ ...scene, status: 'generated', approved: true, clip: { id: 'clip-scene-1', url: 'data:application/json,%7B%7D', mimeType: 'application/json', durationSeconds: 2, createdAt: '2026-01-01T00:00:00.000Z' } }], { realtime: false });

      expect(clip.mimeType).toBe('application/json');
      expect(clip.url).toMatch(/^data:application\/json,/);
      expect(mediaRecorderConstructed).toBe(false);
    } finally {
      globalThis.document = originalDocument;
      globalThis.MediaRecorder = originalMediaRecorder;
    }
  });
});
