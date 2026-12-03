import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import express from "express";
import cors from "cors";

// Load environment variables from the root .env file (one folder above server/)
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const app = express();
const PORT = Number(process.env.PORT) || 3001;

// Allow JSON request bodies and cross-origin requests during local development
app.use(cors());
app.use(express.json());

// Health-check route to verify the backend is running and .env is loaded
app.get("/api/health", (_req, res) => {
  const hasGeminiKey = Boolean(
    process.env.GEMINI_API_KEY &&
      process.env.GEMINI_API_KEY !== "your_key_here"
  );

  res.json({
    status: "ok",
    service: "CareerOS API",
    geminiKeyConfigured: hasGeminiKey,
    timestamp: new Date().toISOString(),
  });
});

// Note: All Gemini (@google/genai) calls will live on the server in upcoming steps
// so GEMINI_API_KEY is never exposed to the browser.

app.listen(PORT, () => {
  console.log(`CareerOS server running at http://localhost:${PORT}`);
});

