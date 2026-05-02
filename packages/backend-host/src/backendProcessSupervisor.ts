import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import path from 'node:path';

export type BackendProcessConfigInput = {
  appPath: string;
  packaged: boolean;
  port?: number;
  token?: string;
  userDataDir: string;
};

export type BackendProcessConfig = {
  args: string[];
  command: string;
  cwd?: string;
  env: NodeJS.ProcessEnv;
};

export type BackendProcessSupervisorOptions = BackendProcessConfigInput & {
  fetch?: typeof fetch;
  startupTimeoutMs?: number;
};

export class BackendProcessSupervisor {
  private process?: ChildProcessWithoutNullStreams;
  readonly port: number;
  readonly token: string;

  constructor(private readonly options: BackendProcessSupervisorOptions) {
    this.port = options.port ?? chooseBackendPort();
    this.token = options.token ?? randomBytes(24).toString('hex');
  }

  get baseUrl(): string {
    return `http://127.0.0.1:${this.port}`;
  }

  async start(): Promise<void> {
    if (this.process) {
      return;
    }
    const config = buildBackendProcessConfig({ ...this.options, port: this.port, token: this.token });
    this.process = spawn(config.command, config.args, {
      cwd: config.cwd,
      env: config.env,
      windowsHide: true
    });
    this.process.stdout.on('data', (chunk) => process.stdout.write(`[backend] ${chunk.toString('utf-8')}`));
    this.process.stderr.on('data', (chunk) => process.stderr.write(`[backend] ${chunk.toString('utf-8')}`));
    await this.waitUntilReady(this.options.startupTimeoutMs ?? 15_000);
  }

  async stop(): Promise<void> {
    const child = this.process;
    this.process = undefined;
    if (!child || child.killed) {
      return;
    }
    child.kill();
    await new Promise<void>((resolve) => {
      child.once('close', () => resolve());
      setTimeout(resolve, 2_000);
    });
  }

  private async waitUntilReady(timeoutMs: number): Promise<void> {
    const started = Date.now();
    let lastError: Error | undefined;
    while (Date.now() - started < timeoutMs) {
      try {
        const response = await (this.options.fetch ?? fetch)(`${this.baseUrl}/health`);
        if (response.ok) {
          return;
        }
        lastError = new Error(`Backend health returned ${response.status}`);
      } catch (error) {
        lastError = error instanceof Error ? error : new Error('Backend health check failed.');
      }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    throw lastError ?? new Error('Backend did not become ready.');
  }
}

export function buildBackendProcessConfig(input: BackendProcessConfigInput): BackendProcessConfig {
  const env = {
    ...process.env,
    PYTHONPATH: resolveBackendPath(input),
    VIDEO_BACKEND_HOST: '127.0.0.1',
    VIDEO_BACKEND_PORT: String(input.port ?? chooseBackendPort()),
    VIDEO_BACKEND_TOKEN: input.token ?? randomBytes(24).toString('hex'),
    VIDEO_BACKEND_USER_DATA_DIR: input.userDataDir
  };
  if (input.packaged) {
    return {
      args: [],
      command: path.join(input.appPath, 'backend', process.platform === 'win32' ? 'video-generator-backend.exe' : 'video-generator-backend'),
      env
    };
  }
  const backendPath = resolveBackendPath(input);
  return {
    args: ['-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', env.VIDEO_BACKEND_PORT],
    command: 'python',
    cwd: backendPath,
    env
  };
}

function resolveBackendPath(input: BackendProcessConfigInput): string {
  return input.packaged
    ? path.join(input.appPath, 'backend')
    : path.join(input.appPath, 'services', 'backend');
}

function chooseBackendPort(): number {
  return 20_000 + randomBytes(2).readUInt16BE(0) % 30_000;
}
