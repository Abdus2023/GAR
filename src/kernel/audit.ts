import type { AuditEvent } from "../mcp/hub.js";

export class MemoryAuditStore {
  private readonly events: AuditEvent[] = [];
  constructor(private readonly limit = 1000) {}
  write(event: AuditEvent): void { this.events.push(event); if (this.events.length > this.limit) this.events.shift(); }
  list(): AuditEvent[] { return this.events.map(event => ({ ...event })); }
  clear(): void { this.events.length = 0; }
}
