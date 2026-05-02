import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { PluginRegistry } from '../../core/src/plugins/pluginRegistry';
import type { ModelPlugin } from '../../core/src/plugins/modelPlugin';
import { validateModelPluginManifest, type ModelPluginManifest } from '../../protocol/src/pluginManifest';
import type { LocalModelSummary, ModelDownloadProgressEvent, ModelInstallResult } from '../../protocol/src/ipcContracts';

export type InstalledLocalModel = {
  manifest: ModelPluginManifest;
  installPath: string;
  entryPath: string;
  installedAt: string;
};

type CommandResult = { exitCode: number; stdout: string; stderr: string };
type CommandOutputHandler = (chunk: string, stream: 'stdout' | 'stderr') => void;
type CommandRunner = (command: string, args: string[], onOutput?: CommandOutputHandler) => Promise<CommandResult>;
type HuggingFaceFileLister = (repoId: string) => Promise<string[]>;
type HuggingFaceDownloadFile = { repoFile: string; localFile?: string };
export type ModelDownloadProgressReporter = (event: Omit<ModelDownloadProgressEvent, 'templateId'>) => void;

const DEFAULT_GGUF_MINIMUM_BYTES = 1024 * 1024;

const HUGGING_FACE_SNAPSHOT_SCRIPT = [
  'import os',
  "os.environ['HF_HUB_DISABLE_XET'] = '1'",
  'from huggingface_hub import snapshot_download',
  'import sys',
  'snapshot_download(repo_id=sys.argv[1], local_dir=sys.argv[2])'
].join('\n');

const HUGGING_FACE_LIST_SCRIPT = [
  'import json',
  'import sys',
  'from huggingface_hub import HfApi',
  'print(json.dumps(HfApi().list_repo_files(repo_id=sys.argv[1], repo_type="model")))'
].join('\n');

export class LocalModelInstaller {
  private readonly installedModels = new Map<string, InstalledLocalModel>();

  constructor(
    private readonly plugins: PluginRegistry,
    private readonly options: { runCommand?: CommandRunner; listHuggingFaceFiles?: HuggingFaceFileLister } = {}
  ) {}

  list(): LocalModelSummary[] {
    return [...this.installedModels.values()].map((model) => this.toSummary(model, 'ready', 'Model validated and ready.'));
  }

  get(modelId: string): InstalledLocalModel | undefined {
    return this.installedModels.get(modelId);
  }

  async installFromFolder(folderPath: string): Promise<ModelInstallResult> {
    const normalizedFolder = path.resolve(folderPath);
    const manifestPath = path.join(normalizedFolder, 'model.plugin.json');
    const errors: string[] = [];

    let manifestJson: unknown;
    try {
      manifestJson = JSON.parse(await fs.readFile(manifestPath, 'utf-8'));
    } catch (error) {
      return { ok: false, errors: [`Could not read model.plugin.json: ${error instanceof Error ? error.message : 'Unknown error'}`] };
    }

    const validation = validateModelPluginManifest(manifestJson, { developerMode: true });
    if (!validation.ok) {
      return { ok: false, errors: validation.errors };
    }
    await normalizeDownloadedRequiredFiles(normalizedFolder, path.join(normalizedFolder, 'weights'), manifestJson);

    if (validation.manifest.runtime !== 'python') {
      errors.push(`Unsupported runtime "${validation.manifest.runtime}". Local execution currently supports python plugins.`);
    }

    const requiredLocalFiles = getRequiredLocalFiles(manifestJson);
    const minimumBytesByLocalFile = getRequiredLocalFileMinimumBytes(manifestJson);
    const requiredFileStates = await Promise.all(requiredLocalFiles.map(async (requiredFile) => {
      const requiredPath = path.resolve(normalizedFolder, requiredFile);
      try {
        const stat = await fs.stat(requiredPath);
        return { requiredFile, requiredPath, exists: true, isFile: stat.isFile() };
      } catch {
        return { requiredFile, requiredPath, exists: false, isFile: false };
      }
    }));

    const entryPath = path.resolve(normalizedFolder, validation.manifest.entry);
    if (!isWithinFolder(normalizedFolder, entryPath)) {
      errors.push('Plugin entry must stay inside the selected model folder.');
    } else {
      try {
        const entryStat = await fs.stat(entryPath);
        if (!entryStat.isFile()) {
          errors.push('Plugin entry must be a file.');
        }
      } catch {
        errors.push(`Plugin entry file not found: ${validation.manifest.entry}`);
      }
    }

    for (const requiredFile of requiredLocalFiles) {
      const requiredPath = path.resolve(normalizedFolder, requiredFile);
      if (!isWithinFolder(normalizedFolder, requiredPath)) {
        errors.push(`Required model file must stay inside the selected model folder: ${requiredFile}`);
        continue;
      }
      try {
        const requiredStat = await fs.stat(requiredPath);
        if (!requiredStat.isFile()) {
          errors.push(`Model files missing: ${requiredFile}`);
          continue;
        }
        const minimumBytes = minimumBytesByLocalFile.get(normalizeManifestFilePath(requiredFile)) ?? getDefaultMinimumBytesForLocalFile(requiredFile);
        if (minimumBytes > 0 && requiredStat.size < minimumBytes) {
          errors.push(`Model file incomplete: ${requiredFile} is ${formatBytes(requiredStat.size)}; expected at least ${formatBytes(minimumBytes)}. Delete the partial file and download again.`);
        }
      } catch {
        errors.push(`Model files missing: ${requiredFile}`);
      }
    }

    if (errors.length > 0) {
      return { ok: false, errors };
    }

    const installed: InstalledLocalModel = {
      manifest: validation.manifest,
      installPath: normalizedFolder,
      entryPath,
      installedAt: new Date().toISOString()
    };
    this.installedModels.set(validation.manifest.id, installed);
    this.plugins.install(createInstalledPlugin(installed));

    return {
      ok: true,
      manifest: validation.manifest,
      model: this.toSummary(installed, 'ready', 'Model validated and ready.')
    };
  }

