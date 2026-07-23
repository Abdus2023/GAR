import { describe, expect, it } from "vitest";
import { FixedWindowRateLimiter, MemoryAuditStore } from "../src/index.js";

describe("operations", () => {
  it("enforces a fixed window and resets after expiry", () => {
    const limiter = new FixedWindowRateLimiter(2, 1000);
    expect(limiter.allow("u", 0)).toBe(true);
    expect(limiter.allow("u", 1)).toBe(true);
    expect(limiter.allow("u", 2)).toBe(false);
    expect(limiter.allow("u", 1000)).toBe(true);
  });

  it("keeps bounded audit history", () => {
    const store = new MemoryAuditStore(2);
    store.write({ type: "request", traceId: "1" });
    store.write({ type: "request", traceId: "2" });
    store.write({ type: "request", traceId: "3" });
    expect(store.list().map(event => event.traceId)).toEqual(["2", "3"]);
  });
});
