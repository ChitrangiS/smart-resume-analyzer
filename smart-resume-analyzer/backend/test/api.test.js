// Integration tests: real Express app + real MongoDB (MONGO_URI_TEST) + a local mock of the LLM API.
// If MongoDB is not reachable the whole file is skipped.
const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("http");
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");

let mockMode = "ok";
let lastLlmRequest = null;
const GOOD_BULLET = "Built REST APIs with Node.js and Express serving 5000 daily requests.";
const llmServer = http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    lastLlmRequest = { headers: req.headers, body: JSON.parse(body || "{}") };
    const send = (code, obj) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(obj)); };
    const text = (t) => send(200, { content: [{ type: "text", text: t }] });
    switch (mockMode) {
      case "ok":
        return text("```json\n" + JSON.stringify({
          summary: "Good fresher resume.", strengths: ["Relevant stack"], weaknesses: ["Vague bullets"],
          bulletImprovements: [{ original: GOOD_BULLET, improved: "Built REST APIs ... [X] daily requests", reason: "Specific" },
                               { original: "A bullet that is not in the resume at all", improved: "x", reason: "y" }],
        }) + "\n```");
      case "500": return send(500, { error: "boom" });
      case "429": return send(429, { error: "slow down" });
      case "401": return send(401, { error: "bad key" });
      case "badjson": return text("Sorry, here is some prose instead of JSON.");
      case "wrongshape": return text(JSON.stringify({ hello: "world" }));
      case "hang": return; // never respond -> client timeout
    }
  });
});

const F = (name) => fs.readFileSync(path.join(__dirname, "fixtures", name));
const jd = F("jd.txt").toString();

let base, server, config, skip = false;

async function post(fileBuf, filename, fields = { role: "backend" }) {
  const fd = new FormData();
  if (fileBuf) fd.append("resume", new Blob([fileBuf]), filename);
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  const res = await fetch(`${base}/api/resume/upload`, { method: "POST", body: fd });
  return { status: res.status, json: await res.json() };
}
const get = async (url, opts) => { const r = await fetch(base + url, opts); return { status: r.status, json: await r.json() }; };

test.before(async () => {
  await new Promise((r) => llmServer.listen(0, r));
  process.env.ANTHROPIC_API_KEY = "test-key-not-real";
  process.env.ANTHROPIC_API_URL = `http://127.0.0.1:${llmServer.address().port}/v1/messages`;
  process.env.LLM_TIMEOUT_MS = "1500";
  config = require("../config");
  try {
    await mongoose.connect(process.env.MONGO_URI_TEST || "mongodb://127.0.0.1:27017/resumeiq_test", { serverSelectionTimeoutMS: 2000 });
    await mongoose.connection.dropDatabase();
  } catch { skip = true; return; }
  server = require("../app").listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  server?.close(); llmServer.closeAllConnections?.(); llmServer.close();
  await mongoose.disconnect();
});

const t = (name, fn) => test(name, async (ctx) => { if (skip) return ctx.skip("MongoDB not reachable"); await fn(ctx); });

t("GET /api/roles and /health", async () => {
  const r = await get("/api/roles");
  assert.equal(r.status, 200); assert.equal(r.json.data.length, 6);
  assert.equal((await get("/health")).json.database, "connected");
});

t("uploads: valid PDF, DOCX and TXT are analyzed and saved", async () => {
  for (const [file, name] of [["good.pdf", "cv.pdf"], ["good.docx", "cv.docx"]]) {
    mockMode = "ok";
    const r = await post(F(file), name);
    assert.equal(r.status, 201, `${file}: ${JSON.stringify(r.json)}`);
    const d = r.json.data;
    assert.ok(d.matchScore > 30 && d.matchScore <= 100);
    assert.ok(d.detectedSkills.includes("node.js") && d.detectedSkills.includes("mongodb"));
    assert.ok(d.education.some((e) => /VIT Bhopal/.test(e)), "education extracted");
    assert.ok(d.experience.some((e) => /Intern/.test(e)), "experience extracted");
    assert.equal(d.sections.education, true);
    assert.equal(d.jobMatch.provided, false);
    assert.equal(d.resumeText, undefined, "full resume text must not be stored");
    assert.equal(d.filename, undefined);
  }
  const txt = await post(Buffer.from("Skills\nPython, SQL, Docker\nExperience\nBuilt things with Python and Docker for clients every day."), "r.txt");
  assert.equal(txt.status, 201);
});

