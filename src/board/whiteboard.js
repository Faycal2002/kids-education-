// Tableau animé : la maîtresse y dessine, l'enfant peut écrire dessus.
// Coordonnées logiques 800 × 450, mises à l'échelle automatiquement.
// Les opérations sont décrites dans src/lessons/README.md.

const W = 800;
const H = 450;

const THEMES = {
  paper: {
    bg: "#fbfaff", main: "#342d5d", accent: "#7d68db", accent2: "#e8875a",
    fillAlpha: 0.75, glow: null, pens: ["#342d5d", "#7d68db", "#e8875a", "#4a9b79"],
  },
  chalk: {
    bg: "#2e4a40", main: "#f4f1e8", accent: "#ffd66b", accent2: "#ff9f8a",
    fillAlpha: 0.72, glow: "rgba(255,255,255,.35)", pens: ["#f4f1e8", "#ffd66b", "#ff9f8a", "#9fd8ff"],
  },
};

const clamp = (v) => Math.max(0, Math.min(1, v));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const keyOf = (op) => op.id || `${op.op}@${op.x ?? ""},${op.y ?? ""}`;
const FONT = (size) => `800 ${size}px Nunito, "DM Sans", sans-serif`;

function durationOf(op) {
  switch (op.op) {
    case "pie": return 1300;
    case "frac": return 900;
    case "arrow": return 400;
    case "circle": return 600;
    case "word": return 400 + op.parts.reduce((n, [t]) => n + t.length, 0) * 40;
    default: return 350 + Array.from(op.text || "").length * 28;
  }
}

export class Whiteboard {
  constructor(host, { theme = "paper", interactive = false } = {}) {
    this.host = host;
    this.theme = THEMES[theme];
    host.innerHTML = "";
    host.classList.add("wb", `wb-${theme}`);
    this.base = document.createElement("canvas");
    this.ink = document.createElement("canvas");
    this.ink.className = "wb-ink";
    host.append(this.base, this.ink);
    this.done = [];
    this.strokes = [];
    this.token = 0;
    this.pen = { color: this.theme.pens[0], eraser: false };
    this.k = 1;
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(host);
    this.resize();
    if (interactive) this.enableInk();
    else this.ink.style.pointerEvents = "none";
  }

