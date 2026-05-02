import { describe, expect, it } from 'vitest';
import { buildSecurityPolicy } from './securityPolicy';

describe('desktop security policy', () => {
  it('keeps renderer isolated and localhost services token protected', () => {
    const policy = buildSecurityPolicy();
    expect(policy.renderer.nodeIntegration).toBe(false);
    expect(policy.renderer.contextIsolation).toBe(true);
    expect(policy.pythonBackend.host).toBe('127.0.0.1');
    expect(policy.ipc.allowRawFilesystemPathsFromRenderer).toBe(false);
  });

  it('allows only the canonical story-video workflow project channel', () => {
    const policy = buildSecurityPolicy();

    expect(policy.ipc.channelAllowlist).toContain('projects:storyVideoTurn');
    expect(policy.ipc.channelAllowlist).not.toContain('projects:runStoryVideoFlow');
    expect(policy.ipc.channelAllowlist).not.toContain('projects:generateScript');
    expect(policy.ipc.channelAllowlist).not.toContain('projects:sendPrompt');
  });
});
