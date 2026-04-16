# Changelog

All notable changes to this project will be documented in this file. The
format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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

[Unreleased]: https://github.com/toplistbot/langchain-scrappey/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/toplistbot/langchain-scrappey/releases/tag/v0.1.0
