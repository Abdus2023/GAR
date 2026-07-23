# Traceability and evidence

**As-of:** 2026-07-23 UTC. URLs are primary evidence; availability and plan entitlements are intentionally not hard-coded because they are product/region/account dependent.

## Evidence register

| ID | Evidence | What it supports | Confidence |
|---|---|---|---|
| E-01 | [MCP connector docs](https://docs.anthropic.com/en/docs/agents-and-tools/mcp-connector) | Remote MCP URL servers, authorization token handling, MCP tool results, multiple server API shape, deferred tool loading guidance | High (official docs) |
| E-02 | [Claude Code MCP docs](https://docs.anthropic.com/en/docs/claude-code/mcp) | HTTP/SSE/WebSocket transports, OAuth 2.0 behavior, authentication and connector controls | High (official docs) |
| E-03 | [Custom tools / in-process MCP](https://docs.anthropic.com/en/docs/claude-code/sdk/custom-tools) | MCP is suitable for databases, APIs, domain logic, schemas, error handling, non-text results | High (official docs) |
| E-04 | [MCP specification](https://modelcontextprotocol.io/specification/2025-11-25) | Protocol-level interoperability and security/authorization baseline | High (protocol source) |
| E-05 | [MCP authorization](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization) | OAuth 2.1, protected-resource metadata, token audience/resource binding | High (protocol source) |
| E-06 | [MCP security best practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices) | Confused-deputy, token passthrough, SSRF, session and authorization risks | High (protocol source) |
| E-07 | [Anthropic Tool search](https://docs.anthropic.com/en/docs/agents-and-tools/tool-use/tool-search-tool) | Large tool catalogs should be discoverable/deferred rather than eagerly placed in context | High (official docs; verify URL availability) |
| E-08 | [Anthropic Agent Skills announcement](https://www.anthropic.com/news/skills) | Skills are instruction/resource bundles and should remain distinct from executable capabilities | Medium (official announcement) |
| E-09 | [OpenTelemetry](https://opentelemetry.io/docs/) | Vendor-neutral traces, metrics, and logs | High (project docs) |
| E-10 | [JSON Schema](https://json-schema.org/specification) | Portable machine-readable validation contracts | High (standard source) |

## Requirements → design → verification

| Req | Requirement / user goal | Design decision | Acceptance evidence | Status |
|---|---|---|---|---|
| R-01 | One mobile-friendly custom integration | One HTTPS Hub MCP adapter with small stable tools | MCP Inspector connects; `tools/list` and one read call pass | Planned |
| R-02 | Composable plugins/connectors/skills | Universal module manifest; modules export capabilities, prompts, resources, workflows | Manifest contract tests; load/unload test | Planned |
| R-03 | Backend + frontend modularity | MCP correctness independent of optional React UI; UI consumes runtime APIs | Headless e2e plus UI smoke test | Planned |
| R-04 | Lightweight deployment | TypeScript/Bun/Hono/SQLite first; repository interfaces for upgrades | Cold start, memory, and local single-command demo recorded | Planned |
| R-05 | Safe third-party/API access | Capability grants, OAuth, policy middleware, confirmation, audit | Threat-model tests; denied write and cross-tenant tests | Planned |
| R-06 | Many tools without context overload | Hub-level coarse tools plus internal registry and deferred discovery | Tool metadata budget test; resolver selects only relevant capability | Planned |
| R-07 | Durable multi-step automation | Bounded DAG executor with timeout/retry/idempotency; queue later | Crash/resume and duplicate-delivery tests | Planned |
| R-08 | Memory and unified search | SQLite FTS/structured memory first; vector index behind `Retriever` | Retrieval relevance fixture and deletion/retention tests | Planned |
| R-09 | Portable beyond Claude | Runtime contracts model-neutral; MCP is first adapter | Same capability invoked via MCP and CLI adapter | Planned |
| R-10 | Traceability | This document, ADRs, threat model, and CI mapping | Every shipped capability links manifest → test → evidence | In progress |

## Claims explicitly not treated as requirements

1. **“Claude Free always permits exactly one custom remote connector.”** This is not asserted as a durable platform fact here. Verify current Claude Mobile settings/help for the target account, then record a dated observation in `docs/evidence/`.
2. **“Plugins, skills, connectors, UI, and sub-agents are one Anthropic concept.”** GAR composes them internally, but MCP and Anthropic product surfaces have distinct semantics. The mapping table is an implementation choice, not an official equivalence.
3. **“Remote MCP is supported on every mobile account.”** Treat client/platform/region rollout as a release prerequisite and test with a real target account.
4. **“MCP provides arbitrary UI rendering inside every Claude client.”** Widgets are optional in GAR; tool/resource behavior must work without UI.

## Release evidence template

For each module, store:

```text
module: github
version: 0.1.0
manifest: modules/github/manifest.yaml
capabilities: github.repository.search, github.pull_request.read
evidence: E-01, E-04, E-06
unit_tests: ...
contract_tests: ...
security_tests: ...
manual_client_test: date, client, account type, result
known_limits: ...
rollback: ...
```

## Research refresh procedure

Before each release: fetch the official MCP and Anthropic pages above; compare transport/auth/tool-loading behavior; manually verify Claude Mobile connector availability; update the evidence register date and affected requirements; run the compatibility suite. Do not infer plan entitlements from blog posts, search snippets, or third-party tutorials.
