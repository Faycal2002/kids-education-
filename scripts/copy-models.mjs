// Copie les modèles de vision (détection, expressions, reconnaissance du visage)
// dans public/models pour qu'ils soient servis en local : chargement rapide, sans CDN.
import { cpSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = join(root, "node_modules", "@vladmandic", "face-api", "model");
const target = join(root, "public", "models");
const wanted = ["tiny_face_detector", "face_landmark_68_model", "face_expression", "face_recognition"];

if (!existsSync(source)) {
  console.warn("[lumo] Modèles de vision introuvables : lancez « npm install ».");
  process.exit(0);
}
mkdirSync(target, { recursive: true });
let copied = 0;
for (const file of readdirSync(source)) {
  if (wanted.some((name) => file.startsWith(name))) {
    cpSync(join(source, file), join(target, file));
    copied += 1;
  }
}
console.log(`[lumo] ${copied} fichiers de modèles copiés dans public/models`);
