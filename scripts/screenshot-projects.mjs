#!/usr/bin/env node
/**
 * Takes screenshots of the live sites that sync-projects.mjs listed in
 * .sync/pending-shots.json, saves them under public/projects/auto/<slug>/,
 * and points the matching entries of src/data/projects.auto.json at them.
 *
 * Needs Playwright with Chromium (the workflow installs it only when needed).
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const CONFIG = JSON.parse(await readFile(path.join(ROOT, "portfolio.config.json"), "utf8"));
const OUT_FILE = path.join(ROOT, "src/data/projects.auto.json");
const pending = JSON.parse(await readFile(path.join(ROOT, ".sync/pending-shots.json"), "utf8").catch(() => "[]"));
if (!pending.length) process.exit(0);

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const { desktop } = CONFIG.screenshots;
const projects = JSON.parse(await readFile(OUT_FILE, "utf8"));

async function settle(page) {
  await page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(2500); // let intro animations and loaders finish
}

for (const { slug, url, dir } of pending) {
  const abs = path.join(ROOT, "public", dir);
  await mkdir(abs, { recursive: true });
  const images = [];
  try {
    const page = await browser.newPage({ viewport: { width: desktop.width, height: desktop.height } });
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
    await settle(page);
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    const stops = Math.max(1, Math.min(desktop.count, Math.ceil(height / desktop.height)));
    for (let i = 0; i < stops; i++) {
      const y = Math.round((i * (height - desktop.height)) / Math.max(1, stops - 1));
      await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
      await page.waitForTimeout(1200);
      const name = i === 0 ? "cover.jpg" : `screen-${i}.jpg`;
      await page.screenshot({ path: path.join(abs, name), type: "jpeg", quality: 82 });
      images.push(`${dir}/${name}`);
    }
    await page.close();

  } catch (err) {
    console.warn(`! ${slug}: ${err.message}`);
    continue;
  }
  const p = projects.find((x) => x.slug === slug);
  if (p) {
    p.images = images;
    p.coverImage = images[0];
  }
  console.log(`📸 ${slug}: ${images.length} screenshots`);
}

await browser.close();
await writeFile(OUT_FILE, JSON.stringify(projects, null, 2) + "\n");
