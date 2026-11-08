// Browser smoke test of the static export against the live Supabase backend.
// 1. npm run build   2. node scripts/qa-roles.mjs --keep   3. npm run test:smoke
// Serves out/ itself, visits public + admin pages at desktop and mobile widths,
// records console/page errors and failed requests, and saves screenshots in .qa/.
import { chromium } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, stat, mkdir } from "node:fs/promises";
import path from "node:path";

const ROOT = path.resolve("out");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".json": "application/json", ".txt": "text/plain", ".ico": "image/x-icon", ".gif": "image/gif", ".pdf": "application/pdf" };
const server = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let file = path.join(ROOT, p);
  try {
    if ((await stat(file)).isDirectory()) file = path.join(file, "index.html");
  } catch {
    try { await stat(file + ".html"); file += ".html"; } catch { file = path.join(ROOT, "404.html"); res.statusCode = 404; }
  }
  try {
    const body = await readFile(file);
    res.setHeader("content-type", TYPES[path.extname(file)] ?? "application/octet-stream");
    res.end(body);
  } catch { res.statusCode = 404; res.end("not found"); }
}).listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const origin = `http://127.0.0.1:${server.address().port}`;

const PUBLIC = [
  "/", "/about/", "/leadership/", "/programs/", "/programs/climate-action/", "/events/", "/events/?scope=international",
  "/events/view/?slug=9th-asia-pacific-climate-change-adaptation-forum-apan", "/gallery/", "/blog/",
  "/blog/post/?slug=climate-change-and-pakistans-development-crisis-social-and-economic-consequences",
  "/join/", "/register/", "/register/form/?slug=volunteer", "/contact/", "/faq/", "/privacy/", "/terms/",
  "/login/", "/signup/", "/forgot-password/", "/does-not-exist/",
];
const ADMIN = [
  "/admin/", "/admin/users/", "/admin/audit/", "/admin/blog/", "/admin/blog/edit/", "/admin/categories/", "/admin/media/",
  "/admin/events/", "/admin/events/edit/", "/admin/forms/", "/admin/forms/edit/", "/admin/submissions/",
  "/admin/marketing/homepage/", "/admin/marketing/announcements/", "/admin/marketing/subscribers/",
  "/admin/marketing/messages/", "/admin/marketing/faqs/", "/admin/marketing/team/", "/account/",
];

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", headless: true });
await mkdir(".qa", { recursive: true });
const problems = [];
const name = (u) => (u.replace(/[/?=&]+/g, "_").replace(/^_|_$/g, "") || "home").slice(0, 80);

async function visit(context, url, tag) {
  const page = await context.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(`pageerror: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errs.push(`console: ${m.text()}`));
  page.on("response", (r) => { if (r.status() >= 400 && !r.url().endsWith("/does-not-exist/")) errs.push(`HTTP ${r.status()} ${r.url().replace(origin, "")}`); });
  await page.goto(origin + url, { waitUntil: "networkidle" });
  await page.waitForTimeout(700);
  // scroll through the page so lazy images load before the full-page screenshot
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 180)); }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(500);
  const overflow = await page.evaluate(() => {
    const extra = document.documentElement.scrollWidth - window.innerWidth;
    if (extra <= 2) return null;
    const culprits = [...document.querySelectorAll("body *")]
      .filter((el) => el.getBoundingClientRect().right > window.innerWidth + 2 && getComputedStyle(el).position !== "fixed")
      .filter((el) => !el.closest(".overflow-x-auto, .overflow-hidden, .overflow-auto, [class*='overflow-x']"))
      .slice(0, 3)
      .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).split(" ").slice(0, 4).join(".")}`);
    return `${extra}px — ${culprits.join(" | ")}`;
  });
  if (overflow) errs.push(`horizontal overflow ${overflow}`);
  await page.screenshot({ path: `.qa/${tag}-${name(url)}.png`, fullPage: true });
  if (errs.length) problems.push(`${tag} ${url}\n   ${[...new Set(errs)].join("\n   ")}`);
  await page.close();
}

for (const [tag, viewport] of [["desktop", { width: 1440, height: 900 }], ["mobile", { width: 390, height: 844 }]]) {
  const ctx = await browser.newContext({ viewport });
  for (const url of PUBLIC) await visit(ctx, url, tag);
  // sign in as the QA admin through the real login form
  const page = await ctx.newPage();
  await page.goto(origin + "/login/", { waitUntil: "networkidle" });
  await page.getByLabel(/email/i).first().fill("qa-admin@ycp-qa.test");
  await page.locator('input[type="password"]').first().fill("Qa-Test-Password-2026!");
  await page.locator("form button.btn-primary").first().click();
  try {
    await page.waitForURL(/\/admin/, { timeout: 15000 });
  } catch {
    problems.push(`${tag} login did not reach /admin (at ${page.url()})`);
  }
  await page.close();
  for (const url of ADMIN) await visit(ctx, url, `${tag}-admin`);
  await ctx.close();
}

await browser.close();
server.close();
console.log(problems.length ? `PROBLEMS (${problems.length}):\n${problems.join("\n")}` : "No console errors, failed requests or overflow detected.");
console.log("Screenshots in .qa/");
process.exitCode = problems.length ? 1 : 0;