  resize() {
    const width = this.host.clientWidth;
    if (!width) return;
    const dpr = window.devicePixelRatio || 1;
    this.k = (width / W) * dpr;
    for (const canvas of [this.base, this.ink]) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(((width * H) / W) * dpr);
    }
    this.redraw();
    this.redrawInk();
  }

  ctx(canvas) {
    const ctx = canvas.getContext("2d");
    ctx.setTransform(this.k, 0, 0, this.k, 0, 0);
    return ctx;
  }

  redraw(active, progress) {
    const ctx = this.ctx(this.base);
    ctx.fillStyle = this.theme.bg;
    ctx.fillRect(0, 0, W, H);
    for (const op of this.done) this.drawOp(ctx, op, 1);
    if (active) this.drawOp(ctx, active, progress);
  }

  /**
   * Joue une suite d'opérations.
   * handlers.say(text) pour { say }, handlers.ask(op) pour { ask } (petite question orale).
   */
  async play(ops, handlers) {
    const token = ++this.token;
    for (const op of ops) {
      if (token !== this.token) return false;
      if (op.say) await handlers.say(op.say);
      else if (op.ask) await handlers.ask(op);
      else if (op.op === "clear") {
        this.done = [];
        this.redraw();
      } else if (op.op === "wait") await sleep(op.ms);
      else await this.animate(op, token);
    }
    return token === this.token;
  }

  /** Dessine immédiatement, sans animation. */
  show(ops) {
    this.stop();
    this.done = [];
    for (const op of ops) {
      if (!op.op) continue;
      this.done = this.done.filter((d) => keyOf(d) !== keyOf(op));
      this.done.push(op);
    }
    this.redraw();
  }

  animate(op, token) {
    const key = keyOf(op);
    const replacing = this.done.some((d) => keyOf(d) === key);
    this.done = this.done.filter((d) => keyOf(d) !== key);
    // Quand on recolorie une pizza déjà tracée, on ne redessine pas le contour.
    const start = replacing && op.op === "pie" ? 0.45 : 0;
    const duration = durationOf(op) * (1 - start);
    return new Promise((resolve) => {
      const t0 = performance.now();
      const frame = (now) => {
        if (token !== this.token) return resolve();
        const p = Math.min(1, start + ((now - t0) / duration) * (1 - start));
        this.redraw(op, p);
        if (p < 1) requestAnimationFrame(frame);
        else {
          this.done.push(op);
          resolve();
        }
      };
      requestAnimationFrame(frame);
    });
  }

  stop() {
    this.token += 1;
  }

  reset() {
    this.stop();
    this.done = [];
    this.strokes = [];
    this.redraw();
    this.redrawInk();
  }

  destroy() {
    this.stop();
    this.observer.disconnect();
  }

  color(name) {
    return this.theme[name || "main"] || name;
  }

  drawOp(ctx, op, p) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (this.theme.glow) {
      ctx.shadowColor = this.theme.glow;
      ctx.shadowBlur = 3;
    }
    switch (op.op) {
      case "title": this.text(ctx, op.text, 400, op.y || 50, 36, this.color(op.color), "center", p); break;
      case "text": this.text(ctx, op.text, op.x, op.y, op.size || 26, this.color(op.color), op.align || "center", p); break;
      case "pie": this.pie(ctx, op, p); break;
      case "frac": this.frac(ctx, op, p); break;
      case "word": this.word(ctx, op, p); break;
      case "arrow": this.arrow(ctx, op, p); break;
      case "circle": this.circle(ctx, op, p); break;
    }
    ctx.restore();
  }

  text(ctx, text, x, y, size, color, align, p) {
    const chars = Array.from(String(text));
    ctx.font = FONT(size);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillText(chars.slice(0, Math.ceil(chars.length * p)).join(""), x, y);
  }

  pie(ctx, op, p) {
    const { x, y, r } = op;
    const parts = op.parts || 1;
    const shade = op.shade || 0;
    const outline = clamp(p / 0.45);
    const lines = clamp((p - 0.45) / 0.25);
    const fill = clamp((p - 0.7) / 0.3);
    const step = (Math.PI * 2) / parts;
    const top = -Math.PI / 2;

    ctx.fillStyle = this.color(op.color || "accent");
    ctx.globalAlpha = this.theme.fillAlpha;
    for (let i = 0; i < shade; i += 1) {
      const local = clamp(fill * shade - i);
      if (!local) continue;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.arc(x, y, r, top + i * step, top + i * step + step * local);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.strokeStyle = this.color("main");
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, r, top, top + Math.PI * 2 * outline);
    ctx.stroke();
    if (parts > 1 && lines > 0) {
      for (let i = 0; i < parts; i += 1) {
        const angle = top + i * step;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(angle) * r * lines, y + Math.sin(angle) * r * lines);
        ctx.stroke();
      }
    }
  }

  frac(ctx, op, p) {
    const size = op.size || 64;
    const color = this.color(op.color);
    if (op.n) this.text(ctx, op.n, op.x, op.y - size * 0.62, size, color, "center", clamp(p / 0.33));
    const bar = clamp((p - 0.33) / 0.33);
    if (bar > 0) {
      const half = size * 0.5;
      ctx.strokeStyle = color;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(op.x - half, op.y);
      ctx.lineTo(op.x - half + half * 2 * bar, op.y);
      ctx.stroke();
    }
    if (op.d) this.text(ctx, op.d, op.x, op.y + size * 0.66, size, color, "center", clamp((p - 0.66) / 0.34));
  }

  word(ctx, op, p) {
    ctx.font = FONT(op.size || 48);
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    const total = op.parts.reduce((n, [t]) => n + Array.from(t).length, 0);
    const width = op.parts.reduce((w, [t]) => w + ctx.measureText(t).width, 0);
    let visible = Math.ceil(total * p);
    let cursor = op.x - width / 2;
    for (const [part, color] of op.parts) {
      const chars = Array.from(part);
      ctx.fillStyle = this.color(color);
      ctx.fillText(chars.slice(0, Math.max(0, visible)).join(""), cursor, op.y);
      visible -= chars.length;
      cursor += ctx.measureText(part).width;
    }
  }

  arrow(ctx, op, p) {
    const x2 = op.x1 + (op.x2 - op.x1) * p;
    const y2 = op.y1 + (op.y2 - op.y1) * p;
    ctx.strokeStyle = this.color(op.color || "main");
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(op.x1, op.y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    if (p > 0.85) {
      const angle = Math.atan2(op.y2 - op.y1, op.x2 - op.x1);
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - 16 * Math.cos(angle - 0.5), y2 - 16 * Math.sin(angle - 0.5));
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - 16 * Math.cos(angle + 0.5), y2 - 16 * Math.sin(angle + 0.5));
      ctx.stroke();
    }
  }

  circle(ctx, op, p) {
    ctx.strokeStyle = this.color(op.color || "accent2");
    ctx.lineWidth = 4;
    ctx.beginPath();
    const start = -Math.PI * 0.6;
    ctx.ellipse(op.x, op.y, op.rx, op.ry, -0.08, start, start + Math.PI * 2.1 * p);
    ctx.stroke();
  }

  // ----- Écriture de l'enfant -----
  enableInk() {
    let stroke = null;
    const point = (event) => {
      const rect = this.ink.getBoundingClientRect();
      return [((event.clientX - rect.left) / rect.width) * W, ((event.clientY - rect.top) / rect.height) * H];
    };
    this.ink.addEventListener("pointerdown", (event) => {
      this.ink.setPointerCapture(event.pointerId);
      stroke = { ...this.pen, points: [point(event)] };
      this.strokes.push(stroke);
      this.drawStroke(stroke);
    });
    this.ink.addEventListener("pointermove", (event) => {
      if (!stroke) return;
      stroke.points.push(point(event));
      this.drawStroke(stroke, stroke.points.length - 2);
    });
    const end = () => {
      stroke = null;
    };
    this.ink.addEventListener("pointerup", end);
    this.ink.addEventListener("pointercancel", end);
  }

  setPen(color) {
    this.pen = { color, eraser: false };
  }

  setEraser() {
    this.pen = { color: "#000", eraser: true };
  }

  clearInk() {
    this.strokes = [];
    this.redrawInk();
  }

  redrawInk() {
    const ctx = this.ctx(this.ink);
    ctx.clearRect(0, 0, W, H);
    for (const stroke of this.strokes) this.drawStroke(stroke);
  }

  drawStroke(stroke, from = 0) {
    const ctx = this.ctx(this.ink);
    const pts = stroke.points;
    ctx.globalCompositeOperation = stroke.eraser ? "destination-out" : "source-over";
    ctx.strokeStyle = stroke.color;
    ctx.fillStyle = stroke.color;
    ctx.lineWidth = stroke.eraser ? 30 : 6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (pts.length === 1) {
      ctx.beginPath();
      ctx.arc(pts[0][0], pts[0][1], ctx.lineWidth / 2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    const start = Math.max(0, from);
    ctx.beginPath();
    ctx.moveTo(pts[start][0], pts[start][1]);
    for (let i = start + 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  }
}
