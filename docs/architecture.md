# GAR architecture

**Decision:** build a small Agentic-Native Runtime (ANR), not a Claude-specific plugin framework. MCP is the external interoperability boundary; JSON Schema/OpenAPI describe contracts; OpenTelemetry describes telemetry. Claude, a web UI, CLI, or another model connects through an adapter.

## 1. System boundary

```text
Claude Mobile / Claude API / Web / CLI
                 |
        adapter: MCP (first)
                 |
     HTTPS gateway: auth, rate limit, tenant/session
                 |
  GAR kernel: registry, loader, policy, lifecycle, events
                 |
  runtime: capability resolver, execution DAG, context, memory, jobs
                 |
 modules: GitHub | files | notes | calendar | search | custom APIs
                 |
 SQLite/Turso | R2 | optional Redis | optional vector/search index
```

For a free Claude setup, deploy one **Hub MCP server**. Keep the public tool surface deliberately small (`workspace.search`, `workspace.read`, `workspace.write`, `workspace.run`, `workspace.memory`, `workspace.inspect`). Internally, the hub dispatches to modules. This is an operational workaround, not a claim about a universal Claude plan limit: plan and mobile availability can change and must be checked in the product UI and current Anthropic help pages before launch.

## 2. Terminology and mapping

| GAR term | Meaning | External representation |
|---|---|---|
| Module | Installable lifecycle unit | Package with signed manifest |
| Capability | Permissioned operation | MCP tool; JSON Schema input/output |
| Skill | Reusable instructions/resources | Prompt/resource bundle; optionally a workflow |
| Workflow | Durable execution DAG | Internal graph; invoked by one MCP tool |
| Resource | Read-only contextual data | MCP resource where the client supports it |
| Widget | Optional interactive presentation | Separate web UI; never required for tool correctness |
| Agent | Planner/executor policy | Internal runtime component, not a privileged plugin |

A module may export any combination of capabilities, prompts, resources, workflows, and widgets. The kernel does not contain GitHub, Gmail, or domain logic.

## 3. Stable contracts

```ts
export interface Module {
  manifest: ModuleManifest;
  activate(ctx: ModuleContext): Promise<void>;
  deactivate(): Promise<void>;
}

export interface Capability<I, O> {
  id: string;                 // e.g. github.repository.search
  description: string;
  inputSchema: JsonSchema;
  outputSchema?: JsonSchema;
  requiredCapabilities: string[];
  execute(input: I, ctx: ExecutionContext): Promise<O>;
}
```

Manifest minimum:

```yaml
apiVersion: gar.dev/v1
id: github
version: 0.1.0
kind: capability-module
exports:
  capabilities: [github.repository.search, github.pull_request.read]
permissions: [github.repository.read]
dependencies: []
activation: on-demand
```

Rules: globally unique IDs; semver; explicit schemas; no arbitrary code from manifests; dependency cycles rejected; module execution isolated by tenant and capability; destructive operations require confirmation/policy.

## 4. Request pipeline

1. Authenticate the connector session (OAuth 2.1 / provider token; never pass provider secrets to Claude).
2. Resolve the requested capability from the registry.
3. Validate input and tenant/workspace scope with Zod/JSON Schema.
4. Evaluate policy, capability grant, confirmation requirement, quota, and deadline.
5. Execute with timeout, cancellation, bounded retries, and idempotency key.
6. Record structured audit/trace events; redact secrets and sensitive payloads.
7. Return a compact, typed result with provenance and next-step hints.
8. Update execution memory asynchronously.

The planner may construct a DAG, but the first release should support deterministic workflows and a bounded number of steps before adding multi-agent planning.

## 5. Security model

- **Least privilege:** `github.repository.read` is separate from `github.repository.write`; `email.send` and `filesystem.delete` always require explicit policy/confirmation.
- **OAuth:** use authorization-code + PKCE where applicable; encrypt refresh tokens at rest; rotate and revoke; bind tokens to tenant and provider account.
- **Isolation:** every request carries `tenantId`, `userId`, `workspaceId`, and trace ID. A module never selects another tenant's credentials.
- **SSRF / file safety:** allowlist outbound hosts, block private network ranges, canonicalize paths, and enforce workspace roots.
- **Untrusted modules:** signed manifests, dependency pinning, review/quarantine, and no dynamic `eval`; run high-risk modules in a separate worker/process.
- **Audit:** record actor, capability, resource, decision, confirmation, result class, latency, and correlation ID; avoid raw secrets and unnecessary content.

## 6. Lightweight stack (with escape hatches)

| Concern | Default | Boundary |
|---|---|---|
| Runtime/language | Bun + TypeScript | standard Web APIs; Node-compatible fallback |
| HTTP/MCP | Hono + official MCP TypeScript SDK | adapter package |
| Validation | Zod + JSON Schema export | capability contracts |
| Persistence | SQLite locally; Turso for small production | repository interface; PostgreSQL later |
| Jobs | Inngest initially, or a DB-backed queue | `JobRunner` interface |
| Object storage | R2/S3-compatible | `BlobStore` interface |
| Cache | in-process first; Redis only when measured | `Cache` interface |
| Search/memory | SQLite FTS + markdown first; LanceDB/Qdrant later | `Retriever` interface |
| Auth/secrets | provider OAuth + encrypted secret store | `CredentialStore` interface |
| Logs/traces | Pino + OpenTelemetry | exporter-neutral |
| UI | React/Vite/Tailwind; optional | UI cannot be required for MCP correctness |
| Tests | Vitest + contract/e2e tests + MCP Inspector | CI gates |

Do not start with Redis, vector search, marketplace, multi-agent swarms, or Kubernetes. They add operational cost before product evidence exists.

## 7. Repository target

```text
apps/                 dashboard/ (optional)
packages/
  kernel/             lifecycle, registry, DI, policy, events
  runtime/            resolver, execution, context, jobs
  mcp-adapter/        one remote Hub MCP endpoint
  sdk/                manifest and capability contracts
  storage/            repositories and migrations
modules/
  filesystem/ github/ notes/ search/
docs/                  ADRs, threat model, traceability
```

## 8. Phases and exit criteria

**P0 — contract:** manifest schema, capability interface, threat model, MCP Inspector smoke test.

**P1 — hub:** OAuth/session boundary, registry, two read-only capabilities, audit events, rate limits, deployable HTTPS endpoint.

**P2 — safe writes:** confirmation/policy middleware, idempotency, workspace filesystem and GitHub write capability, contract tests.

**P3 — useful context:** SQLite FTS, bounded memory, workflow DAG with retries/timeouts, background indexing.

**P4 — platform:** SDK/CLI, signed packages, admin diagnostics, optional widgets and additional adapters.

Promotion requires: no critical security findings; schema compatibility test passes; all write tools have policy tests; trace/audit coverage; documented rollback.
