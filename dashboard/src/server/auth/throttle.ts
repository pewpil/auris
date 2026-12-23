/**
 * Small in-memory fixed-window throttle for sign-in attempts.
 *
 * It is deliberately modest: one process, one map, no persistence. It slows
 * down online password guessing without adding a dependency. Entries expire
 * with their window and the map is pruned so a flood of keys cannot grow it
 * without bound.
 */
export class LoginThrottle {
  private readonly attempts: Map<string, { count: number; resetAt: number }> = new Map<
    string,
    { count: number; resetAt: number }
  >();

  private readonly maxAttempts: number;
  private readonly windowMs: number;
  private readonly maxEntries: number;

  constructor(maxAttempts: number = 5, windowMs: number = 60_000, maxEntries: number = 1_000) {
    this.maxAttempts = maxAttempts;
    this.windowMs = windowMs;
    this.maxEntries = maxEntries;
  }

  /** Whether `key` has used up its attempts in the current window. */
  isBlocked(key: string, now: number = Date.now()): boolean {
    const entry = this.attempts.get(key);

    if (!entry) {
      return false;
    }

    if (now >= entry.resetAt) {
      this.attempts.delete(key);
      return false;
    }

    return entry.count >= this.maxAttempts;
  }

  /** Counts one failed attempt for `key`. */
  recordFailure(key: string, now: number = Date.now()): void {
    const entry = this.attempts.get(key);

    if (!entry || now >= entry.resetAt) {
      this.prune(now);
      this.attempts.set(key, { count: 1, resetAt: now + this.windowMs });
      return;
    }

    entry.count += 1;
  }

  /** Forgets a key's failures (after a successful sign-in). */
  reset(key: string): void {
    this.attempts.delete(key);
  }

  private prune(now: number): void {
    if (this.attempts.size < this.maxEntries) {
      return;
    }

    for (const [key, entry] of this.attempts) {
      if (now >= entry.resetAt) {
        this.attempts.delete(key);
      }
    }

    // Still full of live windows: drop the oldest insertions.
    while (this.attempts.size >= this.maxEntries) {
      const oldest: string | undefined = this.attempts.keys().next().value;

      if (oldest === undefined) {
        return;
      }

      this.attempts.delete(oldest);
    }
  }
}
