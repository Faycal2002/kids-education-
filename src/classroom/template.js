// Structure HTML de la salle de classe (style « appel vidéo avec la maîtresse »).
export const CLASSROOM_HTML = `
<div class="cls">
  <header class="cls-top">
    <div class="cls-brand">
      <span class="brand-mark" aria-hidden="true">✦</span>
      <div><span class="cls-kicker" data-ref="subject"></span><strong data-ref="title"></strong></div>
    </div>
    <div class="cls-progress" aria-hidden="true"><span data-ref="progress"></span></div>
    <div class="cls-actions">
      <button class="chip-button" type="button" data-ref="voiceToggle"></button>
      <button class="chip-button" type="button" data-ref="quit">Quitter</button>
    </div>
  </header>

  <div class="cls-main">
    <section class="teacher-panel" aria-label="Lumi, ta maîtresse">
      <div class="scene" aria-hidden="true">
        <div class="scene-window"><span></span></div>
        <div class="scene-shelf"><i></i><i></i><i></i><i></i></div>
        <div class="scene-plant"></div>
      </div>
      <div class="teacher" data-ref="avatar" data-gesture="none"></div>
      <div class="teacher-name">Lumi <span>ta maîtresse</span></div>

      <div class="child-cam" data-ref="cam" data-state="off">
        <video data-ref="video" playsinline muted></video>
        <span class="cam-off-icon" aria-hidden="true">📷</span>
        <div class="cam-meter" aria-hidden="true"><span data-ref="meter"></span></div>
        <span class="cam-status" data-ref="camStatus">Caméra éteinte</span>
      </div>

      <div class="subtitle" aria-live="polite">
        <p data-ref="subtitle"></p>
        <div class="subtitle-chips" data-ref="chips"></div>
      </div>
    </section>

    <section class="stage-wrap">
      <div class="stage" data-ref="stage"></div>

      <div class="board-overlay" data-ref="board" hidden>
        <div class="board-head">
          <strong>✎ Le tableau de Lumi</strong>
          <div class="board-tools" data-ref="boardTools"></div>
        </div>
        <div class="board-surface" data-ref="boardSurface"></div>
        <div class="board-foot">
          <button type="button" class="ghost-button on-dark" data-ref="boardReplay">↻ Encore une fois</button>
          <button type="button" class="big-button chalk" data-ref="boardDone">J’ai compris ! ✓</button>
        </div>
      </div>

      <div class="pause-overlay" data-ref="pause" hidden>
        <div class="pause-card">
          <div data-ref="pauseBox"></div>
          <button type="button" class="big-button" data-ref="pauseResume">Je suis là !</button>
        </div>
      </div>
    </section>
  </div>

  <footer class="dock">
    <button type="button" class="dock-btn" data-ref="repeat" disabled>↻ Répète</button>
    <div class="mic-zone">
      <button type="button" class="mic-btn" data-ref="mic" data-state="idle">
        <span class="mic-icon" aria-hidden="true">🎤</span>
        <span data-ref="micLabel">Parle-moi</span>
      </button>
      <p class="heard" data-ref="heard" aria-live="polite"></p>
    </div>
    <button type="button" class="dock-btn help" data-ref="confused" disabled>🤔 Je n’ai pas compris</button>
  </footer>
</div>`;
