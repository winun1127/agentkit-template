<p align="center">
  <img src="./assets/logo.svg" width="120" alt="AgentKit logo" />
</p>

<h1 align="center">AgentKit Template</h1>

<p align="center">
  하나의 TypeScript core로 CLI · Local MCP · Remote MCP · Skill을 동시에 제공하는 AI Agent용 노드 패키지 템플릿.
</p>

> **Prompt:** "AgentKit으로 'hello'를 echo 해줘."
>
> **Agent:** `agentkit` MCP 서버의 `echo` 툴을 `{ "message": "hello" }`로 호출. MCP가 없으면 Skill 안내에 따라 `agentkit echo "hello" --json` CLI로 fallback.

SendKit의 구조(core + 얇은 adapter들 + skill)를 그대로 가져오고, 새 프로젝트에서 매번 반복하던 부분(이름 바꾸기, 에러 규약, 테스트, CI, 소스 직접 참조)을 미리 채워둔 템플릿입니다. 예제 operation(`echo`)은 [httpbin](https://httpbin.org)의 `/anything`을 호출하므로, 아무 API 키 문자열로도 end-to-end 동작을 확인할 수 있습니다.

## Quick Start

```bash
# 1. 템플릿 복사 (GitHub에서 "Use this template" 또는)
git clone <this-repo> my-tool && cd my-tool && rm -rf .git && git init

# 2. 의존성 설치 후 placeholder 일괄 변경
bun install
bun run rename --name my-tool --scope @my-npm-scope --display MyTool --dry-run   # 미리보기
bun run rename --name my-tool --scope @my-npm-scope --display MyTool
rm bun.lock && bun install

# 3. 검증
bun run check
bun run dev:cli -- init --api-key test-key
bun run dev:cli -- echo "hello" --json
```

`rename`이 바꾸는 것:

| Placeholder   | 치환 대상                           | 예시 (`--name my-tool`)  |
| ------------- | ----------------------------------- | ------------------------ |
| `@your-scope` | `--scope`                           | `@my-npm-scope`          |
| `AgentKit`    | `--display` (기본: PascalCase)      | `MyTool`                 |
| `Agentkit`    | PascalCase 식별자 (`AgentkitError`) | `MyToolError`            |
| `AGENTKIT`    | 환경변수 prefix                     | `MY_TOOL_API_KEY`        |
| `agentkit`    | 패키지/바이너리/디렉토리 이름       | `my-tool`, `my-tool-mcp` |

## 구조

```text
packages/core        -> 공유 zod schema, operation, error, http helper   (@your-scope/agentkit-core)
packages/cli         -> Commander CLI adapter                              (@your-scope/agentkit, bin: agentkit)
packages/local-mcp   -> MCP stdio adapter                                  (@your-scope/agentkit-mcp, bin: agentkit-mcp)
apps/remote-mcp      -> Hono + Streamable HTTP MCP + Clerk OAuth           (private, 배포용)
skills/agentkit      -> 에이전트용 SKILL.md (MCP 우선, CLI fallback)
scripts/rename.ts    -> placeholder 일괄 치환
CLAUDE.md            -> 이 레포에서 작업하는 코딩 에이전트용 규칙
```

```mermaid
flowchart TD
    CLI["@your-scope/agentkit<br/>(CLI)"] --> CORE["@your-scope/agentkit-core"]
    MCP["@your-scope/agentkit-mcp<br/>(local MCP)"] --> CORE
    REMOTE["agentkit-remote-mcp<br/>(remote MCP)"] --> CORE
    SKILL["skills/agentkit<br/>(instructions only)"] -.-> CLI
    SKILL -.-> MCP
```

```text
CLI command = 인자 파싱 + credential 해석 + core 호출 + 출력 (--json 지원)
MCP tool    = inputSchema 검증 + credential 해석 + core 호출 + content/structuredContent 반환
Remote MCP  = OAuth 검증 + URL에서 credential 해석 + core 호출
Skill       = 언제/어떻게 MCP 또는 CLI를 쓰는지에 대한 안내
```

### Core 규약

- **operation 시그니처:** `(input, context) => Promise<output>`
  - `input`: 에이전트/사용자가 주는 값 → MCP `inputSchema`로 그대로 노출
  - `context`: `{ apiKey, baseUrl?, fetch? }` — credential과 설정. 절대 tool input에 넣지 않음
- **operation당 schema 4개** (`schemas.ts`): `<op>InputSchema`, `<op>RequestSchema`, `<op>ResponseSchema`, `<op>OutputSchema`
- **에러:** `AgentkitError(code, message)` — `MISSING_CREDENTIALS` · `INVALID_INPUT` · `UPSTREAM_ERROR` · `UNEXPECTED_RESPONSE`. adapter는 `formatError()`로 출력
- **HTTP:** `requestJson()`이 Bearer 인증, 비-2xx 처리, 응답 zod 검증을 담당
- **테스트 가능성:** `context.fetch`를 주입해서 네트워크 없이 테스트 (`operations.test.ts` 참고)
- core에는 `console`, `process.env`, `process.exit`, CLI/MCP SDK import 금지

### Credential 경로

| Interface  | 출처                                                                                     |
| ---------- | ---------------------------------------------------------------------------------------- |
| CLI        | `AGENTKIT_API_KEY` env → `~/.config/agentkit/config.json` (`agentkit init`, mode `0600`) |
| Local MCP  | MCP 클라이언트 설정의 `env` 블록 (`AGENTKIT_API_KEY`)                                    |
| Remote MCP | 요청 URL path (`/:apiKey/mcp`), Clerk OAuth로 보호                                       |

### 개발 중 소스 직접 참조

`@your-scope/agentkit-core`의 `exports`에 `"source": "./src/index.ts"` 조건이 있고, 루트 `tsconfig.json`은 `customConditions: ["source"]`, dev 스크립트는 `bun --conditions=source`로 실행합니다. 그래서 **core를 빌드하지 않아도** typecheck · test · dev 실행이 모두 최신 소스로 동작합니다. 배포된 패키지는 기본 조건(`import`/`types`)으로 `dist`만 사용합니다.

## 새 Operation 추가하기

1. `packages/core/src/schemas.ts` — schema 4종 추가
2. `packages/core/src/operations.ts` — 함수 추가 (`index.ts`로 export)
3. `packages/core/src/*.test.ts` — 주입한 `fetch`로 성공/에러 케이스 테스트
4. `packages/cli/src/index.ts` — command 추가
5. `packages/local-mcp/src/index.ts`, `apps/remote-mcp/src/index.ts` — `registerTool` 추가 (`inputSchema`, `outputSchema`, `annotations`)
6. `skills/agentkit/SKILL.md` — operation 섹션 추가
7. README 사용 예시 갱신

등록은 의도적으로 explicit하게 유지합니다(SendKit과 동일). adapter 경계가 명확해지기 전에는 공용 registry를 만들지 않습니다.

## 로컬 실행

```bash
bun install
```

**CLI**

```bash
bun run dev:cli -- init --api-key "<api-key>"
bun run dev:cli -- echo "Hello from AgentKit"
bun run dev:cli -- echo "Hello from AgentKit" --json
```

실제 `agentkit` 명령으로 테스트하려면:

```bash
bun run build:core && bun run build:cli
cd packages/cli && bun link
agentkit --help
```

**Local MCP** — `.mcp.json.example`을 `.mcp.json`으로 복사하고 키를 채우면 Claude Code 등에서 바로 연결됩니다.

```bash
AGENTKIT_API_KEY="<api-key>" bun run dev:local-mcp
```

배포 후 클라이언트 설정:

```json
{
  "mcpServers": {
    "agentkit": {
      "command": "npx",
      "args": ["-y", "@your-scope/agentkit-mcp"],
      "env": { "AGENTKIT_API_KEY": "<api-key>" }
    }
  }
}
```

**Remote MCP**

```bash
CLERK_PUBLISHABLE_KEY="<pk>" CLERK_SECRET_KEY="<sk>" bun run dev:remote-mcp
```

- `GET /health` — 헬스체크
- `GET /.well-known/oauth-protected-resource/:apiKey/mcp` — Clerk protected resource metadata
- `POST /:apiKey/mcp` — Clerk OAuth로 보호되는 stateless MCP endpoint (`GET`/`DELETE`는 405)

Remote MCP가 필요 없는 프로젝트라면 `apps/remote-mcp`를 지우고 루트 `dev:remote-mcp` 스크립트를 제거하면 됩니다.

**Skill** — `skills/agentkit`를 `~/.claude/skills/` (또는 프로젝트 `.claude/skills/`)에 복사하면 됩니다.

## 검증

```bash
bun run check      # format:check + lint + typecheck + test
bun run build      # core, cli, local-mcp 빌드
bun run release:pack:core
bun run release:pack:cli
bun run release:pack:local-mcp
```

CI(`.github/workflows/ci.yml`)는 PR과 `main` push마다 위 명령을 실행합니다.

## NPM 배포

의존 순서대로 배포합니다: **core → cli → local-mcp**.

```bash
# 1. 버전 올리기 (core를 바꿨다면 core부터)
#    packages/*/package.json의 "version" 수정
# 2. 확인
bun run check && bun run build
bun run release:pack:core
# 3. 배포 (workspace:* 는 bun publish 시 실제 버전으로 치환됨)
cd packages/core && bun publish
cd ../cli && bun publish
cd ../local-mcp && bun publish
```

- 처음 배포하는 scoped 패키지는 `publishConfig.access: "public"`이 이미 설정돼 있습니다.
- `bun publish`는 `workspace:*`를 배포 시점의 버전으로 바꿔줍니다. `npm publish`를 쓰면 치환되지 않으니 주의하세요.
- 버전 bump 커밋 → 배포 → 태그(`git tag core-v0.1.0`) 순서를 권장합니다.

## 템플릿을 내 프로젝트로 바꿀 때 체크리스트

- [ ] `bun run rename ...` 실행 후 `rm bun.lock && bun install`
- [ ] `packages/core/src/schemas.ts`, `operations.ts`의 `echo` 예제를 실제 operation으로 교체
- [ ] `DEFAULT_BASE_URL`과 `context` 필드(apiKey 외 필요한 설정) 조정
- [ ] CLI command, MCP tool 이름/설명 교체
- [ ] `skills/<name>/SKILL.md` description(트리거 문구)과 operation 표 재작성
- [ ] `assets/logo.svg`, README 상단 문구, LICENSE 저작권자 수정
- [ ] Remote MCP가 필요 없으면 `apps/remote-mcp` 삭제
