import { describe, expect, it } from 'vitest';
import { studioTheme } from './studioTheme';

describe('studio MUI theme', () => {
  it('uses a dark studio palette with branded primary actions', () => {
    expect(studioTheme.palette.mode).toBe('dark');
    expect(studioTheme.palette.primary.main).toBe('#7ed8aa');
    expect(studioTheme.components?.MuiButton?.defaultProps?.disableElevation).toBe(true);
  });
});
