// Comprendre ce que dit l'enfant.
// 1. Sur l'appareil : réponses aux questions, « je n'ai pas compris », « répète », « oui »…
// 2. Pour les questions libres : l'IA (Claude) via notre serveur, si elle est activée.

export const normalize = (text) =>
  String(text)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/['’]/g, " ")
    .replace(/[^a-z0-9/ ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const INTENTS = [
  ["confused", /(pas compris|comprends pas|comprend pas|comprenais pas|explique|c est dur|trop dur|difficile|aide moi|j ai besoin d aide|je sais pas|sais pas|je ne sais pas)/],
  ["repeat", /(repete|repeter|recommence|redis|encore une fois|pas entendu|pas bien entendu|tu peux redire)/],
  ["pause", /(pause|je suis fatigue|fatiguee|j en ai marre)/],
  ["yes", /^(oui|ouais|ok|okay|d accord|daccord|vas y|on continue|continue|suivant|c est bon|j ai compris|compris|allez|go|bien sur|c est parti)\b/],
  ["no", /^(non|pas encore|attends|attend|pas maintenant)\b/],
];

/** Trouve quelle réponse l'enfant a dite (la correspondance la plus longue gagne). */
export function matchOption(phrases, options) {
  let best = { index: -1, length: 0 };
  for (const phrase of phrases) {
    const padded = ` ${phrase} `;
    options.forEach((option, index) => {
      for (const alias of [option.text, ...(option.spoken || [])]) {
        const a = normalize(alias);
        if (a && padded.includes(` ${a} `) && a.length > best.length) best = { index, length: a.length };
      }
    });
  }
  return best.index;
}

/**
 * heard = { text, alts }, options = réponses possibles en ce moment (ou null).
 * Renvoie { type: "answer" | "confused" | "repeat" | "pause" | "yes" | "no" | "free", data }.
 */
export function parseIntent(heard, options) {
  const phrases = [heard.text, ...(heard.alts || [])].map(normalize).filter(Boolean);
  if (!phrases.length) return { type: "silence" };
  const main = phrases[0];
  // « je ne sais pas » ou « je n'ai pas compris » avant tout, même si un mot ressemble à une réponse.
  if (INTENTS[0][1].test(main)) return { type: "confused" };
  if (options?.length) {
    const index = matchOption(phrases, options);
    if (index >= 0) return { type: "answer", data: index };
  }
  for (const [type, pattern] of INTENTS.slice(1)) if (pattern.test(main)) return { type };
  return { type: "free", text: heard.text };
}

// ---------- IA ----------
const history = [];
let aiDisabled = false;

export const brain = {
  get aiAvailable() {
    return !aiDisabled;
  },

  resetConversation() {
    history.length = 0;
  },

  /** Pose la question libre de l'enfant à la maîtresse IA. Renvoie le texte, ou null. */
  async ask(message, context) {
    if (aiDisabled) return null;
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, history, context }),
      });
      if (response.status === 503 || response.status === 404) {
        aiDisabled = true; // pas de clé configurée : on n'essaie plus pendant cette visite
        return null;
      }
      if (!response.ok) return null;
      const { reply } = await response.json();
      history.push({ role: "user", content: message }, { role: "assistant", content: reply });
      history.splice(0, Math.max(0, history.length - 12));
      return reply;
    } catch {
      return null;
    }
  },
};
