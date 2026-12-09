// Serveur de production : sert l'application construite (dist/) et l'API de la maîtresse.
// Utilisation : npm run serve  →  http://localhost:3000
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { handleApi } from "./tutor-api.js";

const root = fileURLToPath(new URL("..", import.meta.url));
const dist = join(root, "dist");
if (existsSync(join(root, ".env"))) process.loadEnvFile(join(root, ".env"));

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".bin": "application/octet-stream", ".svg": "image/svg+xml",
  ".png": "image/png", ".ico": "image/x-icon", ".woff2": "font/woff2",
};

const server = createServer((req, res) => {
  if (req.url.startsWith("/api/")) {
    req.url = req.url.slice(4);
    return handleApi(req, res);
  }
  const path = normalize(decodeURIComponent(req.url.split("?")[0])).replace(/^([/\\])+/, "");
  let file = join(dist, path);
  if (!file.startsWith(dist) || !existsSync(file) || statSync(file).isDirectory()) file = join(dist, "index.html");
  res.setHeader("Content-Type", TYPES[extname(file)] || "application/octet-stream");
  res.end(readFileSync(file));
});

const port = Number(process.env.PORT) || 3000;
server.listen(port, () => console.log(`Lumo est prêt : http://localhost:${port}`));
