// Captures the README images from the live site: a screenshot of the home
// page and the two PNG cards the app renders. Run: node tools/readme-images.mjs
import { chromium } from "playwright";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const SITE = "https://hitratexyz.vercel.app";
const OUT = new URL("../../docs/images/", import.meta.url);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 1100 }, deviceScaleFactor: 2, colorScheme: "dark" });
await page.goto(SITE + "/", { waitUntil: "networkidle" });
await page.waitForSelector("#leaderboard table");
await page.addStyleTag({ content: "nextjs-portal,[data-nextjs-toast]{display:none!important} ::-webkit-scrollbar{display:none}" });
// Header, check form and top callers.
const top = await page.locator("header").boundingBox();
const lb = await page.locator("#leaderboard").boundingBox();
await page.screenshot({ path: fileURLToPath(new URL("home.png", OUT)), clip: { x: 0, y: top.y, width: 1280, height: lb.y + lb.height - top.y + 24 } });

for (const [name, path] of [
  ["call-card.png", "/api/image/call/2118108646186086487"],
  ["report-card.png", "/api/image/report/stfuarti?period=all"],
]) {
  const res = await fetch(SITE + path);
  if (!res.ok) throw new Error(path + " " + res.status);
  await writeFile(new URL(name, OUT), Buffer.from(await res.arrayBuffer()));
}
await browser.close();
console.log("saved home.png, call-card.png, report-card.png");
