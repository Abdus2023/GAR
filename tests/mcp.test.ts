import { describe, expect, it } from "vitest";
import { FixedWindowRateLimiter, McpHub, MemoryAuditStore, ModuleManifest, Registry, type Module } from "../src/index.js";

const notes: Module = { manifest: ModuleManifest.parse({ apiVersion: "gar.dev/v1", id: "notes", version: "0.1.0", kind: "capability-module", exports: { capabilities: ["notes.search"] }, permissions: ["notes.read"] }), capabilities: [{ id: "notes.search", description: "Search notes", inputSchema: { type: "object", properties: { q: { type: "string" } }, required: ["q"] }, requiredCapabilities: ["notes.read"], async execute(input: { q: string }) { return { query: input.q }; } }] };
const hub = () => { const registry = new Registry(); registry.register(notes); return new McpHub(registry); };
const call = (method: string, params?: object) => new Request("https://gar.test/mcp", { method: "POST", body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), headers: { "content-type": "application/json" } });

describe("MCP hub", () => {
  it("lists registered capabilities as tools", async () => { const response = await hub().handle(call("tools/list")); expect((await response.json()).result.tools[0].name).toBe("notes.search"); });
  it("calls a capability and returns MCP content", async () => { const response = await hub().handle(call("tools/call", { name: "notes.search", arguments: { q: "roadmap" } })); expect((await response.json()).result.content[0].text).toContain("roadmap"); });
  it("rejects arguments that fail the capability schema", async () => {
    const response = await hub().handle(call("tools/call", { name: "notes.search", arguments: {} }));
    expect((await response.json()).error.message).toContain("Invalid arguments");
  });
  it("audits authentication and tool completion", async () => {
    const registry = new Registry(); registry.register(notes); const audit = new MemoryAuditStore();
    const guarded = new McpHub(registry, { audit: event => audit.write(event) });
    await guarded.handle(call("tools/call", { name: "notes.search", arguments: { q: "x" } }));
    expect(audit.list().map(event => event.type)).toEqual(["authentication", "tool.completed"]);
  });
  it("returns 429 when the user exceeds the limit", async () => {
    const registry = new Registry(); registry.register(notes);
    const guarded = new McpHub(registry, { rateLimit: new FixedWindowRateLimiter(1, 60_000) });
    expect((await guarded.handle(call("tools/list"))).status).toBe(200);
    expect((await guarded.handle(call("tools/list"))).status).toBe(429);
  });
  it("requires authentication when configured", async () => { const registry = new Registry(); registry.register(notes); const guarded = new McpHub(registry, { authenticate: async () => null }); expect((await guarded.handle(call("tools/list"))).status).toBe(401); });
});