t("job description matching returns matched/missing skills and a transparent score", async () => {
  mockMode = "ok";
  const r = await post(F("good.pdf"), "cv.pdf", { role: "backend", jobDescription: jd });
  assert.equal(r.status, 201);
  const jm = r.json.data.jobMatch;
  assert.equal(jm.provided, true);
  assert.equal(jm.score, Math.round((jm.matchedSkills.length / jm.requiredCount) * 100));
  assert.ok(jm.matchedSkills.includes("node.js") && jm.matchedSkills.includes("redis"));
  assert.ok(jm.missingSkills.includes("kubernetes") && jm.missingSkills.includes("kafka"));
});

t("AI feedback: success is validated, fabricated bullets dropped, contact info not sent, key sent as header only", async () => {
  mockMode = "ok";
  const resume = F("good.docx"); // has an email address in its text
  const r = await post(resume, "cv.docx");
  const ai = r.json.data.aiFeedback;
  assert.equal(ai.status, "ok");
  assert.equal(ai.bulletImprovements.length, 1);
  assert.equal(lastLlmRequest.headers["x-api-key"], "test-key-not-real");
  const sent = JSON.stringify(lastLlmRequest.body);
  assert.ok(!sent.includes("chitrangi@example.com"), "email must be redacted before sending");
  assert.ok(sent.includes("Node.js"));
  assert.ok(!JSON.stringify(r.json).includes("test-key-not-real"), "API key must never reach the client");
});

for (const [mode, code, label] of [["500", "provider_error", "provider 5xx"], ["429", "rate_limited", "rate limit"], ["401", "auth", "bad key"],
  ["badjson", "invalid_response", "non-JSON reply"], ["wrongshape", "invalid_response", "wrong JSON shape"], ["hang", "timeout", "timeout"]]) {
  t(`LLM failure (${label}): analysis still succeeds, aiFeedback.status = unavailable/${code}`, async () => {
    mockMode = mode;
    const r = await post(F("good.pdf"), "cv.pdf");
    assert.equal(r.status, 201);
    assert.equal(r.json.data.aiFeedback.status, "unavailable");
    assert.equal(r.json.data.aiFeedback.code, undefined); // code is not persisted, reason text is
    assert.ok(r.json.data.aiFeedback.reason.length > 10);
    assert.ok(r.json.data.matchScore > 0, "rule-based analysis is unaffected");
    assert.ok(!/test-key-not-real|boom|node_modules|\.js:\d+/i.test(JSON.stringify(r.json)));
  });
}

t("LLM failure (network down) and missing API key are handled", async () => {
  const saved = config.llm.apiUrl;
  config.llm.apiUrl = "http://127.0.0.1:1/v1/messages"; // nothing listening
  let r = await post(F("good.pdf"), "cv.pdf");
  assert.equal(r.status, 201); assert.match(r.json.data.aiFeedback.reason, /could not be reached/);
  config.llm.apiUrl = saved;
  const key = config.llm.apiKey; config.llm.apiKey = "";
  r = await post(F("good.pdf"), "cv.pdf");
  assert.equal(r.status, 201); assert.match(r.json.data.aiFeedback.reason, /no API key/);
  config.llm.apiKey = key;
});

