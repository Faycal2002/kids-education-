// Premier lancement : le parent règle le prénom et les autorisations, une seule fois.
import { $, esc, emit } from "../core/dom.js";
import { store } from "../core/store.js";

const PERMISSIONS = [
  ["camera", "📷", "Caméra", "Lumi voit si l’enfant est concentré, pour l’encourager. Analyse sur cet appareil, aucune image envoyée."],
  ["face", "🙂", "Reconnaître son visage", "Lumi dit bonjour à l’enfant par son prénom. L’empreinte reste dans ce navigateur."],
  ["mic", "🎤", "Micro", "L’enfant peut répondre et poser des questions à voix haute (transcription par le navigateur)."],
  ["ai", "✨", "Questions libres", "Les questions hors leçon sont répondues par une IA (Claude). Seul le texte est envoyé, sans nom."],
];

export const onboarding = {
  init(dialog) {
    this.dialog = dialog;
    dialog.addEventListener("cancel", (event) => event.preventDefault());
  },

  open() {
    const child = store.child();
    const settings = store.settings();
    this.dialog.innerHTML = `
      <form class="onboarding" data-form>
        <div class="onb-hero">
          <div class="onb-teacher" aria-hidden="true">👩🏽‍🏫</div>
          <div>
            <p class="panel-kicker">BIENVENUE SUR LUMO</p>
            <h2>Voici Lumi, la maîtresse de votre enfant</h2>
            <p>Elle fait la leçon à voix haute, écoute votre enfant, l’aide quand il ne comprend pas, et vous fait un bilan à la fin.</p>
          </div>
        </div>

        <div class="onb-child">
          <label>Prénom de l’enfant<input name="name" value="${esc(child.name)}" maxlength="30" required /></label>
          <label>C’est<select name="gender">
            <option value="f" ${child.gender !== "m" ? "selected" : ""}>une fille</option>
            <option value="m" ${child.gender === "m" ? "selected" : ""}>un garçon</option>
          </select></label>
        </div>

        <p class="onb-title">Ce que Lumi peut utiliser <span>(modifiable à tout moment dans l’Espace parent)</span></p>
        <div class="onb-perms">
          ${PERMISSIONS.map(([key, icon, title, text]) => `
            <label class="perm">
              <input type="checkbox" name="${key}" ${settings[key] ? "checked" : ""} />
              <span class="perm-icon" aria-hidden="true">${icon}</span>
              <span class="perm-text"><strong>${title}</strong><small>${text}</small></span>
            </label>`).join("")}
        </div>

        <div class="onb-actions">
          <button class="big-button" type="submit">C’est parti ! →</button>
        </div>
      </form>`;
    $("[data-form]", this.dialog).addEventListener("submit", (event) => {
      event.preventDefault();
      const data = new FormData(event.target);
      store.setChild({ name: String(data.get("name")).trim() || "Camille", gender: data.get("gender") });
      store.setSettings({
        configured: true,
        camera: data.has("camera"),
        face: data.has("camera") && data.has("face"),
        mic: data.has("mic"),
        ai: data.has("ai"),
      });
      this.dialog.close();
      emit("lumo:child-changed");
      emit("lumo:settings-changed");
    });
    this.dialog.showModal();
  },
};
