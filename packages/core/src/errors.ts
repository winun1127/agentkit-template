/**
 * Error codes every adapter (CLI, local MCP, remote MCP) can map to its own output.
 * Add codes here instead of throwing bare `Error`s from operations.
 */
export type AgentkitErrorCode =
  | "MISSING_CREDENTIALS"
  | "INVALID_INPUT"
  | "UPSTREAM_ERROR"
  | "UNEXPECTED_RESPONSE";

export class AgentkitError extends Error {
  readonly code: AgentkitErrorCode;
  readonly status?: number;

  constructor(
    code: AgentkitErrorCode,
    message: string,
    options?: { status?: number; cause?: unknown },
  ) {
    super(message, { cause: options?.cause });
    this.name = "AgentkitError";
    this.code = code;
    this.status = options?.status;
  }
}

export function isAgentkitError(error: unknown): error is AgentkitError {
  return error instanceof AgentkitError;
}

/** Human-readable message for any thrown value. Adapters use this for output. */
export function formatError(error: unknown): string {
  if (isAgentkitError(error)) {
    return `[${error.code}] ${error.message}`;
  }

  return error instanceof Error ? error.message : String(error);
}
