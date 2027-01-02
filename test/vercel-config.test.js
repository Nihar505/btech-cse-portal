import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const vercelPath = path.resolve(process.cwd(), "vercel.json");
const config = JSON.parse(fs.readFileSync(vercelPath, "utf8"));

test("vercel.json has valid structure and version", () => {
  assert.equal(config.version, 2);
  assert.ok(Array.isArray(config.rewrites));
  assert.ok(Array.isArray(config.headers));
});

test("API rewrite matches multi-character API routes", () => {
  const apiRule = config.rewrites.find((r) => r.destination === "/api/$1");
  assert.ok(apiRule, "expected /api/$1 rewrite rule");

  const apiRegex = new RegExp(`^${apiRule.source}$`);
  assert.equal(apiRegex.test("/api/ai"), true);
  assert.equal(apiRegex.test("/api/health"), true);
});

test("SPA fallback matches clean routes and excludes static assets and API", () => {
  const spaRule = config.rewrites.find((r) => r.destination === "/index.html");
  assert.ok(spaRule, "expected /index.html SPA fallback rule");

  const spaRegex = new RegExp(`^${spaRule.source}$`);

  for (const route of ["/", "/syllabus", "/visual-lab/logic"]) {
    assert.equal(spaRegex.test(route), true, `expected SPA fallback to match ${route}`);
  }

  for (const asset of [
    "/api/ai",
    "/js/theme.js",
    "/data/syllabus.js",
    "/notes/index.json",
    "/docs/screenshots/syllabus-home.png",
    "/favicon.ico"
  ]) {
    assert.equal(spaRegex.test(asset), false, `expected SPA fallback NOT to match ${asset}`);
  }
});

test("security headers are configured for all routes", () => {
  const globalHeaderRule = config.headers.find((h) => h.source === "/(.*)");
  assert.ok(globalHeaderRule, "expected global /(.*) header rule");

  const headerMap = new Map(
    globalHeaderRule.headers.map((h) => [h.key, h.value])
  );

  assert.equal(headerMap.get("X-Content-Type-Options"), "nosniff");
  assert.equal(headerMap.get("X-Frame-Options"), "DENY");
  assert.equal(headerMap.get("Referrer-Policy"), "strict-origin-when-cross-origin");
});
