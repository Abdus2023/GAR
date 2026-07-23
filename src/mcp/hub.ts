import AjvModule from "ajv";
const Ajv = AjvModule as unknown as new (options: { allErrors: boolean; strict: boolean }) => import("ajv").default;
import type { Capability, ExecutionContext } from "../sdk/contracts.js";
import { Registry } from "../kernel/registry.js";
import { Runtime } from "../kernel/runtime.js";

type JsonRpcRequest = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };
type ToolCallParams = { name?: string; arguments?: unknown };

export type AuditEvent = {
  type: "request" | "authentication" | "tool.completed" | "tool.failed";
  traceId: string;
  tenantId?: string;
  userId?: string;
  capability?: string;
  outcome?: "allowed" | "denied" | "success" | "failure";
  durationMs?: number;
  error?: string;
};

export type HubOptions = {
  authenticate?: (request: Request) => Promise<ExecutionContext | null>;
  permissions?: (context: ExecutionContext, capability: Capability) => Promise<Set<string>>;
  audit?: (event: AuditEvent) => void | Promise<void>;
  rateLimit?: { allow(key: string): boolean };
  maxBodyBytes?: number;
};

export class McpHub {
  readonly runtime: Runtime;
  private readonly validator = new Ajv({ allErrors: true, strict: false });
  constructor(readonly registry: Registry, private readonly options: HubOptions = {}) {
    this.runtime = new Runtime(registry);
  }

  async handle(request: Request): Promise<Response> {
    if (request.method !== "POST") return json({ jsonrpc: "2.0", error: { code: -32600, message: "Only POST is supported" } }, 405);
    const started = performance.now();
    const context = this.options.authenticate ? await this.options.authenticate(request) : anonymousContext();
    if (!context) {
      await this.options.audit?.({ type: "authentication", traceId: "unknown", outcome: "denied", durationMs: performance.now() - started });
      return json({ jsonrpc: "2.0", error: { code: -32001, message: "Unauthorized" } }, 401);
    }
    await this.options.audit?.({ type: "authentication", traceId: context.traceId, tenantId: context.tenantId, userId: context.userId, outcome: "allowed", durationMs: performance.now() - started });
    if (this.options.rateLimit && !this.options.rateLimit.allow(`${context.tenantId}:${context.userId}`)) return json({ jsonrpc: "2.0", error: { code: -32029, message: "Rate limit exceeded" } }, 429);
    let rpc: JsonRpcRequest;
    try {
      const body = await request.text();
      if (new TextEncoder().encode(body).byteLength > (this.options.maxBodyBytes ?? 1_000_000)) return json({ jsonrpc: "2.0", error: { code: -32600, message: "Request body too large" } }, 413);
      rpc = JSON.parse(body) as JsonRpcRequest;
    } catch { return json({ jsonrpc: "2.0", error: { code: -32700, message: "Invalid JSON" } }, 400); }
    if (rpc.jsonrpc !== "2.0" || rpc.id === undefined || !rpc.method) return json({ jsonrpc: "2.0", error: { code: -32600, message: "Invalid JSON-RPC request" } }, 400);
    try {
      const result = rpc.method === "tools/list" ? this.listTools() : rpc.method === "tools/call" ? await this.callTool(rpc.params ?? {}, context) : undefined;
      if (result === undefined) return json({ jsonrpc: "2.0", id: rpc.id, error: { code: -32601, message: `Method not found: ${rpc.method}` } }, 404);
      return json({ jsonrpc: "2.0", id: rpc.id, result });
    } catch (error) {
      return json({ jsonrpc: "2.0", id: rpc.id, error: { code: -32000, message: error instanceof Error ? error.message : "Tool execution failed" } }, 200);
    }
  }

  private listTools() {
    return { tools: this.registry.list().capabilities.map(id => {
      const capability = this.registry.getCapability(id);
      return { name: id, description: capability.description, inputSchema: capability.inputSchema };
    }) };
  }

  private async callTool(params: Record<string, unknown>, context: ExecutionContext) {
    const started = performance.now();
    const { name, arguments: input } = params as ToolCallParams;
    if (!name) throw new Error("Missing tool name");
    const capability = this.registry.getCapability(name);
    try {
      const validate = this.validator.compile(capability.inputSchema);
      if (!validate(input)) throw new Error(`Invalid arguments for ${name}: ${this.validator.errorsText(validate.errors)}`);
      const granted = this.options.permissions ? await this.options.permissions(context, capability) : new Set(capability.requiredCapabilities);
      const result = await this.runtime.invoke(name, input, context, granted);
      await this.options.audit?.({ type: "tool.completed", traceId: context.traceId, tenantId: context.tenantId, userId: context.userId, capability: name, outcome: "success", durationMs: performance.now() - started });
      return { content: [{ type: "text", text: JSON.stringify(result) }] };
    } catch (error) {
      await this.options.audit?.({ type: "tool.failed", traceId: context.traceId, tenantId: context.tenantId, userId: context.userId, capability: name, outcome: "failure", error: error instanceof Error ? error.message : "unknown", durationMs: performance.now() - started });
      throw error;
    }
  }
}

function anonymousContext(): ExecutionContext { return { tenantId: "anonymous", userId: "anonymous", workspaceId: "default", traceId: crypto.randomUUID() }; }
function json(body: unknown, status = 200): Response { return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }); }
