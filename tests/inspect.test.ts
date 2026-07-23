import { describe, expect, it } from "vitest";
import { filesystemModule, inspectModule, McpHub, Registry } from "../src/index.js";

describe("runtime inspection", () => {
  it("exposes loaded module metadata without domain access", async () => {
    const registry = new Registry(); registry.register(filesystemModule("/tmp")); registry.register(inspectModule(registry));
    const hub = new McpHub(registry);
    const response = await hub.handle(new Request("https://gar.test/mcp", { method: "POST", body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "runtime.inspect", arguments: {} } }) }));
    const payload = await response.json();
    expect(payload.result.content[0].text).toContain("filesystem");
    expect(payload.result.content[0].text).toContain("runtime.inspect");
  });
});
