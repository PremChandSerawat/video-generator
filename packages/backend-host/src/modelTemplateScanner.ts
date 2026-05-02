import fs from 'node:fs/promises';
import path from 'node:path';
import type { ServiceContainer } from './serviceContainer';

const scanProbeTemplateId = '__catalog_scan_probe__';
const templateIdPattern = /^[a-z0-9][a-z0-9-]*$/;

export async function refreshInstalledCatalogTemplates(
  services: ServiceContainer,
  resolveModelTemplatePath: (templateId: string) => string
): Promise<void> {
  const templateRoot = path.dirname(resolveModelTemplatePath(scanProbeTemplateId));
  const entries = await fs.readdir(templateRoot, { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    if (!entry.isDirectory() || !templateIdPattern.test(entry.name)) {
      continue;
    }
    await services.models.installFromFolder(resolveModelTemplatePath(entry.name)).catch(() => undefined);
  }
}
