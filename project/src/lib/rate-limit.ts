interface RateLimitEntry {
  timestamps: number[];
}

const stores = new Map<string, Map<string, RateLimitEntry>>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Simple in-memory sliding-window rate limiter keyed by namespace and client identifier.
 */
export function checkRateLimit(
  namespace: string,
  key: string,
  limit = 5,
  windowMs = 60_000,
  now = Date.now(),
): RateLimitResult {
  let namespaceStore = stores.get(namespace);
  if (!namespaceStore) {
    namespaceStore = new Map<string, RateLimitEntry>();
    stores.set(namespace, namespaceStore);
  }

  const entry = namespaceStore.get(key) ?? { timestamps: [] };
  const cutoff = now - windowMs;
  const recent = entry.timestamps.filter((ts) => ts > cutoff);

  if (recent.length >= limit) {
    const oldest = recent[0];
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - now) / 1000),
    );
    namespaceStore.set(key, { timestamps: recent });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  recent.push(now);
  namespaceStore.set(key, { timestamps: recent });

  return {
    allowed: true,
    remaining: Math.max(0, limit - recent.length),
    retryAfterSeconds: 0,
  };
}

/** Clears stored rate-limit counters for a namespace (or all namespaces). */
export function resetRateLimit(namespace?: string): void {
  if (namespace) {
    stores.delete(namespace);
    return;
  }
  stores.clear();
}
