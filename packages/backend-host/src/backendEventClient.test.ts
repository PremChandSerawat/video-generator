import { describe, expect, it } from 'vitest';
import { BackendEventClient, parseSseEvents } from './backendEventClient';

describe('backend event client', () => {
  it('parses workflow SSE events from backend chunks', () => {
    const events = parseSseEvents('data: {"type":"workflow.progress","projectId":"project-1","stage":"render","progress":50}\n\n');

    expect(events).toEqual([{ type: 'workflow.progress', projectId: 'project-1', stage: 'render', progress: 50 }]);
  });

  it('reports unexpected stream failures without creating unhandled rejections', async () => {
    const reportedErrors: unknown[] = [];
    const client = new BackendEventClient({
      baseUrl: 'http://127.0.0.1:9999',
      fetch: async () => {
        throw new Error('network down');
      },
      getWebContents: () => undefined,
      onError: (error) => reportedErrors.push(error),
      token: 'test-token'
    });

    client.start();
    await waitForMicrotasks();

    expect(reportedErrors).toHaveLength(1);
    expect(reportedErrors[0]).toBeInstanceOf(Error);
  });

  it('ignores expected stream termination during backend shutdown', async () => {
    const reportedErrors: unknown[] = [];
    const client = new BackendEventClient({
      baseUrl: 'http://127.0.0.1:9999',
      fetch: async () => {
        throw new TypeError('terminated');
      },
      getWebContents: () => undefined,
      onError: (error) => reportedErrors.push(error),
      token: 'test-token'
    });

    client.start();
    await waitForMicrotasks();

    expect(reportedErrors).toEqual([]);
  });
});

function waitForMicrotasks(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}
