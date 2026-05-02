import type { WebContents } from 'electron';

export type BackendEventClientOptions = {
  baseUrl: string;
  fetch?: typeof fetch;
  getWebContents: () => Pick<WebContents, 'send'> | undefined;
  onError?: (error: unknown) => void;
  token: string;
};

export class BackendEventClient {
  private abortController?: AbortController;

  constructor(private readonly options: BackendEventClientOptions) {}

  start(): void {
    if (this.abortController) {
      return;
    }
    this.abortController = new AbortController();
    const { signal } = this.abortController;
    void this.readLoop(signal).catch((error) => this.handleReadLoopError(error, signal));
  }

  stop(): void {
    this.abortController?.abort();
    this.abortController = undefined;
  }

  private async readLoop(signal: AbortSignal): Promise<void> {
    const response = await (this.options.fetch ?? fetch)(`${this.options.baseUrl}/events/stream`, {
      headers: { Authorization: `Bearer ${this.options.token}` },
      signal
    });
    if (!response.body) {
      return;
    }
    const decoder = new TextDecoder();
    for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
      for (const event of parseSseEvents(decoder.decode(chunk, { stream: true }))) {
        this.forward(event);
      }
    }
  }

  private handleReadLoopError(error: unknown, signal?: AbortSignal): void {
    if (signal?.aborted || isExpectedStreamTermination(error)) {
      return;
    }
    this.options.onError?.(error);
  }

  private forward(event: Record<string, unknown>): void {
    if (event.type === 'workflow.progress') {
      this.options.getWebContents()?.send('workflow:progress', event);
      return;
    }
    if (event.type === 'model.download.progress') {
      this.options.getWebContents()?.send('models:progress', event);
      return;
    }
    if (event.type === 'job.progress' || event.type === 'job.completed' || event.type === 'job.failed') {
      this.options.getWebContents()?.send('jobs:progress', event);
    }
  }
}

function isExpectedStreamTermination(error: unknown): boolean {
  return (error instanceof DOMException && error.name === 'AbortError')
    || (error instanceof TypeError && error.message === 'terminated');
}

export function parseSseEvents(chunk: string): Array<Record<string, unknown>> {
  return chunk
    .split(/\n\n+/)
    .flatMap((eventBlock) => {
      const dataLines = eventBlock
        .split(/\r?\n/)
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice('data:'.length).trim());
      if (dataLines.length === 0) {
        return [];
      }
      try {
        return [JSON.parse(dataLines.join('\n')) as Record<string, unknown>];
      } catch {
        return [];
      }
    });
}
