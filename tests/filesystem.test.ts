import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { filesystemModule } from "../src/index.js";

describe("filesystem module", () => {
  it("reads and lists only within the workspace", async () => {
    const root = await mkdtemp(join(tmpdir(), "gar-")); await mkdir(join(root, "docs")); await writeFile(join(root, "docs/a.txt"), "hello");
    const module = filesystemModule(root); const read = module.capabilities[0]!; const list = module.capabilities[1]!;
    expect(await read.execute({ path: "docs/a.txt" }, {} as never)).toEqual({ path: "docs/a.txt", content: "hello" });
    expect(await list.execute({ path: "docs" }, {} as never)).toEqual({ path: "docs", entries: [{ name: "a.txt", type: "file" }] });
  });
  it("blocks traversal", async () => {
    const root = await mkdtemp(join(tmpdir(), "gar-")); const read = filesystemModule(root).capabilities[0]!;
    await expect(read.execute({ path: "../secret" }, {} as never)).rejects.toThrow("escapes workspace");
  });
});
