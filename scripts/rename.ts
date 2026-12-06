/**
 * Rename the template placeholders to your project's names.
 *
 *   bun run rename --name sendkit --scope @cwa-dev [--display SendKit] [--dry-run]
 *
 * Replaces, in every tracked text file:
 *   @your-scope -> --scope
 *   AgentKit    -> --display (defaults to PascalCase of --name)
 *   Agentkit    -> Capitalized --name (used in identifiers like AgentkitError)
 *   AGENTKIT    -> UPPER_SNAKE of --name (env vars)
 *   agentkitX   -> camelCase of --name (identifiers like agentkitContextSchema)
 *   agentkit    -> --name
 * and renames paths containing "agentkit" (e.g. skills/agentkit).
 */
import { parseArgs } from "node:util";
import { execSync } from "node:child_process";
import { readdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const { values } = parseArgs({
  options: {
    name: { type: "string" },
    scope: { type: "string" },
    display: { type: "string" },
    "dry-run": { type: "boolean", default: false },
  },
});

const name = values.name;
const scope = values.scope;

if (!name || !/^[a-z][a-z0-9-]*$/.test(name)) {
  console.error("--name is required and must be kebab-case (e.g. sendkit, my-tool)");
  process.exit(1);
}

if (!scope || !/^@[a-z0-9][a-z0-9-._]*$/.test(scope)) {
  console.error("--scope is required and must look like @your-npm-scope");
  process.exit(1);
}

const words = name.split("-");
const pascal = words.map((w) => w[0]!.toUpperCase() + w.slice(1)).join("");
const display = values.display ?? pascal;
const camel = pascal[0]!.toLowerCase() + pascal.slice(1);
const upper = words.join("_").toUpperCase();

const replacements: Array<[RegExp, string]> = [
  [/@your-scope/g, scope],
  [/AgentKit/g, display],
  [/Agentkit/g, pascal],
  [/AGENTKIT/g, upper],
  // camelCase identifiers such as `agentkitContextSchema` -> `myToolContextSchema`
  [/agentkit(?=[A-Z])/g, camel],
  [/agentkit/g, name],
];

const root = join(import.meta.dirname, "..");
const skipDirs = new Set(["node_modules", ".git", "dist"]);
const skipFiles = new Set([join(root, "scripts", "rename.ts")]);
const textExtensions =
  /\.(ts|tsx|js|mjs|cjs|json|jsonc|md|yml|yaml|svg|txt|example|lock)$|^\.[a-z]+$/i;
const dryRun = values["dry-run"];

function apply(text: string) {
  return replacements.reduce((acc, [pattern, value]) => acc.replace(pattern, value), text);
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);

    if (statSync(path).isDirectory()) {
      return skipDirs.has(entry) ? [] : [path, ...walk(path)];
    }

    return [path];
  });
}

const paths = walk(root);
let changedFiles = 0;

for (const path of paths) {
  if (statSync(path).isDirectory() || skipFiles.has(path)) continue;
  const base = path.split(/[\\/]/).pop()!;
  if (!textExtensions.test(base)) continue;

  const before = readFileSync(path, "utf8");
  const after = apply(before);

  if (before !== after) {
    changedFiles++;
    console.log(`${dryRun ? "would edit" : "edit"}  ${relative(root, path)}`);
    if (!dryRun) writeFileSync(path, after);
  }
}

// Rename deepest paths first so parent renames don't invalidate children.
const toRename = paths
  .filter((path) => relative(root, path).split(/[\\/]/).pop()!.includes("agentkit"))
  .toSorted((a, b) => b.length - a.length);

for (const path of toRename) {
  const parts = path.split(/[\\/]/);
  parts[parts.length - 1] = apply(parts.at(-1)!);
  const target = parts.join("/");
  console.log(
    `${dryRun ? "would move" : "move"}  ${relative(root, path)} -> ${relative(root, target)}`,
  );
  if (!dryRun) renameSync(path, target);
}

console.log(
  `\n${dryRun ? "[dry-run] " : ""}${changedFiles} files updated, ${toRename.length} paths renamed.`,
);
if (!dryRun) {
  // Name lengths change line widths and table alignment; reformat everything.
  execSync("bun run format", { cwd: root, stdio: "ignore" });
  console.log("Formatted. Next: rm bun.lock && bun install && bun run check");
}
