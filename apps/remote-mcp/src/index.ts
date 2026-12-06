import { Hono, type Context } from "hono";
import { createClerkClient } from "@clerk/backend";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { generateClerkProtectedResourceMetadata } from "@clerk/mcp-tools/server";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import {
  echoMessage,
  echoMessageInputSchema,
  echoMessageOutputSchema,
  formatError,
  type AgentkitContextInput,
} from "@your-scope/agentkit-core";

const clerkPublishableKey = process.env.CLERK_PUBLISHABLE_KEY;
const clerkSecretKey = process.env.CLERK_SECRET_KEY;

if (!clerkPublishableKey) {
  throw new Error("CLERK_PUBLISHABLE_KEY environment variable is required");
}

if (!clerkSecretKey) {
  throw new Error("CLERK_SECRET_KEY environment variable is required");
}

const clerkClient = createClerkClient({
  publishableKey: clerkPublishableKey,
  secretKey: clerkSecretKey,
});

function errorResult(error: unknown) {
  return {
    isError: true,
    content: [{ type: "text" as const, text: formatError(error) }],
  };
}

// A fresh server per request (stateless). Credentials are bound from the
// request (URL path) and never appear in a tool's inputSchema.
function createServer(context: AgentkitContextInput) {
  const server = new McpServer({
    name: "agentkit-remote",
    version: "0.0.0",
  });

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
        const result = await echoMessage(input, context);

        return {
          content: [{ type: "text", text: `Echoed: ${result.message}` }],
          structuredContent: result,
        };
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  return server;
}

const app = new Hono();

function protectedResourceMetadataUrl(c: Context, apiKey: string) {
  return new URL(`/.well-known/oauth-protected-resource/${apiKey}/mcp`, c.req.url).toString();
}

function unauthorizedMcpResponse(c: Context, apiKey: string) {
  c.header(
    "WWW-Authenticate",
    `Bearer resource_metadata="${protectedResourceMetadataUrl(c, apiKey)}"`,
  );
  return c.json({ error: "Unauthorized" }, 401);
}

app.get("/health", (c) => c.json({ ok: true }));

app.get("/.well-known/oauth-protected-resource/:apiKey/mcp", (c) => {
  return c.json(
    generateClerkProtectedResourceMetadata({
      publishableKey: clerkPublishableKey,
      resourceUrl: new URL(`/${c.req.param("apiKey")}/mcp`, c.req.url).toString(),
    }),
  );
});

app.post("/:apiKey/mcp", async (c) => {
  const apiKey = c.req.param("apiKey");
  const authHeader = c.req.header("authorization");

  if (!authHeader?.startsWith("Bearer ")) {
    return unauthorizedMcpResponse(c, apiKey);
  }

  try {
    const requestState = await clerkClient.authenticateRequest(c.req.raw, {
      acceptsToken: "oauth_token",
    });

    if (!requestState.isAuthenticated) {
      return unauthorizedMcpResponse(c, apiKey);
    }
  } catch {
    return unauthorizedMcpResponse(c, apiKey);
  }

  const server = createServer({ apiKey, baseUrl: process.env.AGENTKIT_BASE_URL || undefined });

  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  await server.connect(transport);

  try {
    return await transport.handleRequest(c.req.raw);
  } finally {
    await server.close();
  }
});

// Stateless server: no SSE stream or session teardown.
app.on(["GET", "DELETE"], "/:apiKey/mcp", (c) => c.json({ error: "Method not allowed" }, 405));

app.notFound((c) => {
  return c.json({ error: "Not found" }, 404);
});

const port = Number(process.env.PORT ?? 3000);

export default {
  port,
  fetch: (req: Request) => {
    const url = new URL(req.url);
    url.protocol = req.headers.get("x-forwarded-proto") ?? url.protocol;
    url.host = req.headers.get("x-forwarded-host") ?? url.host;

    return app.fetch(new Request(url, req));
  },
};
