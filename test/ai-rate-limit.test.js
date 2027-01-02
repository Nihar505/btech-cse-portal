import test from "node:test";
import assert from "node:assert/strict";
import { getClientIp, isRateLimited, rateLimitMap, resetRateLimitStore } from "../api/ai.js";

test("getClientIp prefers x-real-ip over spoofed x-forwarded-for", () => {
  const req = {
    headers: {
      "x-real-ip": "203.0.113.50",
      "x-forwarded-for": "198.51.100.1, 203.0.113.50",
    },
    socket: { remoteAddress: "127.0.0.1" },
  };
  assert.equal(getClientIp(req), "203.0.113.50");
});

test("getClientIp uses rightmost platform-appended x-forwarded-for when x-real-ip is absent", () => {
  const req = {
    headers: {
      "x-forwarded-for": "1.2.3.4, 198.51.100.77",
    },
  };
  assert.equal(getClientIp(req), "198.51.100.77");
});

test("getClientIp falls back to socket.remoteAddress and unknown", () => {
  assert.equal(getClientIp({ headers: {}, socket: { remoteAddress: "10.0.0.9" } }), "10.0.0.9");
  assert.equal(getClientIp({ headers: {} }), "unknown");
});

test("isRateLimited enforces window limit and prunes expired IP entries", () => {
  resetRateLimitStore();
  const base = 1_000_000;

  for (let i = 0; i < 20; i++) {
    assert.equal(isRateLimited("203.0.113.10", base + i * 100), false);
  }
  assert.equal(isRateLimited("203.0.113.10", base + 2500), true);
  assert.equal(rateLimitMap.size, 1);

  // Advance past the 60s window and trigger another IP -> expired entry is pruned
  assert.equal(isRateLimited("203.0.113.11", base + 70_000), false);
  assert.equal(rateLimitMap.has("203.0.113.10"), false);
  assert.equal(rateLimitMap.size, 1);
  resetRateLimitStore();
});
