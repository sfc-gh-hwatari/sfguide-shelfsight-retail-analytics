// Captures screenshots of the sample app for the pack page and the catalog.
// Usage: start the app (npm run dev, or serve docs/ for the hosted build), then
//   BASE_URL=http://localhost:3100 node scripts/capture-screenshots.mjs [--check]
// --check writes full-page captures (light and dark) to /tmp/shelfsight-check for review.
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const check = process.argv.includes("--check");
const outDir = check ? "/tmp/shelfsight-check" : "docs/images";
mkdirSync(outDir, { recursive: true });

const askFor = (question, done) => async (p) => {
  await p.getByRole("button", { name: question }).first().click();
  if (done) await p.waitForSelector("text=サンプル回答（事前に用意）", { timeout: 15000 });
  else await p.waitForTimeout(1900);
  await p.waitForTimeout(500);
};

// { name, path, setup?, anchor?, theme? }
const SHOTS = [
  { name: "overview", path: "/" },
  { name: "conditions", path: "/analysis/conditions", setup: async (p) => { await p.getByRole("button", { name: /商品/ }).first().click(); await p.waitForTimeout(400); } },
  { name: "abc", path: "/analysis/abc", anchor: "#abc-pareto" },
  { name: "attributes", path: "/analysis/attributes" },
  { name: "trend", path: "/analysis/trend", anchor: "#trend-chart" },
  { name: "basket", path: "/analysis/basket" },
  { name: "profiling", path: "/brand/profiling", anchor: "#profiling-picker" },
  { name: "switching", path: "/brand/switching", anchor: "#switching-picker" },
  { name: "ask", path: "/ask", setup: askFor("PB のプレーンヨーグルトはどのブランドから客を獲得した？", true) },
  { name: "ask-steps", path: "/ask", setup: askFor("豆腐と一緒に買われやすい商品は？", false) },
  { name: "overview-dark", path: "/", theme: "dark" },
];

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const themes = check ? ["light", "dark"] : [null];
for (const forced of themes) {
  for (const shot of SHOTS) {
    if (check && shot.theme) continue;
    const theme = forced ?? shot.theme ?? "light";
    const page = await ctx.newPage();
    await page.addInitScript((t) => { localStorage.setItem("shelfsight-theme", t); localStorage.removeItem("shelfsight-conditions"); }, theme);
    await page.goto(BASE + shot.path, { waitUntil: "networkidle" });
    await page.waitForSelector(".card", { timeout: 30000 });
    await page.waitForTimeout(1200);
    if (shot.setup) await shot.setup(page);
    if (shot.anchor) { await page.locator(shot.anchor).scrollIntoViewIfNeeded(); await page.evaluate((sel) => { const el = document.querySelector(sel); window.scrollTo(0, window.scrollY + el.getBoundingClientRect().top - 72); }, shot.anchor); await page.waitForTimeout(300); }
    await page.mouse.move(1430, 890);
    await page.waitForTimeout(250);
    const file = `${outDir}/${check ? `${theme}-` : ""}${shot.name}.${check ? "png" : "jpg"}`;
    if (check) await page.screenshot({ path: file, fullPage: true });
    else await page.screenshot({ path: file, type: "jpeg", quality: 84 });
    console.log("saved", file);
    await page.close();
  }
}
await browser.close();
