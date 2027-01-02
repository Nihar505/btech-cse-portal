import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("flashcard modal has dialog ARIA attributes and title", () => {
  const modalMatch = html.match(/<div\s+id="flashcardModal"[^>]*>/);
  assert.ok(modalMatch, "#flashcardModal element should exist");
  const attrs = modalMatch[0];
  assert.match(attrs, /role="dialog"/);
  assert.match(attrs, /aria-modal="true"/);
  assert.match(attrs, /aria-labelledby="flashcardModalTitle"/);
  assert.ok(html.includes('id="flashcardModalTitle"'), "#flashcardModalTitle should exist");
});

test("flashcard modal supports backdrop dismissal and guards keyboard shortcuts on controls", () => {
  const scriptStart = html.indexOf('const fcModal = document.getElementById("flashcardModal")');
  assert.ok(scriptStart !== -1, "flashcard modal script should exist");
  const scriptBlock = html.slice(scriptStart);

  assert.ok(scriptBlock.includes("e.target === fcModal"), "should close when clicking backdrop");
  assert.match(scriptBlock, /tag === "SELECT"/);
  assert.match(scriptBlock, /tag === "INPUT"/);
  assert.match(scriptBlock, /tag === "TEXTAREA"/);
  assert.match(scriptBlock, /tag === "BUTTON"/);
  assert.ok(scriptBlock.includes('e.code === "Escape"'));
  assert.ok(scriptBlock.includes('e.code === "Space"'));
  assert.ok(scriptBlock.includes('e.code === "ArrowLeft"'));
  assert.ok(scriptBlock.includes('e.code === "ArrowRight"'));
});