  async downloadWeightsAndInstall(folderPath: string, onProgress?: ModelDownloadProgressReporter): Promise<ModelInstallResult> {
    const normalizedFolder = path.resolve(folderPath);
    const manifestPath = path.join(normalizedFolder, 'model.plugin.json');
    const emitProgress: ModelDownloadProgressReporter = (event) => {
      onProgress?.({ ...event, progress: clampProgress(event.progress) });
    };
    emitProgress({ stage: 'preparing', progress: 5, message: 'Reading model plugin manifest...' });
    let manifestJson: unknown;
    try {
      manifestJson = JSON.parse(await fs.readFile(manifestPath, 'utf-8'));
    } catch (error) {
      const message = `Could not read model.plugin.json: ${error instanceof Error ? error.message : 'Unknown error'}`;
      emitProgress({ stage: 'failed', progress: 100, message });
      return { ok: false, errors: [message] };
    }

    const repoId = getHuggingFaceRepoId(manifestJson);
    if (!repoId) {
      const message = 'Model manifest must include a Hugging Face sourceUrl before weights can be downloaded.';
      emitProgress({ stage: 'failed', progress: 100, message });
      return { ok: false, errors: [message] };
    }
    if (requiresHuggingFaceAuth(manifestJson) && !await getHuggingFaceToken()) {
      const message = formatMissingHuggingFaceTokenMessage(repoId);
      emitProgress({ stage: 'failed', progress: 100, message });
      return { ok: false, errors: [message] };
    }

    const targetDir = path.join(normalizedFolder, 'weights');
    await fs.mkdir(targetDir, { recursive: true });
    emitProgress({ stage: 'downloading', progress: 15, message: `Starting Hugging Face snapshot download for ${repoId}...` });
    const result = await (this.options.runCommand ?? runCommand)('python', [
      '-c',
      HUGGING_FACE_SNAPSHOT_SCRIPT,
      repoId,
      targetDir
    ], (chunk) => {
      const percent = parseProgressPercent(chunk);
      if (percent === undefined) {
        return;
      }
      emitProgress({
        stage: 'downloading',
        progress: interpolateProgress(15, 90, percent, 100),
        message: `Downloading ${repoId} with huggingface_hub (${Math.round(percent)}%)...`
      });
    });
    if (result.exitCode !== 0) {
      const failureOutput = `${result.stderr}\n${result.stdout}`;
      if (isHuggingFaceUnauthorized(failureOutput)) {
        const message = await formatHuggingFaceDownloadFailure(repoId, failureOutput);
        emitProgress({ stage: 'failed', progress: 100, message });
        return { ok: false, errors: [message] };
      }
      const missingHub = /No module named ['"]huggingface_hub['"]/.test(failureOutput);
      const networkFailure = /ConnectError|WinError 10054|forcibly closed|LocalEntryNotFoundError|internet connection|XetDownloadError|cas-bridge|Could not resolve host/i.test(failureOutput);
      if (missingHub || networkFailure) {
        const retryReason = missingHub ? 'huggingface_hub is unavailable' : 'snapshot download failed';
        const manifestDownloadFiles = getManifestDownloadFiles(manifestJson);
        emitProgress({
          stage: 'listing',
          progress: 22,
          message: manifestDownloadFiles.length > 0
            ? `${retryReason}. Using manifest-pinned download files for curl retry...`
            : `${retryReason}. Listing ${repoId} files for curl retry...`
        });
        const priorityRepoRelativePaths = getRequiredLocalFiles(manifestJson)
          .map((lf) => lf.replace(/^weights[\\/]/, '').replace(/\\/g, '/'))
          .filter((p) => p.length > 0);
        const fallback = await downloadHuggingFaceRepoWithCurl(
          repoId,
          targetDir,
          this.options.runCommand ?? runCommand,
          this.options.listHuggingFaceFiles,
          { downloadFiles: manifestDownloadFiles, priorityRepoRelativePaths, onProgress: emitProgress }
        );
        if (fallback.ok) {
          emitProgress({ stage: 'validating', progress: 95, message: 'Validating downloaded model files...' });
          await normalizeDownloadedRequiredFiles(normalizedFolder, targetDir, manifestJson);
          const installResult = await this.installFromFolder(normalizedFolder);
          emitInstallResultProgress(installResult, emitProgress);
          return installResult;
        }
        emitProgress({ stage: 'failed', progress: 100, message: fallback.errors.join(' ') });
        return { ok: false, errors: fallback.errors };
      }
      const message = missingHub
        ? 'Python package huggingface_hub is not installed. Run: python -m pip install -U huggingface_hub'
        : `Model weight download failed: ${result.stderr || result.stdout || `python exited with code ${result.exitCode}`}`;
      emitProgress({ stage: 'failed', progress: 100, message });
      return {
        ok: false,
        errors: [message]
      };
    }

    emitProgress({ stage: 'validating', progress: 95, message: 'Validating downloaded model files...' });
    await normalizeDownloadedRequiredFiles(normalizedFolder, targetDir, manifestJson);
    const installResult = await this.installFromFolder(normalizedFolder);
    emitInstallResultProgress(installResult, emitProgress);
    return installResult;
  }

  private toSummary(model: InstalledLocalModel, status: LocalModelSummary['status'], statusMessage: string): LocalModelSummary {
    return {
      id: model.manifest.id,
      name: model.manifest.name,
      version: model.manifest.version,
      framework: model.manifest.framework,
      runtime: model.manifest.runtime,
      installPath: model.installPath,
      entry: model.manifest.entry,
      capabilities: model.manifest.capabilities,
      resolutions: model.manifest.supportedMedia.resolutions,
      preferredHardware: model.manifest.hardware.preferred,
      minimumVramGb: model.manifest.hardware.minimumVramGb,
      status,
      statusMessage
    };
  }
}

async function downloadHuggingFaceRepoWithCurl(
  repoId: string,
  targetDir: string,
  commandRunner: CommandRunner,
  listFilesOverride?: HuggingFaceFileLister,
  options?: { downloadFiles?: HuggingFaceDownloadFile[]; priorityRepoRelativePaths?: string[]; onProgress?: ModelDownloadProgressReporter }
): Promise<{ ok: true } | { ok: false; errors: string[] }> {
  const manifestDownloadFiles = getSafeDownloadFiles(options?.downloadFiles ?? []);
  let toDownload: HuggingFaceDownloadFile[];
  if (manifestDownloadFiles.length > 0) {
    toDownload = manifestDownloadFiles;
    options?.onProgress?.({
      stage: 'listing',
      progress: 24,
      message: `Network listing is optional for ${repoId}; using manifest-pinned files.`
    });
  } else {
    const listedFiles = await resolveListedDownloadFiles(repoId, commandRunner, listFilesOverride, options?.priorityRepoRelativePaths ?? []);
    if (!listedFiles.ok) {
      return listedFiles;
    }
    toDownload = listedFiles.files;
  }
  if (toDownload.length === 0) {
    return { ok: false, errors: [`No weight files to download for ${repoId}.`] };
  }

  const curlCommand = process.platform === 'win32' ? 'curl.exe' : 'curl';
  const startProgress = 25;
  const endProgress = 92;
  const modelFolder = path.dirname(targetDir);
  for (const [index, downloadFile] of toDownload.entries()) {
    const targetFile = getDownloadTargetFile(modelFolder, targetDir, downloadFile);
    if (!isWithinFolder(modelFolder, targetFile)) {
      return { ok: false, errors: [`Pinned model download target must stay inside the model folder: ${downloadFile.localFile ?? downloadFile.repoFile}`] };
    }
    await fs.mkdir(path.dirname(targetFile), { recursive: true });
    const progressFile = getDownloadProgressFile(downloadFile);
    options?.onProgress?.({
      stage: 'downloading',
      progress: interpolateProgress(startProgress, endProgress, index, toDownload.length),
      message: `Downloading ${progressFile} (${index + 1}/${toDownload.length})...`,
      file: progressFile,
      downloadedFiles: index,
      totalFiles: toDownload.length
    });
    const result = await commandRunner(curlCommand, [
      '-fL',
      '--http1.1',
      '--progress-meter',
      '--continue-at',
      '-',
      '--retry',
      '5',
      '--retry-delay',
      '2',
      '--retry-all-errors',
      '--connect-timeout',
      '30',
      ...await getHuggingFaceCurlAuthArgs(),
      '--output',
      targetFile,
      getHuggingFaceResolveUrl(repoId, downloadFile.repoFile)
    ], (chunk) => {
      const percent = parseProgressPercent(chunk);
      if (percent === undefined) {
        return;
      }
      options?.onProgress?.({
        stage: 'downloading',
        progress: interpolateProgress(
          interpolateProgress(startProgress, endProgress, index, toDownload.length),
          interpolateProgress(startProgress, endProgress, index + 1, toDownload.length),
          percent,
          100
        ),
        message: `Downloading ${progressFile} (${Math.round(percent)}%)...`,
        file: progressFile,
        downloadedFiles: index,
        totalFiles: toDownload.length
      });
    });
    if (result.exitCode !== 0) {
      return {
        ok: false,
        errors: [`Could not download ${downloadFile.repoFile} from Hugging Face with curl: ${await formatHuggingFaceDownloadFailure(repoId, result.stderr || result.stdout || `curl exited with code ${result.exitCode}`)}`]
      };
    }
    options?.onProgress?.({
      stage: 'downloading',
      progress: interpolateProgress(startProgress, endProgress, index + 1, toDownload.length),
      message: `Downloaded ${index + 1} of ${toDownload.length} files`,
      file: progressFile,
      downloadedFiles: index + 1,
      totalFiles: toDownload.length
    });
  }

  return { ok: true };
}

async function resolveListedDownloadFiles(
  repoId: string,
  commandRunner: CommandRunner,
  listFilesOverride: HuggingFaceFileLister | undefined,
  priorityRepoRelativePaths: string[]
): Promise<{ ok: true; files: HuggingFaceDownloadFile[] } | { ok: false; errors: string[] }> {
  let files: string[];
  try {
    files = await resolveHuggingFaceRepoFiles(repoId, commandRunner, listFilesOverride);
  } catch (error) {
    return {
      ok: false,
      errors: [`Could not list Hugging Face files for ${repoId}: ${error instanceof Error ? error.message : 'Unknown error'}. Retry the download or add manifest downloadFiles for a direct file fallback.`]
    };
  }

  const safeFiles = files.filter(isSafeRelativeFilePath);
  if (safeFiles.length === 0) {
    return { ok: false, errors: [`No downloadable files were found for Hugging Face model ${repoId}.`] };
  }

  const orderedFiles = orderRepoFilesForWeightsDownload(safeFiles, priorityRepoRelativePaths);
  if (orderedFiles.length === 0) {
    return { ok: false, errors: [`No weight files to download for ${repoId} after skipping Hub metadata (all ${safeFiles.length} siblings were non-weight files).`] };
  }

  return { ok: true, files: orderedFiles.map((repoFile) => ({ repoFile })) };
}

function getSafeDownloadFiles(downloadFiles: HuggingFaceDownloadFile[]): HuggingFaceDownloadFile[] {
  return downloadFiles.filter((downloadFile) => {
    if (!isSafeRelativeFilePath(downloadFile.repoFile)) {
      return false;
    }
    return downloadFile.localFile === undefined || isSafeRelativeFilePath(downloadFile.localFile);
  });
}

function isSafeRelativeFilePath(file: string): boolean {
  return file.length > 0 && !path.isAbsolute(file) && !file.split(/[\\/]/).includes('..');
}

function getDownloadTargetFile(modelFolder: string, targetDir: string, downloadFile: HuggingFaceDownloadFile): string {
  return downloadFile.localFile
    ? path.resolve(modelFolder, downloadFile.localFile)
    : path.join(targetDir, downloadFile.repoFile);
}

function getDownloadProgressFile(downloadFile: HuggingFaceDownloadFile): string {
  return downloadFile.localFile ? `${downloadFile.repoFile} -> ${downloadFile.localFile}` : downloadFile.repoFile;
}

function emitInstallResultProgress(result: ModelInstallResult, onProgress: ModelDownloadProgressReporter): void {
  if (result.ok) {
    onProgress({ stage: 'ready', progress: 100, message: 'Model weights downloaded and plugin validated.' });
    return;
  }
  onProgress({ stage: 'failed', progress: 100, message: result.errors.join(' ') });
}

function clampProgress(progress: number): number {
  return Math.max(0, Math.min(100, Math.round(progress)));
}

function interpolateProgress(start: number, end: number, completed: number, total: number): number {
  if (total <= 0) {
    return start;
  }
  return start + ((end - start) * completed) / total;
}

function parseProgressPercent(output: string): number | undefined {
  const matches = [...output.matchAll(/(\d{1,3}(?:\.\d+)?)%/g)];
  const raw = matches.at(-1)?.[1];
  if (raw) {
    const percent = Number(raw);
    return Number.isFinite(percent) ? Math.max(0, Math.min(100, percent)) : undefined;
  }

  const progressRows = [...output.matchAll(/(?:^|[\r\n])\s*(\d{1,3}(?:\.\d+)?)\s+(?:\d|[0-9.]+[KMGTP]?)/g)];
  const meterPercent = progressRows.at(-1)?.[1];
  if (!meterPercent) {
    return undefined;
  }
  const percent = Number(meterPercent);
  return Number.isFinite(percent) ? Math.max(0, Math.min(100, percent)) : undefined;
}

/** Hub metadata / docs not needed for diffusers weights under `weights/`. */
function shouldSkipHuggingFaceSiblingForWeights(file: string): boolean {
  const norm = file.replace(/\\/g, '/');
  if (norm === '.gitattributes' || norm === '.gitignore') {
    return true;
  }
  if (norm.startsWith('.git/')) {
    return true;
  }
  if (norm.startsWith('assets/')) {
    return true;
  }
  const base = path.posix.basename(norm);
  if (/^README(\.|$)/i.test(base) || /^LICENSE(\.|$)/i.test(base) || /^NOTICE(\.|$)/i.test(base)) {
    return true;
  }
  return false;
}

function orderRepoFilesForWeightsDownload(files: string[], priorityRepoRelativePaths: string[]): string[] {
  const prioritySet = new Set(priorityRepoRelativePaths.map((p) => p.replace(/\\/g, '/')));
  const filtered = files.filter((f) => !shouldSkipHuggingFaceSiblingForWeights(f));
  const priority = filtered.filter((f) => prioritySet.has(f.replace(/\\/g, '/')));
  const rest = filtered
    .filter((f) => !prioritySet.has(f.replace(/\\/g, '/')))
    .sort((a, b) => a.localeCompare(b));
  return [...priority, ...rest];
}

async function getHuggingFaceCurlAuthArgs(): Promise<string[]> {
  const token = await getHuggingFaceToken();
  return token ? ['--header', `Authorization: Bearer ${token}`] : [];
}

async function formatHuggingFaceDownloadFailure(repoId: string, raw: string): Promise<string> {
  if (isHuggingFaceUnauthorized(raw)) {
    const tokenHint = await getHuggingFaceToken()
      ? 'The configured Hugging Face token was rejected or does not have access.'
      : 'No Hugging Face token is configured for this app process.';
    return `Hugging Face denied access to ${repoId}. ${tokenHint} Open the model page, accept any access terms, make sure your Hugging Face token is saved in .env.local, with hf auth login, or set as HF_TOKEN/HUGGING_FACE_HUB_TOKEN, restart the Electron app, then try again.`;
  }
  return formatCurlFailureMessage(raw);
}

async function getHuggingFaceFetchHeaders(): Promise<Record<string, string>> {
  const token = await getHuggingFaceToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function getHuggingFaceToken(): Promise<string | undefined> {
  return getHuggingFaceTokenFromEnv() ?? await readHuggingFaceTokenFromEnvFile() ?? await readHuggingFaceTokenFromDisk();
}

function getHuggingFaceTokenFromEnv(): string | undefined {
  return firstNonEmpty([
    process.env.HF_TOKEN,
    process.env.HUGGING_FACE_HUB_TOKEN,
    process.env.HF_HUB_TOKEN
  ]);
}

async function readHuggingFaceTokenFromDisk(): Promise<string | undefined> {
  for (const tokenPath of getHuggingFaceTokenPaths()) {
    const token = await readTokenFile(tokenPath);
    if (token) {
      return token;
    }
  }
  return undefined;
}

async function readHuggingFaceTokenFromEnvFile(): Promise<string | undefined> {
  for (const envPath of getHuggingFaceEnvFilePaths()) {
    const token = await readTokenFromEnvFile(envPath);
    if (token) {
      return token;
    }
  }
  return undefined;
}

function getHuggingFaceEnvFilePaths(): string[] {
  if (process.env.HF_ENV_PATH) {
    return [process.env.HF_ENV_PATH];
  }
  const envPaths = [
    path.resolve(process.cwd(), '.env.local'),
    path.resolve(process.cwd(), '.env')
  ];
  return [...new Set(envPaths.filter((candidate): candidate is string => typeof candidate === 'string' && candidate.length > 0))];
}

async function readTokenFromEnvFile(envPath: string): Promise<string | undefined> {
  try {
    const values = parseEnvFile(await fs.readFile(envPath, 'utf-8'));
    return firstNonEmpty([
      values.get('HF_TOKEN'),
      values.get('HUGGING_FACE_HUB_TOKEN'),
      values.get('HF_HUB_TOKEN')
    ]);
  } catch {
    return undefined;
  }
}

function parseEnvFile(content: string): Map<string, string> {
  const values = new Map<string, string>();
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.length === 0 || line.startsWith('#')) {
      continue;
    }
    const separatorIndex = line.indexOf('=');
    if (separatorIndex <= 0) {
      continue;
    }
    const key = line.slice(0, separatorIndex).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) {
      continue;
    }
    values.set(key, unquoteEnvValue(line.slice(separatorIndex + 1).trim()));
  }
  return values;
}

