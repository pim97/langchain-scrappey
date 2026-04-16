# Changelog

All notable changes to this project will be documented in this file. The
format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.1] - 2026-04-16

### Fixed

- **Markdown mode now returns Markdown.** Two separate bugs, both
  verified live against `publisher.scrappey.com`:
  1. The request payload sent `markdown: "true"` (string), which
     Scrappey silently ignores. Scrappey expects `markdown: true`
     (boolean). The loader now sends the boolean form.
  2. Scrappey returns the server-side Markdown conversion on
     `solution.markdown`, not `solution.response`. The loader now
     prefers `solution.markdown` when `mode === "markdown"` and falls
     back to `solution.response` if the backend didn't populate it.

### Added

- `metadata.scrappey.type` — Scrappey's execution mode (`"browser"`,
  `"request"`, etc.) when exposed.

## [0.1.0] - 2026-04-16

### Added

- `ScrappeyLoader` document loader extending `BaseDocumentLoader`.
- Markdown (default) and HTML output modes.
- `apiKey` option with `SCRAPPEY_API_KEY` env var fallback.
- `apiUrl` override for self-hosted or proxied Scrappey endpoints.
- `timeoutMs` per-request timeout (default 120 s) via `AbortController`.
- `concurrency` option for parallel URL fetches (default 1).
- `skipOnError` option to keep loading past individual URL failures.
- `lazyLoad()` async generator for streaming ingestion.
- `statusCode` inference from Scrappey's top-level `data: "success"`
  marker when `solution.statusCode` is absent.
- `metadata.scrappey.{data, session, currentUrl, cookieString}`
  breadcrumbs when Scrappey exposes them.

[Unreleased]: https://github.com/toplistbot/langchain-scrappey/compare/v0.1.1...HEAD
[0.1.1]: https://github.com/toplistbot/langchain-scrappey/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/toplistbot/langchain-scrappey/releases/tag/v0.1.0
