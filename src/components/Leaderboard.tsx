import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { LeaderboardEntry, GridSize, ThemeSkin } from "../types";
import { audioSynth } from "../audio";
import { Trophy, Globe, User, Clock, Calendar, RefreshCw, X, Award } from "lucide-react";

interface LeaderboardProps {
  score: number;
  maxTile: number;
  gridSize: GridSize;
  currentTheme: ThemeSkin;
  isOpen: boolean;
  onClose: () => void;
  onPlayClick: () => void;
}

export const Leaderboard: React.FC<LeaderboardProps> = ({
  score,
  maxTile,
  gridSize,
  currentTheme,
  isOpen,
  onClose,
  onPlayClick,
}) => {
  const [activeTab, setActiveTab] = useState<"global" | "local">("global");
  const [globalScores, setGlobalScores] = useState<LeaderboardEntry[]>([]);
  const [localScores, setLocalScores] = useState<any[]>([]);
  const [username, setUsername] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Load local scores from localStorage
  const loadLocalScores = () => {
    try {
      const stored = localStorage.getItem("retro_2048_local_scores");
      if (stored) {
        const parsed = JSON.parse(stored);
        setLocalScores(parsed.sort((a: any, b: any) => b.score - a.score).slice(0, 15));
      }
    } catch (e) {
      console.error("Failed to load local scores", e);
    }
  };

  // Fetch global scores
  const fetchGlobalScores = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/leaderboard");
      if (res.ok) {
        const data = await res.json();
        setGlobalScores(data);
      } else {
        setError("获取在线排行榜失败");
      }
    } catch (e) {
      setError("网络错误，无法连接至排行榜服务器");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadLocalScores();
    fetchGlobalScores();
    
    // Autofill username if previously saved
    const savedName = localStorage.getItem("retro_2048_username");
    if (savedName) {
      setUsername(savedName);
    }
  }, [isOpen]);

  const handleSubmitScore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) return;

    audioSynth.playClick();
    setIsSubmitting(true);
    setError(null);

    try {
      const payload = {
        username: username.trim(),
        score,
        maxTile,
        gridSize,
        theme: currentTheme.name,
      };

      const res = await fetch("/api/leaderboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const data = await res.json();
        setGlobalScores(data.leaderboard || []);
        setIsSubmitted(true);
        localStorage.setItem("retro_2048_username", username.trim());
        
        // Save to local score history too
        const stored = localStorage.getItem("retro_2048_local_scores") || "[]";
        const localList = JSON.parse(stored);
        localList.push({
          id: Date.now().toString(),
          username: username.trim(),
          score,
          maxTile,
          gridSize,
          theme: currentTheme.name,
          date: new Date().toISOString(),
        });
        localStorage.setItem("retro_2048_local_scores", JSON.stringify(localList));
        loadLocalScores();
      } else {
        setError("提交成绩失败，请重试");
      }
    } catch (e) {
      setError("网络故障，成绩提交失败");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div id="leaderboard_overlay" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        id="leaderboard_modal"
        className={`w-full max-w-lg p-6 overflow-hidden rounded-2xl shadow-2xl flex flex-col max-h-[85vh] ${
          currentTheme.id === "retro"
            ? "bg-zinc-950 border-4 border-green-500 text-green-400 font-mono"
            : currentTheme.id === "cyberpunk"
            ? "bg-slate-900 border border-pink-500 text-pink-100 font-sans"
            : currentTheme.id === "cozy"
            ? "bg-amber-50 border border-amber-200 text-stone-800 font-sans"
            : currentTheme.id === "zen"
            ? "bg-white border-2 border-zinc-950 text-zinc-900 font-serif"
            : currentTheme.id === "pastels"
            ? "bg-white border border-pink-200 text-pink-950 font-sans"
            : "bg-orange-50 border border-amber-100 text-amber-950 font-sans"
        }`}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between mb-4 pb-2 border-b border-current/20">
          <div className="flex items-center gap-2">
            <Trophy className="w-6 h-6 animate-bounce text-amber-500" />
            <h2 className="text-xl font-black tracking-tight">2048 荣耀排行榜</h2>
          </div>
          <button
            id="close_leaderboard"
            onClick={() => {
              audioSynth.playClick();
              onClose();
            }}
            className="p-1 hover:opacity-80 transition duration-150 rounded"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Submit Score Form (Only if active score is non-zero and not yet submitted) */}
        {score > 0 && !isSubmitted && (
          <div className="p-4 mb-4 border rounded-xl bg-current/5 border-current/20">
            <h3 className="text-sm font-bold flex items-center gap-1 mb-2">
              <Award className="w-4 h-4 text-yellow-500" /> 
              恭喜！获得 {score} 分 (最大方块: {maxTile})
            </h3>
            <form onSubmit={handleSubmitScore} className="flex gap-2">
              <input
                id="username_input"
                type="text"
                maxLength={12}
                placeholder="输入你的游戏昵称..."
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className={`flex-1 px-3 py-1.5 text-sm border focus:outline-none focus:ring-2 ${
                  currentTheme.id === "retro"
                    ? "bg-zinc-900 border-green-700 text-green-300 focus:ring-green-500"
                    : currentTheme.id === "cyberpunk"
                    ? "bg-slate-950 border-cyan-800 text-cyan-300 focus:ring-cyan-500"
                    : "bg-white border-gray-300 text-gray-900 focus:ring-amber-500 rounded-lg"
                }`}
              />
              <button
                id="submit_score_btn"
                type="submit"
                disabled={isSubmitting || !username.trim()}
                className={`px-4 py-1.5 text-xs font-bold transition duration-150 flex items-center gap-1 shrink-0 ${
                  currentTheme.id === "retro"
                    ? "bg-green-700 hover:bg-green-600 text-black border-2 border-green-300"
                    : currentTheme.id === "cyberpunk"
                    ? "bg-pink-600 hover:bg-pink-500 text-white shadow-[0_0_8px_rgba(236,72,153,0.5)] rounded-lg"
                    : currentTheme.id === "cozy"
                    ? "bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg"
                    : currentTheme.id === "zen"
                    ? "bg-zinc-950 hover:bg-zinc-800 text-white"
                    : currentTheme.id === "pastels"
                    ? "bg-pink-400 hover:bg-pink-500 text-white rounded-lg"
                    : "bg-amber-600 hover:bg-amber-700 text-white rounded-lg"
                }`}
              >
                {isSubmitting ? "提交中..." : "提交成绩"}
              </button>
            </form>
            {error && <p className="text-xs text-red-500 mt-2 font-semibold">{error}</p>}
          </div>
        )}

        {isSubmitted && (
          <div className="p-3 mb-4 rounded-xl bg-green-500/10 border border-green-500/30 text-xs font-bold text-center">
            🎉 成绩已成功上传至全球排行榜！
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-2 mb-4">
          <button
            id="tab_global_scores"
            onClick={() => {
              audioSynth.playClick();
              setActiveTab("global");
            }}
            className={`flex-1 py-2 text-xs font-black tracking-wider flex items-center justify-center gap-1 border-b-2 transition duration-150 ${
              activeTab === "global"
                ? "border-current opacity-100"
                : "border-transparent opacity-40 hover:opacity-70"
            }`}
          >
            <Globe className="w-4 h-4" /> 全球在线排行
          </button>
          <button
            id="tab_local_scores"
            onClick={() => {
              audioSynth.playClick();
              setActiveTab("local");
              loadLocalScores();
            }}
            className={`flex-1 py-2 text-xs font-black tracking-wider flex items-center justify-center gap-1 border-b-2 transition duration-150 ${
              activeTab === "local"
                ? "border-current opacity-100"
                : "border-transparent opacity-40 hover:opacity-70"
            }`}
          >
            <User className="w-4 h-4" /> 本地历史成绩
          </button>
        </div>

        {/* Refresh button for Global */}
        {activeTab === "global" && (
          <div className="flex justify-end mb-2">
            <button
              id="refresh_global_scores"
              onClick={() => {
                audioSynth.playClick();
                fetchGlobalScores();
              }}
              className="p-1 text-xs hover:opacity-80 flex items-center gap-1 opacity-70 transition"
              disabled={isLoading}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
              刷新
            </button>
          </div>
        )}

        {/* List Content */}
        <div className="flex-1 overflow-y-auto pr-1">
          {activeTab === "global" ? (
            isLoading ? (
              <div className="flex flex-col items-center justify-center py-12 gap-2">
                <RefreshCw className="w-8 h-8 animate-spin opacity-50" />
                <p className="text-sm opacity-50">正在获取最新在线榜单...</p>
              </div>
            ) : error && globalScores.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-sm text-red-500 mb-2">{error}</p>
                <button
                  id="retry_fetch_btn"
                  onClick={fetchGlobalScores}
                  className="px-3 py-1 text-xs border border-current rounded hover:bg-current/10"
                >
                  重试加载
                </button>
              </div>
            ) : globalScores.length === 0 ? (
              <div className="text-center py-12 opacity-50 text-sm">
                目前还没有全球榜单记录，快去创造历史吧！
              </div>
            ) : (
              <div className="space-y-1.5">
                {globalScores.map((entry, idx) => (
                  <div
                    key={entry.id || idx}
                    className={`flex items-center justify-between p-2.5 rounded-lg border border-current/10 bg-current/5 ${
                      idx === 0
                        ? "border-yellow-500/50 bg-yellow-500/5"
                        : idx === 1
                        ? "border-slate-400/50 bg-slate-400/5"
                        : idx === 2
                        ? "border-amber-600/50 bg-amber-600/5"
                        : ""
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`w-6 text-center font-extrabold shrink-0 text-sm ${
                        idx === 0 ? "text-yellow-500 text-base" : idx === 1 ? "text-slate-400" : idx === 2 ? "text-amber-600" : "opacity-60"
                      }`}>
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="font-extrabold text-sm truncate">{entry.username}</p>
                        <p className="text-[10px] opacity-60 flex items-center gap-1">
                          <span>{entry.gridSize}x{entry.gridSize} 模式</span>
                          <span>•</span>
                          <span>{entry.theme}</span>
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-black text-sm text-yellow-500">{entry.score.toLocaleString()}</p>
                      <p className="text-[9px] opacity-50 flex items-center justify-end gap-0.5">
                        <Clock className="w-2.5 h-2.5" />
                        {new Date(entry.date).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : (
            localScores.length === 0 ? (
              <div className="text-center py-12 opacity-50 text-sm flex flex-col items-center gap-2">
                <Award className="w-8 h-8 opacity-40" />
                <span>暂无本地历史成绩，先玩一局吧！</span>
              </div>
            ) : (
              <div className="space-y-1.5">
                {localScores.map((entry, idx) => (
                  <div
                    key={entry.id || idx}
                    className="flex items-center justify-between p-2.5 rounded-lg border border-current/10 bg-current/5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-5 text-center font-bold opacity-60 text-xs">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold text-sm truncate">{entry.username || "本地玩家"}</p>
                        <p className="text-[10px] opacity-60 flex items-center gap-1">
                          <span>{entry.gridSize}x{entry.gridSize} 网格</span>
                          <span>•</span>
                          <span>最大方块: {entry.maxTile}</span>
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-extrabold text-sm">{entry.score.toLocaleString()}</p>
                      <p className="text-[9px] opacity-50 flex items-center justify-end gap-0.5">
                        <Calendar className="w-2.5 h-2.5" />
                        {new Date(entry.date).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )
          )}
        </div>

        {/* Close Button / Bottom Info */}
        <div className="mt-4 pt-3 border-t border-current/10 flex justify-between items-center text-[10px] opacity-60">
          <span>2048 创意音效皮肤版 v1.0</span>
          <span>不用API服务器直接上线</span>
        </div>
      </motion.div>
    </div>
  );
};
