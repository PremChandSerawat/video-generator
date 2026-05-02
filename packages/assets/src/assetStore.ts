import { sha256Text } from './checksum';
import type { AssetRecord } from './provenance';
export type CreateAssetInput = Omit<AssetRecord, 'id' | 'sha256' | 'createdAt'> & { contentFingerprint: string };
export class InMemoryAssetStore {
  private readonly assets = new Map<string, AssetRecord>();
  create(input: CreateAssetInput): AssetRecord {
    const id = `asset-${sha256Text(`${input.projectId}:${input.path}:${input.contentFingerprint}`).slice(0, 12)}`;
    const asset: AssetRecord = { ...input, id, sha256: sha256Text(input.contentFingerprint), createdAt: new Date(0).toISOString() };
    this.assets.set(id, asset); return asset;
  }
  get(id: string): AssetRecord | undefined { return this.assets.get(id); }
  list(): AssetRecord[] { return [...this.assets.values()]; }
}
