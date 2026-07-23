import type { Module } from "../sdk/contracts.js";
import type { Registry } from "../kernel/registry.js";

export function inspectModule(registry: Registry): Module {
  return {
    manifest: { apiVersion: "gar.dev/v1", id: "runtime", version: "0.1.0", kind: "capability-module", exports: { capabilities: ["runtime.inspect"] }, permissions: ["runtime.inspect"], dependencies: [], activation: "eager" },
    capabilities: [{
      id: "runtime.inspect", description: "List loaded modules and capabilities", inputSchema: { type: "object", properties: {}, additionalProperties: false }, requiredCapabilities: ["runtime.inspect"],
      async execute() { return registry.list(); }
    }]
  };
}
