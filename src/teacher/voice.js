// La voix de la maîtresse (synthèse vocale du navigateur, en français).
// Pour sonner joyeuse et vivante, chaque phrase a sa propre mélodie :
// plus aiguë et enjouée sur « ! », montante sur « ? », posée et claire sinon.

const EMOJI = /[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu;
// Voix féminines adultes et chaleureuses (Edge : Vivienne / Denise, Chrome : Google français).
const RANKED = [/Vivienne/i, /Denise/i, /Google français/i, /Brigitte|Coralie|Jacqueline|Yvette|Celeste|Josephine/i, /Amélie|Audrey|Aurélie|Julie|Hortense|Marie|Céline/i];
const AVOID = /Eloise|Henri|Remy|Paul|Claude|Jerome|Alain|Maurice|Yves|Thomas/i;

// Mélodie de chaque phrase selon sa ponctuation.
const TONE = {
  "!": { pitch: 1.28, rate: 1.04 },
  "?": { pitch: 1.22, rate: 0.98 },
  ".": { pitch: 1.14, rate: 0.95 },
};
const sentences = (text) => text.match(/[^.!?…]+[.!?…]*\s*/g)?.map((x) => x.trim()).filter(Boolean) || [text];

export const voice = {
  enabled: true,
  supported: "speechSynthesis" in window,
  speaking: false,
  voice: null,
  finish: null,
  onWord: null,

  init() {
    if (!this.supported) return;
    const choose = () => {
      const french = speechSynthesis.getVoices().filter((v) => /^fr/i.test(v.lang) && !AVOID.test(v.name));
      const natural = (v) => /Natural|Online/i.test(v.name);
      for (const pattern of RANKED) {
        const found = french.find((v) => pattern.test(v.name) && natural(v)) || french.find((v) => pattern.test(v.name));
        if (found) return (this.voice = found);
      }
      this.voice = french.find((v) => /fr-FR/i.test(v.lang)) || french[0] || null;
    };
    choose();
    speechSynthesis.addEventListener?.("voiceschanged", choose);
  },

  /** Prononce le texte, phrase par phrase. La promesse se résout à la fin (ou si on l'interrompt). */
  speak(text) {
    this.cancel();
    const clean = text.replace(EMOJI, "").replace(/\s+/g, " ").trim();
    return new Promise((resolve) => {
      let timer;
      const end = () => {
        if (this.finish !== end) return;
        this.finish = null;
        this.speaking = false;
        clearTimeout(timer);
        resolve();
      };
      this.finish = end;
      if (!clean) return end();
      if (!this.enabled || !this.supported) {
        // Voix coupée : on laisse le temps de lire le sous-titre.
        timer = setTimeout(end, Math.min(6000, 900 + clean.length * 45));
        return;
      }
      this.speaking = true;
      timer = setTimeout(end, 3000 + clean.length * 110); // filet de sécurité
      const parts = sentences(clean);
      parts.forEach((part, i) => {
        const mark = part.includes("!") ? "!" : part.includes("?") ? "?" : ".";
        const utterance = new SpeechSynthesisUtterance(part);
        utterance.lang = "fr-FR";
        if (this.voice) utterance.voice = this.voice;
        utterance.rate = TONE[mark].rate;
        utterance.pitch = TONE[mark].pitch;
        utterance.onboundary = (event) => {
          if (event.name === "word") this.onWord?.(part.slice(event.charIndex, event.charIndex + (event.charLength || 6)));
        };
        if (i === parts.length - 1) {
          utterance.onend = end;
          utterance.onerror = end;
        }
        speechSynthesis.speak(utterance);
      });
    });
  },

  cancel() {
    if (this.supported) speechSynthesis.cancel();
    this.finish?.();
  },
};
