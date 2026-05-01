import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = process.env.PORT || 3000;

  // Startup log
  const envKey = process.env.GEMINI_API_KEY || 
                 process.env.VITE_GEMINI_API_KEY || 
                 process.env.VITE_APP_ENGINE_TOKEN || 
                 process.env.GOOGLE_API_KEY ||
                 process.env.AI_KEY;

  console.log(`[UMUHINZI AI] Server starting in mode: ${process.env.NODE_ENV || 'development'}`);
  console.log(`[UMUHINZI AI] Checking for API keys in environment...`);
  
  const possibleKeys = [
    'GEMINI_API_KEY',
    'VITE_GEMINI_API_KEY',
    'VITE_APP_ENGINE_TOKEN',
    'GOOGLE_API_KEY',
    'AI_KEY',
    'API_KEY'
  ];

  let activeKey = "";
  let keySource = "None";

  for (const envKeyName of possibleKeys) {
    const val = process.env[envKeyName];
    if (val && val.trim().length > 5) {
      activeKey = val.trim();
      keySource = envKeyName;
      break;
    }
  }

  console.log(`[UMUHINZI AI] Server starting in mode: ${process.env.NODE_ENV || 'development'}`);
  
  if (!activeKey) {
    console.error("[UMUHINZI AI] CRITICAL SYSTEM FAILURE: No AI API Key detected in Environment.");
    console.error("[UMUHINZI AI] ACTION REQUIRED: Add GEMINI_API_KEY to your hosting environment variables and REDEPLOY.");
  } else {
    const masked = `${activeKey.substring(0, 4)}...${activeKey.substring(activeKey.length - 4)}`;
    console.log(`[UMUHINZI AI] Server Ready using ${keySource}: ${masked}`);
  }

  // API Routes
  app.get("/api/ai-config", (req, res) => {
    // Re-check environment in case they were updated without a full restart (some platforms allow this)
    let currentKey = "";
    let currentSource = "None";
    for (const k of possibleKeys) {
      if (process.env[k] && process.env[k]!.trim().length > 5) {
        currentKey = process.env[k]!.trim();
        currentSource = k;
        break;
      }
    }

    res.json({ 
      apiKey: currentKey,
      status: currentKey ? "configured" : "missing",
      detectedSource: currentSource
    });
  });

  const isProd = process.env.NODE_ENV === "production" || process.env.VERCEL === "1";

  if (!isProd) {
    // Only import vite in development to save memory/avoid crashes in prod environments
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    
    // Serve static files from the build output
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*all", (req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    } else {
      app.get("*all", (req, res) => {
        res.status(500).send("Build artifacts missing. Please run 'npm run build' first.");
      });
    }
  }

  // Bind to 0.0.0.0 for external access
  if (process.env.VERCEL !== "1") {
    app.listen(Number(PORT), "0.0.0.0", () => {
      console.log(`[UMUHINZI AI] Server running on port ${PORT} (${process.env.NODE_ENV || 'dev'} mode)`);
      console.log(`[UMUHINZI AI] AI config probe: http://localhost:${PORT}/api/ai-config`);
    });
  }

  return app;
}

const serverPromise = startServer().catch(err => {
  console.error("[UMUHINZI AI] Failed to initialize server:", err);
  process.exit(1);
});

export default serverPromise;
