// Graphiques du bilan (SVG) : courbe de concentration et historique des séances.
import { $, esc } from "../core/dom.js";

const mmss = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, "0")}`;
const dateShort = (ts) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(ts);

const EVENT_LABELS = {
  distraction: "Regard ailleurs", absence: "Absent de l’écran", board: "Explication au tableau",
  help: "A demandé de l’aide", hesitation: "A hésité", perplexe: "Air perplexe",
  break: "Petite pause", "other-person": "Autre personne à l’écran",
};

// Géométrie partagée par le rendu et le survol.
const TL = { W: 680, H: 230, L: 38, R: 14, T: 14, B: 52 };

export function timelineChart(s) {
  const timeline = s.timeline || [];
  if (!s.camera || timeline.length < 2) {
    return `<p class="chart-empty">${s.camera ? "Séance trop courte pour tracer la courbe." : "Pas de courbe : la caméra n’était pas activée."}</p>`;
  }
  const { W, H, L, R, T, B } = TL;
  const end = Math.max(s.durationSec || 0, timeline[timeline.length - 1].t, 1);
  const x = (t) => L + (t / end) * (W - L - R);
  const y = (v) => T + (1 - v / 100) * (H - T - B);
  const line = timeline.map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join("");
  const area = `${line}L${x(timeline[timeline.length - 1].t).toFixed(1)},${y(0)}L${x(timeline[0].t).toFixed(1)},${y(0)}Z`;
  const lane = H - B + 18;
  const grid = [0, 50, 100].map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 8}" y="${y(v) + 4}" class="axis" text-anchor="end">${v}%</text>`).join("");
  const ticks = [];
  const step = Math.max(1, Math.ceil(end / 60 / 6));
  for (let m = 0; m * 60 <= end; m += step) ticks.push(`<text x="${x(m * 60)}" y="${H - 6}" class="axis" text-anchor="middle">${m} min</text>`);
  const markers = (s.events || []).map((e) => {
    if (e.type === "distraction" || e.type === "absence") return `<circle cx="${x(e.t)}" cy="${lane}" r="5.5" class="mk-warn"/>`;
    if (e.type === "board") return `<rect x="${x(e.t) - 5}" y="${lane - 5}" width="10" height="10" rx="2" class="mk-board"/>`;
    return "";
  }).join("");
  return `
    <div class="chart-wrap" data-chart="timeline">
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Concentration au fil de la séance, moyenne ${s.focusAvg} %">
        ${grid}
        <path d="${area}" class="area"/><path d="${line}" class="line"/>
        <text x="${L - 8}" y="${lane + 4}" class="axis" text-anchor="end">moments</text>
        ${markers}${ticks.join("")}
        <line class="cross" y1="${T}" y2="${H - B}" x1="-10" x2="-10"/>
        <circle class="cross-dot" r="5" cx="-10" cy="-10"/>
        <rect class="hit" x="${L}" y="${T}" width="${W - L - R}" height="${H - T - 20}"/>
      </svg>
      <div class="chart-tip" hidden></div>
    </div>
    <div class="chart-key">
      <span><i class="key-line"></i> Concentration (% du temps à regarder l’écran)</span>
      <span><i class="key-warn"></i> Moment de déconcentration</span>
      <span><i class="key-board"></i> Explication au tableau</span>
    </div>`;
}

