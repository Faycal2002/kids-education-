// Espace parent : bilan de chaque séance, historique et réglages.
import { $, esc, emit } from "../core/dom.js";
import { store } from "../core/store.js";
import { analyze } from "./analyze.js";
import { timelineChart, bindTimeline, historyChart, bindHistory } from "./charts.js";
import { demoSession } from "./demo.js";

const minutes = (sec) => `${Math.max(1, Math.round(sec / 60))} min`;
const dateLong = (ts) => new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(ts);
const dateShort = (ts) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(ts);

const SETTINGS = [
  ["camera", "Caméra : suivre la concentration", "Analysée sur cet appareil, aucune image envoyée."],
  ["face", "Reconnaître le visage de l’enfant", "Une empreinte numérique reste dans ce navigateur."],
  ["mic", "Micro : l’enfant parle à la maîtresse", "Le navigateur transcrit la voix (service Google ou Microsoft)."],
  ["ai", "Questions libres répondues par l’IA", "Seul le texte de la question est envoyé à Claude (Anthropic), sans nom ni image."],
  ["voice", "La maîtresse parle à voix haute", ""],
];

export const report = {
  init(dialog) {
    this.dialog = dialog;
    dialog.innerHTML = `<div class="report" data-root></div>`;
    this.root = $("[data-root]", dialog);
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
  },

  open(sessionId) {
    this.render(sessionId);
    if (!this.dialog.open) this.dialog.showModal();
    this.root.scrollTop = 0;
  },

  render(sessionId, demo) {
    const sessions = demo ? [demo] : store.sessions();
    const child = store.child();
    if (!sessions.length) {
      this.root.innerHTML = `
        ${this.header(child, "")}
        <div class="report-empty">
          <div class="report-emoji-big">🌱</div>
          <h3>Pas encore de séance</h3>
          <p>Après une leçon avec Lumi, vous trouverez ici le bilan de ${esc(child.name)} : concentration, notions comprises, questions posées et conseils.</p>
          <div class="report-actions">
            <button class="ghost-button" type="button" data-demo>Voir un exemple de bilan</button>
            <button class="big-button" type="button" data-start>Lancer une leçon →</button>
          </div>
        </div>
        ${this.settings(child)}`;
      this.bind();
      $("[data-demo]", this.root).addEventListener("click", () => this.render(null, demoSession(child.name)));
      $("[data-start]", this.root).addEventListener("click", () => {
        this.dialog.close();
        emit("lumo:start-lesson", "fractions");
      });
      return;
    }

    const s = sessions.find((x) => x.id === sessionId) || sessions[sessions.length - 1];
    const a = analyze(s);
    const options = [...sessions].reverse().map((x) => `<option value="${x.id}" ${x.id === s.id ? "selected" : ""}>${dateShort(x.startedAt)} · ${esc(x.lessonTitle)}${x.completed ? "" : " (arrêtée)"}</option>`).join("");
    const picker = demo ? `<span class="demo-pill">EXEMPLE</span>` : `<label><span class="sr-only">Séance</span><select class="session-select" data-session>${options}</select></label>`;

    this.root.innerHTML = `
      ${this.header(child, picker)}
      <div class="report-hero">
        <div class="report-emoji-big" aria-hidden="true">${a.emoji}</div>
        <div>
          <p class="hero-meta">${esc(s.subject)} · ${esc(s.lessonTitle)} · ${dateLong(s.startedAt)} · ${minutes(s.durationSec)}${s.completed ? "" : " · arrêtée avant la fin"}</p>
          <p class="hero-text">${esc(a.headline)}</p>
        </div>
      </div>

      <div class="kpi-row">
        <div class="kpi"><span>Concentration</span><strong>${a.focus == null ? "—" : `${a.focus} %`}</strong><em>${s.camera ? "du temps à regarder l’écran" : "caméra non utilisée"}</em></div>
        <div class="kpi"><span>Bonnes réponses</span><strong>${a.correct}/${a.total}</strong><em>dont ${a.firstTry} du premier coup</em></div>
        <div class="kpi"><span>Durée</span><strong>${minutes(s.durationSec)}</strong><em>${s.breaks ? `${s.breaks} pause(s)` : "sans pause"}</em></div>
        <div class="kpi"><span>Échanges avec Lumi</span><strong>${s.voiceTurns || 0}</strong><em>${a.chats.length} question(s) posée(s)</em></div>
      </div>

      <section class="report-section">
        <h3>La concentration pendant la séance</h3>
        ${timelineChart(s)}
      </section>

      <div class="report-cols">
        <section class="report-section">
          <h3>Les notions travaillées</h3>
          ${a.concepts.length ? `<ul class="concept-list">${a.concepts.map((c) => `
            <li><div><strong>${esc(c.label)}</strong><span>${esc(c.detail)}</span></div><em class="pill pill-${c.status}"><b aria-hidden="true">${c.icon}</b> ${c.text}</em></li>`).join("")}</ul>` : `<p class="chart-empty">Aucune question faite.</p>`}
        </section>
        <section class="report-section">
          <h3>Ce que Lumi a remarqué</h3>
          <ul class="note-list">${a.notes.map((n) => `<li>${n}</li>`).join("")}</ul>
        </section>
      </div>

      ${a.chats.length ? `
      <section class="report-section">
        <h3>Les questions de ${esc(child.name)}</h3>
        <ul class="chat-list">${a.chats.map((c) => `<li><p class="chat-q">« ${esc(c.q)} »</p><p class="chat-a">Lumi : ${esc(c.a)}</p></li>`).join("")}</ul>
      </section>` : ""}

      <section class="report-section tips">
        <h3>💡 Nos conseils pour l’accompagner</h3>
        <ul>${a.tips.map((t) => `<li>${t}</li>`).join("")}</ul>
      </section>

      ${demo ? "" : `
      <section class="report-section">
        <h3>Les dernières séances</h3>
        ${historyChart(sessions, s.id)}
        <details class="data-table"><summary>Voir le tableau des séances</summary>
          <table><thead><tr><th>Date</th><th>Leçon</th><th>Durée</th><th>Concentration</th><th>Réponses</th></tr></thead>
          <tbody>${[...sessions].reverse().map((x) => `<tr><td>${dateShort(x.startedAt)}</td><td>${esc(x.lessonTitle)}</td><td>${minutes(x.durationSec)}</td><td>${x.camera && x.focusAvg != null ? `${x.focusAvg} %` : "—"}</td><td>${x.answers.filter((q) => q.correct).length}/${x.answers.length}</td></tr>`).join("")}</tbody></table>
        </details>
      </section>`}

      ${this.settings(child)}
      <p class="report-disclaimer">Ces repères sont estimés automatiquement (caméra, micro) et peuvent se tromper. Ce n’est pas un diagnostic.</p>`;

    this.bind();
    bindTimeline(this.root, s);
    bindHistory(this.root);
    $("[data-session]", this.root)?.addEventListener("change", (event) => this.render(event.target.value));
  },

  header(child, extra) {
    return `
      <header class="report-head">
        <div><p class="panel-kicker">ESPACE PARENT</p><h2 id="report-title">Le bilan de ${esc(child.name)}</h2></div>
        <div class="report-head-actions">${extra}<button class="dialog-close" type="button" data-close aria-label="Fermer">×</button></div>
      </header>`;
  },

  settings(child) {
    const settings = store.settings();
    const face = store.faceProfile();
    return `
      <section class="report-section settings">
        <h3>Réglages & vie privée</h3>
        <form class="settings-row" data-child-form>
          <label for="child-name">Prénom</label>
          <input id="child-name" value="${esc(child.name)}" maxlength="30" required />
          <select id="child-gender" aria-label="Fille ou garçon">
            <option value="f" ${child.gender !== "m" ? "selected" : ""}>une fille</option>
            <option value="m" ${child.gender === "m" ? "selected" : ""}>un garçon</option>
          </select>
          <button class="ghost-button" type="submit">Enregistrer</button>
        </form>
        ${SETTINGS.map(([key, label, help]) => `
          <label class="toggle-row">
            <span><strong>${label}</strong>${help ? `<small>${help}</small>` : ""}</span>
            <input type="checkbox" role="switch" data-setting="${key}" ${settings[key] ? "checked" : ""} />
          </label>`).join("")}
        <div class="settings-row">
          <span>Visage mémorisé : <strong>${face ? `oui (depuis le ${dateShort(new Date(face.date))})` : "non"}</strong></span>
          ${face ? `<button class="ghost-button" type="button" data-forget-face>Oublier le visage</button>` : ""}
        </div>
        <div class="settings-row">
          <span>Toutes les données restent dans ce navigateur.</span>
          <button class="danger-button" type="button" data-wipe>Tout effacer</button>
        </div>
      </section>`;
  },

  bind() {
    const root = this.root;
    const current = () => $("[data-session]", root)?.value;
    $("[data-close]", root).addEventListener("click", () => this.dialog.close());
    $("[data-child-form]", root).addEventListener("submit", (event) => {
      event.preventDefault();
      const name = $("#child-name", root).value.trim();
      if (!name) return;
      store.setChild({ name, gender: $("#child-gender", root).value });
      emit("lumo:child-changed");
      this.render(current());
    });
    root.querySelectorAll("[data-setting]").forEach((input) =>
      input.addEventListener("change", () => store.setSettings({ [input.dataset.setting]: input.checked })),
    );
    $("[data-forget-face]", root)?.addEventListener("click", () => {
      store.clearFaceProfile();
      this.render(current());
    });
    $("[data-wipe]", root).addEventListener("click", () => {
      if (!confirm("Effacer les séances, le visage mémorisé et les réglages ?")) return;
      store.clearAll();
      emit("lumo:child-changed");
      this.dialog.close();
      emit("lumo:onboarding");
    });
  },
};
