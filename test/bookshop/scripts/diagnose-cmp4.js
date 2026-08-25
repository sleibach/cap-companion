#!/usr/bin/env node
"use strict";

/**
 * Smoke-check Help4 framework assets and (optionally) dump CMP4 flags in the browser.
 * Usage:
 *   node scripts/diagnose-cmp4.js [--base http://localhost:4005] [--browser]
 */
const crypto = require("crypto");
const http = require("http");
const https = require("https");

const args = process.argv.slice(2);
const baseIdx = args.indexOf("--base");
const base =
  (baseIdx >= 0 ? args[baseIdx + 1] : null) ||
  process.env.CAP_COMPANION_DIAGNOSE_BASE ||
  "http://localhost:4005";
const withBrowser = args.includes("--browser");

const paths = [
  "/$companion/framework/library.js",
  "/$companion/framework/wpb/Help4.js",
  "/$companion/framework/wpb/i18n/i18n.properties",
  "/$companion/framework/wpb/i18n/i18n_en.properties",
  "/$companion/framework/wpb/i18n/i18n_en-US.properties",
  "/$companion/framework/wpb/files/README.txt",
  "/$companion/framework/wpb/files/IconFont.woff",
  "/$companion/framework/wpb/files/IconFont.ttf",
  "/$companion/framework/wpb/files/icon-font-stub.sha256",
  "/$companion/framework/wpb/files/illu-home.svg",
  "/$companion/pub/bookshop/.catalogue?" +
    encodeURIComponent(
      JSON.stringify({
        locale: "en-US",
        appUrl: "Books-display",
        product: "CAP_BOOKSHOP",
        version: "1.0",
      }),
    ),
];

function fetchStatus(url) {
  return new Promise((resolve) => {
    const lib = url.startsWith("https") ? https : http;
    const req = lib.get(url, (res) => {
      res.resume();
      resolve(res.statusCode);
    });
    req.on("error", () => resolve(0));
    req.setTimeout(8000, () => {
      req.destroy();
      resolve(0);
    });
  });
}

function fetchBuffer(url) {
  return new Promise((resolve) => {
    const lib = url.startsWith("https") ? https : http;
    const req = lib.get(url, (res) => {
      if (res.statusCode < 200 || res.statusCode >= 400) {
        res.resume();
        resolve(null);
        return;
      }
      const chunks = [];
      res.on("data", (chunk) => chunks.push(chunk));
      res.on("end", () => resolve(Buffer.concat(chunks)));
      res.on("error", () => resolve(null));
    });
    req.on("error", () => resolve(null));
    req.setTimeout(12000, () => {
      req.destroy();
      resolve(null);
    });
  });
}

async function checkHttp() {
  console.log(`\n=== HTTP checks (${base}) ===`);
  const failed = [];
  for (const p of paths) {
    const url = base.replace(/\/$/, "") + p;
    const status = await fetchStatus(url);
    const ok = status >= 200 && status < 400;
    console.log(`${ok ? "OK" : "FAIL"} ${status} ${p}`);
    if (!ok) failed.push(p);
  }
  return failed;
}

async function checkIconFont() {
  console.log(`\n=== IconFont checks (${base}) ===`);
  const root = base.replace(/\/$/, "");
  const woff = await fetchBuffer(`${root}/$companion/framework/wpb/files/IconFont.woff`);
  if (!woff || woff.length < 4096) {
    console.log(
      `FAIL IconFont.woff missing or too small (${woff ? woff.length : 0} bytes)`,
    );
    return false;
  }

  const sha = crypto.createHash("sha256").update(woff).digest("hex");
  const stubShaBuf = await fetchBuffer(
    `${root}/$companion/framework/wpb/files/icon-font-stub.sha256`,
  );
  const stubSha = stubShaBuf?.toString("utf8").trim();
  if (stubSha && sha === stubSha) {
    console.log(
      `FAIL IconFont.woff is the offline stub (${woff.length} bytes, sha256 ${sha.slice(0, 12)}…). ` +
        "Run: cd test/bookshop && npm run prepare:framework (needs Enable Now CDN)",
    );
    return false;
  }

  console.log(
    `OK IconFont.woff ${woff.length} bytes (sha256 ${sha.slice(0, 12)}…, not stub)`,
  );
  return true;
}

async function dumpBrowser() {
  let playwright;
  try {
    playwright = require("playwright");
  } catch {
    console.log(
      "\nBrowser dump skipped — install playwright or run with chrome devtools.\n" +
        "Manual eval on Books after opening help:\n" +
        "  Help4.getController().getConfiguration().CMP4\n" +
        "  Help4.getController().getConfiguration().core.isActiveCMP4\n",
    );
    return null;
  }

  const browser = await playwright.chromium.launch({ headless: true });
  const page = await browser.newPage();
  const failed = [];
  page.on("response", (res) => {
    const u = res.url();
    if (u.includes("/wpb/i18n") || u.includes("/wpb/files")) {
      if (res.status() >= 400) failed.push(`${res.status()} ${u}`);
    }
  });

  await page.goto(`${base}/$launchpad`);
  await page.getByText("Books", { exact: false }).first().click();
  await page.waitForURL(/Books-display/);
  await page.getByRole("button", { name: /help/i }).first().click({ timeout: 15000 });

  const dump = await page.evaluate(() => {
    const H = window.Help4;
    if (!H?.getController) return { error: "Help4 not loaded" };
    const cfg = H.getController().getConfiguration();
    return {
      CMP4: cfg.CMP4,
      readCatalogue: cfg.core?.readCatalogue,
      openImmediately: cfg.core?.openImmediately,
      isActiveCMP4: cfg.core?.isActiveCMP4,
      screenId: cfg.core?.screenId,
    };
  });

  console.log("\n=== Browser Help4 config ===");
  console.log(JSON.stringify(dump, null, 2));
  if (failed.length) {
    console.log("\n=== Failed wpb/i18n|files requests ===");
    failed.forEach((l) => console.log(l));
  }
  await browser.close();
  return dump;
}

(async () => {
  const httpFailed = await checkHttp();
  const iconFontOk = await checkIconFont();
  let dump = null;
  if (withBrowser) dump = await dumpBrowser();

  const cmp4Active = dump && dump.isActiveCMP4 === true;
  if (httpFailed.length) {
    console.error(
      `\nMissing framework assets (${httpFailed.length}). Run: npm run prepare:framework`,
    );
    process.exit(1);
  }
  if (!iconFontOk) {
    process.exit(1);
  }
  if (withBrowser && dump && !cmp4Active) {
    console.error("\nisActiveCMP4 is still false — check console for Help4 init errors.");
    process.exit(1);
  }
  console.log("\nDiagnose complete.");
})();
