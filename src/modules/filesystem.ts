import { readdir, readFile, stat } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import type { Module } from "../sdk/contracts.js";

function safePath(root: string, requested: string): string {
  if (!requested || requested.includes("\0")) throw new Error("Invalid path");
  const base = resolve(root); const target = resolve(base, requested);
  if (target !== base && !target.startsWith(`${base}/`)) throw new Error("Path escapes workspace");
  return target;
}

export function filesystemModule(root: string): Module {
  return {
    manifest: { apiVersion: "gar.dev/v1", id: "filesystem", version: "0.1.0", kind: "capability-module", exports: { capabilities: ["filesystem.read", "filesystem.list"] }, permissions: ["filesystem.read"], dependencies: [], activation: "on-demand" },
    capabilities: [
      { id: "filesystem.read", description: "Read a UTF-8 file inside the workspace", inputSchema: { type: "object", properties: { path: { type: "string", minLength: 1 } }, required: ["path"], additionalProperties: false }, requiredCapabilities: ["filesystem.read"], async execute(input: { path: string }) { const path = safePath(root, input.path); const info = await stat(path); if (!info.isFile()) throw new Error("Not a file"); return { path: input.path, content: await readFile(path, "utf8") }; } },
      { id: "filesystem.list", description: "List entries inside the workspace", inputSchema: { type: "object", properties: { path: { type: "string" } }, additionalProperties: false }, requiredCapabilities: ["filesystem.read"], async execute(input: { path?: string }) { const path = safePath(root, input.path ?? "."); const entries = await readdir(path, { withFileTypes: true }); return { path: relative(root, path) || ".", entries: entries.map(entry => ({ name: entry.name, type: entry.isDirectory() ? "directory" : "file" })) }; } }
    ]
  };
}
