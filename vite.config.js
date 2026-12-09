import { defineConfig, loadEnv } from "vite";
import { handleApi } from "./server/tutor-api.js";

export default defineConfig(({ mode }) => {
  // Rend ANTHROPIC_API_KEY (fichier .env) disponible pour l'API côté serveur uniquement.
  for (const [key, value] of Object.entries(loadEnv(mode, process.cwd(), "ANTHROPIC_"))) {
    process.env[key] ??= value;
  }

  const tutorApi = {
    name: "lumo-tutor-api",
    configureServer(server) {
      server.middlewares.use("/api", handleApi);
    },
    configurePreviewServer(server) {
      server.middlewares.use("/api", handleApi);
    },
  };

  return {
    plugins: [tutorApi],
    server: { port: 5173, open: true },
    build: { chunkSizeWarningLimit: 2000 },
  };
});
