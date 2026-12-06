import { z } from "zod";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { AgentkitError, type AgentkitContextInput } from "@your-scope/agentkit-core";

export const configPath = join(homedir(), ".config", "agentkit", "config.json");

const cliConfigSchema = z.object({
  apiKey: z.string().min(1).optional(),
  baseUrl: z.url().optional(),
});

type CliConfig = z.infer<typeof cliConfigSchema>;

export function readConfig(): CliConfig {
  if (!existsSync(configPath)) {
    return {};
  }

  return cliConfigSchema.parse(JSON.parse(readFileSync(configPath, "utf8")));
}

export function writeConfig(config: CliConfig) {
  mkdirSync(dirname(configPath), { recursive: true });
  writeFileSync(configPath, `${JSON.stringify(cliConfigSchema.parse(config), null, 2)}\n`, {
    mode: 0o600,
  });
}

/**
 * Credential resolution for the CLI: env var overrides the persisted config.
 * Keep this order consistent across projects so CI/scripts can inject secrets.
 */
export function resolveContext(): AgentkitContextInput {
  const config = readConfig();
  const apiKey = process.env.AGENTKIT_API_KEY || config.apiKey;
  const baseUrl = process.env.AGENTKIT_BASE_URL || config.baseUrl;

  if (!apiKey) {
    throw new AgentkitError(
      "MISSING_CREDENTIALS",
      "API key is required. Run `agentkit init --api-key <key>` or set AGENTKIT_API_KEY.",
    );
  }

  return { apiKey, ...(baseUrl ? { baseUrl } : {}) };
}
