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

test("StorageHelper.validateBackupData rejects non-objects, missing sections, and invalid progress/notes types", () => {
  const helper = loadStorageHelper({ getItem: () => null, setItem: () => {} });

  for (const badRoot of [null, [], "corrupt", 123]) {
    const res = helper.validateBackupData(badRoot);
    assert.equal(res.ok, false);
    assert.match(res.error, /JSON object/i);
  }

  const emptyRes = helper.validateBackupData({});
  assert.equal(emptyRes.ok, false);
  assert.match(emptyRes.error, /missing progress or notes/i);

  for (const badProgress of ["corrupt", [], null, 42]) {
    const res = helper.validateBackupData({ progress: badProgress, notes: {} });
    assert.equal(res.ok, false);
    assert.match(res.error, /progress must be an object/i);
  }

  for (const badNotes of ["corrupt", [], null, 42]) {
    const res = helper.validateBackupData({ progress: {}, notes: badNotes });
    assert.equal(res.ok, false);
    assert.match(res.error, /notes must be an object/i);
  }
});

test("StorageHelper.validateBackupData sanitizes valid progress and notes backups", () => {
  const helper = loadStorageHelper({ getItem: () => null, setItem: () => {} });
  const payload = JSON.parse(
    '{"progress":{"u1":"completed","u2":"in-progress","u3":"revision","u4":"none","u5":"invalid","u6":123,"__proto__":"completed","constructor":"completed"},"notes":{"u1":{"content":"# Notes","tags":["cs",123," algo "],"updatedAt":"2026-01-01T00:00:00Z"},"u2":{"content":"Plain","tags":"tag1, , tag2"},"u3":"not-an-object","u4":{"content":123},"constructor":{"content":"bad"}}}'
  );

  const res = JSON.parse(JSON.stringify(helper.validateBackupData(payload)));
  assert.equal(res.ok, true);
  assert.deepEqual(res.progress, {
    u1: "completed",
    u2: "in-progress",
    u3: "revision",
    u4: "none",
  });
  assert.deepEqual(res.notes, {
    u1: { content: "# Notes", tags: ["cs", "algo"], updatedAt: "2026-01-01T00:00:00Z" },
    u2: { content: "Plain", tags: ["tag1", "tag2"] },
  });

  const progressOnly = JSON.parse(JSON.stringify(helper.validateBackupData({ progress: { u1: "completed" } })));
  assert.equal(progressOnly.ok, true);
  assert.deepEqual(progressOnly.progress, { u1: "completed" });
  assert.equal(progressOnly.notes, null);

  const notesOnly = JSON.parse(JSON.stringify(helper.validateBackupData({ notes: { u1: { content: "hi" } } })));
  assert.equal(notesOnly.ok, true);
  assert.equal(notesOnly.progress, null);
  assert.deepEqual(notesOnly.notes, { u1: { content: "hi", tags: [] } });
});

test("index.html #importNotesInput validates backup schema and resets file input", () => {
  const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const start = html.indexOf('document.getElementById("importNotesInput")');
  assert.ok(start !== -1, "importNotesInput listener should exist");
  const block = html.slice(start, start + 1000);
  assert.ok(block.includes("validateBackupData"), "importNotesInput should call validateBackupData");
  assert.ok(block.includes('e.target.value = ""'), "importNotesInput should reset file input value");
});
