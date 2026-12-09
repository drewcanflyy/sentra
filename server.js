// Sentra prototype server: serves the web app and asks an AI (Groq or Claude) for Shield reply suggestions.
// Without credentials the app still works: the browser falls back to scripted replies.
import http from "node:http";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";
import { createLookup, LookupError } from "./lookup.js";
import { createScraper, ScrapeError } from "./scraper.js";
import { buildAdaptivePrompt, buildPrompt, checkReply, planTurn } from "./shield-plan.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(here, "public");
const PORT = Number(process.env.PORT) || 3001;
const MODEL = "claude-opus-5-5";
const MAX_BODY_BYTES = 100_000;

// Claude is used when an Anthropic key is set; otherwise Groq when GROQ_API_KEY is set; otherwise offline.
// SHIELD_AI=groq or SHIELD_AI=claude in .env forces one of them when both keys are set.
const GROQ_KEY = process.env.GROQ_API_KEY?.trim() || "";
const GROQ_MODEL = process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-120b";
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const hasAnthropic = Boolean(process.env.ANTHROPIC_API_KEY?.trim() || process.env.ANTHROPIC_AUTH_TOKEN?.trim());
const WANTED = (process.env.SHIELD_AI || "").trim().toLowerCase();
// SHIELD_AI=bridge: no API key. Each Shield request is written to bridge/inbox as a JSON file;
// Claude, running in a Claude Code window on this computer, writes the reply to bridge/outbox.
const BRIDGE_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "bridge");
const BRIDGE_WAIT_MS = Number(process.env.BRIDGE_WAIT_MS) || 60_000;
const PROVIDER =
  WANTED === "bridge" ? "Claude"
  : WANTED === "groq" && GROQ_KEY ? "Groq"
  : hasAnthropic ? "Claude"
  : GROQ_KEY ? "Groq"
  : null;
const USE_BRIDGE = WANTED === "bridge";
const client = PROVIDER === "Claude" && !USE_BRIDGE ? new Anthropic() : null;
const ACTIVE_MODEL = USE_BRIDGE ? "Claude Code bridge" : PROVIDER === "Groq" ? GROQ_MODEL : PROVIDER === "Claude" ? MODEL : null;

const CONTENT_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".wasm": "application/wasm",
  ".gz": "application/gzip",
};

function sendJson(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error("Request body too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function isValidConversation(conversation) {
  return (
    Array.isArray(conversation) &&
    conversation.length > 0 &&
    conversation.length <= 200 &&
    conversation.every(
      (m) => m && (m.from === "them" || m.from === "us") && typeof m.text === "string" && m.text.length <= 4000,
    )
  );
}

class ProviderError extends Error {}

// Groq speaks the OpenAI chat-completions format, so a plain fetch is enough.
// Ask the AI to word this turn's plan. If it fails three times, the plan's own words are used.
async function suggestReplyGroq(conversation, avoid, language) {
  const prompt = buildPrompt(conversation, avoid, language);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const { text, finish } = await callGroq(prompt);
    const reply = finish === "length" ? null : checkReply(text, prompt.plan);
    if (reply) return { reply, source: "ai" };
  }
  return { reply: prompt.plan.fallback, source: "plan" };
}

// Groq's free plan allows about 8,000 tokens a minute and counts max_tokens against it,
// so keep max_tokens small (a reply with low reasoning uses well under 700).
function groqRequest(prompt) {
  return fetch(GROQ_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${GROQ_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: GROQ_MODEL,
      temperature: 0.8,
      max_tokens: 700,
      ...(/gpt-oss/.test(GROQ_MODEL) ? { reasoning_effort: "low" } : {}),
      messages: [
        { role: "system", content: prompt.system },
        { role: "user", content: prompt.user },
      ],
    }),
    signal: AbortSignal.timeout(35_000),
  });
}

// "1.5s", "922ms", "1m2s" from Groq's headers, in milliseconds.
function parseWait(value) {
  if (!value) return null;
  const m = /^(?:(\d+)m)?(?:([\d.]+)s)?(?:([\d.]+)ms)?$/.exec(value.trim());
  if (!m) return Number(value) * 1000 || null;
  return (Number(m[1] || 0) * 60 + Number(m[2] || 0)) * 1000 + Number(m[3] || 0);
}

