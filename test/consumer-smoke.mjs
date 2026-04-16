// Consumer-perspective smoke test: import from the built bundle and exercise
// the loader against a stubbed fetch. Proves the published artifact works.
import { ScrappeyLoader } from "../dist/index.js";

globalThis.fetch = async () =>
  new Response(
    JSON.stringify({
      solution: {
        response: "# Smoke\n\nHello from dist.",
        statusCode: 200,
        verified: true,
        cookieString: "",
      },
      timeElapsed: 42,
    }),
    { status: 200, headers: { "content-type": "application/json" } },
  );

const loader = new ScrappeyLoader({
  apiKey: "smoke-key",
  urls: ["https://example.com"],
});
const docs = await loader.load();

const ok =
  docs.length === 1 &&
  docs[0].pageContent === "# Smoke\n\nHello from dist." &&
  docs[0].metadata.source === "https://example.com" &&
  docs[0].metadata.statusCode === 200 &&
  docs[0].metadata.verified === true &&
  docs[0].metadata.timeElapsedMs === 42 &&
  docs[0].metadata.scrappey.cmd === "request.get";

if (!ok) {
  console.error("FAIL", JSON.stringify(docs, null, 2));
  process.exit(1);
}
console.log("OK — built bundle imports and loads as expected");
console.log("  pageContent:", JSON.stringify(docs[0].pageContent));
console.log("  metadata   :", JSON.stringify(docs[0].metadata));
