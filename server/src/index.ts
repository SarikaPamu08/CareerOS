import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import { centralErrorHandler, notFoundApiHandler } from "./http.js";
import { challengeRouter } from "./routes/challengeRoutes.js";
import { discoveryRouter } from "./routes/discoveryRoutes.js";
import { insightsRouter } from "./routes/insightsRoutes.js";
import { riyaRouter } from "./routes/riyaRoutes.js";
import { roadmapRouter } from "./routes/roadmapRoutes.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load root .env file in local environments (hosts like Render inject env vars directly)
for (const candidate of [
  path.resolve(__dirname, "../../.env"),
  path.resolve(__dirname, "../../../.env"),
  path.resolve(__dirname, "../../../../.env"),
]) {
  if (fs.existsSync(candidate)) {
    dotenv.config({ path: candidate });
    break;
  }
}

// Resolve built React client directory (client/dist) for single-service deployment
function resolveClientDistDir(): string | null {
  for (const candidate of [
    path.resolve(__dirname, "../../../../client/dist"), // from dist/server/src/index.js
    path.resolve(__dirname, "../../../client/dist"),
    path.resolve(__dirname, "../../client/dist"), // from tsx src/index.ts
    path.resolve(process.cwd(), "../client/dist"),
    path.resolve(process.cwd(), "client/dist"),
  ]) {
    if (fs.existsSync(path.join(candidate, "index.html"))) {
      return candidate;
    }
  }
  return null;
}

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(cors());
app.use(express.json());

// Mount all API routes under /api with uniform { ok, data, error } responses
app.use("/api", discoveryRouter);
app.use("/api", roadmapRouter);
app.use("/api", challengeRouter);
app.use("/api", insightsRouter);
app.use("/api/riya", riyaRouter);

// API 404 & centralized error handler
app.use("/api", notFoundApiHandler);
app.use(centralErrorHandler);

// Serve built React files in single-service mode (Render and local `npm start`)
const clientDistDir = resolveClientDistDir();
if (clientDistDir) {
  app.use(express.static(clientDistDir));
  app.get("*", (_req, res) => {
    res.sendFile(path.join(clientDistDir, "index.html"));
  });
}

app.listen(PORT, () => {
  console.log(`CareerOS server running at http://localhost:${PORT}`);
});

export default app;
