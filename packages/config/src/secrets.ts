export type ProviderCredential = { providerId: string; encryptedValue: string; createdAt: string };
export function redactSecret(value: string): string { if (value.length <= 4) return '****'; return `${value.slice(0, 2)}****${value.slice(-2)}`; }
