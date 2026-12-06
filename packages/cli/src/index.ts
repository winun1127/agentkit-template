#!/usr/bin/env node
import { Command } from "commander";
import { echoMessage, formatError } from "@your-scope/agentkit-core";

import { configPath, readConfig, resolveContext, writeConfig } from "./config";

type OutputOptions = { json?: boolean };

const program = new Command();

program
  .name("agentkit")
  .description("AgentKit CLI backed by agentkit-core")
  .option("--json", "Print machine-readable JSON output");

function print(result: unknown, human: string) {
  const { json } = program.opts<OutputOptions>();
  console.log(json ? JSON.stringify(result) : human);
}

program
  .command("init")
  .description("Configure AgentKit CLI local settings")
  .requiredOption("--api-key <apiKey>", "API key for the upstream service")
  .option("--base-url <baseUrl>", "Override the upstream API base URL")
  .action((options: { apiKey: string; baseUrl?: string }) => {
    writeConfig({ ...readConfig(), apiKey: options.apiKey, baseUrl: options.baseUrl });
    print({ ok: true, configPath }, `Saved AgentKit CLI config to ${configPath}`);
  });

// One command per core operation. Keep commands thin:
// parse args -> resolve credentials -> call core -> print.
program
  .command("echo")
  .description("Echo a message through the upstream API")
  .argument("<message>", "Message text to echo")
  .action(async (message: string) => {
    const result = await echoMessage({ message }, resolveContext());
    print(result, `Echoed: ${result.message}`);
  });

await program.parseAsync(process.argv).catch((error: unknown) => {
  const { json } = program.opts<OutputOptions>();
  console.error(
    json ? JSON.stringify({ ok: false, error: formatError(error) }) : formatError(error),
  );
  process.exitCode = 1;
});
