import { describe, expect, test } from "bun:test";

import { AgentkitError, echoMessage } from "./index";

function mockFetch(handler: (url: string, init?: RequestInit) => Response) {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init });
    return handler(String(url), init);
  }) as typeof fetch;

  return { fetchImpl, calls };
}

describe("echoMessage", () => {
  test("sends the message with the API key and returns the echoed output", async () => {
    const { fetchImpl, calls } = mockFetch((url, init) =>
      Response.json({ json: JSON.parse(String(init?.body)), url }),
    );

    const result = await echoMessage(
      { message: "hello" },
      { apiKey: "test-key", baseUrl: "https://example.test", fetch: fetchImpl },
    );

    expect(result).toEqual({ ok: true, message: "hello", url: "https://example.test/anything" });
    expect(calls).toHaveLength(1);
    expect(new Headers(calls[0]?.init?.headers).get("authorization")).toBe("Bearer test-key");
  });

  test("rejects empty input with INVALID_INPUT", async () => {
    const { fetchImpl, calls } = mockFetch(() => Response.json({}));

    const promise = echoMessage({ message: "" }, { apiKey: "k", fetch: fetchImpl });

    await expect(promise).rejects.toBeInstanceOf(AgentkitError);
    await expect(promise).rejects.toMatchObject({ code: "INVALID_INPUT" });
    expect(calls).toHaveLength(0);
  });

  test("rejects a missing API key with MISSING_CREDENTIALS", async () => {
    const { fetchImpl } = mockFetch(() => Response.json({}));

    await expect(
      echoMessage({ message: "hi" }, { apiKey: "", fetch: fetchImpl }),
    ).rejects.toMatchObject({
      code: "MISSING_CREDENTIALS",
    });
  });

  test("maps non-2xx responses to UPSTREAM_ERROR", async () => {
    const { fetchImpl } = mockFetch(() => new Response("nope", { status: 401 }));

    await expect(
      echoMessage({ message: "hi" }, { apiKey: "k", fetch: fetchImpl }),
    ).rejects.toMatchObject({
      code: "UPSTREAM_ERROR",
      status: 401,
    });
  });

  test("maps malformed responses to UNEXPECTED_RESPONSE", async () => {
    const { fetchImpl } = mockFetch(() => Response.json({ unexpected: true }));

    await expect(
      echoMessage({ message: "hi" }, { apiKey: "k", fetch: fetchImpl }),
    ).rejects.toMatchObject({
      code: "UNEXPECTED_RESPONSE",
    });
  });
});