function unquoteEnvValue(value: string): string {
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
    return value.slice(1, -1);
  }
  return value;
}

function getHuggingFaceTokenPaths(): string[] {
  const tokenPaths = [
    process.env.HF_TOKEN_PATH,
    process.env.HF_HOME ? path.join(process.env.HF_HOME, 'token') : undefined,
    process.env.USERPROFILE ? path.join(process.env.USERPROFILE, '.cache', 'huggingface', 'token') : undefined,
    process.env.HOME ? path.join(process.env.HOME, '.cache', 'huggingface', 'token') : undefined,
    process.env.APPDATA ? path.join(process.env.APPDATA, 'huggingface', 'token') : undefined
  ];
  return [...new Set(tokenPaths.filter((candidate): candidate is string => typeof candidate === 'string' && candidate.length > 0))];
}

async function readTokenFile(tokenPath: string): Promise<string | undefined> {
  try {
    return firstNonEmpty((await fs.readFile(tokenPath, 'utf-8')).split(/\r?\n/));
  } catch {
    return undefined;
  }
}

function firstNonEmpty(values: Array<string | undefined>): string | undefined {
  return values.find((value) => typeof value === 'string' && value.trim().length > 0)?.trim();
}

function isHuggingFaceUnauthorized(raw: string): boolean {
  return /(?:HTTP response code said error|requested URL returned error):\s*(401|403)\b|status code:\s*(401|403)\b|unauthorized|forbidden/i.test(raw);
}

