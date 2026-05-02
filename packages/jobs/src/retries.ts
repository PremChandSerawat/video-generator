export type RetryPolicy = { maxAttempts: number; baseDelayMs: number };
export function nextRetryDelay(attempt: number, policy: RetryPolicy): number | undefined { if (attempt >= policy.maxAttempts) return undefined; return policy.baseDelayMs * 2 ** Math.max(0, attempt - 1); }
