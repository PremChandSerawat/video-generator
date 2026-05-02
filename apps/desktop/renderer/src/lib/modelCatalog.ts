import mistralManifest from '../../../../../plugins/models/mistral-7b-instruct/model.plugin.json';
import qwenManifest from '../../../../../plugins/models/qwen2-5-7b/model.plugin.json';
import tinyStableDiffusionManifest from '../../../../../plugins/models/tiny-stable-diffusion/model.plugin.json';
import wanManifest from '../../../../../plugins/models/wan2-1-t2v-1-3b/model.plugin.json';
import type { ModelPluginManifest } from '../../../../../packages/protocol/src/pluginManifest';
import type { ModelCatalogItem, ModelCatalogModality } from './studioState';

type InstallableManifest = ModelPluginManifest & { sourceUrl: string };

type CatalogTemplate = {
  manifest: InstallableManifest;
  modality: ModelCatalogModality;
  recommended: boolean;
  taskLabel: string;
  templateFolder: string;
  warnings: string[];
};

const installableTemplates: CatalogTemplate[] = [
  {
    manifest: wanManifest as InstallableManifest,
    modality: 'video',
    recommended: true,
    taskLabel: 'Text to video',
    templateFolder: 'wan2-1-t2v-1-3b',
    warnings: ['Video generation is slow on CPU.', 'Weights must be downloaded before this can run locally.']
  },
  {
    manifest: tinyStableDiffusionManifest as InstallableManifest,
    modality: 'image',
    recommended: true,
    taskLabel: 'Text to image',
    templateFolder: 'tiny-stable-diffusion',
    warnings: ['Small public pipeline intended for quick setup checks.', 'Use a larger image model later for production-quality output.']
  },
  {
    manifest: qwenManifest as InstallableManifest,
    modality: 'text',
    recommended: true,
    taskLabel: 'Script assistance',
    templateFolder: 'qwen2-5-7b',
    warnings: ['Choose a quantized GGUF for CPU-first installs.', 'Use an instruct checkpoint for chat-style script assistance.']
  },
  {
    manifest: mistralManifest as InstallableManifest,
    modality: 'text',
    recommended: true,
    taskLabel: 'Script rewriting',
    templateFolder: 'mistral-7b-instruct',
    warnings: ['May require accepting Hugging Face access terms.', 'Use GGUF for lightweight local inference.']
  }
];

export function createModelCatalog(): ModelCatalogItem[] {
  return installableTemplates.map(createTemplateCatalogItem);
}

function createTemplateCatalogItem(template: CatalogTemplate): ModelCatalogItem {
  return {
    id: template.manifest.id,
    name: template.manifest.name,
    modality: template.modality,
    taskLabel: template.taskLabel,
    license: template.manifest.license,
    sourceUrl: template.manifest.sourceUrl,
    runtime: formatRuntime(template.manifest.runtime),
    framework: formatFramework(template.manifest.framework),
    hardwareLabel: formatHardwareLabel(template.manifest.hardware),
    installMode: 'template',
    recommended: template.recommended,
    templateFolder: template.templateFolder,
    requiredLocalFiles: template.manifest.localFiles,
    warnings: template.warnings,
    status: 'available',
    statusMessage: 'Needs setup. If files are already on disk, check local files; otherwise set up the model to download and validate it.'
  };
}

function formatRuntime(runtime: ModelPluginManifest['runtime']): string {
  switch (runtime) {
    case 'python':
      return 'Python';
    case 'remote':
      return 'Remote service';
    default: {
      const exhaustiveRuntime: never = runtime;
      return exhaustiveRuntime;
    }
  }
}

function formatFramework(framework: ModelPluginManifest['framework']): string {
  switch (framework) {
    case 'diffusers':
      return 'Diffusers';
    case 'onnx':
      return 'ONNX';
    case 'pytorch':
      return 'PyTorch';
    case 'remote':
      return 'Remote';
    case 'custom':
      return 'Custom plugin';
    default: {
      const exhaustiveFramework: never = framework;
      return exhaustiveFramework;
    }
  }
}

function formatHardwareLabel(hardware: ModelPluginManifest['hardware']): string {
  const preferred = hardware.preferred.map(formatHardwareTarget);
  const preferredLabel = preferred.length === 1
    ? `${preferred[0]} preferred`
    : `${preferred.slice(0, -1).join(', ')}, or ${preferred.at(-1)} preferred`;
  const memoryLabel = hardware.minimumVramGb > 0
    ? `${hardware.minimumVramGb} GB VRAM minimum`
    : 'CPU or GPU friendly';
  return `${preferredLabel}; ${memoryLabel}`;
}

function formatHardwareTarget(target: ModelPluginManifest['hardware']['preferred'][number]): string {
  switch (target) {
    case 'cuda':
      return 'CUDA';
    case 'metal':
      return 'Metal';
    case 'directml':
      return 'DirectML';
    case 'cpu':
      return 'CPU';
    default: {
      const exhaustiveTarget: never = target;
      return exhaustiveTarget;
    }
  }
}