function formatCurlFailureMessage(raw: string): string {
  const lines = raw
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !/^\d+\s+\d+\s+\d+/.test(line));
  const tail = lines.slice(-6).join(' ');
  return tail.length > 800 ? `${tail.slice(0, 800)}…` : tail;
}

function createInstalledPlugin(model: InstalledLocalModel): ModelPlugin {
  return {
    manifest: model.manifest,
    health: async () => ({ ok: true, message: `Installed at ${model.installPath}` }),
    generateScene: async () => {
      throw new Error('Installed local plugins are executed through the Python worker client.');
    }
  };
}

function isWithinFolder(folderPath: string, candidatePath: string): boolean {
  const relative = path.relative(folderPath, candidatePath);
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

function getRequiredLocalFiles(manifestJson: unknown): string[] {
  if (!manifestJson || typeof manifestJson !== 'object' || !('localFiles' in manifestJson)) {
    return [];
  }
  const localFiles = (manifestJson as { localFiles?: unknown }).localFiles;
  return Array.isArray(localFiles) ? localFiles.filter((file): file is string => typeof file === 'string' && file.length > 0) : [];
}

function getManifestDownloadFiles(manifestJson: unknown): HuggingFaceDownloadFile[] {
  if (!manifestJson || typeof manifestJson !== 'object') {
    return [];
  }
  const downloadFiles = (manifestJson as { downloadFiles?: unknown }).downloadFiles;
  if (!Array.isArray(downloadFiles)) {
    return [];
  }

  return downloadFiles.flatMap((downloadFile): HuggingFaceDownloadFile[] => {
    if (typeof downloadFile === 'string' && downloadFile.length > 0) {
      return [{ repoFile: normalizeManifestFilePath(downloadFile) }];
    }
    if (!downloadFile || typeof downloadFile !== 'object') {
      return [];
    }
    const repoFile = (downloadFile as { repoFile?: unknown }).repoFile;
    if (typeof repoFile !== 'string' || repoFile.length === 0) {
      return [];
    }
    const localFile = (downloadFile as { localFile?: unknown }).localFile;
    return [{
      repoFile: normalizeManifestFilePath(repoFile),
      localFile: typeof localFile === 'string' && localFile.length > 0 ? normalizeManifestFilePath(localFile) : undefined
    }];
  });
}

function getRequiredLocalFileMinimumBytes(manifestJson: unknown): Map<string, number> {
  if (!manifestJson || typeof manifestJson !== 'object') {
    return new Map();
  }
  const rawMinimums = (manifestJson as { localFileMinimumBytes?: unknown }).localFileMinimumBytes;
  if (!rawMinimums || typeof rawMinimums !== 'object' || Array.isArray(rawMinimums)) {
    return new Map();
  }
  const minimums = new Map<string, number>();
  for (const [file, minimumBytes] of Object.entries(rawMinimums)) {
    if (typeof minimumBytes !== 'number' || !Number.isFinite(minimumBytes) || minimumBytes < 0) {
      continue;
    }
    minimums.set(normalizeManifestFilePath(file), Math.floor(minimumBytes));
  }
  return minimums;
}

function getDefaultMinimumBytesForLocalFile(localFile: string): number {
  return path.basename(localFile).toLowerCase() === 'model.gguf' ? DEFAULT_GGUF_MINIMUM_BYTES : 0;
}

function normalizeManifestFilePath(filePath: string): string {
  return filePath.replace(/\\/g, '/');
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) {
    return `${formatByteAmount(bytes / (1024 * 1024 * 1024))} GB`;
  }
  if (bytes >= 1024 * 1024) {
    return `${formatByteAmount(bytes / (1024 * 1024))} MB`;
  }
  if (bytes >= 1024) {
    return `${formatByteAmount(bytes / 1024)} KB`;
  }
  return `${bytes} B`;
}

