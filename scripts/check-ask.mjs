// Runs every Ask ShelfSight question against a running app and prints the answer
// text and table, so the prepared wording can be checked against the numbers.
//   BASE_URL=http://localhost:3100 node scripts/check-ask.mjs
import { chromium } from "playwright";

const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(`${BASE}/ask`, { waitUntil: "networkidle" });
const list = page.locator("main aside li button");
await list.first().waitFor({ timeout: 30000 });
const questions = await list.allTextContents();
for (const [i, q] of questions.entries()) {
  await list.nth(i).click();
  await page.waitForFunction((n) => document.querySelectorAll("table.tbl").length >= n, i + 1, { timeout: 20000 });
  const table = page.locator("table.tbl").last();
  const card = table.locator("xpath=ancestor::div[contains(@class,'card')][1]");
  const answer = await card.locator("p").allTextContents();
  const rows = await table.locator("tr").allTextContents();
  console.log(`\n=== ${q}\n${answer.join("\n")}\n${rows.slice(0, 11).join("\n")}`);
}
await browser.close();
