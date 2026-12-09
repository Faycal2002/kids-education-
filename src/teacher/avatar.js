// Lumi, la maîtresse en dessin animé : grands yeux expressifs, clignements naturels,
// lèvres qui suivent les mots, cheveux et tête qui bougent, gestes.
// Interface : setMood, talk, word, look, gesture.

const SVG = `
<svg class="teacher-svg" viewBox="0 0 320 400" aria-hidden="true">
  <defs>
    <radialGradient id="t-face" cx="50%" cy="42%" r="62%">
      <stop offset="0" stop-color="#ffd9bf" /><stop offset=".7" stop-color="#f6c3a0" /><stop offset="1" stop-color="#eaa985" />
    </radialGradient>
    <linearGradient id="t-skin" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f8c9a8" /><stop offset="1" stop-color="#eab08c" />
    </linearGradient>
    <linearGradient id="t-hair" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#6b3f2a" /><stop offset="1" stop-color="#4a2a1c" />
    </linearGradient>
    <linearGradient id="t-cardigan" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ff9e7a" /><stop offset="1" stop-color="#f27c5c" />
    </linearGradient>
    <radialGradient id="t-iris" cx="45%" cy="40%" r="60%">
      <stop offset="0" stop-color="#a8703f" /><stop offset=".65" stop-color="#6e4120" /><stop offset="1" stop-color="#3f230f" />
    </radialGradient>
    <clipPath id="t-eye-l"><ellipse cx="128" cy="176" rx="17" ry="20" /></clipPath>
    <clipPath id="t-eye-r"><ellipse cx="192" cy="176" rx="17" ry="20" /></clipPath>
  </defs>

  <g class="t-body">
    <!-- Cheveux (arrière), ils se balancent -->
    <path class="t-hair-back" d="M78 170 C 66 92, 120 46, 162 46 C 206 46, 258 92, 244 170 C 252 214, 262 246, 250 280 C 240 300, 220 302, 214 286 L 108 286 C 100 302, 80 300, 70 280 C 58 246, 70 214, 78 170 Z" fill="url(#t-hair)" />

    <!-- Corps -->
    <path d="M144 248 L144 290 Q160 300 176 290 L176 248 Z" fill="#e8a986" />
    <path d="M50 400 C 54 328, 96 292, 160 292 C 224 292, 266 328, 270 400 Z" fill="url(#t-cardigan)" />
    <path d="M128 294 Q160 316 192 294 L196 400 L124 400 Z" fill="#fffaf2" />
    <path d="M128 294 L112 330 L134 336 L124 400" fill="none" stroke="#e5694c" stroke-width="3" stroke-linejoin="round" />
    <path d="M192 294 L208 330 L186 336 L196 400" fill="none" stroke="#e5694c" stroke-width="3" stroke-linejoin="round" />
    <circle cx="160" cy="352" r="4" fill="#ffcf5c" /><circle cx="160" cy="376" r="4" fill="#ffcf5c" />
    <g transform="translate(222 338)"><circle r="9" fill="#e84b5a" /><path d="M0 -9 Q4 -16 9 -14" stroke="#5aa864" stroke-width="3" fill="none" stroke-linecap="round" /><circle cx="-3" cy="-3" r="2.5" fill="#fff" opacity=".6" /></g>

    <!-- Bras -->
    <g class="t-arm t-arm-left" transform="translate(80 330)">
      <g class="t-arm-rot">
        <rect x="-16" y="-8" width="32" height="92" rx="16" fill="#f58a68" />
        <rect x="-17" y="70" width="34" height="12" rx="6" fill="#e5694c" />
        <ellipse cx="0" cy="94" rx="15" ry="16" fill="url(#t-skin)" />
      </g>
    </g>
    <g class="t-arm t-arm-right" transform="translate(240 330)">
      <g class="t-arm-rot">
        <rect x="-16" y="-8" width="32" height="92" rx="16" fill="#f58a68" />
        <rect x="-17" y="70" width="34" height="12" rx="6" fill="#e5694c" />
        <ellipse cx="0" cy="94" rx="15" ry="16" fill="url(#t-skin)" />
        <rect class="t-finger" x="-4.5" y="102" width="9" height="22" rx="4.5" fill="url(#t-skin)" />
      </g>
    </g>

    <!-- Tête -->
    <g class="t-head">
      <ellipse cx="88" cy="182" rx="11" ry="16" fill="#eeb08d" />
      <ellipse cx="232" cy="182" rx="11" ry="16" fill="#eeb08d" />
      <circle cx="88" cy="202" r="5" fill="#ffcf5c" />
      <circle cx="232" cy="202" r="5" fill="#ffcf5c" />
      <path d="M86 170 C 82 100, 124 76, 160 76 C 196 76, 238 100, 234 170 C 236 222, 204 258, 160 258 C 116 258, 84 222, 86 170 Z" fill="url(#t-face)" />

      <!-- Joues roses -->
      <ellipse class="t-cheek" cx="112" cy="206" rx="15" ry="9" fill="#ff8f8f" opacity=".35" />
      <ellipse class="t-cheek" cx="208" cy="206" rx="15" ry="9" fill="#ff8f8f" opacity=".35" />

      <!-- Cheveux (devant) : frange + serre-tête -->
      <g class="t-fringe">
        <path d="M84 168 C 78 96, 124 62, 164 64 C 206 66, 244 100, 236 168 C 230 140, 218 120, 196 110 C 186 128, 160 138, 132 136 C 148 128, 156 118, 158 106 C 140 122, 110 134, 84 168 Z" fill="url(#t-hair)" />
        <path d="M110 96 C 132 76, 176 70, 210 92" stroke="#ffcf5c" stroke-width="9" fill="none" stroke-linecap="round" />
        <path d="M150 84 C 166 80, 184 82, 198 90" stroke="#8a5a3e" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7" />
      </g>

      <!-- Sourcils -->
      <g class="t-brows">
        <path class="t-brow-l" d="M110 142 Q127 132 144 140" stroke="#4a2a1c" stroke-width="5.5" fill="none" stroke-linecap="round" />
        <path class="t-brow-r" d="M176 140 Q193 132 210 142" stroke="#4a2a1c" stroke-width="5.5" fill="none" stroke-linecap="round" />
      </g>

      <!-- Yeux ouverts -->
      <g class="t-eyes-open">
        <g class="t-eye">
          <ellipse cx="128" cy="176" rx="17" ry="20" fill="#fff" />
          <g clip-path="url(#t-eye-l)"><g class="t-iris">
            <circle cx="128" cy="179" r="13" fill="url(#t-iris)" /><circle cx="128" cy="179" r="6.5" fill="#1d120b" />
            <circle cx="133" cy="173" r="4.2" fill="#fff" /><circle cx="123" cy="185" r="2" fill="#fff" opacity=".8" />
          </g></g>
          <path d="M110 172 Q128 150 146 170" stroke="#2b1a12" stroke-width="4.5" fill="none" stroke-linecap="round" />
          <path d="M111 170 L104 164 M114 164 L108 157" stroke="#2b1a12" stroke-width="3" stroke-linecap="round" />
        </g>
        <g class="t-eye">
          <ellipse cx="192" cy="176" rx="17" ry="20" fill="#fff" />
          <g clip-path="url(#t-eye-r)"><g class="t-iris">
            <circle cx="192" cy="179" r="13" fill="url(#t-iris)" /><circle cx="192" cy="179" r="6.5" fill="#1d120b" />
            <circle cx="197" cy="173" r="4.2" fill="#fff" /><circle cx="187" cy="185" r="2" fill="#fff" opacity=".8" />
          </g></g>
          <path d="M174 170 Q192 150 210 172" stroke="#2b1a12" stroke-width="4.5" fill="none" stroke-linecap="round" />
          <path d="M209 170 L216 164 M206 164 L212 157" stroke="#2b1a12" stroke-width="3" stroke-linecap="round" />
        </g>
      </g>
      <!-- Yeux rieurs (quand elle est très contente) -->
      <g class="t-eyes-happy" stroke="#2b1a12" stroke-width="5" fill="none" stroke-linecap="round">
        <path d="M112 182 Q128 164 144 182" /><path d="M176 182 Q192 164 208 182" />
      </g>

      <!-- Nez -->
      <path d="M156 196 Q160 204 166 200" stroke="#d98b68" stroke-width="3.5" fill="none" stroke-linecap="round" />

      <!-- Bouche : une forme par expression / son -->
      <g class="t-mouth" data-shape="smile">
        <g class="m m-smile"><path d="M138 220 Q160 240 182 220 Q160 230 138 220 Z" fill="#a8394a" /><path d="M136 219 Q160 242 184 219" stroke="#a8394a" stroke-width="4" fill="none" stroke-linecap="round" /></g>
        <g class="m m-grin"><path d="M134 216 Q160 254 186 216 Z" fill="#7d2235" /><path d="M138 217 Q160 223 182 217 L180 222 Q160 228 140 222 Z" fill="#fff" /><ellipse cx="160" cy="238" rx="11" ry="6" fill="#ff7d8a" /></g>
        <path class="m m-concern" d="M144 230 Q160 222 176 230" stroke="#a8394a" stroke-width="4.5" fill="none" stroke-linecap="round" />
        <path class="m m-think" d="M146 228 Q158 224 176 222" stroke="#a8394a" stroke-width="4.5" fill="none" stroke-linecap="round" />
        <g class="m m-a"><path d="M142 220 Q160 214 178 220 Q178 244 160 246 Q142 244 142 220 Z" fill="#7d2235" /><path d="M146 220 Q160 216 174 220 L172 224 Q160 221 148 224 Z" fill="#fff" /><ellipse cx="160" cy="239" rx="8" ry="4.5" fill="#ff7d8a" /></g>
        <g class="m m-o"><ellipse cx="160" cy="228" rx="9" ry="11" fill="#7d2235" /><ellipse cx="160" cy="234" rx="5" ry="3" fill="#ff7d8a" /></g>
        <g class="m m-e"><path d="M138 222 Q160 238 182 222 Q160 228 138 222 Z" fill="#7d2235" /><path d="M142 223 Q160 228 178 223 L177 226 Q160 230 143 226 Z" fill="#fff" /></g>
        <path class="m m-m" d="M144 226 Q160 232 176 226" stroke="#a8394a" stroke-width="4.5" fill="none" stroke-linecap="round" />
      </g>
    </g>
  </g>

  <!-- Petites ondes quand elle écoute -->
  <g class="t-listen-waves" fill="none" stroke="#7d68db" stroke-width="4" stroke-linecap="round">
    <path d="M60 162 Q50 180 60 198" /><path d="M46 152 Q32 180 46 208" />
  </g>
  <!-- Étincelles de joie -->
  <g class="t-sparkles" fill="#ffcf5c">
    <path d="M58 92 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4 z" />
    <path d="M262 74 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3 z" />
    <path d="M272 158 l2.5 6 6 2.5 -6 2.5 -2.5 6 -2.5 -6 -6 -2.5 6 -2.5 z" />
  </g>
</svg>`;

