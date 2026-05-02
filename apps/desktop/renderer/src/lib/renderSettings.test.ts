import { describe, expect, it } from 'vitest';
import { coerceSafeResolution, parseSafeResolution } from './renderSettings';

describe('render settings safety', () => {
  it('accepts production preview resolutions within the pixel budget', () => {
    expect(parseSafeResolution('1920x1080')).toMatchObject({ ok: true, width: 1920, height: 1080, pixels: 2_073_600 });
    expect(parseSafeResolution('3840x2160')).toMatchObject({ ok: true, width: 3840, height: 2160, pixels: 8_294_400 });
  });

  it('rejects malformed or unsafe canvas resolutions before rendering', () => {
    expect(parseSafeResolution('1920 by 1080')).toMatchObject({ ok: false, message: 'Resolution must use WIDTHxHEIGHT format.' });
    expect(parseSafeResolution('10x10')).toMatchObject({ ok: false, message: 'Resolution must be at least 256x144.' });
    expect(parseSafeResolution('99999x99999')).toMatchObject({ ok: false, message: 'Resolution exceeds the 4K preview safety budget.' });
  });

  it('coerces direct generator calls to a safe fallback resolution', () => {
    expect(coerceSafeResolution('99999x99999')).toEqual({ width: 960, height: 540 });
  });
});
