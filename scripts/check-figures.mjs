// Prints the figures the pack page quotes, read from the running app.
//   BASE_URL=http://localhost:3100 node scripts/check-figures.mjs
import { chromium } from "playwright";

const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const text = async (path, sel) => {
  await page.goto(BASE + path, { waitUntil: "networkidle" });
  await page.waitForSelector(sel, { timeout: 30000 });
  await page.waitForTimeout(800);
  return (await page.locator(sel).innerText()).replace(/\n+/g, " | ");
};
console.log("findings:", await text("/", "#what-stands-out"));
console.log("kpis:", await text("/", "#kpis-latest-month"));
console.log("abc kpi:", await text("/analysis/abc", "#abc-pareto"));
console.log("rank:", await text("/brand/profiling", "main"));
console.log("switching:", await text("/brand/switching", "#switching-matrix"));
await browser.close();