const bad = [
  ["malware.exe renamed type", () => post(F("malware.exe"), "cv.exe"), 415, /Unsupported file type/],
  ["exe disguised as .pdf", () => post(F("malware.exe"), "cv.pdf"), 415, /not a valid PDF/],
  ["text disguised as .pdf", () => post(F("fake.pdf"), "cv.pdf"), 415, /not a valid PDF/],
  ["non-zip disguised as .docx", () => post(F("fake.docx"), "cv.docx"), 415, /not a valid DOCX/],
  ["legacy .doc", () => post(F("good.docx"), "cv.doc"), 415, /Unsupported file type/],
  ["empty file", () => post(F("empty.pdf"), "cv.pdf"), 400, /empty/],
  ["corrupted PDF", () => post(F("corrupt.pdf"), "cv.pdf"), 422, /could not be read/],
  ["PDF with no text (scanned/blank)", () => post(F("blank.pdf"), "cv.pdf"), 422, /./],
  ["near-empty DOCX", () => post(F("tiny.docx"), "cv.docx"), 422, /Not enough readable text/],
  ["file over 5 MB", () => post(Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.alloc(6 * 1024 * 1024, 65)]), "big.pdf"), 413, /too large/],
  ["no file", () => post(null, null), 400, /No file/],
  ["missing role", () => post(F("good.pdf"), "cv.pdf", {}), 400, /role/],
  ["unknown role", () => post(F("good.pdf"), "cv.pdf", { role: "wizard" }), 400, /role/],
  ["prototype-key role", () => post(F("good.pdf"), "cv.pdf", { role: "constructor" }), 400, /role/],
  ["job description too short", () => post(F("good.pdf"), "cv.pdf", { role: "backend", jobDescription: "need dev" }), 400, /between 30 and 10000/],
  ["job description too long", () => post(F("good.pdf"), "cv.pdf", { role: "backend", jobDescription: "x".repeat(10001) }), 400, /between 30 and 10000/],
];
for (const [name, fn, status, msg] of bad) {
  t(`invalid input: ${name} -> ${status}`, async () => {
    const r = await fn();
    assert.equal(r.status, status, JSON.stringify(r.json));
    assert.equal(r.json.success, false);
    assert.match(r.json.message, msg);
    assert.ok(!/jszip|PDFDocument|stack|ENOENT|Cast to/i.test(r.json.message), "no library internals leaked");
  });
}

t("history, fetch by id and delete", async () => {
  mockMode = "ok";
  await mongoose.connection.dropDatabase();
  const a = await post(F("good.pdf"), "a.pdf", { role: "backend", jobDescription: jd });
  await post(F("good.docx"), "b.docx");
  const h = await get("/api/resume/history");
  assert.equal(h.json.data.length, 2);
  assert.equal(h.json.data[0].originalName, "b.docx"); // newest first
  assert.equal(h.json.data[1].jobMatch.provided, true);
  const id = a.json.data._id;
  assert.equal((await get(`/api/resume/${id}`)).json.data.originalName, "a.pdf");
  assert.equal((await get(`/api/resume/${id}`, { method: "DELETE" })).status, 200);
  assert.equal((await get(`/api/resume/${id}`)).status, 404);
  assert.equal((await get(`/api/resume/${id}`, { method: "DELETE" })).status, 404);
  assert.equal((await get("/api/resume/history")).json.data.length, 1);
});

t("bad ids return 400, unknown routes 404, bad JSON 400", async () => {
  assert.equal((await get("/api/resume/not-an-id")).status, 400);
  assert.equal((await get("/api/resume/not-an-id", { method: "DELETE" })).status, 400);
  assert.equal((await get("/api/resume/64b7f0f0f0f0f0f0f0f0f0f0")).status, 404);
  assert.equal((await get("/api/nope")).status, 404);
  const r = await fetch(`${base}/api/roles`, { method: "POST", headers: { "content-type": "application/json" }, body: "{bad" });
  assert.equal(r.status, 400);
});

// Regression: small uploads are views into Node's shared Buffer pool; pdf-parse used to misread them
// ("bad XRef entry") depending on the pool offset. Upload the small PDF many times with varying allocations.
t("regression: small PDF parses reliably regardless of buffer pool offset", async () => {
  for (let i = 0; i < 25; i++) {
    Buffer.allocUnsafe(1 + ((i * 37) % 900)); // shift the pool offset
    const r = await post(F("good.pdf"), "cv.pdf");
    assert.equal(r.status, 201, `upload ${i}: ${JSON.stringify(r.json)}`);
  }
});

t("database down -> 503 with a clear message (not a 10s hang)", async () => {
  await mongoose.disconnect();
  const started = Date.now();
  const r = await post(F("good.pdf"), "cv.pdf");
  assert.equal(r.status, 503); assert.match(r.json.message, /Database is not available/);
  assert.ok(Date.now() - started < 2000);
  assert.equal((await get("/api/resume/history")).status, 503);
  assert.equal((await get("/health")).json.database, "disconnected");
  assert.equal((await get("/api/roles")).status, 200, "non-DB routes keep working");
});

