import type {
  CreateProjectInput,
  InstallCatalogModelInput,
  LocalGenerationResult,
  LocalModelSummary,
  MergeScenesInput,
  ModelHealthResult,
  ModelInstallResult,
  ProjectDetail,
  ProjectIdInput,
  ProjectSummary,
  RunLocalSceneGenerationInput,
  StoryVideoTurnInput,
  StoryVideoTurnResult,
  UpdateProjectInput,
  ValidateModelFolderInput
} from '../../protocol/src/ipcContracts';

type FetchLike = typeof fetch;

export type BackendHttpClientOptions = {
  baseUrl: string;
  fetch?: FetchLike;
  requestTimeoutMs?: number;
  token: string;
};

export class BackendHttpClient {
  private readonly fetchImpl: FetchLike;

  constructor(private readonly options: BackendHttpClientOptions) {
    this.fetchImpl = options.fetch ?? fetch;
  }

  listProjects(): Promise<ProjectSummary[]> {
    return this.request('GET', '/projects');
  }

  getProject(input: ProjectIdInput): Promise<ProjectDetail | undefined> {
    return this.request('GET', `/projects/${encodeURIComponent(input.projectId)}`);
  }

  createProject(input: CreateProjectInput): Promise<ProjectDetail> {
    return this.request('POST', '/projects', input);
  }

  updateProject(input: UpdateProjectInput): Promise<ProjectDetail> {
    const { projectId, ...body } = input;
    return this.request('PATCH', `/projects/${encodeURIComponent(projectId)}`, body);
  }

  async deleteProject(input: ProjectIdInput): Promise<{ ok: true }> {
    await this.request('DELETE', `/projects/${encodeURIComponent(input.projectId)}`);
    return { ok: true };
  }

  storyVideoTurn(input: StoryVideoTurnInput): Promise<StoryVideoTurnResult> {
    return this.request('POST', '/workflows/story-video/turn', input);
  }

  listInstalledModels(): Promise<LocalModelSummary[]> {
    return this.request('GET', '/models');
  }

  installModelFromFolder(input: ValidateModelFolderInput): Promise<ModelInstallResult> {
    return this.request('POST', '/models/install-from-folder', { folderPath: input.folderPath });
  }

  installCatalogModel(input: InstallCatalogModelInput, resolveCatalogTemplatePath: (templateId: string) => string): Promise<ModelInstallResult> {
    return this.installModelFromFolder({ folderPath: resolveCatalogTemplatePath(input.templateId) });
  }

  downloadCatalogModel(input: InstallCatalogModelInput, resolveCatalogTemplatePath: (templateId: string) => string): Promise<ModelInstallResult> {
    return this.installCatalogModel(input, resolveCatalogTemplatePath);
  }

  modelHealth(): Promise<ModelHealthResult> {
    return this.request<{ ok?: boolean; models?: ModelHealthResult }>('GET', '/ready')
      .then((ready) => ready.models ?? { ok: false, errors: ['Backend readiness response did not include model health.'] });
  }

  runLocalSceneGeneration(input: RunLocalSceneGenerationInput): Promise<LocalGenerationResult> {
    return this.request('POST', '/jobs/run-local-scene-generation', input);
  }

  mergeScenes(input: MergeScenesInput): Promise<unknown> {
    return this.request('POST', '/jobs/merge-scenes', input);
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.options.requestTimeoutMs ?? 600_000);
    try {
      const response = await this.fetchImpl(`${this.options.baseUrl}${path}`, {
        body: body === undefined ? undefined : JSON.stringify(body),
        headers: {
          Authorization: `Bearer ${this.options.token}`,
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' })
        },
        method,
        signal: controller.signal
      });
      if (!response.ok) {
        throw new Error(`Backend request failed: ${method} ${path} returned ${response.status}: ${await readErrorDetail(response)}`);
      }
      if (response.status === 204) {
        return undefined as T;
      }
      return await response.json() as T;
    } catch (error) {
      if (isAbortError(error)) {
        throw new Error(`Backend request timed out after ${this.options.requestTimeoutMs ?? 600_000}ms: ${method} ${path}`);
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }
}

async function readErrorDetail(response: Response): Promise<string> {
  const raw = await response.text();
  try {
    const parsed = JSON.parse(raw) as { detail?: unknown; error?: unknown };
    const detail = parsed.detail ?? parsed.error;
    if (typeof detail === 'string') {
      return detail;
    }
  } catch {
    // Fall back to the response body below.
  }
  return raw || response.statusText;
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}
