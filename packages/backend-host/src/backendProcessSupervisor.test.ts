import { describe, expect, it } from 'vitest';
import { buildBackendProcessConfig } from './backendProcessSupervisor';

describe('backend process config', () => {
  it('starts the Python backend with a private port and token environment', () => {
    const config = buildBackendProcessConfig({
      appPath: 'C:/app',
      packaged: false,
      port: 43210,
      token: 'launch-token',
      userDataDir: 'C:/user-data'
    });

    expect(config.command).toBe('python');
    expect(config.args).toContain('-m');
    expect(config.args).toContain('uvicorn');
    expect(config.env).toMatchObject({
      VIDEO_BACKEND_PORT: '43210',
      VIDEO_BACKEND_TOKEN: 'launch-token',
      VIDEO_BACKEND_USER_DATA_DIR: 'C:/user-data'
    });
  });
});
