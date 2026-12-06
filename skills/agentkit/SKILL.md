---
name: agentkit
description: Echo messages through the AgentKit upstream API using the AgentKit MCP `echo` tool, with the AgentKit CLI (`@your-scope/agentkit`) as a fallback. Use when a user asks to echo/test a message with AgentKit, mentions AgentKit, wants to use the AgentKit toolset, asks to verify AgentKit manually, or needs to choose between the AgentKit MCP and CLI workflows.
---

<!--
  TEMPLATE NOTE: Rewrite this file for your project.
  - `description` decides when an agent loads this skill: list concrete trigger phrases.
  - Keep one section per operation with an input table and an example result.
  - Do not duplicate business logic here; describe *when* and *how* to call the tools.
-->

# AgentKit

AgentKit exposes the same operations two ways, both backed by `@your-scope/agentkit-core`:

- **MCP tools** (`agentkit` server) — preferred for agents.
- **CLI** (`@your-scope/agentkit`, binary `agentkit`) — fallback when MCP is unavailable or for manual verification.

## Choosing MCP vs CLI

Prefer the **MCP tools** whenever the `agentkit` MCP server is connected — no shell is needed and credentials come from the MCP client environment.

Use the **CLI** when:

- The MCP server is not connected in this session.
- Verifying behavior manually or from a script / terminal.
- A local API key (not the MCP env key) should be used.

## Operations

### `echo`

Echoes a message through the upstream API.

| Field     | Type   | Required | Notes                    |
| --------- | ------ | -------- | ------------------------ |
| `message` | string | yes      | Text to echo (non-empty) |

Returns `{ ok: true, message, url }`.

- MCP: call the `echo` tool with `{ "message": "..." }`.
- CLI: `agentkit echo "<message>" --json`

## CLI setup (fallback)

First-time setup writes the key to `~/.config/agentkit/config.json` (mode `0600`):

```bash
agentkit init --api-key <apiKey>
```

`AGENTKIT_API_KEY` in the environment overrides the saved config. Run without a global install via `bunx @your-scope/agentkit ...` or `npx @your-scope/agentkit ...`.

Always pass `--json` when parsing output programmatically. On failure the CLI exits non-zero and prints `{ "ok": false, "error": "[CODE] message" }`.

## Errors

Errors are prefixed with a code:

| Code                  | Meaning / what to do                                        |
| --------------------- | ----------------------------------------------------------- |
| `MISSING_CREDENTIALS` | No API key. Ask the user to run `agentkit init` or set env. |
| `INVALID_INPUT`       | Fix the arguments; do not retry unchanged.                  |
| `UPSTREAM_ERROR`      | Upstream API failed. Report the status; retry once at most. |
| `UNEXPECTED_RESPONSE` | Upstream changed shape. Report it; do not retry.            |

Never ask the user to paste an API key into the chat or into a tool argument.
