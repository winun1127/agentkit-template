import { z } from "zod";

// ---------------------------------------------------------------------------
// Context: credentials and runtime settings.
// Never part of an MCP tool input schema. Each adapter resolves it from its own
// source (CLI config file, MCP client env, remote request URL/auth).
// ---------------------------------------------------------------------------

export const DEFAULT_BASE_URL = "https://httpbin.org";

export const agentkitContextSchema = z.object({
  apiKey: z.string().min(1, "API key is required"),
  baseUrl: z.url().default(DEFAULT_BASE_URL),
});

export type AgentkitContextInput = z.input<typeof agentkitContextSchema> & {
  /** Injectable fetch for tests or custom transports. */
  fetch?: typeof fetch;
};

// ---------------------------------------------------------------------------
// Operation: echoMessage (example — replace with your own operations)
// Pattern per operation:
//   <op>InputSchema     → what the agent / user provides (MCP inputSchema)
//   <op>RequestSchema   → upstream API request body
//   <op>ResponseSchema  → upstream API response (validated, never trusted)
//   <op>OutputSchema    → what adapters return (MCP structuredContent / CLI JSON)
// ---------------------------------------------------------------------------

export const echoMessageInputSchema = z.object({
  message: z.string().min(1, "Message is required").describe("Text to echo back"),
});

export const echoMessageRequestSchema = z.object({
  message: z.string().min(1),
});

export const echoMessageResponseSchema = z.object({
  json: z.object({ message: z.string() }).nullable(),
  url: z.string(),
});

export const echoMessageOutputSchema = z.object({
  ok: z.literal(true),
  message: z.string(),
  url: z.string(),
});

export type EchoMessageInput = z.infer<typeof echoMessageInputSchema>;
export type EchoMessageOutput = z.infer<typeof echoMessageOutputSchema>;