function formatByteAmount(amount: number): string {
  return Number.isInteger(amount) ? String(amount) : amount.toFixed(1);
}

async function normalizeDownloadedRequiredFiles(modelFolder: string, targetDir: string, manifestJson: unknown): Promise<void> {
  for (const requiredFile of getRequiredLocalFiles(manifestJson)) {
    const requiredPath = path.resolve(modelFolder, requiredFile);
    if (!isWithinFolder(modelFolder, requiredPath)) {
      continue;
    }
    if (await isFile(requiredPath)) {
      continue;
    }
    if (path.basename(requiredFile).toLowerCase() !== 'model.gguf') {
      continue;
    }

    const ggufCandidate = await findDownloadedGgufFile(targetDir);
    if (!ggufCandidate || path.resolve(ggufCandidate) === requiredPath) {
      continue;
    }

    await fs.mkdir(path.dirname(requiredPath), { recursive: true });
    try {
      await fs.rename(ggufCandidate, requiredPath);
    } catch {
      await fs.copyFile(ggufCandidate, requiredPath);
      await fs.unlink(ggufCandidate).catch(() => undefined);
    }
  }
}

async function isFile(filePath: string): Promise<boolean> {
  try {
    return (await fs.stat(filePath)).isFile();
  } catch {
    return false;
  }
}

