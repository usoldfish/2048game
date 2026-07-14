import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";

interface LeaderboardEntry {
  id: string;
  username: string;
  score: number;
  maxTile: number;
  gridSize: number;
  theme: string;
  date: string;
}

const app = express();
const PORT = 3000;
const LEADERBOARD_FILE = path.join(process.cwd(), "leaderboard.json");

app.use(express.json());

// Helper to read leaderboard
const readLeaderboard = (): LeaderboardEntry[] => {
  try {
    if (fs.existsSync(LEADERBOARD_FILE)) {
      const data = fs.readFileSync(LEADERBOARD_FILE, "utf-8");
      return JSON.parse(data);
    }
  } catch (error) {
    console.error("Error reading leaderboard file:", error);
  }
  return [
    { id: "1", username: "RetroKing", score: 20480, maxTile: 2048, gridSize: 4, theme: "Retro Arcade", date: "2026-07-14T01:00:00.000Z" },
    { id: "2", username: "NeonGrid", score: 16384, maxTile: 1024, gridSize: 4, theme: "Neon Cyberpunk", date: "2026-07-14T02:00:00.000Z" },
    { id: "3", username: "WoodCutter", score: 8192, maxTile: 512, gridSize: 4, theme: "Warm Cozy Wood", date: "2026-07-14T03:00:00.000Z" },
    { id: "4", username: "Minimalist", score: 4096, maxTile: 256, gridSize: 3, theme: "Minimalist Ink", date: "2026-07-14T04:00:00.000Z" }
  ];
};

// Helper to write leaderboard
const writeLeaderboard = (data: LeaderboardEntry[]) => {
  try {
    fs.writeFileSync(LEADERBOARD_FILE, JSON.stringify(data, null, 2), "utf-8");
  } catch (error) {
    console.error("Error writing leaderboard file:", error);
  }
};

// GET top scores
app.get("/api/leaderboard", (req, res) => {
  const list = readLeaderboard();
  const sorted = list.sort((a, b) => b.score - a.score).slice(0, 50);
  res.json(sorted);
});

// POST score
app.post("/api/leaderboard", (req, res) => {
  const { username, score, maxTile, gridSize, theme } = req.body;

  if (!username || typeof score !== "number" || typeof gridSize !== "number") {
    res.status(400).json({ error: "Invalid data submitted" });
    return;
  }

  const cleanUsername = String(username).substring(0, 16).trim() || "Anonymous";
  const newEntry: LeaderboardEntry = {
    id: Date.now().toString() + Math.random().toString(36).substring(2, 5),
    username: cleanUsername,
    score,
    maxTile: Number(maxTile) || 0,
    gridSize,
    theme: String(theme || "Default"),
    date: new Date().toISOString()
  };

  const list = readLeaderboard();
  list.push(newEntry);
  
  // Sort and limit to top 100 to prevent infinite file growth
  const sorted = list.sort((a, b) => b.score - a.score).slice(0, 100);
  writeLeaderboard(sorted);

  res.json({ success: true, entry: newEntry, leaderboard: sorted.slice(0, 50) });
});

// Setup Vite Dev Server / Prod Serving
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
