// API de la maîtresse : POST /api/chat
// L'enfant pose une question libre (à l'oral) → Claude répond en phrases simples.
// La clé d'API reste côté serveur (fichier .env), jamais dans le navigateur.
import Anthropic from "@anthropic-ai/sdk";
import { buildSystemPrompt } from "./prompt.js";

const MODEL = "claude-opus-5-5";
const MAX_MESSAGE = 400;
const MAX_HISTORY = 12;
const FALLBACK_REPLY = "Hmm, je n'ai pas bien compris. Tu peux me le redire autrement ?";

let client = null;
const getClient = () => (client ??= new Anthropic());

function readJson(req, limit = 20_000) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > limit) reject(new Error("too-large"));
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(body || "{}"));
      } catch {
        reject(new Error("bad-json"));
      }
    });
    req.on("error", reject);
  });
}

function send(res, status, data) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(data));
}

/** Garde un historique propre : rôles alternés, textes courts, commence par l'enfant. */
function cleanHistory(history) {
  if (!Array.isArray(history)) return [];
  const messages = history
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .slice(-MAX_HISTORY)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 600) }));
  while (messages.length && messages[0].role !== "user") messages.shift();
  return messages;
}

async function chat({ message, history, context }) {
  const response = await getClient().beta.messages.create({
    model: MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low" }, // conversation courte : réponse rapide
    system: buildSystemPrompt(context),
    messages: [...cleanHistory(history), { role: "user", content: message }],
  });
  if (response.stop_reason === "refusal") return FALLBACK_REPLY;
  const text = response.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join(" ")
    .trim();
  return text || FALLBACK_REPLY;
}

/** Middleware compatible Vite / Node http. Monté sur /api. */
export async function handleApi(req, res, next) {
  const path = (req.url || "").split("?")[0];
  if (path !== "/chat") return next ? next() : send(res, 404, { error: "not-found" });
  if (req.method !== "POST") return send(res, 405, { error: "method" });

  let body;
  try {
    body = await readJson(req);
  } catch {
    return send(res, 400, { error: "bad-request" });
  }
  const message = typeof body.message === "string" ? body.message.trim().slice(0, MAX_MESSAGE) : "";
  if (!message) return send(res, 400, { error: "empty" });

  try {
    const reply = await chat({ message, history: body.history, context: body.context || {} });
    send(res, 200, { reply });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
      return send(res, 503, { error: "not-configured" });
    }
    if (error instanceof Anthropic.RateLimitError) return send(res, 429, { error: "busy" });
    if (error instanceof Anthropic.APIError) {
      console.error(`[lumo] Erreur API ${error.status}:`, error.message);
      return send(res, 502, { error: "api" });
    }
    // Pas d'identifiants trouvés, ou réseau indisponible.
    console.warn("[lumo] IA indisponible :", error.message);
    send(res, 503, { error: "not-configured" });
  }
}
