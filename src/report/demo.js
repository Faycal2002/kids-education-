// Séance fictive pour montrer un exemple de bilan aux parents (jamais enregistrée).
export function demoSession(name) {
  const timeline = [];
  for (let t = 2; t <= 540; t += 2) {
    const dip = t > 300 && t < 380 ? 45 : 0;
    timeline.push({ t, v: Math.max(0, Math.min(100, Math.round(92 - dip - (t / 540) * 12 + Math.sin(t / 17) * 8))) });
  }
  return {
    id: "demo", startedAt: Date.now() - 600000, lessonId: "fractions", lessonTitle: "Les fractions", subject: "Maths",
    child: name, camera: true, recognized: "yes", completed: true, durationSec: 540, timeline,
    focusAvg: Math.round(timeline.reduce((a, p) => a + p.v, 0) / timeline.length),
    events: [
      { t: 96, type: "distraction", detail: "regard" }, { t: 212, type: "help", detail: "quart" }, { t: 214, type: "board", detail: "quart" },
      { t: 318, type: "distraction", detail: "regard" }, { t: 352, type: "distraction", detail: "fatigue" }, { t: 470, type: "board", detail: "comparer" },
    ],
    answers: [
      { label: "Reconnaître un demi", correct: true, firstTry: true, attempts: 1, helped: false, hesitated: false },
      { label: "Reconnaître un quart", correct: true, firstTry: false, attempts: 2, helped: true, hesitated: false },
      { label: "Deux moitiés", correct: true, firstTry: true, attempts: 1, helped: false, hesitated: false },
      { label: "La plus grosse part", correct: false, firstTry: false, attempts: 3, helped: true, hesitated: true },
    ],
    checks: [{ ok: true }, { ok: true }, { ok: false }, { ok: true }],
    chats: [
      { t: 130, q: "pourquoi on coupe la pizza en parts égales", a: "Pour que ce soit juste ! Chacun a la même part. C’est ça, une fraction." },
      { t: 400, q: "c'est quoi un tiers", a: "Un tiers, c’est une part quand on coupe en trois. Comme trois amis qui partagent un gâteau !" },
    ],
    moods: { calme: 60, joyeux: 30, soucieux: 10 }, voiceTurns: 14, breaks: 0, boardOpens: 2, helpRequests: 1,
  };
}
