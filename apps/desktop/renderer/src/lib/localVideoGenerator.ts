import type { GeneratedClip, ModelSettings, StudioScene } from './studioState';
import { coerceSafeResolution } from './renderSettings';

type LocalVideoOptions = Partial<Pick<ModelSettings, 'resolution' | 'durationSeconds' | 'stylePreset' | 'seed'>>;
type FinalPreviewOptions = {
  realtime?: boolean;
};

export async function generateLocalSceneVideo(scene: StudioScene, options: LocalVideoOptions = {}): Promise<GeneratedClip> {
  const resolution = parseResolution(options.resolution);
  const durationSeconds = options.durationSeconds ?? scene.durationSeconds;
  const renderScene = {
    ...scene,
    durationSeconds,
    summary: options.stylePreset ? `${scene.summary} Style: ${options.stylePreset}. Seed: ${options.seed ?? 'auto'}.` : scene.summary
  };

  if (typeof document === 'undefined' || typeof MediaRecorder === 'undefined') {
    return createManifestOnlyClip(renderScene);
  }

  const canvas = document.createElement('canvas');
  canvas.width = resolution.width;
  canvas.height = resolution.height;
  const context = canvas.getContext('2d');
  if (!context) {
    return createManifestOnlyClip(renderScene);
  }

  const stream = canvas.captureStream(24);
  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
  const recorder = new MediaRecorder(stream, { mimeType });
  const chunks: BlobPart[] = [];

  recorder.addEventListener('dataavailable', (event) => {
    if (event.data.size > 0) {
      chunks.push(event.data);
    }
  });

  const stopped = new Promise<void>((resolve) => recorder.addEventListener('stop', () => resolve(), { once: true }));
  const startedAt = performance.now();
  const durationMs = Math.max(1200, durationSeconds * 1000);

  recorder.start();
  drawSceneFrame(context, renderScene, 0);
  const posterUrl = canvas.toDataURL('image/png');

  await new Promise<void>((resolve) => {
    const draw = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / durationMs);
      drawSceneFrame(context, renderScene, progress);
      if (progress < 1) {
        requestAnimationFrame(draw);
      } else {
        recorder.stop();
        resolve();
      }
    };
    requestAnimationFrame(draw);
  });

  await stopped;
  stream.getTracks().forEach((track) => track.stop());

  const blob = new Blob(chunks, { type: 'video/webm' });
  const clipId = createStableClipId(renderScene);
  return {
    id: clipId,
    url: URL.createObjectURL(blob),
    mimeType: blob.type,
    durationSeconds,
    posterUrl,
    frameCount: Math.round(durationSeconds * 24),
    createdAt: createStableTimestamp(clipId)
  };
}

export async function generateLocalFinalPreview(scenes: StudioScene[], options: FinalPreviewOptions = {}): Promise<GeneratedClip> {
  const generated = scenes.filter((scene) => scene.clip && scene.approved);
  const summaryScene: StudioScene = {
    id: 'final-render',
    title: 'Final Render',
    summary: generated.map((scene) => scene.title).join(' -> ') || 'No generated scenes yet.',
    durationSeconds: Math.max(2, generated.reduce((total, scene) => total + scene.durationSeconds, 0)),
    status: 'generated',
    approved: true
  };
  if (options.realtime === false) {
    return createManifestOnlyClip(summaryScene);
  }
  return generateLocalSceneVideo(summaryScene);
}

function parseResolution(resolution?: string): { width: number; height: number } {
  return coerceSafeResolution(resolution);
}

function drawSceneFrame(context: CanvasRenderingContext2D, scene: StudioScene, progress: number): void {
  const width = context.canvas.width;
  const height = context.canvas.height;
  const hue = Math.floor((scene.id.charCodeAt(scene.id.length - 1) * 47 + progress * 80) % 360);

  const gradient = context.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, `hsl(${hue} 70% 12%)`);
  gradient.addColorStop(1, `hsl(${(hue + 90) % 360} 80% 28%)`);
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);

  context.fillStyle = 'rgba(255, 255, 255, 0.08)';
  for (let index = 0; index < 12; index += 1) {
    const x = ((index * 97 + progress * width * 0.6) % (width + 120)) - 60;
    context.fillRect(x, 80 + index * 30, 90, 8);
  }

  context.fillStyle = '#f8fafc';
  context.font = '700 48px Inter, sans-serif';
  context.fillText(scene.title, 56, 96);
  context.font = '28px Inter, sans-serif';
  wrapText(context, scene.summary, 56, 156, width - 112, 38);

  context.fillStyle = '#38bdf8';
  context.fillRect(56, height - 72, (width - 112) * progress, 12);
  context.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  context.strokeRect(56, height - 72, width - 112, 12);
}

function wrapText(context: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number): void {
  const words = text.split(' ');
  let line = '';
  let lineY = y;
  for (const word of words) {
    const testLine = `${line}${word} `;
    if (context.measureText(testLine).width > maxWidth && line) {
      context.fillText(line, x, lineY);
      line = `${word} `;
      lineY += lineHeight;
    } else {
      line = testLine;
    }
  }
  context.fillText(line, x, lineY);
}

function createManifestOnlyClip(scene: StudioScene, mimeType = 'application/json'): GeneratedClip {
  const clipId = createStableClipId(scene);
  const manifest = encodeURIComponent(JSON.stringify({ sceneId: scene.id, title: scene.title, summary: scene.summary, durationSeconds: scene.durationSeconds, clipId }));
  return {
    id: clipId,
    url: `data:application/json,${manifest}`,
    mimeType,
    durationSeconds: scene.durationSeconds,
    posterUrl: createSvgPoster(scene),
    frameCount: Math.round(scene.durationSeconds * 24),
    createdAt: createStableTimestamp(clipId)
  };
}

function createStableClipId(scene: StudioScene): string {
  return `clip-${scene.id}-${hashString(JSON.stringify({ id: scene.id, title: scene.title, summary: scene.summary, durationSeconds: scene.durationSeconds }))}`;
}

function createStableTimestamp(clipId: string): string {
  const offsetMs = Number.parseInt(hashString(clipId).slice(0, 8), 16) % 86_400_000;
  return new Date(Date.UTC(2026, 0, 1) + offsetMs).toISOString();
}

function hashString(value: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function createSvgPoster(scene: StudioScene): string {
  const hue = Math.floor((scene.id.charCodeAt(scene.id.length - 1) * 47) % 360);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360"><defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="1"><stop stop-color="hsl(${hue} 70% 12%)"/><stop offset="1" stop-color="hsl(${(hue + 90) % 360} 80% 28%)"/></linearGradient></defs><rect width="640" height="360" fill="url(#g)"/><rect x="36" y="286" width="568" height="10" fill="#38bdf8"/><text x="36" y="74" fill="#f8fafc" font-family="Inter, Arial, sans-serif" font-size="34" font-weight="700">${escapeSvg(scene.title)}</text><text x="36" y="118" fill="#cbd5e1" font-family="Inter, Arial, sans-serif" font-size="18">${escapeSvg(scene.summary.slice(0, 82))}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function escapeSvg(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}
