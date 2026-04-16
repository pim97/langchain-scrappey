import { BaseDocumentLoader } from "@langchain/core/document_loaders/base";
import { Document } from "@langchain/core/documents";

import type {
  ScrappeyApiResponse,
  ScrappeyDocumentMetadata,
  ScrappeyLoaderOptions,
} from "./types.js";

const DEFAULT_API_URL = "https://publisher.scrappey.com/api/v1";
const DEFAULT_TIMEOUT_MS = 120_000;

/**
 * LangChain.js document loader for Scrappey (https://scrappey.com).
 *
 * Fetches each URL through the Scrappey API — which bypasses anti-bot
 * protections (Cloudflare, DataDome, PerimeterX, etc.) — and returns each
 * page as a `Document` ready for splitting and embedding.
 *
 * By default pages come back as Markdown (`mode: "markdown"`), so no local
 * HTML → Markdown conversion is needed.
 *
 * @example
 * ```ts
 * import { ScrappeyLoader } from "@scrappey/langchain";
 *
 * const loader = new ScrappeyLoader({
 *   urls: ["https://example.com", "https://news.ycombinator.com"],
 * });
 * const docs = await loader.load();
 * ```
 */
export class ScrappeyLoader extends BaseDocumentLoader {
  private readonly apiKey: string;
  private readonly urls: string[];
  private readonly mode: "markdown" | "html";
  private readonly apiUrl: string;
  private readonly timeoutMs: number;
  private readonly concurrency: number;
  private readonly skipOnError: boolean;

  constructor(options: ScrappeyLoaderOptions) {
    super();

    const apiKey = options.apiKey ?? process.env.SCRAPPEY_API_KEY;
    if (!apiKey) {
      throw new Error(
        "ScrappeyLoader: missing API key. Pass `apiKey` or set SCRAPPEY_API_KEY.",
      );
    }
    this.apiKey = apiKey;

    const urls = Array.isArray(options.urls) ? options.urls : [options.urls];
    if (urls.some((u) => typeof u !== "string" || u.length === 0)) {
      throw new Error("ScrappeyLoader: `urls` must be non-empty strings.");
    }
    this.urls = urls;

    this.mode = options.mode ?? "markdown";
    this.apiUrl = options.apiUrl ?? DEFAULT_API_URL;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.concurrency = Math.max(1, options.concurrency ?? 1);
    this.skipOnError = options.skipOnError ?? false;
  }

  /** Fetch every URL and return the collected Documents, in input order. */
  async load(): Promise<Document[]> {
    const results = new Array<Document | null>(this.urls.length);
    let cursor = 0;

    const worker = async (): Promise<void> => {
      while (true) {
        const index = cursor++;
        if (index >= this.urls.length) return;
        const url = this.urls[index]!;
        try {
          results[index] = await this.scrape(url);
        } catch (error) {
          if (!this.skipOnError) throw error;
          console.warn(
            `ScrappeyLoader: failed to load ${url} — ${(error as Error).message}`,
          );
          results[index] = null;
        }
      }
    };

    const workers = Array.from(
      { length: Math.min(this.concurrency, this.urls.length) },
      () => worker(),
    );
    await Promise.all(workers);

    return results.filter((doc): doc is Document => doc !== null);
  }

  /**
   * Yield each Document as its Scrappey call resolves. Useful for streaming
   * into a splitter / embedder without waiting for the whole batch.
   *
   * NOTE: Yields in completion order, not input order — unlike `load()`.
   */
  async *lazyLoad(): AsyncGenerator<Document> {
    // Sequential iteration keeps ordering predictable for the common case
    // (concurrency=1). For higher concurrency the user should prefer load().
    for (const url of this.urls) {
      try {
        yield await this.scrape(url);
      } catch (error) {
        if (!this.skipOnError) throw error;
        console.warn(
          `ScrappeyLoader: failed to load ${url} — ${(error as Error).message}`,
        );
      }
    }
  }

  // --- internals ---

  private endpoint(): string {
    const separator = this.apiUrl.includes("?") ? "&" : "?";
    return `${this.apiUrl}${separator}key=${encodeURIComponent(this.apiKey)}`;
  }

  private payload(url: string): Record<string, unknown> {
    const body: Record<string, unknown> = { cmd: "request.get", url };
    // `markdown: true` (boolean) is what Scrappey honors. The string "true"
    // is silently ignored — verified live against publisher.scrappey.com.
    if (this.mode === "markdown") body.markdown = true;
    return body;
  }

  private async scrape(url: string): Promise<Document<ScrappeyDocumentMetadata>> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    let response: Response;
    try {
      response = await fetch(this.endpoint(), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(this.payload(url)),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      throw new Error(
        `Scrappey returned HTTP ${response.status} for ${url}: ${body.slice(0, 200)}`,
      );
    }

    const data = (await response.json()) as ScrappeyApiResponse;
    return this.toDocument(url, data);
  }

  private toDocument(
    url: string,
    body: ScrappeyApiResponse,
  ): Document<ScrappeyDocumentMetadata> {
    const solution = body.solution ?? ({} as ScrappeyApiResponse["solution"]);

    // Scrappey doesn't always return solution.statusCode. Prefer the explicit
    // field when present; otherwise infer from the top-level success marker.
    let statusCode = 0;
    if (solution.statusCode !== undefined) {
      const parsed =
        typeof solution.statusCode === "string"
          ? Number.parseInt(solution.statusCode, 10)
          : solution.statusCode;
      if (Number.isFinite(parsed)) statusCode = parsed;
    } else if (body.data === "success") {
      statusCode = 200;
    }

    // Content location depends on mode. When the user asked for Markdown,
    // Scrappey returns it on `solution.markdown` (separate from the raw
    // `solution.response` HTML). Fall back to `response` if the backend
    // didn't populate `markdown` — better to return something than nothing.
    const pageContent =
      this.mode === "markdown"
        ? (solution.markdown ?? solution.response ?? "")
        : (solution.response ?? "");

    const metadata: ScrappeyDocumentMetadata = {
      source: url,
      statusCode,
      verified: Boolean(solution.verified),
      timeElapsedMs: body.timeElapsed ?? 0,
      scrappey: {
        cmd: "request.get",
        ...(body.data ? { data: body.data } : {}),
        ...(body.session ? { session: body.session } : {}),
        ...(solution.type ? { type: solution.type } : {}),
        ...(solution.currentUrl ? { currentUrl: solution.currentUrl } : {}),
        ...(solution.cookieString
          ? { cookieString: solution.cookieString }
          : {}),
      },
    };

    return new Document<ScrappeyDocumentMetadata>({
      pageContent,
      metadata,
    });
  }
}
