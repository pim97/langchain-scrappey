---
name: Bug report
about: Report a reproducible problem with the loader
labels: bug
---

## Summary

<!-- One sentence describing the problem. -->

## Reproduction

```ts
// Minimal code that triggers the issue. Replace your API key with "***".
import { ScrappeyLoader } from "@scrappey/langchain";

const loader = new ScrappeyLoader({
  apiKey: "***",
  urls: "https://example.com",
});
await loader.load();
```

## Expected

<!-- What should happen. -->

## Actual

<!-- What happens instead. Paste the error message or unexpected output. -->

## Environment

- `@scrappey/langchain` version:
- `@langchain/core` version:
- Node version:
- OS:

## Additional context

<!-- Anything else — network setup, proxy, etc. Please do NOT paste your API key. -->