export function bindTimeline(root, s) {
  const wrap = $('[data-chart="timeline"]', root);
  if (!wrap) return;
  const { W, H, L, R, T, B } = TL;
  const svg = $("svg", wrap);
  const tip = $(".chart-tip", wrap);
  const cross = $(".cross", svg);
  const dot = $(".cross-dot", svg);
  const timeline = s.timeline;
  const end = Math.max(s.durationSec || 0, timeline[timeline.length - 1].t, 1);
  const hit = $(".hit", svg);
  hit.addEventListener("pointermove", (event) => {
    const box = svg.getBoundingClientRect();
    const t = ((((event.clientX - box.left) / box.width) * W - L) / (W - L - R)) * end;
    const point = timeline.reduce((best, p) => (Math.abs(p.t - t) < Math.abs(best.t - t) ? p : best));
    const px = L + (point.t / end) * (W - L - R);
    const py = T + (1 - point.v / 100) * (H - T - B);
    cross.setAttribute("x1", px);
    cross.setAttribute("x2", px);
    dot.setAttribute("cx", px);
    dot.setAttribute("cy", py);
    const near = (s.events || []).filter((e) => EVENT_LABELS[e.type] && Math.abs(e.t - point.t) <= 3).map((e) => EVENT_LABELS[e.type]);
    tip.innerHTML = `<strong>${point.v} %</strong> concentré · ${mmss(point.t)}${near.length ? `<br>${[...new Set(near)].join(" · ")}` : ""}`;
    tip.hidden = false;
    tip.style.left = `${Math.min(box.width - 150, Math.max(0, (px / W) * box.width - 70))}px`;
    tip.style.top = `${(py / H) * box.height - 58}px`;
  });
  hit.addEventListener("pointerleave", () => {
    tip.hidden = true;
    cross.setAttribute("x1", -10);
    cross.setAttribute("x2", -10);
    dot.setAttribute("cx", -10);
  });
}

export function historyChart(sessions, selectedId) {
  const list = sessions.slice(-10);
  if (list.length < 2) return `<p class="chart-empty">L’historique apparaîtra après quelques séances.</p>`;
  const W = 680, H = 170, L = 38, R = 10, T = 12, B = 28;
  const slot = (W - L - R) / list.length;
  const bw = Math.min(34, slot - 8);
  const y = (v) => T + (1 - v / 100) * (H - T - B);
  const grid = [0, 50, 100].map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 8}" y="${y(v) + 4}" class="axis" text-anchor="end">${v}%</text>`).join("");
  const bars = list.map((s, i) => {
    const cx = L + slot * i + slot / 2;
    const label = `<text x="${cx}" y="${H - 8}" class="axis" text-anchor="middle">${dateShort(s.startedAt)}</text>`;
    const tip = `${dateShort(s.startedAt)} · ${s.lessonTitle} : ${s.camera && s.focusAvg != null ? `${s.focusAvg} % de concentration` : "sans caméra"}`;
    const hitRect = `<rect x="${cx - slot / 2}" y="${T}" width="${slot}" height="${H - T - B}" class="bar-hit"/>`;
    if (!s.camera || s.focusAvg == null) {
      return `<g class="bar-g" data-tip="${esc(tip)}">${hitRect}<text x="${cx}" y="${y(0) - 8}" class="axis" text-anchor="middle">—</text>${label}</g>`;
    }
    const top = y(s.focusAvg);
    const h = Math.max(3, y(0) - top);
    const r = Math.min(4, h / 2);
    const left = cx - bw / 2;
    const right = cx + bw / 2;
    const path = `M${left},${y(0)}V${top + r}Q${left},${top} ${left + r},${top}H${right - r}Q${right},${top} ${right},${top + r}V${y(0)}Z`;
    const selected = s.id === selectedId;
    return `<g class="bar-g" data-tip="${esc(tip)}">${hitRect}<path d="${path}" class="bar${selected ? " selected" : ""}"/>${selected ? `<text x="${cx}" y="${top - 6}" class="bar-value" text-anchor="middle">${s.focusAvg}%</text>` : ""}${label}</g>`;
  }).join("");
  return `
    <div class="chart-wrap" data-chart="history">
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Concentration moyenne des dernières séances">${grid}${bars}</svg>
      <div class="chart-tip" hidden></div>
    </div>`;
}

export function bindHistory(root) {
  const wrap = $('[data-chart="history"]', root);
  if (!wrap) return;
  const tip = $(".chart-tip", wrap);
  wrap.querySelectorAll(".bar-g").forEach((group) => {
    group.addEventListener("pointerenter", () => {
      const box = wrap.getBoundingClientRect();
      const r = group.getBoundingClientRect();
      tip.textContent = group.dataset.tip;
      tip.hidden = false;
      tip.style.left = `${Math.min(box.width - 210, Math.max(0, r.left - box.left + r.width / 2 - 100))}px`;
      tip.style.top = "-8px";
      group.classList.add("hover");
    });
    group.addEventListener("pointerleave", () => {
      tip.hidden = true;
      group.classList.remove("hover");
    });
  });
}
