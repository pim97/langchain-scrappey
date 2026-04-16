// Run: SCRAPPEY_API_KEY=... node examples/try-it.mjs <url> [url ...]
// Windows cmd:  set SCRAPPEY_API_KEY=... && node examples/try-it.mjs <url>
//
// Prints the Markdown body + metadata for each URL. Uses the BUILT bundle
// so you're exercising the same code that would be published to npm.

import { ScrappeyLoader } from "../dist/index.js";

const urls = process.argv.slice(2);
if (urls.length === 0) {
  console.error("Usage: node examples/try-it.mjs <url> [url ...]");
  process.exit(1);
}
if (!process.env.SCRAPPEY_API_KEY) {
  console.error("Set SCRAPPEY_API_KEY first.");
  process.exit(1);
}

const loader = new ScrappeyLoader({
  urls,
  concurrency: Math.min(urls.length, 3),
});

console.log(`Fetching ${urls.length} URL(s) via Scrappey...`);
const t0 = Date.now();
const docs = await loader.load();
console.log(`Done in ${Date.now() - t0}ms\n`);

for (const doc of docs) {
  console.log("=".repeat(72));
  console.log("URL        :", doc.metadata.source);
  console.log("Status     :", doc.metadata.statusCode);
  console.log("Verified   :", doc.metadata.verified);
  console.log("Elapsed ms :", doc.metadata.timeElapsedMs);
  console.log("Length     :", doc.pageContent.length, "chars");
  console.log("--- first 500 chars of pageContent ---");
  console.log(doc.pageContent.slice(0, 500));
  console.log();
}
