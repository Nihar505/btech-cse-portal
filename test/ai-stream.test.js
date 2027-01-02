import test from "node:test";
import assert from "node:assert/strict";
import handler from "../api/ai.js";

function createMockRes() {
  const chunks = [];
  const res = {
    headersSent: false,
    writableEnded: false,
    statusCode: 200,
    writeHead(code) {
      this.statusCode = code;
      this.headersSent = true;
    },
    write(chunk) {
      chunks.push(String(chunk));
    },
    end() {
      this.writableEnded = true;
    },
    status(code) {
      if (this.headersSent) {
        const err = new Error("Cannot set headers after they are sent to the client");
        err.code = "ERR_HTTP_HEADERS_SENT";
        throw err;
      }
      this.statusCode = code;
      return this;
    },
    json(payload) {
      if (this.headersSent) {
        const err = new Error("Cannot set headers after they are sent to the client");
        err.code = "ERR_HTTP_HEADERS_SENT";
        throw err;
      }
      this.headersSent = true;
      chunks.push(JSON.stringify(payload));
      this.writableEnded = true;
      return this;
    },
    chunks,
  };
  return res;
}

test("SSE stream writes chunks and ends cleanly", async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  const prevFetch = global.fetch;
  process.env.GEMINI_API_KEY = "test-key";

  const encoder = new TextEncoder();
  const payload = 'data: {"candidates":[{"content":{"parts":[{"text":"Hello "}]}}]}\n\n';
  let readIdx = 0;

  global.fetch = async () => ({
    ok: true,
    body: {
      getReader: () => ({
        async read() {
          if (readIdx === 0) {
            readIdx++;
            return { done: false, value: encoder.encode(payload) };
          }
          return { done: true, value: undefined };
        },
      }),
    },
  });

  try {
    const req = {
      method: "POST",
      headers: { "x-forwarded-for": "10.0.0.1" },
      body: { prompt: "Explain binary search", stream: true },
    };
    const res = createMockRes();
    await handler(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.writableEnded, true);
    const out = res.chunks.join("");
    assert.match(out, /"text":"Hello "/);
    assert.match(out, /data: \[DONE\]/);
  } finally {
    process.env.GEMINI_API_KEY = prevKey;
    global.fetch = prevFetch;
  }
});

test("mid-stream read error emits SSE error frame without ERR_HTTP_HEADERS_SENT", async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  const prevFetch = global.fetch;
  process.env.GEMINI_API_KEY = "test-key";

  let fetchCalls = 0;
  const encoder = new TextEncoder();
  let reads = 0;

  global.fetch = async () => {
    fetchCalls++;
    return {
      ok: true,
      body: {
        getReader: () => ({
          async read() {
            reads++;
            if (reads === 1) {
              return {
                done: false,
                value: encoder.encode('data: {"candidates":[{"content":{"parts":[{"text":"Part 1"}]}}]}\n\n'),
              };
            }
            throw new Error("stream interrupted");
          },
        }),
      },
    };
  };

  try {
    const req = {
      method: "POST",
      headers: { "x-forwarded-for": "10.0.0.2" },
      body: { prompt: "Explain merge sort", stream: true },
    };
    const res = createMockRes();
    await handler(req, res);

    assert.equal(fetchCalls, 1);
    assert.equal(res.statusCode, 200);
    assert.equal(res.writableEnded, true);
    const out = res.chunks.join("");
    assert.match(out, /"text":"Part 1"/);
    assert.match(out, /"error":/);
    assert.match(out, /data: \[DONE\]/);
  } finally {
    process.env.GEMINI_API_KEY = prevKey;
    global.fetch = prevFetch;
  }
});
