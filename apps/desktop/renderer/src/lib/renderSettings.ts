export type SafeResolution = { width: number; height: number; pixels: number };
export type ResolutionParseResult = SafeResolution & { ok: true } | { ok: false; message: string };

const fallbackResolution = { width: 960, height: 540 } as const;
const minimumWidth = 256;
const minimumHeight = 144;
const maximumWidth = 3840;
const maximumHeight = 2160;
const maximumPixels = maximumWidth * maximumHeight;

export function parseSafeResolution(resolution: string | undefined): ResolutionParseResult {
  const normalized = resolution?.trim() ?? '';
  const match = /^(\d+)x(\d+)$/.exec(normalized);
  if (!match) {
    return { ok: false, message: 'Resolution must use WIDTHxHEIGHT format.' };
  }

  const width = Number.parseInt(match[1], 10);
  const height = Number.parseInt(match[2], 10);
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height)) {
    return { ok: false, message: 'Resolution dimensions must be safe integers.' };
  }

  if (width < minimumWidth || height < minimumHeight) {
    return { ok: false, message: 'Resolution must be at least 256x144.' };
  }

  const pixels = width * height;
  if (width > maximumWidth || height > maximumHeight || pixels > maximumPixels) {
    return { ok: false, message: 'Resolution exceeds the 4K preview safety budget.' };
  }

  return { ok: true, width, height, pixels };
}

export function coerceSafeResolution(resolution: string | undefined): Pick<SafeResolution, 'width' | 'height'> {
  const parsed = parseSafeResolution(resolution);
  return parsed.ok ? { width: parsed.width, height: parsed.height } : fallbackResolution;
}
