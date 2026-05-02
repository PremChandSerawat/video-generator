import { z } from 'zod';

export const ModelPluginManifestSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  version: z.string().min(1),
  schemaVersion: z.literal(1),
  pluginApiVersion: z.string().min(1),
  runtime: z.enum(['python', 'remote']),
  framework: z.enum(['diffusers', 'onnx', 'pytorch', 'remote', 'custom']),
  entry: z.string().min(1),
  capabilities: z.array(z.string().min(1)).min(1),
  permissions: z.array(z.string().min(1)),
  supportedMedia: z.object({
    maxDurationSeconds: z.number().positive(),
    frameRates: z.array(z.number().positive()).min(1),
    resolutions: z.array(z.string().regex(/^\d+x\d+$/)).min(1)
  }),
  hardware: z.object({
    preferred: z.array(z.enum(['cuda', 'metal', 'directml', 'cpu'])).min(1),
    minimumVramGb: z.number().nonnegative()
  }),
  lifecycle: z.array(z.enum(['install', 'validate', 'load', 'warmup', 'generate', 'cancel', 'unload', 'health'])).min(1),
  checksums: z.array(z.string()),
  license: z.string().min(1),
  signed: z.boolean().default(false),
  sourceUrl: z.string().url().optional(),
  requiresHuggingFaceAuth: z.boolean().optional(),
  localFiles: z.array(z.string().min(1)).optional(),
  localFileMinimumBytes: z.record(z.string(), z.number().nonnegative()).optional(),
  downloadFiles: z.array(z.union([
    z.string().min(1),
    z.object({ repoFile: z.string().min(1), localFile: z.string().min(1).optional() })
  ])).optional(),
  remote: z.boolean().optional(),
  inputs: z.record(z.string(), z.string()),
  outputs: z.record(z.string(), z.string())
});

export type ModelPluginManifest = z.infer<typeof ModelPluginManifestSchema>;

export type ManifestValidationResult =
  | { ok: true; manifest: ModelPluginManifest; errors?: never }
  | { ok: false; errors: string[]; manifest?: never };

export function validateModelPluginManifest(input: unknown, options: { developerMode?: boolean } = {}): ManifestValidationResult {
  const parsed = ModelPluginManifestSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`) };
  }

  const errors: string[] = [];
  if (!parsed.data.signed && !options.developerMode) {
    errors.push('Plugin must be signed unless developer mode is enabled.');
  }
  if (!parsed.data.lifecycle.includes('generate')) {
    errors.push('Plugin lifecycle must include generate.');
  }
  if (!parsed.data.lifecycle.includes('health')) {
    errors.push('Plugin lifecycle must include health.');
  }

  return errors.length > 0 ? { ok: false, errors } : { ok: true, manifest: parsed.data };
}
