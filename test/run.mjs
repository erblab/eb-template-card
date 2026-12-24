// Runs the tests in a real, headless Chromium-based browser. No packages needed.
//   node test/run.mjs                    test the card in this repository
//   node test/run.mjs --card <file.js>   test another version of the card with the same tests
//   node test/run.mjs --serve            only serve the pages (open the printed address in any browser)
// The browser is found automatically; set CHROME=/path/to/browser to choose one.
import { createServer } from "node:http";
import { readFile, mkdtemp, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const card = args.includes("--card") ? resolve(args[args.indexOf("--card") + 1]) : join(root, "eb-template-card.js");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png" };

let report;
const result = new Promise((r) => { report = r; });
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  if (req.method === "POST" && path === "/result") {
    let body = "";
    for await (const chunk of req) body += chunk;
    res.end();
    report(JSON.parse(body));
    return;
  }
  const file = path === "/eb-template-card.js" ? card : resolve(root, "." + path);
  try {
    if (file !== card && !file.startsWith(root + sep)) throw new Error("outside the repository");
    const data = await readFile(file);
    res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream", "cache-control": "no-store" });
    res.end(data);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(Number(process.env.PORT) || 0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;

if (args.includes("--serve")) {
  console.log(`${base}/test/index.html (tests)\n${base}/test/demo.html (demo page)`);
} else {
  const browser = [process.env.CHROME,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
  ].find((p) => p && existsSync(p));
  if (!browser) { console.error("No Chromium-based browser found; set CHROME=/path/to/browser."); process.exit(2); }
  const profile = await mkdtemp(join(tmpdir(), "eb-card-test-"));
  const proc = spawn(browser, ["--headless=new", `--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check",
    "--disable-background-networking", "--disable-gpu", `${base}/test/index.html?report`], { stdio: "ignore" });
  const timeout = setTimeout(() => report(null), 60000);
  const tests = await result;
  clearTimeout(timeout);
  const gone = new Promise((r) => proc.once("exit", r));
  proc.kill();
  await Promise.race([gone, new Promise((r) => setTimeout(r, 3000))]);
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
  if (!tests) { console.error("The browser did not report a result within 60 seconds."); process.exit(2); }
  for (const t of tests) console.log(`${t.error ? "✗" : "✓"} ${t.name}${t.error ? "\n    " + t.error : ""}`);
  const failed = tests.filter((t) => t.error).length;
  console.log(`\n${tests.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}
