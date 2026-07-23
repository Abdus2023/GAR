import { z } from "zod";

export const CapabilityId = z.string().regex(/^[a-z][a-z0-9]*(\.[a-z0-9_-]+)+$/);
export const ModuleManifest = z.object({
  apiVersion: z.literal("gar.dev/v1"),
  id: z.string().regex(/^[a-z][a-z0-9-]*$/),
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  kind: z.literal("capability-module"),
  exports: z.object({ capabilities: z.array(CapabilityId).default([]) }),
  permissions: z.array(z.string().min(1)).default([]),
  dependencies: z.array(z.string().min(1)).default([]),
  activation: z.enum(["eager", "on-demand"]).default("on-demand")
});

export type ModuleManifest = z.infer<typeof ModuleManifest>;
export type ExecutionContext = { tenantId: string; userId: string; workspaceId: string; traceId: string };
export type JsonSchema = Record<string, unknown>;
export type Capability<I = unknown, O = unknown> = {
  id: string;
  description: string;
  inputSchema: JsonSchema;
  outputSchema?: JsonSchema;
  requiredCapabilities: string[];
  execute(input: I, context: ExecutionContext): Promise<O>;
};
export type Module = {
  manifest: ModuleManifest;
  capabilities: Capability[];
  activate?(): Promise<void>;
  deactivate?(): Promise<void>;
};