// Forme de bouche selon la voyelle principale du mot.
const SHAPE_FOR = (word) => {
  const w = word.toLowerCase();
  if (/(ou|o|ô|u|au|eau)/.test(w) && !/[aà]/.test(w)) return "o";
  if (/[aà]/.test(w)) return "a";
  if (/[iéèeêy]/.test(w)) return "e";
  return "m";
};
const TALK_SHAPES = ["a", "e", "o", "a", "e", "m"];
const rand = (a, b) => a + Math.random() * (b - a);

export class TeacherAvatar {
  constructor(host) {
    this.host = host;
    host.innerHTML = SVG;
    this.root = host;
    this.mouth = host.querySelector(".t-mouth");
    this.root.dataset.mood = "happy";
    this.rest = "smile";
    this.blinkLoop();
  }

  /** Clignements irréguliers, comme une vraie personne (parfois deux d'affilée). */
  blinkLoop() {
    const blink = () => {
      this.root.classList.add("is-blinking");
      setTimeout(() => this.root.classList.remove("is-blinking"), 140);
    };
    const next = () => {
      blink();
      if (Math.random() < 0.2) setTimeout(blink, 280);
      this.blinkTimer = setTimeout(next, rand(2200, 5500));
    };
    this.blinkTimer = setTimeout(next, rand(1200, 3000));
  }

