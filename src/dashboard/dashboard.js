// Tableau de bord : dates, prénom, boutons et résumé du dernier bilan.
import { $, $$ } from "../core/dom.js";
import { store } from "../core/store.js";
import { analyze } from "../report/analyze.js";

export function initDashboard({ startLesson, openReport, openHelp }) {
  const today = new Date();
  $("#topbar-date").textContent = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(today);
  $("#welcome-date").textContent = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(today).toLocaleUpperCase("fr-FR");

  $$("[data-start-lesson]").forEach((button) => button.addEventListener("click", () => startLesson(button.dataset.startLesson)));
  $$("[data-open-report]").forEach((button) => button.addEventListener("click", () => openReport()));
  $$("[data-open-help]").forEach((button) => button.addEventListener("click", () => openHelp()));
  $$(".nav-link").forEach((link) =>
    link.addEventListener("click", () => {
      $$(".nav-link").forEach((item) => item.classList.remove("active"));
      link.classList.add("active");
    }),
  );
  refreshDashboard();
}

/** Met à jour le prénom et la carte « Le petit bilan » avec la dernière séance. */
export function refreshDashboard() {
  const { name } = store.child();
  $(".profile-copy strong").textContent = name;
  $("[data-child-name]").textContent = name;
  $(".coach-heading h2").textContent = `Salut ${name} !`;

  const sessions = store.sessions();
  const last = sessions[sessions.length - 1];
  if (!last) return;
  const summary = analyze(last);
  $("#mini-report-emoji").textContent = summary.emoji;
  $("#mini-report-title").textContent = `Dernière leçon : ${last.lessonTitle}`;
  $("#mini-report-text").textContent = summary.headline;
  const completed = sessions.filter((s) => s.completed).length;
  $("#lessons-completed").textContent = String(completed);
}
