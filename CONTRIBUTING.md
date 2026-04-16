# Contributing

Thanks for taking the time to contribute! This project is small on
purpose — the goal is to stay a focused, well-tested LangChain.js loader
for Scrappey. PRs are very welcome, especially for items on the
[roadmap](README.md#roadmap).

## Development setup

```bash
git clone https://github.com/toplistbot/langchain-scrappey
cd langchain-scrappey
npm install
```

Requires Node `>=18`.

## Commands

```bash
npm run typecheck   # tsc --noEmit, strict mode
npm test            # vitest run, mocked unit tests
npm run test:watch  # vitest in watch mode
npm run build       # tsup -> dist/ (ESM + CJS + d.ts)
```

## Running the live integration test

The live test is skipped unless `SCRAPPEY_LIVE_API_KEY` is set. Never
commit your API key.

```bash
export SCRAPPEY_LIVE_API_KEY="your_real_key"
npm test
```

The key is read from `process.env` and never written to disk.

## Commit style

No hard rules, but short imperative subjects help:

```
Fix statusCode inference when solution.statusCode is absent
Add currentUrl to ScrappeyDocumentMetadata.scrappey
```

## Pull requests

Before opening a PR:

1. `npm run typecheck` must pass.
2. `npm test` must pass.
3. Add or update tests for any behavior change.
4. If you're touching the public surface, update `README.md` and the
   relevant JSDoc comments.

Please keep PRs focused — one logical change per PR is easiest to
review.

## Reporting security issues

See [SECURITY.md](SECURITY.md). Do not open public issues for
vulnerabilities.