  /** happy | celebrate | concerned | think | listen */
  setMood(mood) {
    this.root.dataset.mood = mood;
    this.rest = { happy: "smile", celebrate: "grin", concerned: "concern", think: "think", listen: "smile" }[mood] || "smile";
    if (!this.talking) this.mouth.dataset.shape = this.rest;
  }

  talk(on) {
    this.talking = on;
    this.root.classList.toggle("is-talking", on);
    clearInterval(this.flap);
    if (!on) {
      this.mouth.dataset.shape = this.rest;
      this.root.style.setProperty("--tilt", "0deg");
      return;
    }
    // Si la voix ne donne pas le rythme des mots, la bouche bouge quand même naturellement.
    let i = 0;
    this.flap = setInterval(() => {
      if (performance.now() - (this.lastWord || 0) < 400) return;
      i += 1;
      this.mouth.dataset.shape = i % 4 === 0 ? "m" : TALK_SHAPES[Math.floor(Math.random() * TALK_SHAPES.length)];
    }, 125);
  }

  /** Appelé à chaque mot prononcé : bouche sur la voyelle, petit mouvement de tête vivant. */
  word(word) {
    if (!this.talking) return;
    this.lastWord = performance.now();
    this.mouth.dataset.shape = SHAPE_FOR(word);
    clearTimeout(this.closeTimer);
    this.closeTimer = setTimeout(() => this.talking && (this.mouth.dataset.shape = "e"), 170);
    if (Math.random() < 0.35) this.root.style.setProperty("--tilt", `${rand(-3.5, 3.5).toFixed(1)}deg`);
    if (word.includes("!")) {
      this.root.classList.add("is-excited");
      setTimeout(() => this.root.classList.remove("is-excited"), 500);
    }
  }

  /** Regarde vers un point (0..1) de l'image de la caméra. */
  look(x, y) {
    const gx = Math.max(-5, Math.min(5, (0.5 - x) * 14));
    const gy = Math.max(-4, Math.min(4, (y - 0.45) * 10));
    this.root.style.setProperty("--gx", `${gx}px`);
    this.root.style.setProperty("--gy", `${gy}px`);
  }

  /** point (montre le tableau) | wave (coucou) | clap | nod | none */
  gesture(name, duration = 1800) {
    clearTimeout(this.gestureTimer);
    this.root.dataset.gesture = name;
    if (name !== "none" && duration) {
      this.gestureTimer = setTimeout(() => (this.root.dataset.gesture = "none"), duration);
    }
  }
}
