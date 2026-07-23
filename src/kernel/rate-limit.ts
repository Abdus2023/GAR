export class FixedWindowRateLimiter {
  private readonly buckets = new Map<string, { started: number; count: number }>();
  constructor(private readonly limit: number, private readonly windowMs: number) {}
  allow(key: string, now = Date.now()): boolean {
    const current = this.buckets.get(key);
    if (!current || now - current.started >= this.windowMs) { this.buckets.set(key, { started: now, count: 1 }); return true; }
    if (current.count >= this.limit) return false;
    current.count += 1; return true;
  }
}
