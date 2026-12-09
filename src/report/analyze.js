// Transforme une séance en bilan lisible pour les parents.
import { esc } from "../core/dom.js";
import { g } from "../core/store.js";

const minutes = (sec) => `${Math.max(1, Math.round(sec / 60))} min`;

const SUBJECT_TIPS = {
  fractions: "Coupez une pomme ou une pizza ensemble et demandez : « Quelle fraction as-tu dans ton assiette ? »",
  pluriel: "Jouez à « un / des » : montrez un objet, puis plusieurs, et faites écrire le mot avec la bonne fin.",
};

export function analyze(s) {
  const name = s.child || "votre enfant";
  const answers = s.answers || [];
  const events = s.events || [];
  const chats = s.chats || [];
  const count = (type, detail) => events.filter((e) => e.type === type && (!detail || e.detail === detail)).length;
  const correct = answers.filter((a) => a.correct).length;
  const firstTry = answers.filter((a) => a.firstTry).length;
  const success = answers.length ? correct / answers.length : null;
  const focus = s.camera ? s.focusAvg : null;

  const concepts = answers.map((a) => {
    if (a.firstTry) return { label: a.label, status: "good", text: "Acquis", icon: "✓", detail: "trouvé du premier coup" };
    if (a.correct) return { label: a.label, status: "warn", text: "En cours", icon: "↗", detail: a.helped ? "réussi après l’explication au tableau" : `réussi en ${a.attempts} essais` };
    return { label: a.label, status: "bad", text: "À revoir", icon: "↻", detail: "pas encore compris" };
  });
  const toReview = concepts.filter((c) => c.status !== "good");

  let emoji = "🌱";
  let headline;
  if (!answers.length) {
    headline = "Séance commencée mais arrêtée avant les questions.";
  } else if ((focus ?? 80) >= 75 && success >= 0.75) {
    emoji = "🌟";
    headline = `Très belle séance ! ${name} a été ${g("attentif", "attentive")} et a compris l’essentiel.`;
  } else if (success >= 0.75) {
    emoji = "💡";
    headline = `${name} a bien compris la leçon, même si l’attention a parfois décroché.`;
  } else if ((focus ?? 0) >= 70) {
    emoji = "💪";
    headline = `${name} est ${g("resté attentif", "restée attentive")} et a fait de beaux efforts. Quelques notions sont à consolider.`;
  } else {
    headline = "Séance un peu difficile : l’attention et certaines notions sont à retravailler, en douceur.";
  }

  const notes = [];
  if (s.camera) {
    notes.push(`🎯 Concentration moyenne : <strong>${focus ?? "—"} %</strong> sur ${minutes(s.durationSec)}.`);
    const looks = count("distraction", "regard");
    if (looks) notes.push(`👀 Lumi l’a gentiment ${g("recentré", "recentrée")} <strong>${looks} fois</strong> (regard ailleurs).`);
    else notes.push("👀 Aucun décrochage important du regard. Bravo !");
    const tired = count("distraction", "fatigue");
    if (tired) notes.push(`😴 ${tired} signe${tired > 1 ? "s" : ""} de fatigue (yeux qui se ferment).`);
    const drop = findDrop(s.timeline || []);
    if (drop) notes.push(`📉 L’attention baisse surtout vers la <strong>${drop}<sup>e</sup> minute</strong>.`);
  } else {
    notes.push("📷 Séance sans caméra : la concentration n’a pas été mesurée.");
  }
  const tabs = count("distraction", "onglet");
  if (tabs) notes.push(`🖥️ A quitté la page de la leçon ${tabs} fois.`);
  if (count("absence")) notes.push(`🚶 S’est ${g("absenté", "absentée")} de l’écran ${count("absence")} fois (la leçon s’est mise en pause).`);
  if (s.breaks) notes.push(`🧘 ${s.breaks} petite${s.breaks > 1 ? "s" : ""} pause${s.breaks > 1 ? "s" : ""}.`);
  if (answers.length) notes.push(`✅ <strong>${firstTry}/${answers.length}</strong> réponses trouvées du premier coup, ${correct}/${answers.length} au total.`);
  const checks = s.checks || [];
  if (checks.length) notes.push(`🗨️ Petites questions pendant les explications : ${checks.filter((c) => c.ok).length}/${checks.length} justes.`);
  if (s.boardOpens) notes.push(`✍️ Lumi a réexpliqué au tableau ${s.boardOpens} fois.`);
  if (s.helpRequests) notes.push(`🙋 A demandé de l’aide ${g("de lui-même", "d’elle-même")} ${s.helpRequests} fois.`);
  if (s.voiceTurns) notes.push(`🎤 A parlé à Lumi ${s.voiceTurns} fois.`);
  if (chats.length) notes.push(`❓ A posé ${chats.length} question${chats.length > 1 ? "s" : ""} à Lumi (voir ci-dessous).`);
  const hesitations = answers.filter((a) => a.hesitated).length;
  if (hesitations) notes.push(`🤔 A longuement hésité sur ${hesitations} question${hesitations > 1 ? "s" : ""}.`);
  const mood = topMood(s.moods);
  if (mood) notes.push(`🙂 Expression la plus fréquente : <strong>${mood.label}</strong> (${mood.pct} % du temps).`);
  const identity = {
    yes: "🔐 Lumi a reconnu le visage de l’enfant.",
    enrolled: "🔐 Lumi a appris à reconnaître le visage de l’enfant pendant cette séance.",
    no: "⚠️ Lumi n’a pas reconnu l’enfant enregistré devant l’écran.",
  }[s.recognized];
  if (identity) notes.push(identity);
  if (count("other-person") && s.recognized !== "no") notes.push("⚠️ Une autre personne a été vue devant l’écran.");

  const tips = [];
  if (focus !== null && focus < 60) tips.push("Proposez des séances plus courtes (5 à 10 minutes), dans un endroit calme, sans téléphone ni jouet à portée de main.");
  if (count("distraction", "fatigue")) tips.push(`Des signes de fatigue sont apparus : essayez à un moment où ${name} est en forme.`);
  if (toReview.length) {
    tips.push(`À revoir ensemble : <strong>${toReview.map((c) => esc(c.label)).join(", ")}</strong>.`);
    if (SUBJECT_TIPS[s.lessonId]) tips.push(SUBJECT_TIPS[s.lessonId]);
  }
  if (hesitations) tips.push(`Quand ${name} hésite, laissez du temps et demandez d’expliquer à voix haute comment ${g("il", "elle")} réfléchit.`);
  if (s.helpRequests || chats.length) tips.push(`${name} ose poser des questions : c’est une très bonne habitude, ${g("félicitez-le", "félicitez-la")} !`);
  if (!toReview.length && answers.length) tips.push(`Tout est acquis : ${g("félicitez-le", "félicitez-la")} et proposez la leçon suivante !`);
  if (!tips.length) tips.push("Une petite leçon chaque jour : la régularité compte plus que la durée.");

  return { emoji, headline, concepts, notes, tips, correct, firstTry, total: answers.length, focus, chats };
}

function findDrop(timeline) {
  if (timeline.length < 30) return null; // moins d'une minute : pas assez de recul
  let worst = null;
  for (let i = 0; i + 15 <= timeline.length; i += 5) {
    const slice = timeline.slice(i, i + 15);
    const avg = slice.reduce((a, p) => a + p.v, 0) / slice.length;
    if (!worst || avg < worst.avg) worst = { avg, t: slice[0].t };
  }
  return worst && worst.avg < 55 ? Math.max(1, Math.round(worst.t / 60)) : null;
}

function topMood(moods = {}) {
  const total = Object.values(moods).reduce((a, b) => a + b, 0);
  if (!total) return null;
  const [label, n] = Object.entries(moods).sort((a, b) => b[1] - a[1])[0];
  return { label, pct: Math.round((100 * n) / total) };
}
