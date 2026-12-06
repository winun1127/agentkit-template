import type { z } from "zod";

import { AgentkitError } from "./errors";

type RequestJsonOptions<TSchema extends z.ZodType> = {
  fetch?: typeof fetch;
  url: string | URL;
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  apiKey?: string;
  body?: unknown;
  responseSchema: TSchema;
};

/**
 * Minimal JSON HTTP helper: sends a request, validates the response with zod,
 * and converts failures into AgentkitError. Keep upstream-specific logic in
 * operations.ts, not here.
 */
export async function requestJson<TSchema extends z.ZodType>({
  fetch: fetchImpl = fetch,
  url,
  method = "GET",
  apiKey,
  body,
  responseSchema,
}: RequestJsonOptions<TSchema>): Promise<z.infer<TSchema>> {
  const headers: Record<string, string> = { accept: "application/json" };

  if (body !== undefined) {
    headers["content-type"] = "application/json";
  }

  if (apiKey) {
    headers.authorization = `Bearer ${apiKey}`;
  }

  let response: Response;

  try {
    response = await fetchImpl(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    throw new AgentkitError("UPSTREAM_ERROR", "Network request failed", { cause: error });
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new AgentkitError(
      "UPSTREAM_ERROR",
      `Upstream request failed with ${response.status}${detail ? `: ${detail.slice(0, 200)}` : ""}`,
      { status: response.status },
    );
  }

  const parsed = responseSchema.safeParse(await response.json().catch(() => undefined));

  if (!parsed.success) {
    throw new AgentkitError("UNEXPECTED_RESPONSE", "Upstream response did not match the schema", {
      cause: parsed.error,
    });
  }

  return parsed.data;
}
