// L'oreille de la maîtresse : reconnaissance de la parole (Chrome / Edge).
// Attention : le navigateur envoie le son à son service de reconnaissance (Google ou Microsoft).

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

export const listener = {
  supported: Boolean(Recognition),
  denied: false,
  active: null,

  get available() {
    return this.supported && !this.denied;
  },

  /**
   * Écoute une phrase. Résout { text, alts } (text vide si rien entendu).
   * onInterim(text) est appelé pendant que l'enfant parle.
   */
  listen({ onInterim, timeout = 8000 } = {}) {
    if (!this.available) return Promise.resolve({ text: "", alts: [] });
    this.stop();
    return new Promise((resolve) => {
      const rec = new Recognition();
      rec.lang = "fr-FR";
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 3;
      let finalText = "";
      let interim = "";
      let alts = [];
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (this.active === rec) this.active = null;
        resolve({ text: (finalText || interim).trim(), alts });
      };
      rec.onresult = (event) => {
        interim = "";
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          if (result.isFinal) {
            finalText += result[0].transcript;
            alts = Array.from(result).slice(1).map((a) => a.transcript);
          } else {
            interim += result[0].transcript;
          }
        }
        onInterim?.(finalText || interim);
      };
      rec.onerror = (event) => {
        if (event.error === "not-allowed" || event.error === "service-not-allowed") this.denied = true;
      };
      rec.onend = finish;
      const timer = setTimeout(() => rec.stop(), timeout);
      this.active = rec;
      try {
        rec.start();
      } catch {
        finish();
      }
    });
  },

  stop() {
    try {
      this.active?.abort();
    } catch {
      /* déjà arrêté */
    }
    this.active = null;
  },
};
