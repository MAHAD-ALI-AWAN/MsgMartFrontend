// Builds the phone app: plain files in ./out that call the backend directly.
// Usage: NEXT_PUBLIC_API_URL=https://api.example.com node scripts/build-app.mjs
import { renameSync, existsSync, mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";

if (!/^(https:\/\/|http:\/\/localhost)/.test(process.env.NEXT_PUBLIC_API_URL ?? "")) {
  console.error("Set NEXT_PUBLIC_API_URL to the https:// address of the backend (http://localhost only to test).");
  process.exit(1);
}
const api = "src/app/api";
const parked = ".parked/api";
mkdirSync(".parked", { recursive: true });
renameSync(api, parked); // route handlers cannot be exported
let status = 1;
try {
  status = spawnSync("npx", ["next", "build"], { stdio: "inherit", env: { ...process.env, NEXT_PUBLIC_DIRECT_API: "1" } }).status ?? 1;
} finally {
  if (existsSync(parked)) renameSync(parked, api);
}
process.exit(status);