async function callGroq(prompt) {
  let response;
  try {
    response = await groqRequest(prompt);
    if (response.status === 429) {
      // Wait for the token budget to refill once, if it is a short wait.
      const wait = parseWait(response.headers.get("retry-after")) ?? parseWait(response.headers.get("x-ratelimit-reset-tokens"));
      if (wait !== null && wait <= 8000) {
        await new Promise((resolve) => setTimeout(resolve, wait + 250));
        response = await groqRequest(prompt);
      }
    }
  } catch (error) {
    throw new ProviderError(`Shield: could not reach Groq (${error.name === "TimeoutError" ? "timed out" : error.message}).`);
  }
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    if (response.status === 401) throw new ProviderError("Shield: Groq rejected the key. Check GROQ_API_KEY in .env.");
    if (response.status === 429) throw new ProviderError("Shield: Groq rate limit reached (free plan: about 8,000 tokens a minute). Try again in a moment.");
    if (/model/i.test(detail) && (response.status === 404 || response.status === 400)) {
      throw new ProviderError(`Shield: Groq does not offer the model "${GROQ_MODEL}". Set GROQ_MODEL in .env to a model listed on console.groq.com.`);
    }
    throw new ProviderError(`Shield: Groq error ${response.status}: ${detail.slice(0, 300)}`);
  }
  const data = await response.json();
  const choice = data.choices?.[0];
  return { text: choice?.message?.content || "", finish: choice?.finish_reason };
}

// Bridge: hand the prompt to the Claude Code window through files, wait for its answer.
async function suggestReplyBridge(conversation, avoid, language) {
  const prompt = buildAdaptivePrompt(conversation, avoid, language);
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const inbox = path.join(BRIDGE_DIR, "inbox");
  const outbox = path.join(BRIDGE_DIR, "outbox");
  await mkdir(inbox, { recursive: true });
  await mkdir(outbox, { recursive: true });
  const request = { id, system: prompt.system, user: prompt.user, stage: prompt.plan.stage, language: prompt.plan.language, fallback: prompt.plan.fallback };
  await writeFile(path.join(inbox, `${id}.tmp`), JSON.stringify(request, null, 2), "utf8");
  await rename(path.join(inbox, `${id}.tmp`), path.join(inbox, `${id}.json`));
  const answerFile = path.join(outbox, `${id}.txt`);
  const deadline = Date.now() + BRIDGE_WAIT_MS;
  try {
    while (Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      const text = await readFile(answerFile, "utf8").catch(() => null);
      if (text !== null && text.trim()) {
        const reply = checkReply(text, prompt.plan);
        return reply ? { reply, source: "ai" } : { reply: prompt.plan.fallback, source: "plan" };
      }
    }
    console.warn(`Shield bridge: no answer within ${BRIDGE_WAIT_MS / 1000}s, using the plan's reply.`);
    return { reply: prompt.plan.fallback, source: "plan" };
  } finally {
    await rm(path.join(inbox, `${id}.json`), { force: true });
    await rm(answerFile, { force: true });
  }
}

async function suggestReply(conversation, avoid, language) {
  if (USE_BRIDGE) return suggestReplyBridge(conversation, avoid, language);
  if (PROVIDER === "Groq") return suggestReplyGroq(conversation, avoid, language);
  const prompt = buildPrompt(conversation, avoid, language);

  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 4000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low" },
    system: prompt.system,
    messages: [
      {
        role: "user",
        content: prompt.user,
      },
    ],
  });

  if (response.stop_reason === "refusal") {
    console.warn("Shield: the model declined this request; the app will use a scripted reply.");
    return { reply: prompt.plan.fallback, source: "plan" };
  }
  const text = response.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("");
  const reply = checkReply(text, prompt.plan);
  return reply ? { reply, source: "ai" } : { reply: prompt.plan.fallback, source: "plan" };
}

