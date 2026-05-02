import { describe, expect, it } from 'vitest';
import { BackendHttpClient } from './backendHttpClient';

describe('BackendHttpClient', () => {
  it('sends bearer auth and parses project responses', async () => {
    const requests: Array<{ input: string; init?: RequestInit }> = [];
    const client = new BackendHttpClient({
      baseUrl: 'http://127.0.0.1:9999',
      fetch: async (input, init) => {
        requests.push({ input: String(input), init });
        return new Response(JSON.stringify([{ id: 'project-1', title: 'Neon Archive' }]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        });
      },
      token: 'secret-token'
    });

    const projects = await client.listProjects();

    expect(projects).toEqual([{ id: 'project-1', title: 'Neon Archive' }]);
    expect(requests[0]?.input).toBe('http://127.0.0.1:9999/projects');
    expect(new Headers(requests[0]?.init?.headers).get('Authorization')).toBe('Bearer secret-token');
  });

  it('formats backend error responses with status context', async () => {
    const client = new BackendHttpClient({
      baseUrl: 'http://127.0.0.1:9999',
      fetch: async () => new Response(JSON.stringify({ detail: 'Project not found' }), { status: 404 }),
      token: 'secret-token'
    });

    await expect(client.getProject({ projectId: 'missing' })).rejects.toThrow('Backend request failed: GET /projects/missing returned 404: Project not found');
  });

  it('posts story-video turns to the canonical workflow endpoint', async () => {
    const requests: Array<{ input: string; init?: RequestInit }> = [];
    const client = new BackendHttpClient({
      baseUrl: 'http://127.0.0.1:9999',
      fetch: async (input, init) => {
        requests.push({ input: String(input), init });
        return new Response(JSON.stringify({
          runId: 'graph-run-1',
          status: 'awaiting_user',
          projectId: 'project-1',
          threadId: 'project:project-1:story-video',
          currentStage: 'script',
          furthestStageReached: 'script',
          allowedActions: ['message', 'advance'],
          project: { id: 'project-1', title: 'Neon Archive' }
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      },
      token: 'secret-token'
    });

    const result = await client.storyVideoTurn({
      projectId: 'project-1',
      action: 'message',
      message: 'Write a story',
      workflowVariables: {}
    });

    expect(result.currentStage).toBe('script');
    expect(requests[0]?.input).toBe('http://127.0.0.1:9999/workflows/story-video/turn');
    expect(requests[0]?.init?.body).toContain('"action":"message"');
  });
});
