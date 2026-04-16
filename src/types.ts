/**
 * Options accepted by `ScrappeyLoader`.
 *
 * The v0.1 surface is intentionally minimal — just the knobs you need to
 * fetch a list of URLs as Markdown. Session reuse, proxy country, browser
 * actions, custom headers, and POST-body scraping are on the roadmap.
 */
export interface ScrappeyLoaderOptions {
  /** Scrappey API key. Defaults to `process.env.SCRAPPEY_API_KEY`. */
  apiKey?: string;

  /** Single URL or list of URLs to fetch. */
  urls: string | string[];

  /**
   * Output format.
   *   - `"markdown"` (default): server-side Markdown via `markdown: "true"`.
   *   - `"html"`: raw HTML body, no transform.
   * Text-only post-processing is left to downstream splitters.
   */
  mode?: "markdown" | "html";

  /**
   * Override the Scrappey API endpoint. Defaults to the public endpoint.
   * Useful for self-hosted or proxied Scrappey setups.
   */
  apiUrl?: string;

  /** Per-request timeout in milliseconds. Default: 120_000 (2 min). */
  timeoutMs?: number;

  /** Parallel URL fetches. Default: 1 (sequential). */
  concurrency?: number;

  /**
   * If true, failed URLs are logged via `console.warn` and omitted from
   * the returned Documents. If false (default), the first failure throws.
   */
  skipOnError?: boolean;
}

/**
 * Metadata attached to every `Document` emitted by `ScrappeyLoader`.
 *
 * The canonical pointer back to the page is `metadata.source` (LangChain
 * convention used by every built-in web loader).
 */
export interface ScrappeyDocumentMetadata {
  source: string;
  /**
   * Upstream HTTP status. Scrappey does not always expose this on the
   * response; when absent, the loader infers 200 on success (top-level
   * `data === "success"`) and 0 otherwise.
   */
  statusCode: number;
  verified: boolean;
  timeElapsedMs: number;
  scrappey: {
    cmd: "request.get";
    /** Top-level Scrappey success marker: `"success"` when the scrape worked. */
    data?: string;
    session?: string;
    /** How Scrappey executed the scrape (e.g. `"browser"`, `"request"`). */
    type?: string;
    currentUrl?: string;
    cookieString?: string;
  };
}

/** Shape of a successful Scrappey API response. */
export interface ScrappeyApiResponse {
  solution: {
    /** Raw HTML body. Present on every successful scrape. */
    response?: string;
    /**
     * Server-side Markdown conversion. Present only when the request was
     * made with `markdown: "true"` AND the Scrappey backend honored it.
     */
    markdown?: string;
    verified: boolean;
    /** e.g. `"browser"`, `"request"` — how Scrappey executed the scrape. */
    type?: string;
    /** Optional — Scrappey omits this on many endpoints/cmds. */
    statusCode?: number | string;
    currentUrl?: string;
    cookieString?: string;
  };
  /** Top-level Scrappey marker, typically `"success"` on a successful scrape. */
  data?: string;
  /** Session ID Scrappey used for this request (present even without explicit session). */
  session?: string;
  timeElapsed: number;
}
