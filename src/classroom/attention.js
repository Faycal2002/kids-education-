// Suivi de l'attention : reçoit les images analysées par la caméra et décide
// quand la maîtresse doit réagir (remarque, pause, aide, reconnaissance).
import { pick } from "../core/dom.js";
import { store, g } from "../core/store.js";

const REMARKS = {
  away: [
    "{name}, je suis ici ! 👋 Regarde-moi.",
    "Oups, tes yeux se promènent ! On revient ?",
    "Hé {name} ! On y est presque, reste avec moi.",
  ],
  awayLong: ["{name}, j’ai besoin de toi pour continuer ! 😊", "Je t’attends… C’est plus rigolo à deux !"],
  sleepy: () => [`Tu as l’air ${g("fatigué", "fatiguée")}… Étire tes bras très haut ! 🙆`, "Ouvre grand les yeux ! On respire un grand coup ?"],
};

const STATUS = {
  focused: ["Je te vois bien 👀", "good"],
  away: ["Tu regardes ailleurs", "warn"],
  "eyes-closed": ["Tes yeux se ferment…", "warn"],
  absent: ["Je ne te vois plus", "bad"],
};

export class Attention {
  constructor(room) {
    this.room = room;
  }

  reset() {
    const now = performance.now();
    Object.assign(this, {
      state: "focused", since: now, last: now, ema: 1, ok: 0, total: 0,
      episode: null, second: false, confusionMs: 0,
      matches: 0, mismatches: 0, greeted: false, enrollment: [],
    });
  }

  /** Valeur pour la courbe de concentration (toutes les 2 s). */
  sample() {
    if (!this.total) return null;
    const value = Math.round((100 * this.ok) / this.total);
    this.ok = this.total = 0;
    return value;
  }

  frame(frame) {
    const room = this.room;
    const session = room.session;
    if (!room.alive || !session) return;
    const now = performance.now();
    const dt = Math.min(1000, now - this.last);
    this.last = now;
    const state = document.hidden ? "away" : frame.state;

    room.setCamStatus(...STATUS[state]);
    if (frame.gaze) room.avatar.look(frame.gaze.x, frame.gaze.y);
    this.identity(frame);
    if (room.pauseReason === "break") return;

    session.stateMs[state] += dt;
    this.total += 1;
    if (state === "focused") this.ok += 1;
    this.ema = this.ema * 0.85 + (state === "focused" ? 0.15 : 0);
    room.setMeter(this.ema);
    if (frame.mood) session.moods[frame.mood] = (session.moods[frame.mood] || 0) + 1;

    if (state !== this.state) {
      this.state = state;
      this.since = now;
      if (state === "focused") {
        this.episode = null;
        this.second = false;
      }
    }
    const duration = now - this.since;

    // L'enfant est parti : pause, puis reprise automatique à son retour.
    if (state === "absent" && duration > 5000 && !room.paused && now > room.graceUntil) room.pause("absent");
    if (room.pauseReason === "absent" && state !== "absent") room.resume(false);

    if (!room.paused && !room.hearing) {
      if (state === "away" && duration > 4000 && !this.episode) this.distraction("away");
      else if (state === "away" && duration > 15000 && !this.second) {
        this.second = true;
        room.remark(pick(REMARKS.awayLong), { force: true });
      } else if (state === "eyes-closed" && duration > 2500 && !this.episode) this.distraction("sleepy");
    }

    // Visage perplexe pendant une question : la maîtresse propose le tableau.
    const question = room.question;
    if (question && state === "focused" && !room.boardOpen && (frame.confusion || 0) > 0.5) {
      this.confusionMs += dt;
      if (this.confusionMs > 4000 && !question.offered && question.record.attempts === 0) room.offerHelp("face");
    } else {
      this.confusionMs = Math.max(0, this.confusionMs - dt);
    }
  }

  distraction(cause) {
    const room = this.room;
    this.episode = cause;
    room.log("distraction", cause === "sleepy" ? "fatigue" : "regard");
    const now = room.elapsed();
    const recent = room.session.events.filter((e) => e.type === "distraction" && now - e.t < 120).length;
    if (recent >= 3 && performance.now() - room.lastBreak > 300000 && !room.boardOpen) room.offerBreak(false);
    else room.remark(pick(cause === "sleepy" ? REMARKS.sleepy() : REMARKS.away), { gesture: "wave" });
  }

  /** Reconnaissance du visage, ou apprentissage du visage si c'est la première fois. */
  identity(frame) {
    const room = this.room;
    const session = room.session;
    if (frame.identity) {
      if (frame.identity.match) {
        this.matches += 1;
        this.mismatches = 0;
        if (!this.greeted) {
          this.greeted = true;
          session.recognized = "yes";
          room.remark("Ah, je te reconnais, {name} ! 😊", { force: true, mood: "celebrate", gesture: "wave" });
        }
      } else if ((this.mismatches += 1) >= 3 && !this.strangerNoted) {
        this.strangerNoted = true;
        if (!this.matches) session.recognized = "no";
        room.log("other-person");
        room.remark("Oh, bonjour ! Je ne te connais pas encore. Ici, c’est la leçon de {name} ! 😊", { force: true, gesture: "wave" });
      }
      return;
    }
    if (room.enrolling && frame.descriptor && frame.frontal && frame.state === "focused") {
      this.enrollment.push(frame.descriptor);
      if (this.enrollment.length >= 6) {
        room.enrolling = false;
        store.setFaceProfile({ name: store.child().name, descriptors: this.enrollment, date: new Date().toISOString() });
        session.recognized = "enrolled";
        room.remark("Ça y est, je connais ton visage ! La prochaine fois, je te reconnaîtrai. 😊", { force: true, mood: "celebrate" });
      }
    }
  }
}
