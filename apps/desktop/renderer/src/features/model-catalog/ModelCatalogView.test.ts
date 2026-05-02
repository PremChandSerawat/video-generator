import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ModelCatalogItem } from '../../lib/studioState';
import {
  ModelCatalogView,
  getCatalogActionLabel,
  getCatalogAlertSeverity,
  getCatalogDownloadLabel,
  getCatalogProgressValue,
  getCatalogStatusLabel,
  isCatalogDownloadDisabled,
  isCatalogValidationDisabled
} from './ModelCatalogView';

describe('ModelCatalogView helpers', () => {
  it('uses validation copy for local template checks', () => {
    expect(getCatalogActionLabel('available')).toBe('Check local files');
    expect(getCatalogActionLabel('needs-download')).toBe('Check again');
    expect(getCatalogActionLabel('ready')).toBe('Ready to use');
  });

  it('uses explicit download copy for model weights', () => {
    expect(getCatalogDownloadLabel('available')).toBe('Set up model');
    expect(getCatalogDownloadLabel('needs-download')).toBe('Download missing files');
    expect(getCatalogDownloadLabel('ready')).toBe('Installed locally');
  });

  it('uses friendly status labels instead of raw internal statuses', () => {
    expect(getCatalogStatusLabel('available')).toBe('Needs setup');
    expect(getCatalogStatusLabel('needs-download')).toBe('Files needed');
    expect(getCatalogStatusLabel('ready')).toBe('Installed');
  });

  it('maps install states to alert severities', () => {
    expect(getCatalogAlertSeverity('needs-download')).toBe('warning');
    expect(getCatalogAlertSeverity('failed')).toBe('error');
    expect(getCatalogAlertSeverity('ready')).toBe('success');
  });

  it('shows progress only while catalog work is active', () => {
    expect(getCatalogProgressValue({ status: 'downloading', progressPercent: 35 })).toBe(35);
    expect(getCatalogProgressValue({ status: 'validating', progressPercent: 70 })).toBe(70);
    expect(getCatalogProgressValue({ status: 'downloading' })).toBe(35);
    expect(getCatalogProgressValue({ status: 'available' })).toBeUndefined();
    expect(getCatalogProgressValue({ status: 'ready', progressPercent: 100 })).toBeUndefined();
  });

  it('locks catalog actions while download or validation work is active', () => {
    expect(isCatalogDownloadDisabled('downloading', true)).toBe(true);
    expect(isCatalogValidationDisabled('downloading', true)).toBe(true);
    expect(isCatalogDownloadDisabled('validating', true)).toBe(true);
    expect(isCatalogValidationDisabled('validating', true)).toBe(true);
    expect(isCatalogDownloadDisabled('available', true)).toBe(false);
    expect(isCatalogValidationDisabled('available', true)).toBe(false);
    expect(isCatalogDownloadDisabled('ready', true)).toBe(true);
    expect(isCatalogValidationDisabled('ready', true)).toBe(true);
    expect(isCatalogDownloadDisabled('available', false)).toBe(false);
    expect(isCatalogValidationDisabled('available', false)).toBe(false);
  });
});

describe('ModelCatalogView rendering', () => {
  it('renders ready template models without download or validation actions', () => {
    const readyModel: ModelCatalogItem = {
      id: 'tiny-stable-diffusion',
      name: 'Tiny Stable Diffusion Pipeline',
      modality: 'image',
      taskLabel: 'Text to image',
      license: 'Apache 2.0',
      sourceUrl: 'https://huggingface.co/hf-internal-testing/tiny-stable-diffusion-pipe',
      runtime: 'Python',
      framework: 'Diffusers',
      hardwareLabel: 'CUDA, DirectML, or CPU preferred; 8 GB VRAM minimum',
      installMode: 'template',
      recommended: true,
      templateFolder: 'tiny-stable-diffusion',
      requiredLocalFiles: ['weights/model_index.json'],
      warnings: [],
      status: 'ready',
      statusMessage: 'Installed locally and ready to use.'
    };

    const html = renderToStaticMarkup(createElement(ModelCatalogView, {
      catalog: [readyModel],
      catalogInstallAvailable: true,
      localFolderImportAvailable: true,
      selectedCatalogModelId: readyModel.id,
      onDownloadCatalogModel: () => undefined,
      onImportLocalFolder: () => undefined,
      onInstallCatalogModel: () => undefined,
      onOpenModelPage: () => undefined,
      onSelectCatalogModel: () => undefined
    }));

    expect(html).toContain('Installed locally');
    expect(html).not.toContain('Set up model');
    expect(html).not.toContain('Check local files');
  });
});
