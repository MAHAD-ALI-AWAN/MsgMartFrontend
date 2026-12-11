// Copies the policy pages into the backend, so they have public links (Google Play asks for them).
// Run after `npm run build:app`, whenever one of those pages changes.
import { readFileSync, writeFileSync } from "node:fs";

const PAGES = ["privacy", "terms", "delete-account", "child-safety"];
const STYLE = "body{margin:0;background:#0d1326;color:#d5d9e6;font:15px/1.65 system-ui,sans-serif}main{max-width:42rem;margin:0 auto;padding:2rem 1.25rem}h1,h2,b{color:#fff}h1{font-size:1.5rem}h2{font-size:1.05rem;margin:1.5rem 0 .25rem}a{color:#b9a6ff}li{margin:.25rem 0}";

const pages = Object.fromEntries(PAGES.map((name) => {
  const built = readFileSync(`out/${name}/index.html`, "utf8");
  const main = built.match(/<main[^>]*>([\s\S]*?)<\/main>/)?.[1];
  const title = built.match(/<title>([^<]*)<\/title>/)?.[1];
  if (!main || !title) throw new Error(`The ${name} page was not found. Run npm run build:app first.`);
  const body = main
    .replace(/<a[^>]*>← (<!-- -->)?MsgMart<\/a>/, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/ class="[^"]*"/g, "");
  return [name, `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>${STYLE}</style></head><body><main>${body}</main></body></html>`];
}));

writeFileSync("../backend/src/legal/pages.ts", `// Made by frontend/scripts/legal-pages.mjs from the app's own pages: edit those, not this.\nexport const PAGES: Record<string, string> = ${JSON.stringify(pages, null, 2)};\n`);
console.log(`Wrote ${PAGES.length} pages.`);