async function findDownloadedGgufFile(folderPath: string): Promise<string | undefined> {
  const files = await listFilesRecursively(folderPath);
  const ggufFiles = files.filter((file) => path.extname(file).toLowerCase() === '.gguf');
  if (ggufFiles.length === 0) {
    return undefined;
  }
  return ggufFiles.sort((a, b) => scoreGgufCandidate(b) - scoreGgufCandidate(a) || a.localeCompare(b))[0];
}

async function listFilesRecursively(folderPath: string): Promise<string[]> {
  const entries = await fs.readdir(folderPath, { withFileTypes: true }).catch(() => []);
  const files: string[] = [];
  for (const entry of entries) {
    const entryPath = path.join(folderPath, entry.name);
    if (entry.isDirectory()) {
      files.push(...await listFilesRecursively(entryPath));
    } else if (entry.isFile()) {
      files.push(entryPath);
    }
  }
  return files;
}

function scoreGgufCandidate(filePath: string): number {
  const normalized = path.basename(filePath).toLowerCase();
  if (normalized === 'model.gguf') {
    return 100;
  }
  if (normalized.includes('q4_k_m')) {
    return 80;
  }
  if (normalized.includes('q4')) {
    return 60;
  }
  return 0;
}

function getHuggingFaceRepoId(manifestJson: unknown): string | undefined {
  if (!manifestJson || typeof manifestJson !== 'object') {
    return undefined;
  }
  const sourceUrl = (manifestJson as { sourceUrl?: unknown }).sourceUrl;
  if (typeof sourceUrl !== 'string') {
    return undefined;
  }
  const match = /^https:\/\/huggingface\.co\/([^/]+\/[^/?#]+)/.exec(sourceUrl);
  return match?.[1];
}

function requiresHuggingFaceAuth(manifestJson: unknown): boolean {
  return Boolean(manifestJson && typeof manifestJson === 'object' && (manifestJson as { requiresHuggingFaceAuth?: unknown }).requiresHuggingFaceAuth === true);
}

function formatMissingHuggingFaceTokenMessage(repoId: string): string {
  return `Hugging Face access is required for ${repoId}. Open the model page, accept any access terms, put HF_TOKEN in .env.local or sign in with hf auth login, restart the Electron app, then try again.`;
}

async function listHuggingFaceFiles(repoId: string): Promise<string[]> {
  const response = await fetch(`https://huggingface.co/api/models/${repoId}`, {
    headers: await getHuggingFaceFetchHeaders()
  });
  if (!response.ok) {
    throw new Error(`Hugging Face API returned ${response.status}`);
  }
  const json = await response.json() as { siblings?: Array<{ rfilename?: unknown }> };
  return Array.isArray(json.siblings)
    ? json.siblings.map((sibling) => sibling.rfilename).filter((file): file is string => typeof file === 'string')
    : [];
}

function parseHuggingFaceSiblingsJson(stdout: string): string[] {
  const json = JSON.parse(stdout) as { siblings?: Array<{ rfilename?: unknown }> } | unknown[];
  if (Array.isArray(json)) {
    return json.filter((file): file is string => typeof file === 'string');
  }
  return Array.isArray(json.siblings)
    ? json.siblings.map((sibling) => sibling.rfilename).filter((file): file is string => typeof file === 'string')
    : [];
}

async function listHuggingFaceRepoFilesWithPython(repoId: string, commandRunner: CommandRunner): Promise<string[]> {
  const result = await commandRunner('python', ['-c', HUGGING_FACE_LIST_SCRIPT, repoId]);
  if (result.exitCode !== 0) {
    throw new Error(result.stderr || result.stdout || `python list exited with code ${result.exitCode}`);
  }
  return parseHuggingFaceSiblingsJson(result.stdout);
}

async function listHuggingFaceRepoFilesWithCurl(repoId: string, commandRunner: CommandRunner): Promise<string[]> {
  const curlCommand = process.platform === 'win32' ? 'curl.exe' : 'curl';
  const apiPath = repoId.split('/').map((segment) => encodeURIComponent(segment)).join('/');
  const url = `https://huggingface.co/api/models/${apiPath}`;
  const result = await commandRunner(curlCommand, ['-fsSL', '--http1.1', '--connect-timeout', '30', ...await getHuggingFaceCurlAuthArgs(), url]);
  if (result.exitCode !== 0) {
    throw new Error(result.stderr || result.stdout || `curl list exited with code ${result.exitCode}`);
  }
  return parseHuggingFaceSiblingsJson(result.stdout);
}

async function resolveHuggingFaceRepoFiles(
  repoId: string,
  commandRunner: CommandRunner,
  listOverride?: HuggingFaceFileLister
): Promise<string[]> {
  if (listOverride) {
    try {
      return await listOverride(repoId);
    } catch {
      try {
        return await listHuggingFaceRepoFilesWithPython(repoId, commandRunner);
      } catch {
        return await listHuggingFaceRepoFilesWithCurl(repoId, commandRunner);
      }
    }
  }
  try {
    return await listHuggingFaceFiles(repoId);
  } catch {
    try {
      return await listHuggingFaceRepoFilesWithPython(repoId, commandRunner);
    } catch {
      return await listHuggingFaceRepoFilesWithCurl(repoId, commandRunner);
    }
  }
}

function getHuggingFaceResolveUrl(repoId: string, file: string): string {
  const encodedFile = file.split('/').map((part) => encodeURIComponent(part)).join('/');
  return `https://huggingface.co/${repoId}/resolve/main/${encodedFile}`;
}

function runCommand(command: string, args: string[], onOutput?: CommandOutputHandler): Promise<CommandResult> {
  return new Promise((resolve) => {
    const child = spawn(command, args, { windowsHide: true });
    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];
    child.stdout.on('data', (chunk: Buffer) => {
      stdout.push(chunk);
      onOutput?.(chunk.toString('utf-8'), 'stdout');
    });
    child.stderr.on('data', (chunk: Buffer) => {
      stderr.push(chunk);
      onOutput?.(chunk.toString('utf-8'), 'stderr');
    });
    child.on('error', (error) => resolve({ exitCode: 1, stdout: '', stderr: error.message }));
    child.on('close', (code) => resolve({
      exitCode: code ?? 1,
      stdout: Buffer.concat(stdout).toString('utf-8'),
      stderr: Buffer.concat(stderr).toString('utf-8')
    }));
  });
}
