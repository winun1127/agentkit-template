import { z } from "zod";

import { AgentkitError } from "./errors";
import { requestJson } from "./http";
import {
  agentkitContextSchema,
  echoMessageInputSchema,
  echoMessageOutputSchema,
  echoMessageRequestSchema,
  echoMessageResponseSchema,
  type AgentkitContextInput,
  type EchoMessageInput,
  type EchoMessageOutput,
} from "./schemas";

function parseContext(context: AgentkitContextInput) {
  const parsed = agentkitContextSchema.safeParse(context);

  if (!parsed.success) {
    throw new AgentkitError("MISSING_CREDENTIALS", z.prettifyError(parsed.error));
  }

  return { ...parsed.data, fetch: context.fetch };
}

function parseInput<TSchema extends z.ZodType>(schema: TSchema, input: unknown): z.infer<TSchema> {
  const parsed = schema.safeParse(input);

  if (!parsed.success) {
    throw new AgentkitError("INVALID_INPUT", z.prettifyError(parsed.error));
  }

  return parsed.data;
}

/**
 * Example operation. Signature convention: `(input, context) => Promise<output>`.
 * - `input` is what the agent/user provides and is validated here.
 * - `context` carries credentials and is resolved by the adapter.
 * - No console output, prompts, or process.exit in core.
 */
export async function echoMessage(
  input: EchoMessageInput,
  context: AgentkitContextInput,
): Promise<EchoMessageOutput> {
  const parsedInput = parseInput(echoMessageInputSchema, input);
  const ctx = parseContext(context);

  const data = await requestJson({
    fetch: ctx.fetch,
    url: new URL("/anything", ctx.baseUrl),
    method: "POST",
    apiKey: ctx.apiKey,
    body: echoMessageRequestSchema.parse({ message: parsedInput.message }),
    responseSchema: echoMessageResponseSchema,
  });

  if (!data.json) {
    throw new AgentkitError("UNEXPECTED_RESPONSE", "Upstream did not echo the request body");
  }

  return echoMessageOutputSchema.parse({
    ok: true,
    message: data.json.message,
    url: data.url,
  });
}
