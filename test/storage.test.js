import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

function loadStorageHelper(mockLocalStorage) {
  const code = fs.readFileSync(new URL("../js/storage.js", import.meta.url), "utf8");
  const context = {
    window: {},
    localStorage: mockLocalStorage,
  };
  vm.runInNewContext(code, context);
  return context.window.StorageHelper;
}

test("StorageHelper.getJSON returns parsed object and falls back on malformed or null storage", () => {
  const store = {
    valid: JSON.stringify({ ok: 42 }),
    corrupted: "{bad-json",
    nullStr: "null",
  };
  const helper = loadStorageHelper({
    getItem: (k) => (k in store ? store[k] : null),
    setItem: () => {},
  });

  assert.equal(helper.getJSON("valid", {}).ok, 42);
  assert.deepEqual(helper.getJSON("missing", { fallback: true }), { fallback: true });
  assert.deepEqual(helper.getJSON("corrupted", { fallback: true }), { fallback: true });
  assert.deepEqual(helper.getJSON("nullStr", { fallback: true }), { fallback: true });
});

test("StorageHelper.getJSON survives throwing localStorage.getItem", () => {
  const helper = loadStorageHelper({
    getItem: () => {
      throw new Error("SecurityError: storage disabled");
    },
    setItem: () => {},
  });
  assert.deepEqual(helper.getJSON("any", { safe: 1 }), { safe: 1 });
});

test("StorageHelper.setJSON returns true on success and false on QuotaExceededError", () => {
  const store = {};
  const okHelper = loadStorageHelper({
    getItem: () => null,
    setItem: (k, v) => { store[k] = v; },
  });
  assert.equal(okHelper.setJSON("k", { a: 1 }), true);
  assert.equal(store.k, '{"a":1}');

  const fullHelper = loadStorageHelper({
    getItem: () => null,
    setItem: () => {
      const err = new Error("Quota exceeded");
      err.name = "QuotaExceededError";
      throw err;
    },
  });
  assert.equal(fullHelper.setJSON("k", { a: 1 }), false);
});

test("index.html has no unguarded JSON.parse(localStorage...) calls", () => {
  const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const lines = html.split(/\r?\n/);
  lines.forEach((line, idx) => {
    if (line.includes("JSON.parse(localStorage")) {
      const ctx = lines.slice(Math.max(0, idx - 4), idx + 1).join("\n");
      assert.ok(ctx.includes("try"), `Line ${idx + 1} has unguarded JSON.parse(localStorage): ${line.trim()}`);
    }
  });
});
