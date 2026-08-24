import type { IdempotencyStore } from '../core/types.js';

/**
 * In-memory idempotency store. **Development and single-instance use only.**
 *
 * This store is local to the current process. In multi-instance deployments
 * (ECS, Lambda, Kubernetes, PM2 clusters) two instances can each receive the
 * same delivery and both will process it, because they do not share memory.
 *
 * For production, use {@link redisStore} or {@link prismaStore} instead.
 *
 * The claim is atomic within a single process because JavaScript is single-threaded
 * and `claim()` performs its has-then-set check with no `await` in between — no other
 * call in that process can interleave mid-check. That guarantee does not extend across
 * processes; state also does not survive a restart.
 */
export function memoryStore(): IdempotencyStore {
  const expiresAt = new Map<string, number>();

  function isExpired(key: string): boolean {
    const exp = expiresAt.get(key);
    if (exp === undefined) return true;
    if (exp <= Date.now()) {
      expiresAt.delete(key);
      return true;
    }
    return false;
  }

  return {
    async claim(key: string, ttlSeconds: number): Promise<boolean> {
      if (!isExpired(key)) return false;
      expiresAt.set(key, Date.now() + ttlSeconds * 1000);
      return true;
    },
    async release(key: string): Promise<void> {
      expiresAt.delete(key);
    },
    async complete(key: string, ttlSeconds: number): Promise<void> {
      expiresAt.set(key, Date.now() + ttlSeconds * 1000);
    },
  };
}
