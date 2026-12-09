// Enregistrement d'une séance (ce que voient les parents dans le bilan).
import { store } from "../core/store.js";
import { emit } from "../core/dom.js";

export function createSession(lesson, childName) {
  return {
    id: `s${Date.now()}`,
    startedAt: Date.now(),
    lessonId: lesson.id,
    lessonTitle: lesson.title,
    subject: lesson.subject,
    child: childName,
    camera: false,
    recognized: "off", // yes | enrolled | no | off
    timeline: [], // { t (s), v (% concentré) } toutes les 2 s
    stateMs: { focused: 0, away: 0, absent: 0, "eyes-closed": 0 },
    events: [], // { t, type, detail }
    answers: [], // résultats des questions
    checks: [], // petites questions pendant les explications
    chats: [], // questions libres de l'enfant { t, q, a }
    moods: {},
    voiceTurns: 0,
    breaks: 0,
    boardOpens: 0,
    helpRequests: 0,
    completed: false,
  };
}

/** Termine et enregistre la séance. Renvoie la version enregistrée. */
export function saveSession(session, durationSec, completed) {
  const values = session.timeline.map((p) => p.v);
  const saved = {
    ...session,
    completed,
    endedAt: Date.now(),
    durationSec: Math.round(durationSec),
    focusAvg: values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null,
  };
  store.addSession(saved);
  emit("lumo:session-saved", saved);
  return saved;
}