async function handleFa5(req, res) {
  let body;
  try {
    body = await readJsonBody(req);
  } catch (error) {
    sendJson(res, 400, { error: error.message });
    return;
  }
  if (!isValidConversation(body.conversation)) {
    sendJson(res, 400, { error: "conversation must be a non-empty list of {from, text}" });
    return;
  }
  let planForError = null;
  try {
    const avoid = Array.isArray(body.avoid)
      ? body.avoid.filter((a) => typeof a === "string" && a.trim()).slice(-5).map((a) => a.slice(0, 400))
      : [];
    const language = typeof body.language === "string" ? body.language : "auto";
    if (!PROVIDER) {
      sendJson(res, 200, { reply: planTurn(body.conversation, avoid, language).fallback, source: "plan" });
      return;
    }
    planForError = planTurn(body.conversation, avoid, language);
    const result = await suggestReply(body.conversation, avoid, language);
    sendJson(res, 200, { ...result, provider: PROVIDER });
  } catch (error) {
    if (error instanceof ProviderError) {
      console.error(error.message);
    } else if (error instanceof Anthropic.AuthenticationError) {
      console.error("Shield: the API key was rejected. Check ANTHROPIC_API_KEY in .env.");
    } else if (error instanceof Anthropic.RateLimitError) {
      console.error("Shield: rate limited by the API.");
    } else if (error instanceof Anthropic.APIError) {
      console.error(`Shield: API error ${error.status}: ${error.message}`);
    } else {
      console.error("Shield: could not reach the API:", error.message);
    }
    sendJson(res, 200, { reply: planForError?.fallback || null, source: planForError ? "plan" : "offline", reason: "AI unavailable" });
  }
}

// Detect: official profile data (X, Instagram Business/Creator, TikTok Research), only with keys in .env.
const profiles = createLookup();
const scraper = createScraper();

async function handleScrape(req, res) {
  let body;
  try {
    body = await readJsonBody(req);
  } catch (error) {
    sendJson(res, 400, { error: error.message });
    return;
  }
  try {
    const result = await scraper.scrape({
      url: body.url,
      platform: body.platform,
      handle: body.handle,
    });
    sendJson(res, 200, { ok: true, ...result });
  } catch (error) {
    if (!(error instanceof ScrapeError)) console.error("Detect scrape:", error.message);
    sendJson(res, 200, {
      ok: false,
      code: error instanceof ScrapeError ? error.code : "unavailable",
      reason: error instanceof ScrapeError ? error.message : "Could not scrape this link.",
    });
  }
}

async function handleLookup(req, res) {
  let body;
  try {
    body = await readJsonBody(req);
  } catch (error) {
    sendJson(res, 400, { error: error.message });
    return;
  }
  try {
    const found = await profiles.lookup(String(body.platform || ""), String(body.handle || ""));
    sendJson(res, 200, { ok: true, platform: body.platform, found });
  } catch (error) {
    if (!(error instanceof LookupError)) console.error("Detect lookup:", error.message);
    else if (!["not_configured", "not_supported", "bad_handle"].includes(error.code)) console.error(`Detect lookup: ${error.message}`);
    sendJson(res, 200, {
      ok: false,
      code: error instanceof LookupError ? error.code : "unavailable",
      reason: error instanceof LookupError ? error.message : "The lookup failed.",
    });
  }
}

async function serveStatic(req, res) {
  const urlPath = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  const relative = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  const filePath = path.resolve(PUBLIC_DIR, relative);
  if (!filePath.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(403).end("Forbidden");
    return;
  }
  try {
    const data = await readFile(filePath);
    const type = CONTENT_TYPES[path.extname(filePath).toLowerCase()] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" });
    res.end(data);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Not found");
  }
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "GET" && req.url === "/api/status") {
      sendJson(res, 200, { ai: Boolean(PROVIDER), provider: PROVIDER, model: ACTIVE_MODEL, lookup: profiles.connected });
    } else if (req.method === "POST" && req.url === "/api/fa5") {
      await handleFa5(req, res);
    } else if (req.method === "POST" && req.url === "/api/lookup") {
      await handleLookup(req, res);
    } else if (req.method === "POST" && req.url === "/api/scrape") {
      await handleScrape(req, res);
    } else if (req.method === "GET") {
      await serveStatic(req, res);
    } else {
      res.writeHead(405).end("Method not allowed");
    }
  } catch (error) {
    console.error("Unexpected error:", error);
    if (!res.headersSent) sendJson(res, 500, { error: "Internal error" });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Sentra is running at http://localhost:${PORT}`);
  console.log(PROVIDER ? `Shield AI: on (${PROVIDER}, ${ACTIVE_MODEL})` : "Shield AI: off (no API key) - using scripted replies");
  const apis = Object.keys(profiles.connected).filter((p) => profiles.connected[p]);
  console.log(apis.length ? `Detect official data: ${apis.join(", ")}` : "Detect official data: none connected - using screenshots");
});
