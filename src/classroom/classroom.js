// La salle de classe : Lumi fait la leçon, écoute l'enfant, observe son attention
// et explique au tableau quand c'est difficile.
import { $, $$, sleep, pick, esc } from "../core/dom.js";
import { store, g, childName } from "../core/store.js";
import { getLesson } from "../lessons/index.js";
import { Whiteboard } from "../board/whiteboard.js";
import { TeacherAvatar } from "../teacher/avatar.js";
import { voice } from "../teacher/voice.js";
import { listener } from "../teacher/listener.js";
import { brain, parseIntent } from "../teacher/brain.js";
import { vision } from "../vision/vision.js";
import { CLASSROOM_HTML } from "./template.js";
import { createSession, saveSession } from "./session.js";
import { Attention } from "./attention.js";

class Quit extends Error {}

// Ce que l'enfant dit à l'oral → action attendue (la première qui correspond).
const SPEECH_TO_ACTION = {
  answer: ["answer"],
  yes: ["yes", "next", "board-done"],
  no: ["no", "board-replay"],
  repeat: ["repeat", "board-replay"],
  confused: ["confused", "board-replay"],
};

const fill = (text) => text.replaceAll("{name}", childName());

export const classroom = {
  // ---------- Mise en place ----------
  init(dialog) {
    this.dialog = dialog;
    dialog.innerHTML = CLASSROOM_HTML;
    this.ui = Object.fromEntries($$("[data-ref]", dialog).map((el) => [el.dataset.ref, el]));
    this.avatar = new TeacherAvatar(this.ui.avatar);
    this.attention = new Attention(this);
    voice.init();
    voice.onWord = (word) => this.avatar.word(word);

    const ui = this.ui;
    ui.repeat.addEventListener("click", () => this.act("repeat"));
    ui.confused.addEventListener("click", () => this.act("confused", "button"));
    ui.boardDone.addEventListener("click", () => this.act("board-done"));
    ui.boardReplay.addEventListener("click", () => this.act("board-replay"));
    ui.quit.addEventListener("click", () => this.quit());
    ui.pauseResume.addEventListener("click", () => this.resume(true));
    ui.mic.addEventListener("click", () => this.micPress());
    ui.voiceToggle.addEventListener("click", () => {
      store.setSettings({ voice: !store.settings().voice });
      this.applyVoiceSetting();
      if (!voice.enabled) voice.cancel();
    });
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      this.quit();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && this.session && this.alive) this.log("distraction", "onglet");
    });
  },

  applyVoiceSetting() {
    voice.enabled = store.settings().voice;
    this.ui.voiceToggle.textContent = voice.enabled ? "🔊 Voix" : "🔇 Voix coupée";
    this.ui.voiceToggle.setAttribute("aria-pressed", String(voice.enabled));
  },

  open(lessonId) {
    this.lesson = getLesson(lessonId);
    const settings = store.settings();
    Object.assign(this, {
      alive: true, session: null, pending: null, paused: false, pauseReason: null,
      busy: 0, boardOpen: false, question: null, cameraOn: false, hearing: false,
      listenToken: 0, interruptAt: 0, lastRemark: 0, lastBreak: 0, graceUntil: 0,
      helpRequested: false, lastSaid: "", enrolling: false,
      micAuto: settings.mic && listener.available,
    });
    this.applyVoiceSetting();
    this.ui.subject.textContent = this.lesson.subject.toUpperCase();
    this.ui.title.textContent = this.lesson.title;
    this.ui.board.hidden = true;
    this.ui.pause.hidden = true;
    this.ui.mic.hidden = !(settings.mic && listener.supported);
    this.ui.heard.textContent = "";
    this.setProgress(0);
    this.setCam("off", "Caméra éteinte");
    this.setTools([]);
    this.clearChips();
    this.avatar.setMood("happy");
    brain.resetConversation();
    this.dialog.showModal();
    this.run().catch((error) => {
      if (error instanceof Quit) return;
      console.error(error);
      this.ui.stage.innerHTML = `<div class="stage-card center"><h2>Oups !</h2><p>Un petit souci : ${esc(error.message)}</p></div>`;
    });
  },

  quit() {
    if (this.alive && this.session && !this.saved && this.elapsed() > 20) this.save(false);
    this.alive = false;
    this.pending?.reject(new Quit());
    this.pending = null;
    this.cleanup();
    if (this.dialog.open) this.dialog.close();
  },

  cleanup() {
    clearInterval(this.sampler);
    clearInterval(this.ticker);
    clearInterval(this.breakTimer);
    this.listenToken += 1;
    listener.stop();
    voice.cancel();
    vision.stop();
    this.avatar.talk(false);
    this.board?.destroy();
    this.stageBoard?.destroy();
    this.board = this.stageBoard = null;
  },

  check() {
    if (!this.alive) throw new Quit();
  },

  elapsed() {
    return this.t0 ? (performance.now() - this.t0) / 1000 : 0;
  },

  log(type, detail) {
    this.session?.events.push({ t: Math.round(this.elapsed()), type, detail });
  },

  save(completed) {
    this.saved = true;
    return saveSession(this.session, this.elapsed(), completed);
  },

  // ---------- Déroulé de la leçon ----------
  async run() {
    this.saved = false;
    this.session = createSession(this.lesson, childName());
    this.t0 = performance.now();
    this.attention.reset();
    this.sampler = setInterval(() => this.sample(), 2000);
    this.ticker = setInterval(() => this.tick(), 1000);
    this.startCamera(); // en parallèle : la leçon commence tout de suite

    this.ui.stage.innerHTML = `
      <div class="stage-card center intro-card">
        <div class="intro-emoji" aria-hidden="true">${this.lesson.emoji}</div>
        <p class="stage-kicker">${esc(this.lesson.subject.toUpperCase())}</p>
        <h2>${esc(this.lesson.title)}</h2>
      </div>`;
    this.avatar.gesture("wave", 2200);
    await this.narrate(`Coucou ${childName()} ! ${pick(["Je suis trop contente de te voir !", "Quelle joie de te retrouver !", "Youpi, c’est l’heure de jouer à apprendre !"])} ${this.lesson.intro}`, { mood: "celebrate" });

    const settings = store.settings();
    if (this.micAuto && !settings.micTipShown) {
      store.setSettings({ micTipShown: true });
      await this.narrate("Tu sais quoi ? Tu peux me parler ! Quand je te pose une question, réponds-moi à voix haute, comme à une copine !");
    }

    const steps = this.lesson.steps;
    const total = steps.filter((s) => s.type === "question").length;
    let number = 0;
    for (let i = 0; i < steps.length; i += 1) {
      this.setProgress(i / steps.length);
      this.step = steps[i];
      if (this.step.type === "explain") await this.runExplain(this.step);
      else await this.runQuestion(this.step, (number += 1), total);
    }
    this.setProgress(1);
    await this.finish();
  },

  async runExplain(step) {
    this.question = null;
    this.ui.stage.innerHTML = `
      <div class="stage-card">
        <p class="stage-kicker">ON DÉCOUVRE</p>
        <h2>${esc(step.title)}</h2>
        <div class="stage-board" data-host></div>
        <div class="stage-actions"><button class="big-button" type="button" data-next disabled>On continue →</button></div>
      </div>`;
    const next = $("[data-next]", this.ui.stage);
    next.addEventListener("click", () => this.act("next"));
    this.stageBoard = new Whiteboard($("[data-host]", this.ui.stage), { theme: "paper" });
    await this.stageBoard.play(step.board, this.boardHandlers());
    this.check();
    next.disabled = false;

    for (;;) {
      this.narrate(pick(["Alors, tu as compris ?", "C’est bon pour toi ?", "Facile, non ? Tu as compris ?"]), { mood: "happy" }).catch(() => {});
      const action = await this.waitAction(["next", "confused", "repeat", "no"], {
        chips: [
          { label: "Oui, on continue !", primary: true, action: "next" },
          { label: "Non, réexplique-moi", action: "confused" },
        ],
      });
      if (action.type === "next") break;
      if (action.type === "repeat") {
        next.disabled = true;
        this.stageBoard.reset();
        await this.stageBoard.play(step.board, this.boardHandlers());
        next.disabled = false;
      } else {
        this.session.helpRequests += 1;
        this.log("help", step.concept);
        await this.openBoard(step.board, step.concept);
      }
    }
    this.stageBoard.destroy();
    this.stageBoard = null;
  },

  async runQuestion(step, number, total) {
    const record = {
      concept: step.concept, label: step.label, attempts: 0, correct: false, firstTry: false,
      helped: false, hesitated: false, byVoice: false, seconds: 0, wrong: [],
    };
    const question = (this.question = { step, record, offered: false, activeMs: 0 });
    const disabled = new Set();
    let boardShown = false;

    const render = () => {
      this.ui.stage.innerHTML = `
        <div class="stage-card">
          <p class="stage-kicker">À TOI ! · QUESTION ${number}/${total}</p>
          <h2 class="question-prompt">${esc(step.prompt)}</h2>
          ${step.visual ? '<div class="stage-board small" data-host></div>' : ""}
          <div class="answer-grid">${step.answers.map((answer, index) => `
            <button class="answer-big" type="button" data-answer="${index}" ${disabled.has(index) ? "disabled" : ""}>${esc(answer.text)}</button>`).join("")}
          </div>
          <p class="answer-note" data-note aria-live="polite"></p>
          <div class="stage-actions"><button class="big-button" type="button" data-next hidden>Question suivante →</button></div>
        </div>`;
      $$("[data-answer]", this.ui.stage).forEach((button) =>
        button.addEventListener("click", () => this.act("answer", Number(button.dataset.answer))),
      );
      $("[data-next]", this.ui.stage).addEventListener("click", () => this.act("next"));
      this.stageBoard?.destroy();
      this.stageBoard = null;
      if (step.visual) {
        this.stageBoard = new Whiteboard($("[data-host]", this.ui.stage), { theme: "paper" });
        this.stageBoard.show(step.visual);
      }
    };
    const button = (index) => $(`[data-answer="${index}"]`, this.ui.stage);
    const note = (text, tone) => {
      const el = $("[data-note]", this.ui.stage);
      el.textContent = text;
      el.dataset.tone = tone;
    };
    const options = () => step.answers.map((a, i) => (disabled.has(i) ? { text: "", spoken: [] } : a));

    render();
    this.narrate(step.say || step.prompt, { mood: "happy" }).catch(() => {});

    for (;;) {
      const action = await this.waitAction(["answer", "confused", "repeat"], { options: options() });
      if (action.type === "repeat") {
        this.narrate(step.say || step.prompt).catch(() => {});
        continue;
      }
      if (action.type === "confused") {
        record.helped = true;
        if (action.data === "button" || action.data === undefined) {
          this.session.helpRequests += 1;
          this.log("help", step.concept);
        }
        boardShown = true;
        await this.openBoard(step.board, step.concept);
        render();
        this.narrate(pick(["À toi de jouer ! Quelle est la bonne réponse ?", "Je suis sûre que tu vas trouver ! C’est laquelle ?", "Allez, à toi ! Quelle est la bonne réponse ?"]), { mood: "happy" }).catch(() => {});
        continue;
      }

      const index = action.data;
      record.attempts += 1;
      if (action.byVoice) record.byVoice = true;
      if (index === step.correct) {
        record.correct = true;
        record.firstTry = record.attempts === 1 && !record.helped;
        $$("[data-answer]", this.ui.stage).forEach((b) => (b.disabled = true));
        button(index).classList.add("correct");
        note(step.praise, "good");
        this.burst();
        this.avatar.gesture("clap", 1600);
        await this.narrate(`${pick(["Youpi !", "Waouh !", "Trop fort !", "Génial !", "Bravo champion !"].map((w) => w.replace("champion", g("champion", "championne"))))} ${step.praise}`, { mood: "celebrate" });
        break;
      }

      disabled.add(index);
      record.wrong.push(step.answers[index].text);
      button(index).classList.add("incorrect");
      button(index).disabled = true;
      if (record.attempts === 1) {
        note(step.hint, "hint");
        await this.narrate(`${pick(["Oh, presque !", "Hmm, pas tout à fait…", "Oups, pas encore !"])} Ce n’est pas grave du tout, on apprend ensemble ! ${step.hint}`, { mood: "think" });
      } else if (!boardShown) {
        boardShown = true;
        record.helped = true;
        note("On regarde ensemble au tableau…", "hint");
        await this.narrate("Pas de souci ! Viens, on va regarder ça ensemble au tableau.", { mood: "happy" });
        await this.openBoard(step.board, step.concept);
        render();
        this.narrate("Et maintenant, à toi ! Je crois en toi !", { mood: "happy" }).catch(() => {});
      } else {
        const right = step.answers[step.correct].text;
        $$("[data-answer]", this.ui.stage).forEach((b) => (b.disabled = true));
        button(step.correct).classList.add("correct");
        note(`La bonne réponse : « ${right} ».`, "hint");
        await this.narrate(`La bonne réponse, c’est ${right}. Ce n’est pas grave, tu as bien essayé ! On la reverra ensemble, promis !`, { mood: "happy" });
        break;
      }
    }

    record.seconds = Math.round(question.activeMs / 1000);
    this.session.answers.push(record);
    this.question = null;
    $("[data-next]", this.ui.stage).hidden = false;
    await this.waitAction(["next"], { chips: [{ label: "Question suivante →", primary: true, action: "next" }] });
  },

  /** Petite question orale pendant une explication (« Combien de parts tu vois ? »). */
  async askCheck(op) {
    await this.narrate(op.ask, { mood: "happy" });
    const action = await this.waitAction(["answer", "confused"], {
      options: op.options,
      chips: op.options.map((o, i) => ({ label: o.text, action: "answer", data: i })),
    });
    const ok = action.type === "answer" && action.data === op.correct;
    this.session.checks.push({ concept: this.step?.concept, ok, byVoice: Boolean(action.byVoice) });
    if (ok) {
      this.avatar.gesture("clap", 1400);
      await this.narrate(op.yes, { mood: "celebrate" });
    } else {
      await this.narrate(op.no, { mood: "happy" });
    }
  },

  boardHandlers() {
    return {
      say: (text) => {
        this.avatar.gesture("point", 2400);
        return this.narrate(text);
      },
      ask: (op) => this.askCheck(op),
    };
  },

  async openBoard(ops, concept) {
    this.boardOpen = true;
    this.session.boardOpens += 1;
    this.log("board", concept);
    this.ui.board.hidden = false;
    const board = (this.board = new Whiteboard(this.ui.boardSurface, { theme: "chalk", interactive: true }));
    this.buildBoardTools(board);
    this.ui.boardDone.disabled = this.ui.boardReplay.disabled = true;

    await this.narrate("Allez, on va au tableau ! Et tu sais quoi ? Tu peux écrire dessus avec ton doigt !", { mood: "happy" });
    await board.play(ops, this.boardHandlers());
    this.check();
    this.ui.boardDone.disabled = this.ui.boardReplay.disabled = false;

    for (;;) {
      this.narrate("Alors, c’est plus clair maintenant ?", { mood: "happy" }).catch(() => {});
      const action = await this.waitAction(["board-done", "board-replay"], {
        chips: [
          { label: "Oui, j’ai compris !", primary: true, action: "board-done" },
          { label: "Encore une fois", action: "board-replay" },
        ],
      });
      if (action.type === "board-done") break;
      this.ui.boardDone.disabled = this.ui.boardReplay.disabled = true;
      board.reset();
      await board.play(ops, this.boardHandlers());
      this.ui.boardDone.disabled = this.ui.boardReplay.disabled = false;
    }
    board.destroy();
    this.board = null;
    this.ui.board.hidden = true;
    this.boardOpen = false;
    this.avatar.gesture("clap", 1200);
    await this.narrate(pick(["Super ! Tu as tout compris !", "Génial ! On continue !", "Youpi ! Bien joué !"]), { mood: "celebrate" });
  },

  buildBoardTools(board) {
    const tools = this.ui.boardTools;
    tools.innerHTML =
      board.theme.pens
        .map((color, i) => `<button type="button" class="swatch${i === 0 ? " active" : ""}" style="--c:${color}" data-pen="${color}" aria-label="Craie ${i + 1}"></button>`)
        .join("") +
      `<button type="button" class="tool-chip" data-eraser>Gomme</button><button type="button" class="tool-chip" data-clear>Effacer</button>`;
    $$("button", tools).forEach((button) =>
      button.addEventListener("click", () => {
        if (button.hasAttribute("data-clear")) return board.clearInk();
        $$(".active", tools).forEach((b) => b.classList.remove("active"));
        button.classList.add("active");
        if (button.dataset.pen) board.setPen(button.dataset.pen);
        else board.setEraser();
      }),
    );
  },

  async finish() {
    this.question = null;
    const session = this.save(true);
    const answers = session.answers;
    const good = answers.filter((a) => a.correct).length;
    const stars = 5 + good * 2 + answers.filter((a) => a.firstTry).length;
    this.ui.stage.innerHTML = `
      <div class="stage-card center end-card">
        <div class="end-trophy" aria-hidden="true">🏆</div>
        <p class="stage-kicker">LEÇON TERMINÉE</p>
        <h2>Bravo ${esc(childName())} !</h2>
        <div class="completion-stats">
          <div class="completion-stat"><strong>+${stars}</strong><span>étoiles</span></div>
          <div class="completion-stat"><strong>${good}/${answers.length}</strong><span>bonnes réponses</span></div>
        </div>
        <div class="stage-actions">
          <button class="ghost-button" type="button" data-home>Retour à l’accueil</button>
          <button class="big-button" type="button" data-report>Montrer à mes parents →</button>
        </div>
      </div>`;
    this.burst();
    $("[data-home]", this.ui.stage).addEventListener("click", () => this.quit());
    $("[data-report]", this.ui.stage).addEventListener("click", () => {
      this.quit();
      document.dispatchEvent(new CustomEvent("lumo:open-report", { detail: session.id }));
    });
    clearInterval(this.sampler);
    clearInterval(this.ticker);
    vision.stop();
    this.setCam("off", "Caméra éteinte");
    this.avatar.gesture("clap", 2000);
    await this.say(`Waouh, bravo ${childName()} ! Tu as gagné ${stars} étoiles ! Je suis super fière de toi. Tu peux être ${g("fier", "fière")} de toi aussi !`, { mood: "celebrate" });
  },

  // ---------- Caméra & attention ----------
  async startCamera() {
    const settings = store.settings();
    if (!settings.camera || !vision.supported()) return;
    this.setCam("loading", "J’allume la caméra…");
    try {
      await vision.preload();
      if (!this.alive) return;
      await vision.start(this.ui.video);
      if (!this.alive) return vision.stop();
      this.cameraOn = true;
      this.session.camera = true;
      const profile = settings.face ? store.faceProfile() : null;
      this.enrolling = settings.face && !profile;
      this.setCam("on", "Je te vois bien 👀");
      vision.loop((frame) => this.attention.frame(frame), { profile, wantDescriptors: () => this.enrolling });
    } catch (error) {
      console.warn("[lumo] caméra :", error);
      this.setCam("off", error.name === "NotAllowedError" ? "Caméra refusée" : "Caméra indisponible");
    }
  },

  sample() {
    if (!this.session || this.pauseReason === "break") return;
    let value = this.cameraOn ? this.attention.sample() : null;
    if (value === null) {
      // Sans caméra : on sait seulement si la leçon est affichée à l'écran.
      value = document.hidden ? 0 : 100;
      this.session.stateMs[document.hidden ? "away" : "focused"] += 2000;
    }
    this.session.timeline.push({ t: Math.round(this.elapsed()), v: value });
  },

  tick() {
    const q = this.question;
    if (!q || this.paused || this.boardOpen || this.busy || this.hearing) return;
    q.activeMs += 1000;
    if (q.activeMs > 25000 && !q.offered && q.record.attempts === 0) this.offerHelp("hesitation");
  },

  offerHelp(reason) {
    const q = this.question;
    if (!q) return;
    q.offered = true;
    if (reason === "hesitation") q.record.hesitated = true;
    this.log(reason === "hesitation" ? "hesitation" : "perplexe", q.step.concept);
    const text = reason === "hesitation"
      ? "Tu hésites ? C’est normal, tout le monde hésite ! Tu veux qu’on regarde au tableau ?"
      : "Tu te poses des questions ? Je t’explique au tableau ?";
    this.remark(text, { force: true, mood: "think" }).then(() => {
      if (this.pending?.types.includes("confused")) {
        this.renderChips([
          { label: "Oui, explique-moi", primary: true, action: "confused", data: reason },
          { label: "Je réfléchis encore", dismiss: true },
        ]);
      }
    });
  },

  offerBreak(askedByChild) {
    if (this.paused) return;
    this.session.breaks += 1;
    this.lastBreak = performance.now();
    this.log("break", askedByChild ? "demandée" : "proposée");
    this.pause("break");
  },

  pause(reason) {
    this.paused = true;
    this.pauseReason = reason;
    this.interruptAt = performance.now();
    voice.cancel();
    listener.stop();
    clearInterval(this.breakTimer);
    const box = this.ui.pauseBox;
    if (reason === "absent") {
      this.log("absence");
      box.innerHTML = `<div class="pause-emoji">⏸️</div><h2>Lumi t’attend…</h2><p>Reviens devant l’écran : la leçon reprendra toute seule.</p>`;
      this.ui.pauseResume.textContent = "Je suis là !";
      this.say("Ohé, tu es où ? Je t’attends ici !", { mood: "concerned" });
    } else {
      let left = 30;
      box.innerHTML = `<div class="pause-emoji">🧘</div><h2>Petite pause !</h2><p>Lève-toi, étire tes bras très haut, bois un peu d’eau.</p><div class="break-count" data-count>${left}</div>`;
      this.ui.pauseResume.textContent = `Je suis ${g("prêt", "prête")} !`;
      this.say("Petite pause ! Lève-toi, et étire-toi très très haut, jusqu’au ciel !", { mood: "happy" });
      this.breakTimer = setInterval(() => {
        left -= 1;
        const count = $("[data-count]", box);
        if (count) count.textContent = left;
        if (left <= 0) this.resume(true);
      }, 1000);
    }
    this.ui.pause.hidden = false;
  },

  resume(manual) {
    if (!this.paused) return;
    clearInterval(this.breakTimer);
    if (manual) this.graceUntil = performance.now() + 20000;
    this.paused = false;
    this.pauseReason = null;
    this.ui.pause.hidden = true;
    this.attention.since = performance.now();
    this.attention.episode = null;
    this.remark(pick(["Te revoilà ! Youpi ! On continue.", "Super ! Allez, on reprend !"]), { force: true, gesture: "wave" });
  },

  // ---------- Parler ----------
  async say(text, { mood = "happy", gesture } = {}) {
    const started = performance.now();
    const id = (this.sayId = (this.sayId || 0) + 1);
    text = fill(text);
    // La maîtresse parle : on coupe l'écoute pour que le micro ne l'entende pas elle-même.
    if (this.hearing && !this.manualHearing) {
      this.hearAborted = true;
      listener.stop();
    }
    this.ui.subtitle.textContent = text;
    this.avatar.setMood(mood);
    if (gesture) this.avatar.gesture(gesture);
    this.avatar.talk(voice.enabled && voice.supported);
    await voice.speak(text);
    if (id === this.sayId) this.avatar.talk(false);
    return { interrupted: this.interruptAt > started };
  },

  /** Parole « de cours » : attend la fin des pauses / apartés et reprend la phrase si on l'a coupée. */
  async narrate(text, options) {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await this.gate();
      this.lastSaid = text;
      const result = await this.say(text, options);
      this.check();
      if (!result.interrupted) return;
      await sleep(250);
    }
  },

  /** Parole prioritaire (remarque, réponse à une question) : coupe la leçon un instant. */
  async aside(text, options) {
    this.busy += 1;
    this.interruptAt = performance.now();
    voice.cancel();
    try {
      await this.say(text, options);
    } finally {
      this.busy -= 1;
    }
  },

  async remark(text, { force = false, mood = "concerned", gesture } = {}) {
    const now = performance.now();
    if (!this.alive || (!force && (this.busy || now - this.lastRemark < 9000))) return;
    this.lastRemark = now;
    await this.aside(text, { mood, gesture });
  },

  async gate() {
    this.check();
    while (this.paused || this.busy) {
      await sleep(150);
      this.check();
    }
  },

  // ---------- Attendre une réponse (bouton OU voix) ----------
  waitAction(types, { options = null, chips = [] } = {}) {
    this.check();
    this.setTools(types);
    this.renderChips(chips);
    const promise = new Promise((resolve, reject) => {
      this.pending = { types, options, resolve, reject };
    });
    this.voiceLoop();
    if (this.helpRequested && types.includes("confused")) {
      this.helpRequested = false;
      setTimeout(() => this.act("confused", "button"), 300);
    }
    return promise;
  },

  act(type, data, byVoice = false) {
    const pending = this.pending;
    if (!pending || !pending.types.includes(type)) return false;
    this.pending = null;
    this.listenToken += 1;
    if (this.hearing) listener.stop();
    this.clearChips();
    this.setTools([]);
    pending.resolve({ type, data, byVoice });
    return true;
  },

  /** Écoute automatiquement l'enfant quand la maîtresse attend une réponse. */
  async voiceLoop() {
    const token = (this.listenToken += 1);
    let misses = 0;
    await sleep(400); // laisse la maîtresse commencer sa phrase avant d'ouvrir le micro
    while (this.alive && this.pending && token === this.listenToken) {
      if (!this.micAuto || !listener.available) return;
      if (this.paused || this.busy || voice.speaking || this.hearing) {
        await sleep(200);
        continue;
      }
      const heard = await this.hear(7000);
      if (token !== this.listenToken || !this.pending) return;
      if (!heard.text) {
        if (this.hearAborted) {
          this.hearAborted = false;
          continue;
        }
        if ((misses += 1) >= 2) {
          this.ui.heard.textContent = "Appuie sur 🎤 pour me parler.";
          return;
        }
        continue;
      }
      misses = 0;
      await this.handleSpeech(heard);
    }
  },

  async hear(timeout) {
    this.hearing = true;
    this.ui.mic.dataset.state = "listening";
    this.ui.micLabel.textContent = "Je t’écoute…";
    this.ui.heard.textContent = "";
    this.avatar.setMood("listen");
    const heard = await listener.listen({
      timeout,
      onInterim: (text) => (this.ui.heard.textContent = `« ${text} »`),
    });
    this.hearing = false;
    this.ui.mic.dataset.state = "idle";
    this.ui.micLabel.textContent = "Parle-moi";
    this.avatar.setMood("happy");
    if (listener.denied) {
      this.micAuto = false;
      this.ui.heard.textContent = "Le micro est bloqué. Tu peux toucher les réponses.";
    }
    return heard;
  },

  /** Bouton micro : l'enfant veut parler maintenant (même pendant que Lumi parle). */
  async micPress() {
    if (!this.session || !this.alive) return;
    if (!listener.available) {
      this.ui.heard.textContent = "Le micro n’est pas disponible. Utilise Chrome ou Edge.";
      return;
    }
    if (this.hearing) {
      listener.stop();
      return;
    }
    this.busy += 1;
    this.manualHearing = true;
    this.interruptAt = performance.now();
    voice.cancel();
    try {
      const heard = await this.hear(9000);
      this.manualHearing = false;
      if (heard.text) await this.handleSpeech(heard);
    } finally {
      this.manualHearing = false;
      this.busy -= 1;
    }
  },

  async handleSpeech(heard) {
    const intent = parseIntent(heard, this.pending?.options);
    if (intent.type === "silence") return;
    this.session.voiceTurns += 1;
    this.ui.heard.textContent = `Tu as dit : « ${heard.text} »`;
    this.avatar.gesture("nod", 800);

    const target = (SPEECH_TO_ACTION[intent.type] || []).find((type) => this.pending?.types.includes(type));
    if (target) {
      this.act(target, intent.data, true);
      return;
    }
    switch (intent.type) {
      case "pause":
        return this.offerBreak(true);
      case "repeat":
        return this.aside(this.lastSaid || "Je t’écoute !");
      case "confused":
        this.helpRequested = true;
        return this.aside("Bien sûr ! Écoute bien, et après on regarde au tableau ensemble.", { mood: "happy" });
      case "yes":
      case "no":
        return;
      default:
        return this.answerFree(heard.text);
    }
  },

  /** Question libre de l'enfant : la maîtresse IA répond simplement. */
  async answerFree(text) {
    this.busy += 1;
    this.interruptAt = performance.now();
    voice.cancel();
    try {
      this.avatar.setMood("think");
      this.ui.subtitle.textContent = "Hmm… 🤔";
      const step = this.step;
      const reply = store.settings().ai
        ? await brain.ask(text, {
            lesson: this.lesson.title,
            subject: this.lesson.subject,
            step: step?.title || step?.label,
            question: this.question?.step.prompt,
          })
        : null;
      const answer =
        reply ||
        (this.pending?.options
          ? "Oups, je n’ai pas bien entendu ! Tu peux redire ta réponse, ou la toucher ?"
          : "Oh, c’est une super question ! Demande aussi à papa ou maman. On continue ?");
      this.session.chats.push({ t: Math.round(this.elapsed()), q: text, a: answer });
      if (!this.alive) return;
      await this.say(answer, { mood: "happy" });
    } finally {
      this.busy -= 1;
    }
  },

  // ---------- Interface ----------
  renderChips(chips) {
    this.ui.chips.innerHTML = "";
    for (const chip of chips) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = chip.primary ? "chip primary" : "chip";
      button.textContent = chip.label;
      button.addEventListener("click", () => (chip.dismiss ? this.clearChips() : this.act(chip.action, chip.data)));
      this.ui.chips.append(button);
    }
  },

  clearChips() {
    this.ui.chips.innerHTML = "";
  },

  setTools(types) {
    this.ui.repeat.disabled = !types.includes("repeat");
    this.ui.confused.disabled = !types.includes("confused");
  },

  setProgress(ratio) {
    this.ui.progress.style.width = `${Math.round(ratio * 100)}%`;
  },

  setCam(state, text) {
    this.ui.cam.dataset.state = state;
    this.ui.camStatus.textContent = text;
    if (state !== "on") this.ui.meter.style.width = "0%";
  },

  setCamStatus(text, tone) {
    this.ui.camStatus.textContent = text;
    this.ui.cam.dataset.tone = tone;
  },

  setMeter(value) {
    const pct = Math.round(value * 100);
    this.ui.meter.style.width = `${pct}%`;
    this.ui.meter.dataset.tone = pct >= 70 ? "good" : pct >= 40 ? "warn" : "bad";
  },

  burst() {
    const host = $(".stage-wrap", this.dialog);
    for (let i = 0; i < 16; i += 1) {
      const star = document.createElement("span");
      star.className = "confetti";
      star.textContent = pick(["✦", "★", "✧", "●"]);
      star.style.left = `${15 + Math.random() * 70}%`;
      star.style.setProperty("--dx", `${(Math.random() - 0.5) * 280}px`);
      star.style.setProperty("--c", pick(["#7d68db", "#f3a277", "#ffd18f", "#73c19b"]));
      star.style.animationDelay = `${Math.random() * 0.2}s`;
      host.append(star);
      setTimeout(() => star.remove(), 1700);
    }
  },
};
