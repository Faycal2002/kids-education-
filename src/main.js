// Point d'entrée de l'application Lumo.
import "./styles/base.css";
import "./styles/dashboard.css";
import "./styles/teacher.css";
import "./styles/classroom.css";
import "./styles/report.css";
import "./styles/onboarding.css";

import { $, on } from "./core/dom.js";
import { store } from "./core/store.js";
import { classroom } from "./classroom/classroom.js";
import { report } from "./report/report.js";
import { onboarding } from "./dashboard/onboarding.js";
import { initDashboard, refreshDashboard } from "./dashboard/dashboard.js";
import { vision } from "./vision/vision.js";

classroom.init($("#classroom"));
report.init($("#report-dialog"));
onboarding.init($("#onboarding"));

const startLesson = (id) => classroom.open(id || "fractions");
initDashboard({
  startLesson,
  openReport: (id) => report.open(id),
  openHelp: () => $("#info-dialog").showModal(),
});

on("lumo:start-lesson", startLesson);
on("lumo:open-report", (id) => report.open(id));
on("lumo:session-saved", refreshDashboard);
on("lumo:child-changed", refreshDashboard);
on("lumo:onboarding", () => onboarding.open());
on("lumo:settings-changed", preloadVision);

/** Prépare la caméra en arrière-plan : la leçon démarre ensuite sans attendre. */
function preloadVision() {
  if (!store.settings().camera || !vision.supported()) return;
  const start = () => vision.preload().catch((error) => console.warn("[lumo] vision :", error));
  if ("requestIdleCallback" in window) requestIdleCallback(start, { timeout: 3000 });
  else setTimeout(start, 1500);
}

if (!store.settings().configured) onboarding.open();
else preloadVision();
