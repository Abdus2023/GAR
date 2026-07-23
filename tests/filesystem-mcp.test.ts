import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { filesystemModule, McpHub, Registry } from "../src/index.js";

describe("filesystem through MCP", () => {
  it("discovers and invokes the read capability", async () => {
    const root = await mkdtemp(join(tmpdir(), "gar-mcp-"));
    await writeFile(join(root, "hello.txt"), "from mcp");
    const registry = new Registry(); registry.register(filesystemModule(root));
    const hub = new McpHub(registry);
    const response = await hub.handle(new Request("https://gar.test/mcp", { method: "POST", body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "filesystem.read", arguments: { path: "hello.txt" } } }) }));
    expect(response.status).toBe(200);
    expect((await response.json()).result.content[0].text).toContain("from mcp");
  });
});
