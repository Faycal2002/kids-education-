// Stockage local (localStorage) : les données restent sur cet appareil.
const KEYS = {
  child: "lumo.child",
  settings: "lumo.settings",
  face: "lumo.faceProfile",
  sessions: "lumo.sessions",
};

const read = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};
const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));

const DEFAULT_SETTINGS = {
  configured: false, // l'accueil parent a-t-il été fait ?
  camera: true, // suivi de la concentration
  face: true, // reconnaissance du visage
  mic: true, // l'enfant peut parler à la maîtresse
  ai: true, // questions libres envoyées à l'IA
  voice: true, // la maîtresse parle à voix haute
};

export const store = {
  child: () => read(KEYS.child, { name: "Camille", gender: "f" }),
  setChild: (child) => write(KEYS.child, child),

  settings: () => ({ ...DEFAULT_SETTINGS, ...read(KEYS.settings, {}) }),
  setSettings(patch) {
    write(KEYS.settings, { ...this.settings(), ...patch });
  },

  faceProfile: () => read(KEYS.face, null),
  setFaceProfile: (profile) => write(KEYS.face, profile),
  clearFaceProfile: () => localStorage.removeItem(KEYS.face),

  sessions: () => read(KEYS.sessions, []),
  addSession(session) {
    write(KEYS.sessions, [...this.sessions(), session].slice(-40));
  },

  clearAll: () => Object.values(KEYS).forEach((key) => localStorage.removeItem(key)),
};

/** Accord masculin / féminin selon l'enfant. */
export const g = (masculine, feminine) => (store.child().gender === "m" ? masculine : feminine);
export const childName = () => store.child().name || "toi";
