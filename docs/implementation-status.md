# Implementation status

Updated 2026-07-23.

## Delivered

- Capability-first module contract with versioned manifest validation
- Registry discovery and duplicate/dependency checks
- Module activation and safe unloading
- Permission-aware capability runtime
- JSON Schema validation with Ajv
- MCP Hub JSON-RPC `tools/list` and `tools/call`
- Authentication and permission hooks
- Request size limits
- Per-user fixed-window rate limiting
- Structured authentication/tool audit events
- Bounded in-memory audit store
- Sandboxed read-only filesystem module
- Runtime inspection module
- End-to-end MCP tests

## Deliberate limitations

- The Hub currently implements a minimal JSON-RPC surface; official MCP SDK interoperability tests remain pending.
- The default authentication context is anonymous for local development. Production deployments must provide `authenticate`.
- The default permission behavior grants declared capability permissions. Production deployments must provide a policy-backed `permissions` callback.
- Audit storage is in memory and is not suitable for production retention.
- Filesystem writes, secrets, OAuth providers, durable jobs, and vector memory are not implemented.
- JSON Schema is advertised to clients and validated at the Hub boundary; output schemas are metadata only until output validation is added.

## Next milestone: production-safe Hub

1. Require an explicit production authentication adapter; reject anonymous mode outside development.
2. Add MCP SDK contract tests and transport deployment example.
3. Add output-schema validation and stable public error taxonomy.
4. Replace fixed-window memory limiter with a shared store adapter.
5. Add durable audit repository with redaction and retention policy.
6. Add threat-model tests for SSRF, symlink escapes, oversized tool results, and cross-tenant access.
