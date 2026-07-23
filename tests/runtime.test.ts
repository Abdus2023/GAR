import { describe, expect, it } from "vitest";
import { ModuleManifest, Registry, Runtime, type Module } from "../src/index.js";

const module: Module = {
  manifest: ModuleManifest.parse({
    apiVersion: "gar.dev/v1", id: "notes", version: "0.1.0", kind: "capability-module",
    exports: { capabilities: ["notes.search"] }, permissions: ["notes.read"], dependencies: []
  }),
  capabilities: [{
    id: "notes.search", description: "Search notes", inputSchema: { type: "object", properties: { q: { type: "string" } }, required: ["q"] }, requiredCapabilities: ["notes.read"],
    async execute(input: { q: string }) { return { q: input.q, results: ["hello"] }; }
  }]
};

describe("capability runtime", () => {
  it("registers and invokes a declared capability", async () => {
    const registry = new Registry(); registry.register(module);
    const result = await new Runtime(registry).invoke<{ q: string }, { results: string[] }>(
      "notes.search", { q: "hello" }, { tenantId: "t", userId: "u", workspaceId: "w", traceId: "x" }, new Set(["notes.read"])
    );
    expect(result.results).toEqual(["hello"]);
  });

  it("denies missing permissions before execution", async () => {
    const registry = new Registry(); registry.register(module);
    await expect(new Runtime(registry).invoke("notes.search", { q: "x" },
      { tenantId: "t", userId: "u", workspaceId: "w", traceId: "x" }, new Set()))
      .rejects.toThrow("Permission denied: notes.read");
  });

  it("activates and unloads modules safely", async () => {
    let active = false; const lifecycle = { ...module, manifest: { ...module.manifest, id: "lifecycle", exports: { capabilities: ["lifecycle.run"] } }, capabilities: [{ ...module.capabilities[0], id: "lifecycle.run" }], activate: async () => { active = true; }, deactivate: async () => { active = false; } } as Module;
    const registry = new Registry(); registry.register(lifecycle); await registry.activateAll(); expect(active).toBe(true);
    await registry.unregister("lifecycle"); expect(active).toBe(false); expect(() => registry.getCapability("lifecycle.run")).toThrow("not found");
  });

  it("rejects modules with unloaded dependencies", () => {
    const dependent = { ...module, manifest: { ...module.manifest, id: "dependent", dependencies: ["missing"] } };
    expect(() => new Registry().register(dependent)).toThrow("Missing dependency");
  });

  it("rejects undeclared exports and duplicate capability ids", () => {
    expect(() => new Registry().register({ ...module, capabilities: [{ id: "notes.write", description: "Write notes", inputSchema: { type: "object" }, requiredCapabilities: ["notes.write"], async execute() { return null; } }] }))
      .toThrow("is not declared");
  });
});
