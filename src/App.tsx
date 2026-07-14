import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Tile, GridSize, ThemeSkin } from "./types";
import { THEMES } from "./themes";
import { audioSynth } from "./audio";
import {
  createEmptyGrid,
  spawnRandomTile,
  moveGrid,
  checkGameOver,
  cloneTiles,
  restoreGrid,
} from "./gameLogic";
import { GridBoard } from "./components/GridBoard";
import { Leaderboard } from "./components/Leaderboard";
import {
  Volume2,
  VolumeX,
  Trophy,
  RotateCcw,
  Undo2,
  Info,
  ChevronRight,
  Sparkles,
  Zap,
} from "lucide-react";

export default function App() {
  // Game board states
  const [gridSize, setGridSize] = useState<GridSize>(4);
  const [grid, setGrid] = useState<(Tile | null)[][]>([]);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(0);
  const [isGameOver, setIsGameOver] = useState(false);
  const [isGameWon, setIsGameWon] = useState(false);
  const [hasDismissedVictory, setHasDismissedVictory] = useState(false);

  // Undo memory state (max 3 undos)
  const [history, setHistory] = useState<{ grid: Tile[]; score: number }[]>([]);

  // Sound and Visual Skin states
  const [activeTheme, setActiveTheme] = useState<ThemeSkin>(THEMES[0]);
  const [isMuted, setIsMuted] = useState(false);
  
  // UI Panels
  const [isLeaderboardOpen, setIsLeaderboardOpen] = useState(false);
  const [isInfoOpen, setIsInfoOpen] = useState(false);

  // Load custom user preferences on startup
  useEffect(() => {
    // 1. Mute setting
    const savedMute = localStorage.getItem("retro_2048_audio_muted");
    if (savedMute !== null) {
      const parsedMute = savedMute === "true";
      setIsMuted(parsedMute);
      audioSynth.setMute(parsedMute);
    }

    // 2. Theme skin setting
    const savedThemeId = localStorage.getItem("retro_2048_selected_theme");
    if (savedThemeId) {
      const matchedTheme = THEMES.find((t) => t.id === savedThemeId);
      if (matchedTheme) {
        setActiveTheme(matchedTheme);
      }
    }

    // 3. Grid size setting
    const savedSize = localStorage.getItem("retro_2048_grid_size");
    if (savedSize) {
      const parsedSize = parseInt(savedSize, 10) as GridSize;
      if ([3, 4, 5].includes(parsedSize)) {
        setGridSize(parsedSize);
      }
    }
  }, []);

  // Update best score when gridSize changes
  useEffect(() => {
    const savedBest = localStorage.getItem(`retro_2048_best_score_${gridSize}`);
    if (savedBest) {
      setBestScore(parseInt(savedBest, 10));
    } else {
      setBestScore(0);
    }
    initNewGame(gridSize);
  }, [gridSize]);

  // Save grid size preference
  const handleGridSizeChange = (size: GridSize) => {
    audioSynth.playClick();
    setGridSize(size);
    localStorage.setItem("retro_2048_grid_size", size.toString());
  };

  // Initialize fresh game
  const initNewGame = (size: GridSize = gridSize) => {
    let empty = createEmptyGrid(size);
    // Spawn two initial tiles
    empty = spawnRandomTile(empty);
    empty = spawnRandomTile(empty);

    setGrid(empty);
    setScore(0);
    setIsGameOver(false);
    setIsGameWon(false);
    setHasDismissedVictory(false);
    setHistory([]); // Reset undo history
  };

  // Check if grid has a 2048 tile to trigger victory
  const checkVictory = (currentGrid: (Tile | null)[][]) => {
    if (isGameWon || hasDismissedVictory) return;
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        if (currentGrid[r][c]?.value === 2048) {
          setIsGameWon(true);
          audioSynth.playVictory();
          return;
        }
      }
    }
  };

  // Trigger movement
  const handleMove = useCallback(
    (direction: "LEFT" | "RIGHT" | "UP" | "DOWN") => {
      if (isGameOver) return;

      // Clone current state for undo BEFORE applying movement
      const previousTiles = cloneTiles(grid);
      const previousScore = score;

      const { newGrid, scoreGained, moved } = moveGrid(grid, direction);

      if (moved) {
        audioSynth.playMove();

        // Spawn new random tile on success
        let updatedGrid = spawnRandomTile(newGrid);
        
        // Accumulate score
        const nextScore = score + scoreGained;
        setScore(nextScore);

        // Update high score in state and storage if beaten
        if (nextScore > bestScore) {
          setBestScore(nextScore);
          localStorage.setItem(`retro_2048_best_score_${gridSize}`, nextScore.toString());
        }

        // Push previous state to undo history stack (max 3 stack depth)
        setHistory((prev) => {
          const updated = [...prev, { grid: previousTiles, score: previousScore }];
          if (updated.length > 3) {
            updated.shift(); // remove oldest undo step
          }
          return updated;
        });

        // Check if double-merge resulted in merge score sound
        if (scoreGained > 0) {
          audioSynth.playMerge();
        }

        setGrid(updatedGrid);

        // Check victory (2048 tile)
        checkVictory(updatedGrid);

        // Check game over
        if (checkGameOver(updatedGrid)) {
          setIsGameOver(true);
          audioSynth.playGameOver();
          
          // Auto trigger local score submission on game over
          saveLocalHistoryScore(nextScore, updatedGrid);
        }
      }
    },
    [grid, score, bestScore, gridSize, isGameOver, isGameWon, hasDismissedVictory]
  );

  // Save current score locally to local history lists
  const saveLocalHistoryScore = (finalScore: number, finalGrid: (Tile | null)[][]) => {
    try {
      // Find max tile
      let maxVal = 0;
      finalGrid.forEach((row) => {
        row.forEach((cell) => {
          if (cell && cell.value > maxVal) {
            maxVal = cell.value;
          }
        });
      });

      const stored = localStorage.getItem("retro_2048_local_scores") || "[]";
      const localList = JSON.parse(stored);
      
      const savedName = localStorage.getItem("retro_2048_username") || "本地玩家";
      localList.push({
        id: Date.now().toString(),
        username: savedName,
        score: finalScore,
        maxTile: maxVal,
        gridSize: gridSize,
        theme: activeTheme.name,
        date: new Date().toISOString(),
      });

      // Save top 100 locally
      localStorage.setItem("retro_2048_local_scores", JSON.stringify(localList.slice(-100)));
    } catch (e) {
      console.error("Failed to save local history score", e);
    }
  };

  // Trigger undo last move
  const handleUndo = () => {
    if (history.length === 0) return;
    
    audioSynth.playClick();
    
    const lastState = history[history.length - 1];
    const restored = restoreGrid(lastState.grid, gridSize);

    setGrid(restored);
    setScore(lastState.score);
    setIsGameOver(false);
    
    // Decrease stack
    setHistory((prev) => prev.slice(0, -1));
  };

  // Toggle audio mute status
  const toggleMute = () => {
    const nextMuteState = !isMuted;
    setIsMuted(nextMuteState);
    audioSynth.setMute(nextMuteState);
    localStorage.setItem("retro_2048_audio_muted", nextMuteState.toString());
    
    if (!nextMuteState) {
      // Play brief high pitch click so user confirms sound is working
      audioSynth.playClick();
    }
  };

  // Switch visual theme skin
  const handleThemeChange = (theme: ThemeSkin) => {
    audioSynth.playClick();
    setActiveTheme(theme);
    localStorage.setItem("retro_2048_selected_theme", theme.id);
  };

  // Get max tile currently on board
  const getMaxTile = (): number => {
    let max = 0;
    grid.forEach((row) => {
      row.forEach((cell) => {
        if (cell && cell.value > max) {
          max = cell.value;
        }
      });
    });
    return max;
  };

  return (
    <div
      id="main_viewport"
      className={`min-h-screen w-full flex flex-col items-center justify-between p-4 md:p-6 transition-all duration-300 ${activeTheme.bgClass} ${activeTheme.fontClass}`}
    >
      {/* 1. Header Area (App logo, score tracking, settings) */}
      <header className="w-full max-w-[420px] flex flex-col gap-3 mt-2">
        <div className="flex items-center justify-between">
          <div className="flex flex-col">
            <h1 className="text-3xl font-black tracking-tighter flex items-center gap-1.5 leading-none">
              <Sparkles className="w-6 h-6 text-yellow-500 animate-spin-slow" />
              <span>2048</span>
              <span className={`text-xs uppercase px-1.5 py-0.5 border border-current font-mono rounded ${activeTheme.accentText}`}>
                PRO
              </span>
            </h1>
            <p className="text-[10px] opacity-70 mt-1 font-mono tracking-tight">
              多种主题皮肤 • 经典合成音效
            </p>
          </div>

          <div className="flex items-center gap-2">
            {/* Audio Toggle */}
            <button
              id="audio_toggle"
              onClick={toggleMute}
              title={isMuted ? "开启音效" : "静音"}
              className={`p-2 border border-current/20 rounded-xl hover:bg-current/5 transition-all relative group`}
            >
              {isMuted ? <VolumeX className="w-5 h-5 text-red-500" /> : <Volume2 className="w-5 h-5" />}
              <span className="absolute -bottom-8 left-1/2 -translate-x-1/2 scale-0 group-hover:scale-100 bg-black text-white text-[9px] px-1.5 py-0.5 rounded transition duration-150 whitespace-nowrap z-30">
                {isMuted ? "静音中" : "已开启音效"}
              </span>
            </button>

            {/* Instruction Panel Trigger */}
            <button
              id="info_toggle"
              onClick={() => {
                audioSynth.playClick();
                setIsInfoOpen(true);
              }}
              title="玩法说明"
              className="p-2 border border-current/20 rounded-xl hover:bg-current/5 transition-all"
            >
              <Info className="w-5 h-5" />
            </button>

            {/* Global Leaderboard Panel Trigger */}
            <button
              id="leaderboard_toggle"
              onClick={() => {
                audioSynth.playClick();
                setIsLeaderboardOpen(true);
              }}
              className="p-2 bg-yellow-500 hover:bg-yellow-600 text-zinc-950 font-bold rounded-xl transition-all shadow flex items-center justify-center"
              title="查看排行榜"
            >
              <Trophy className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 2. Score Dashboard Blocks */}
        <div className="grid grid-cols-2 gap-3">
          <div className={`p-2.5 rounded-2xl flex flex-col items-center justify-center text-center ${activeTheme.cardBgClass}`}>
            <span className="text-[9px] uppercase tracking-wider font-bold opacity-60">
              当前得分
            </span>
            <span id="current_score" className="text-2xl font-black leading-tight tracking-tight text-amber-500">
              {score.toLocaleString()}
            </span>
          </div>

          <div className={`p-2.5 rounded-2xl flex flex-col items-center justify-center text-center relative overflow-hidden ${activeTheme.cardBgClass}`}>
            <span className="text-[9px] uppercase tracking-wider font-bold opacity-60 flex items-center gap-1">
              <Zap className="w-3 h-3 text-yellow-500" /> Best ({gridSize}x{gridSize})
            </span>
            <span id="best_score" className="text-2xl font-black leading-tight tracking-tight">
              {bestScore.toLocaleString()}
            </span>
          </div>
        </div>

        {/* 3. Operational controls (Grid Size Switch, Undo & Restart buttons) */}
        <div className="flex items-center justify-between gap-2 py-1">
          {/* Grid Selector */}
          <div className="flex bg-current/5 p-1 rounded-xl border border-current/10">
            {([3, 4, 5] as GridSize[]).map((size) => (
              <button
                key={`size-${size}`}
                id={`grid_size_selector_${size}`}
                onClick={() => handleGridSizeChange(size)}
                className={`px-3 py-1 text-xs font-bold transition duration-150 rounded-lg ${
                  gridSize === size
                    ? "bg-current text-white/95 shadow-sm"
                    : "opacity-60 hover:opacity-100 text-current"
                }`}
              >
                {size}x{size}
              </button>
            ))}
          </div>

          {/* Action buttons (Undo, Reset) */}
          <div className="flex items-center gap-2">
            <button
              id="undo_move_btn"
              onClick={handleUndo}
              disabled={history.length === 0}
              className={`p-2 rounded-xl transition duration-150 border border-current/20 hover:bg-current/5 flex items-center justify-center relative ${
                history.length === 0 ? "opacity-30 cursor-not-allowed" : "opacity-100"
              }`}
              title="撤销上一步"
            >
              <Undo2 className="w-4 h-4" />
              {history.length > 0 && (
                <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white font-mono font-bold text-[9px] w-4 h-4 rounded-full flex items-center justify-center scale-90">
                  {history.length}
                </span>
              )}
            </button>

            <button
              id="restart_game_btn"
              onClick={() => {
                audioSynth.playClick();
                initNewGame(gridSize);
              }}
              className={`p-2 rounded-xl transition duration-150 border border-current/20 hover:bg-current/5 flex items-center justify-center`}
              title="重新开始"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* 4. Active Interactive Grid Board */}
      <main className="w-full flex-1 flex items-center justify-center my-4">
        <GridBoard
          grid={grid}
          size={gridSize}
          currentTheme={activeTheme}
          onMove={handleMove}
          isGameOver={isGameOver}
          isGameWon={isGameWon}
          onRestart={() => initNewGame(gridSize)}
        />
      </main>

      {/* 5. Theme Skins Ribbon */}
      <footer className="w-full max-w-[420px] flex flex-col gap-2 mb-4">
        <span className="text-[9px] uppercase tracking-widest font-black opacity-50 text-center mb-1">
          🎨 点击切换皮肤
        </span>
        <div id="theme_selection_ribbon" className="flex items-center justify-between gap-1.5 overflow-x-auto py-1 scrollbar-none">
          {THEMES.map((theme) => (
            <button
              key={theme.id}
              id={`theme_selector_${theme.id}`}
              onClick={() => handleThemeChange(theme)}
              className={`px-3 py-2 text-[11px] font-black tracking-tight shrink-0 transition-all duration-150 border uppercase relative ${
                activeTheme.id === theme.id
                  ? "border-current bg-current/10 scale-105 shadow-sm"
                  : "border-current/10 bg-transparent opacity-60 hover:opacity-100"
              } ${theme.id === "retro" ? "rounded-none" : "rounded-xl"}`}
            >
              <span className="flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${
                  theme.id === "retro" ? "bg-green-400" :
                  theme.id === "cyberpunk" ? "bg-pink-500 animate-pulse" :
                  theme.id === "cozy" ? "bg-emerald-600" :
                  theme.id === "zen" ? "bg-black" :
                  theme.id === "pastels" ? "bg-pink-300" : "bg-amber-600"
                }`} />
                {theme.name}
              </span>
            </button>
          ))}
        </div>
      </footer>

      {/* 6. Leaderboard Modal (Global & Local) */}
      <AnimatePresence>
        {isLeaderboardOpen && (
          <Leaderboard
            score={score}
            maxTile={getMaxTile()}
            gridSize={gridSize}
            currentTheme={activeTheme}
            isOpen={isLeaderboardOpen}
            onClose={() => setIsLeaderboardOpen(false)}
            onPlayClick={() => setIsLeaderboardOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* 7. Instruction Info Modal */}
      <AnimatePresence>
        {isInfoOpen && (
          <div id="info_overlay" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              id="info_modal"
              className={`w-full max-w-sm p-6 rounded-2xl shadow-xl border ${
                activeTheme.id === "retro"
                  ? "bg-zinc-950 border-green-500 text-green-400 font-mono"
                  : activeTheme.id === "cyberpunk"
                  ? "bg-slate-900 border-pink-500 text-pink-100 font-sans"
                  : "bg-white border-amber-100 text-amber-950 font-sans"
              }`}
            >
              <h2 className="text-xl font-black mb-3 flex items-center gap-2">
                <Info className="w-5 h-5 text-amber-500" />
                <span>玩法与特色指南</span>
              </h2>

              <div className="space-y-3.5 text-xs opacity-90 leading-relaxed">
                <div>
                  <h3 className="font-bold mb-1 flex items-center gap-1">
                    <ChevronRight className="w-3.5 h-3.5" /> 游戏操作
                  </h3>
                  <p>
                    在电脑端使用<strong>方向键 (Arrow Keys)</strong> 或 <strong>WASD</strong> 键滑动方块。
                    在手机端，可直接在<strong>屏幕棋盘区域进行滑屏</strong>进行滑动。
                  </p>
                </div>

                <div>
                  <h3 className="font-bold mb-1 flex items-center gap-1">
                    <ChevronRight className="w-3.5 h-3.5" /> 经典合成规则
                  </h3>
                  <p>
                    每次滑动棋盘，所有方块都会向该方向靠拢，并在空白处生成一个值为 2 或 4 的新方块。
                    相同数值的两个方块碰撞后会<strong>合并成它们两倍数值的新方块</strong>。努力合成到 2048 吧！
                  </p>
                </div>

                <div>
                  <h3 className="font-bold mb-1 flex items-center gap-1">
                    <ChevronRight className="w-3.5 h-3.5" /> 独特特色
                  </h3>
                  <ul className="list-disc list-inside space-y-1">
                    <li><strong>3大网格尺寸:</strong> 3x3(高难), 4x4(标准), 5x5(休闲)。</li>
                    <li><strong>倒退撤销:</strong> 每局允许撤销最多3次不小心的移动错误！</li>
                    <li><strong>多种主题皮肤:</strong> 一键切换赛博、复古、原木、水墨或马卡龙风格。</li>
                    <li><strong>复古电子音效:</strong> 内置基于 Web Audio 的合成音轨，沉浸感爆棚。</li>
                    <li><strong>全球排行榜:</strong> 支持把高分同步，与全球玩家共同竞技！</li>
                  </ul>
                </div>
              </div>

              <button
                id="close_info_btn"
                onClick={() => {
                  audioSynth.playClick();
                  setIsInfoOpen(false);
                }}
                className={`w-full mt-5 py-2 font-bold transition duration-150 text-xs rounded-xl ${
                  activeTheme.buttonClass
                }`}
              >
                我知道了，开始游戏
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
