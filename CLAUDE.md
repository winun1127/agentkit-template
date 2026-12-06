# AgentKit — agent instructions

Bun workspace that ships one TypeScript core as three agent-facing interfaces: CLI, local MCP (stdio), remote MCP (HTTP + Clerk OAuth), plus a Skill.

## Layout and dependency direction

```text
packages/core        -> schemas, operations, errors, http helper (no adapter deps)
packages/cli         -> Commander adapter         -> core
packages/local-mcp   -> MCP stdio adapter         -> core
apps/remote-mcp      -> Hono + MCP HTTP adapter   -> core  (private, deployed not published)
skills/agentkit      -> SKILL.md: when/how agents use MCP vs CLI (docs only)
scripts/rename.ts    -> one-time placeholder rename for new projects
```

Never import an adapter from core, or one adapter from another.

## Rules

- **Business logic lives only in `packages/core`.** Adapters: resolve credentials -> call core -> format output.
- Core has no `console`, prompts, `process.exit`, `process.env`, CLI or MCP SDK imports.
- Operation signature: `(input, context) => Promise<output>`. `input` = what the agent provides; `context` = credentials + settings.
- Every operation has four zod schemas in `schemas.ts`: `<op>InputSchema`, `<op>RequestSchema`, `<op>ResponseSchema`, `<op>OutputSchema`. Validate upstream responses; never trust them.
- Throw `AgentkitError` with a code from `errors.ts`, not bare `Error`. Adapters render it with `formatError`.
- **Credentials never go in an MCP `inputSchema`.** Sources: CLI = `AGENTKIT_*` env, then `~/.config/agentkit/config.json`; local MCP = client env block; remote MCP = request URL path, behind Clerk OAuth.
- Registration is explicit: one CLI command and one `registerTool` per operation in each adapter. Do not add a generic registry.
- MCP tools return both `content` (text) and `structuredContent`, declare `outputSchema`, and return `isError: true` on failure instead of throwing.
- CLI supports global `--json`; errors go to stderr and set `process.exitCode = 1`.
- Workspace packages resolve core from source via the `source` export condition (`bun --conditions=source`, `customConditions` in tsconfig). No build needed for dev/typecheck/test.

## Adding an operation

1. Schemas in `packages/core/src/schemas.ts`.
2. Function in `packages/core/src/operations.ts` (export via `index.ts`).
3. Tests in `packages/core/src/*.test.ts` using an injected `fetch` (no network).
4. CLI command in `packages/cli/src/index.ts`.
5. Tool in `packages/local-mcp/src/index.ts` and `apps/remote-mcp/src/index.ts`.
6. Section in `skills/agentkit/SKILL.md`.
7. README usage/verification commands.

## Commands

```bash
bun install
bun run check          # format:check + lint + typecheck + test
bun run format         # fix formatting
bun run build          # build core, cli, local-mcp
bun run dev:cli -- echo "hi" --json
bun run dev:local-mcp
bun run dev:remote-mcp
```

Run `bun run check` before reporting work complete.
