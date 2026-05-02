import type { InstallCatalogModelInput, LocalModelSummary, ModelHealthResult, ModelInstallResult } from '../../../../../packages/protocol/src/ipcContracts';

type DesktopModelApi = NonNullable<Window['videoApp']>['models'];

type ModelInstallClientOptions = {
  companionUrl?: string;
  desktopApi?: DesktopModelApi;
  enableCompanionFallback?: boolean;
  fetchImpl?: typeof fetch;
};

export type ModelInstallClient = {
  chooseAndInstall: () => Promise<ModelInstallResult>;
  downloadCatalogModel: (input: InstallCatalogModelInput) => Promise<ModelInstallResult>;
  health: () => Promise<ModelHealthResult>;
  installCatalogModel: (input: InstallCatalogModelInput) => Promise<ModelInstallResult>;
  listInstalled: () => Promise<LocalModelSummary[]>;
};

export function createModelInstallClient(options: ModelInstallClientOptions = {}): ModelInstallClient {
  const companionUrl = options.companionUrl ?? 'http://127.0.0.1:8727';
  const companionFallbackEnabled = Boolean(options.desktopApi) || Boolean(options.companionUrl) || options.enableCompanionFallback === true;
  const fetcher = options.fetchImpl ?? fetch;

  return {
    chooseAndInstall: async () => {
      if (!options.desktopApi) {
        return { ok: false, errors: ['Open the desktop Electron app to import local model folders.'] };
      }
      return options.desktopApi.chooseAndInstall();
    },
    downloadCatalogModel: async (input) => {
      if (options.desktopApi) {
        return options.desktopApi.downloadCatalogModel(input);
      }
      if (!companionFallbackEnabled) {
        return { ok: false, errors: ['Open the desktop Electron app to download local model weights.'] };
      }
      try {
        const response = await fetcher(`${companionUrl}/models/downloadCatalogModel`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input)
        });
        return (await response.json()) as ModelInstallResult;
      } catch (error) {
        return { ok: false, errors: [formatCompanionUnavailableError(error, 'download model files')] };
      }
    },
    health: async () => {
      if (options.desktopApi) {
        return options.desktopApi.health();
      }
      if (!companionFallbackEnabled) {
        return { ok: false, errors: ['Open the desktop Electron app to manage local model services.'] };
      }
      try {
        const response = await fetcher(`${companionUrl}/health`);
        if (!response.ok) {
          return { ok: false, errors: [`Local companion health returned ${response.status}.`] };
        }
        return { ok: true, worker: { workerId: 'local-companion', devices: [], frameworks: [] } };
      } catch (error) {
        return { ok: false, errors: [error instanceof Error ? error.message : 'Local companion is not available.'] };
      }
    },
    listInstalled: async () => {
      if (options.desktopApi) {
        return options.desktopApi.listInstalled();
      }
      if (!companionFallbackEnabled) {
        return [];
      }
      try {
        const response = await fetcher(`${companionUrl}/models/listInstalled`);
        if (!response.ok) {
          return [];
        }
        return (await response.json()) as LocalModelSummary[];
      } catch {
        return [];
      }
    },
    installCatalogModel: async (input) => {
      if (options.desktopApi) {
        return options.desktopApi.installCatalogModel(input);
      }
      if (!companionFallbackEnabled) {
        return { ok: false, errors: ['Open the desktop Electron app to validate catalog model files.'] };
      }
      try {
        const response = await fetcher(`${companionUrl}/models/installCatalogModel`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input)
        });
        return (await response.json()) as ModelInstallResult;
      } catch (error) {
        return { ok: false, errors: [formatCompanionUnavailableError(error, 'check local model files')] };
      }
    }
  };
}

function formatCompanionUnavailableError(error: unknown, action: string): string {
  const detail = error instanceof Error && error.message && error.message !== 'Failed to fetch'
    ? ` (${error.message})`
    : '';
  return `Local companion is not available to ${action}. Start the desktop app or companion service, then try again.${detail}`;
}
