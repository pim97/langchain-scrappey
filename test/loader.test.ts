import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ScrappeyLoader } from "../src/loader.js";
import type { ScrappeyApiResponse } from "../src/types.js";

const API_KEY = "test-key";
const DEFAULT_ENDPOINT = `https://publisher.scrappey.com/api/v1?key=${API_KEY}`;

function cannedResponse(
  overrides: Partial<ScrappeyApiResponse["solution"]> = {},
  timeElapsed = 1234,
): ScrappeyApiResponse {
  return {
    solution: {
      response: "# Hello",
      statusCode: 200,
      verified: true,
      cookieString: "",
      ...overrides,
    },
    timeElapsed,
  };
}

function mockFetchOnce(
  body: ScrappeyApiResponse | { error: string },
  init: { status?: number } = {},
): ReturnType<typeof vi.fn> {
  const fn = vi.fn(async () => {
    const status = init.status ?? 200;
    return new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

function mockFetchSequence(
  bodies: Array<{ body: ScrappeyApiResponse; status?: number }>,
): ReturnType<typeof vi.fn> {
  let call = 0;
  const fn = vi.fn(async () => {
    const next = bodies[call++];
    if (!next) throw new Error("mockFetchSequence: exceeded scripted calls");
    return new Response(JSON.stringify(next.body), {
      status: next.status ?? 200,
      headers: { "content-type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

beforeEach(() => {
  vi.unstubAllGlobals();
  delete process.env.SCRAPPEY_API_KEY;
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("ScrappeyLoader — construction", () => {
  it("throws when no API key is provided", () => {
    expect(() => new ScrappeyLoader({ urls: "https://example.com" })).toThrow(
      /missing API key/i,
    );
  });

  it("accepts an API key from SCRAPPEY_API_KEY env var", () => {
    process.env.SCRAPPEY_API_KEY = "env-key";
    expect(
      () => new ScrappeyLoader({ urls: "https://example.com" }),
    ).not.toThrow();
  });

  it("rejects empty URL lists", () => {
    expect(
      () => new ScrappeyLoader({ apiKey: API_KEY, urls: [""] }),
    ).toThrow(/non-empty/i);
  });
});

describe("ScrappeyLoader — request shape", () => {
  it("sends markdown: true (boolean) by default", async () => {
    const fetchMock = mockFetchOnce(cannedResponse());
    const loader = new ScrappeyLoader({
      apiKey: API_KEY,
      urls: "https://example.com/path",
    });

    await loader.load();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [endpoint, init] = fetchMock.mock.calls[0]!;
    expect(endpoint).toBe(DEFAULT_ENDPOINT);
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({
      cmd: "request.get",
      url: "https://example.com/path",
      markdown: true,
    });
  });

  it("omits the markdown flag when mode: 'html'", async () => {
    const fetchMock = mockFetchOnce(cannedResponse({ response: "<html></html>" }));
    const loader = new ScrappeyLoader({
      apiKey: API_KEY,
      urls: "https://example.com",
      mode: "html",
    });

    await loader.load();

    const [, init] = fetchMock.mock.calls[0]!;
    const body = JSON.parse(init.body as string);
    expect(body).not.toHaveProperty("markdown");
    expect(body).toEqual({ cmd: "request.get", url: "https://example.com" });
  });

  it("respects a custom apiUrl and still appends the key", async () => {
    const fetchMock = mockFetchOnce(cannedResponse());
    const loader = new ScrappeyLoader({
      apiKey: API_KEY,
      urls: "https://example.com",
      apiUrl: "https://proxy.internal/v1",
    });

    await loader.load();

    const [endpoint] = fetchMock.mock.calls[0]!;
    expect(endpoint).toBe(`https://proxy.internal/v1?key=${API_KEY}`);
  });

  it("uses `&key=` separator when apiUrl already has a query string", async () => {
    const fetchMock = mockFetchOnce(cannedResponse());
    const loader = new ScrappeyLoader({
      apiKey: API_KEY,
      urls: "https://example.com",
      apiUrl: "https://proxy.internal/v1?region=eu",
    });

    await loader.load();

    const [endpoint] = fetchMock.mock.calls[0]!;
    expect(endpoint).toBe(`https://proxy.internal/v1?region=eu&key=${API_KEY}`);
  });
});

describe("ScrappeyLoader — Document output", () => {
  it("maps solution fields into metadata", async () => {
    mockFetchOnce(
      cannedResponse(
        {
          response: "# Example Domain",
          statusCode: 200,
          verified: true,
          cookieString: "sess=abc",
        },
        5678,
      ),
    );

    const loader = new ScrappeyLoader({
      apiKey: API_KEY,
      urls: "https://example.com",
    });
    const docs = await loader.load();

    expect(docs).toHaveLength(1);
    const doc = docs[0]!;
    expect(doc.pageContent).toBe("# Example Domain");
    expect(doc.metadata).toEqual({
      source: "https://example.com",
      statusCode: 200,
      verified: true,
      timeElapsedMs: 5678,
      scrappey: { cmd: "request.get", cookieString: "sess=abc" },
    });
  });

  it("coerces string statusCode into a number", async () => {
    mockFetchOnce({
      solution: {
        response: "body",
        statusCode: "418" as unknown as number,
        verified: false,
      },
      timeElapsed: 10,
    });

    const loader = new ScrappeyLoader({
      apiKey: API_KEY,
      urls: "https://example.com",
    });
    const [doc] = await loader.load();

    expect(doc!.metadata.statusCode).toBe(418);
    expect(doc!.metadata.verified).toBe(false);
  });

  it("omits cookieString when absent", async () => {
    mockFetchOnce({
      solution: { response: "x", statusCode: 200, verified: true },
      timeElapsed: 1,
    });

    const loader = new ScrappeyLoader({
      apiKey: API_KEY,
      urls: "https://example.com",
    });
    const [doc] = await loader.load();

    expect(doc!.metadata.scrappey).toEqual({ cmd: "request.get" });
  });

  it("infers statusCode 200 when solution.statusCode is absent but data === 'success'", async () => {
    mockFetchOnce({
      solution: {
        response: "<html></html>",
        verified: true,
        currentUrl: "https://example.com/",
      },
      data: "success",
      session: "sess-xyz",
      timeElapsed: 42,
    });

    const loader = new ScrappeyLoader({
      apiKey: API_KEY,
      urls: "https://example.com",
    });
    const [doc] = await loader.load();

    expect(doc!.metadata.statusCode).toBe(200);
    expect(doc!.metadata.scrappey).toEqual({
      cmd: "request.get",
      data: "success",
      session: "sess-xyz",
      currentUrl: "https://example.com/",
    });
  });

  it("reads pageContent from solution.markdown when mode: 'markdown' and server returned it", async () => {
    mockFetchOnce({
      solution: {
        response: "<html><body>raw</body></html>",
        markdown: "# Converted\n\nBody text.",
        verified: true,
        type: "browser",
      },
      data: "success",
      session: "sess-md",
      timeElapsed: 6153,
    });

    const loader = new ScrappeyLoader({
      apiKey: API_KEY,
      urls: "https://example.com",
      // mode defaults to "markdown"
    });
    const [doc] = await loader.load();

    expect(doc!.pageContent).toBe("# Converted\n\nBody text.");
    expect(doc!.metadata.scrappey.type).toBe("browser");
  });

  it("falls back to solution.response when mode: 'markdown' but server didn't convert", async () => {
    mockFetchOnce({
      solution: {
        response: "<html>not yet converted</html>",
        verified: true,
      },
      data: "success",
      timeElapsed: 10,
    });

    const loader = new ScrappeyLoader({
      apiKey: API_KEY,
      urls: "https://example.com",
      mode: "markdown",
    });
    const [doc] = await loader.load();

    expect(doc!.pageContent).toBe("<html>not yet converted</html>");
  });

  it("ignores solution.markdown when mode: 'html' even if server returned both", async () => {
    mockFetchOnce({
      solution: {
        response: "<html>raw</html>",
        markdown: "# md",
        verified: true,
      },
      data: "success",
      timeElapsed: 10,
    });

    const loader = new ScrappeyLoader({
      apiKey: API_KEY,
      urls: "https://example.com",
      mode: "html",
    });
    const [doc] = await loader.load();

    expect(doc!.pageContent).toBe("<html>raw</html>");
  });

  it("leaves statusCode at 0 when neither field nor data marker is present", async () => {
    mockFetchOnce({
      solution: { response: "x", verified: false },
      timeElapsed: 1,
    });

    const loader = new ScrappeyLoader({
      apiKey: API_KEY,
      urls: "https://example.com",
    });
    const [doc] = await loader.load();

    expect(doc!.metadata.statusCode).toBe(0);
  });
});

describe("ScrappeyLoader — batching", () => {
  it("preserves input order when loading multiple URLs", async () => {
    const urls = [
      "https://example.com/a",
      "https://example.com/b",
      "https://example.com/c",
    ];
    mockFetchSequence(
      urls.map((u) => ({ body: cannedResponse({ response: `# ${u}` }) })),
    );

    const loader = new ScrappeyLoader({ apiKey: API_KEY, urls });
    const docs = await loader.load();

    expect(docs.map((d) => d.metadata.source)).toEqual(urls);
    expect(docs.map((d) => d.pageContent)).toEqual(urls.map((u) => `# ${u}`));
  });

  it("runs up to `concurrency` fetches in parallel", async () => {
    const urls = ["u1", "u2", "u3", "u4"].map((u) => `https://example.com/${u}`);

    let inFlight = 0;
    let peak = 0;
    const fetchMock = vi.fn(async () => {
      inFlight++;
      peak = Math.max(peak, inFlight);
      await new Promise((r) => setTimeout(r, 20));
      inFlight--;
      return new Response(JSON.stringify(cannedResponse()), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const loader = new ScrappeyLoader({
      apiKey: API_KEY,
      urls,
      concurrency: 3,
    });
    await loader.load();

    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(peak).toBeGreaterThanOrEqual(2);
    expect(peak).toBeLessThanOrEqual(3);
  });
});

describe("ScrappeyLoader — error handling", () => {
  it("throws on non-2xx by default", async () => {
    mockFetchOnce({ error: "boom" }, { status: 500 });

    const loader = new ScrappeyLoader({
      apiKey: API_KEY,
      urls: "https://example.com",
    });

    await expect(loader.load()).rejects.toThrow(/HTTP 500/);
  });

  it("skipOnError: true drops the failing URL but continues", async () => {
    const urls = [
      "https://example.com/ok",
      "https://example.com/bad",
      "https://example.com/ok2",
    ];
    mockFetchSequence([
      { body: cannedResponse({ response: "ok1" }) },
      { body: cannedResponse({ response: "bad" }), status: 500 },
      { body: cannedResponse({ response: "ok2" }) },
    ]);

    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const loader = new ScrappeyLoader({
      apiKey: API_KEY,
      urls,
      skipOnError: true,
    });
    const docs = await loader.load();

    expect(docs.map((d) => d.pageContent)).toEqual(["ok1", "ok2"]);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe("ScrappeyLoader — lazyLoad", () => {
  it("yields a Document per URL in input order", async () => {
    const urls = ["https://example.com/a", "https://example.com/b"];
    mockFetchSequence(
      urls.map((u) => ({ body: cannedResponse({ response: u }) })),
    );

    const loader = new ScrappeyLoader({ apiKey: API_KEY, urls });
    const yielded: string[] = [];
    for await (const doc of loader.lazyLoad()) {
      yielded.push(doc.pageContent);
    }
    expect(yielded).toEqual(urls);
  });
});

// --- Opt-in live integration test ---

const liveKey = process.env.SCRAPPEY_LIVE_API_KEY;
describe.skipIf(!liveKey)("ScrappeyLoader — live", () => {
  it("loads example.com as markdown", async () => {
    const loader = new ScrappeyLoader({
      apiKey: liveKey!,
      urls: "https://example.com",
    });
    const docs = await loader.load();
    expect(docs).toHaveLength(1);
    expect(docs[0]!.pageContent.length).toBeGreaterThan(0);
    expect(docs[0]!.metadata.statusCode).toBe(200);
  }, 120_000);
});
