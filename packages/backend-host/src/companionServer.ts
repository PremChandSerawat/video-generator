import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import { InstallCatalogModelSchema, type ModelDownloadProgressEvent, type ModelInstallResult } from '../../protocol/src/ipcContracts';
import type { ServiceContainer } from './serviceContainer';
import { refreshInstalledCatalogTemplates } from './modelTemplateScanner';
import type { AppEvent } from '../../shared/src/events';

export type CompanionServerOptions = {
  allowedOrigins?: string[];
  port?: number;
  resolveModelTemplatePath: (templateId: string) => string;
};

type JsonPayload = unknown;

const defaultAllowedOrigins = [
  'http://127.0.0.1:5173',
  'http://127.0.0.1:5174',
  'http://127.0.0.1:5175',
  'http://127.0.0.1:5176',
  'http://127.0.0.1:5177',
  'http://127.0.0.1:5178',
  'http://127.0.0.1:5179',
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:5175',
  'http://localhost:5176',
  'http://localhost:5177',
  'http://localhost:5178',
  'http://localhost:5179'
];

export class CompanionServer {
  private server?: http.Server;
  readonly port: number;
  private readonly allowedOrigins: Set<string>;

  constructor(
    private readonly services: ServiceContainer,
    private readonly options: CompanionServerOptions
  ) {
    this.port = options.port ?? Number(process.env.VIDEO_COMPANION_PORT ?? 8727);
    this.allowedOrigins = new Set(options.allowedOrigins ?? defaultAllowedOrigins);
  }

  async start(): Promise<void> {
    if (this.server) {
      return;
    }

    this.server = http.createServer((request, response) => {
      void this.handle(request, response);
    });

    await new Promise<void>((resolve, reject) => {
      this.server?.once('error', reject);
      this.server?.listen(this.port, '127.0.0.1', () => {
        this.server?.off('error', reject);
        resolve();
      });
    });
  }

  async stop(): Promise<void> {
    if (!this.server) {
      return;
    }
    await new Promise<void>((resolve, reject) => {
      this.server?.close((error) => (error ? reject(error) : resolve()));
    });
    this.server = undefined;
  }

  private async handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
    if (!this.isAllowedOrigin(request)) {
      this.sendJson(response, 403, { ok: false, errors: ['Origin is not allowed for local companion access.'] });
      return;
    }
    this.applyCors(request, response);

    if (request.method === 'OPTIONS') {
      response.writeHead(204);
      response.end();
      return;
    }

    if (request.method === 'GET' && request.url === '/health') {
      this.sendJson(response, 200, { ok: true, service: 'video-generator-companion', version: 1 });
      return;
    }

    if (request.method === 'GET' && request.url === '/models/listInstalled') {
      await refreshInstalledCatalogTemplates(this.services, this.options.resolveModelTemplatePath);
      this.sendJson(response, 200, this.services.models.list());
      return;
    }

    if (request.method === 'GET' && request.url === '/events') {
      this.streamEvents(request, response);
      return;
    }

    if (request.method === 'POST' && request.url === '/models/installCatalogModel') {
      const payload = await readJson(request);
      const parsed = InstallCatalogModelSchema.safeParse(payload);
      if (!parsed.success) {
        this.sendJson(response, 400, { ok: false, errors: parsed.error.issues.map((issue) => issue.message) });
        return;
      }
      const result = await this.installCatalogModel(parsed.data.templateId);
      this.sendJson(response, result.ok ? 200 : 422, result);
      return;
    }

    if (request.method === 'POST' && request.url === '/models/downloadCatalogModel') {
      const payload = await readJson(request);
      const parsed = InstallCatalogModelSchema.safeParse(payload);
      if (!parsed.success) {
        this.sendJson(response, 400, { ok: false, errors: parsed.error.issues.map((issue) => issue.message) });
        return;
      }
      const result = await this.downloadCatalogModel(parsed.data.templateId);
      this.sendJson(response, result.ok ? 200 : 422, result);
      return;
    }

    this.sendJson(response, 404, { ok: false, errors: ['Companion endpoint not found.'] });
  }

  private async installCatalogModel(templateId: string): Promise<ModelInstallResult> {
    const resolvedPath = this.options.resolveModelTemplatePath(templateId);
    this.services.events.publish({
      type: 'model.download.progress',
      templateId,
      stage: 'validating',
      progress: 70,
      message: 'Validating local plugin manifest and model files...'
    });
    const result = await this.services.models.installFromFolder(resolvedPath);
    this.services.events.publish(result.ok
      ? { type: 'model.download.progress', templateId, stage: 'ready', progress: 100, message: 'Local model plugin validated.' }
      : { type: 'model.download.progress', templateId, stage: 'failed', progress: 100, message: result.errors.join(' ') });
    return result;
  }

  private async downloadCatalogModel(templateId: string): Promise<ModelInstallResult> {
    const resolvedPath = this.options.resolveModelTemplatePath(templateId);
    return this.services.models.downloadWeightsAndInstall(resolvedPath, (progress) => {
      this.services.events.publish({ type: 'model.download.progress', templateId, ...progress });
    });
  }

  private streamEvents(request: IncomingMessage, response: ServerResponse): void {
    response.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive'
    });
    response.write(': connected\n\n');

    const unsubscribe = this.services.events.subscribe((event) => {
      const payload = toModelDownloadProgressPayload(event);
      if (!payload) {
        return;
      }
      response.write(`event: model.download.progress\ndata: ${JSON.stringify(payload)}\n\n`);
    });

    request.on('close', unsubscribe);
  }

  private isAllowedOrigin(request: IncomingMessage): boolean {
    const origin = request.headers.origin;
    return !origin || this.allowedOrigins.has(origin);
  }

  private applyCors(request: IncomingMessage, response: ServerResponse): void {
    const origin = request.headers.origin;
    if (origin && this.allowedOrigins.has(origin)) {
      response.setHeader('Access-Control-Allow-Origin', origin);
      response.setHeader('Vary', 'Origin');
    }
    response.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }

  private sendJson(response: ServerResponse, statusCode: number, payload: JsonPayload): void {
    const data = JSON.stringify(payload);
    response.writeHead(statusCode, {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(data)
    });
    response.end(data);
  }
}

async function readJson(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf-8');
  return raw.length > 0 ? JSON.parse(raw) : {};
}

function toModelDownloadProgressPayload(event: AppEvent): ModelDownloadProgressEvent | undefined {
  if (event.type !== 'model.download.progress') {
    return undefined;
  }
  return {
    templateId: event.templateId,
    stage: event.stage,
    progress: normalizeProgress(event.progress),
    message: event.message,
    file: event.file,
    downloadedFiles: event.downloadedFiles,
    totalFiles: event.totalFiles
  };
}

function normalizeProgress(progress: number): number {
  const percent = progress <= 1 ? progress * 100 : progress;
  return Math.max(0, Math.min(100, Math.round(percent)));
}
