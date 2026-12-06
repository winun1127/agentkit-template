#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  AgentkitError,
  echoMessage,
  echoMessageInputSchema,
  echoMessageOutputSchema,
  formatError,
  type AgentkitContextInput,
} from "@your-scope/agentkit-core";

const server = new McpServer({
  name: "agentkit-local",
  version: "0.0.0",
});

// Local MCP credentials come from the MCP client's env block (.mcp.json).
// Never put credentials in a tool's inputSchema.
function resolveContext(): AgentkitContextInput {
  const apiKey = process.env.AGENTKIT_API_KEY;
  const baseUrl = process.env.AGENTKIT_BASE_URL;

  if (!apiKey) {
    throw new AgentkitError(
      "MISSING_CREDENTIALS",
      "AGENTKIT_API_KEY is required. Configure it in your MCP client environment.",
    );
  }

  return { apiKey, ...(baseUrl ? { baseUrl } : {}) };
}

function errorResult(error: unknown) {
  return {
    isError: true,
    content: [{ type: "text" as const, text: formatError(error) }],
  };
}

// One registerTool call per core operation. Keep registration explicit.
server.registerTool(
  "echo",
  {
    title: "Echo",
    description: "Echo a message through the upstream API and return what it received.",
    inputSchema: echoMessageInputSchema.shape,
    outputSchema: echoMessageOutputSchema.shape,
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
  async (input) => {
    try {
      const result = await echoMessage(input, resolveContext());

      return {
        content: [{ type: "text", text: `Echoed: ${result.message}` }],
        structuredContent: result,
      };
    } catch (error) {
      return errorResult(error);
    }
  },
);

const transport = new StdioServerTransport();
await server.connect(transport);
