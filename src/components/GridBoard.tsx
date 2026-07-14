import React, { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Tile, GridSize, ThemeSkin } from "../types";
import { getTileStyle } from "../themes";
import { audioSynth } from "../audio";

interface GridBoardProps {
  grid: (Tile | null)[][];
  size: GridSize;
  currentTheme: ThemeSkin;
  onMove: (direction: "LEFT" | "RIGHT" | "UP" | "DOWN") => void;
  isGameOver: boolean;
  isGameWon: boolean;
  onRestart: () => void;
}

export const GridBoard: React.FC<GridBoardProps> = ({
  grid,
  size,
  currentTheme,
  onMove,
  isGameOver,
  isGameWon,
  onRestart,
}) => {
  // Mobile swipe gesture tracking
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Prevent scrolling when playing with arrow keys
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.key)) {
        e.preventDefault();
      }

      switch (e.key) {
        case "ArrowLeft":
        case "a":
        case "A":
          onMove("LEFT");
          break;
        case "ArrowRight":
        case "d":
        case "D":
          onMove("RIGHT");
          break;
        case "ArrowUp":
        case "w":
        case "W":
          onMove("UP");
          break;
        case "ArrowDown":
        case "s":
        case "S":
          onMove("DOWN");
          break;
        default:
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onMove]);

  // Touch gesture handlers for mobile
  const handleTouchStart = (e: React.TouchEvent) => {
    if (isGameOver) return;
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current || isGameOver) return;
    const touch = e.changedTouches[0];
    const deltaX = touch.clientX - touchStartRef.current.x;
    const deltaY = touch.clientY - touchStartRef.current.y;
    
    const minSwipeDistance = 40; // minimum pixels to count as a swipe

    if (Math.abs(deltaX) > Math.abs(deltaY)) {
      // Horizontal swipe
      if (Math.abs(deltaX) > minSwipeDistance) {
        if (deltaX > 0) {
          onMove("RIGHT");
        } else {
          onMove("LEFT");
        }
      }
    } else {
      // Vertical swipe
      if (Math.abs(deltaY) > minSwipeDistance) {
        if (deltaY > 0) {
          onMove("DOWN");
        } else {
          onMove("UP");
        }
      }
    }
    touchStartRef.current = null;
  };

  // Convert double array grid to flat tile list for absolute render positions
  const activeTiles: Tile[] = [];
  grid.forEach((row) => {
    row.forEach((cell) => {
      if (cell !== null) {
        activeTiles.push(cell);
      }
    });
  });

  // Calculate percentages for tiles
  const stepPercent = 100 / size;

  return (
    <div className="relative w-full max-w-[420px] mx-auto aspect-square">
      {/* Background board container */}
      <div
        id="game_board_container"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className={`w-full h-full relative select-none touch-none grid ${currentTheme.gridBgClass}`}
        style={{
          gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
        }}
      >
        {/* Render static empty background cells */}
        {Array.from({ length: size * size }).map((_, idx) => (
          <div
            key={`cell-${idx}`}
            id={`empty_cell_${idx}`}
            className={`${currentTheme.emptyCellClass} w-full h-full`}
          />
        ))}

        {/* Absolute moving tiles */}
        <AnimatePresence>
          {activeTiles.map((tile) => {
            const style = getTileStyle(currentTheme, tile.value);
            const isPixelRetro = currentTheme.id === "retro";
            
            return (
              <motion.div
                key={tile.id}
                layout
                initial={tile.isNew ? { scale: 0, opacity: 0 } : false}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0, opacity: 0 }}
                transition={{
                  layout: { type: "spring", stiffness: 350, damping: 28 },
                  scale: { type: "spring", stiffness: 400, damping: 20 },
                  opacity: { duration: 0.12 }
                }}
                className="absolute flex items-center justify-center p-1.5"
                style={{
                  width: `${stepPercent}%`,
                  height: `${stepPercent}%`,
                  left: `${tile.col * stepPercent}%`,
                  top: `${tile.row * stepPercent}%`,
                }}
              >
                <div
                  id={`tile_${tile.row}_${tile.col}`}
                  className={`w-full h-full flex flex-col items-center justify-center text-center select-none shadow-md transition-all duration-150 relative ${
                    isPixelRetro ? "rounded-none" : "rounded-xl"
                  } ${style.bg} ${style.text}`}
                  style={{
                    boxShadow: style.glow ? `0 0 16px ${style.glow}` : undefined,
                  }}
                >
                  {/* Outer glow or subtle effects for big numbers */}
                  {tile.value >= 128 && !isPixelRetro && (
                    <div className="absolute inset-0 bg-white/10 rounded-xl animate-pulse pointer-events-none" />
                  )}
                  
                  <span
                    className={`font-black ${
                      tile.value >= 10000
                        ? "text-lg"
                        : tile.value >= 1024
                        ? "text-xl sm:text-2xl"
                        : tile.value >= 128
                        ? "text-2xl sm:text-3xl"
                        : "text-3xl sm:text-4xl"
                    } leading-none`}
                  >
                    {tile.value}
                  </span>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>

        {/* Overlay screens: Game Over / Victory */}
        <AnimatePresence>
          {isGameOver && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              id="game_over_overlay"
              className="absolute inset-0 bg-black/75 backdrop-blur-sm flex flex-col items-center justify-center text-center p-6 z-20"
            >
              <h3 className={`text-4xl font-black mb-2 text-red-500 tracking-wider uppercase animate-bounce ${currentTheme.fontClass}`}>
                Game Over
              </h3>
              <p className="text-sm text-zinc-300 max-w-xs mb-6">
                棋盘填满了！不要灰心，换个皮肤或者网格尺寸，再试一次吧。
              </p>
              <button
                id="retry_game_btn"
                onClick={() => {
                  audioSynth.playClick();
                  onRestart();
                }}
                className={`px-6 py-2.5 font-extrabold shadow-lg transform hover:scale-105 active:scale-95 transition-all text-sm ${currentTheme.buttonClass}`}
              >
                再来一局
              </button>
            </motion.div>
          )}

          {isGameWon && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              id="victory_overlay"
              className="absolute inset-0 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center text-center p-6 z-20"
            >
              <div className="text-yellow-400 text-5xl mb-3 animate-pulse font-black">👑</div>
              <h3 className={`text-4xl font-black mb-2 text-yellow-400 tracking-wider uppercase ${currentTheme.fontClass}`}>
                You Won!
              </h3>
              <p className="text-sm text-yellow-100 max-w-xs mb-6">
                你成功合成了 2048 方块！创造了惊人的成绩，现在可以继续挑战或者上传你的高分！
              </p>
              <div className="flex gap-3">
                <button
                  id="keep_playing_btn"
                  onClick={() => {
                    // Just hide overlay or let the board handle it.
                    // We can lift state or provide local hide
                    audioSynth.playClick();
                    onRestart(); // Simple reload or proceed (restart starts fresh, we can also let them continue in App)
                  }}
                  className={`px-5 py-2.5 font-bold hover:opacity-95 transition-all text-xs rounded-xl bg-yellow-500 hover:bg-yellow-600 text-zinc-950`}
                >
                  重新开始
                </button>
                <button
                  id="dismiss_victory_btn"
                  onClick={() => {
                    audioSynth.playClick();
                    // We'll call a callback or hide it locally. Let's make onRestart clear it, 
                    // or we will let App handle a custom "continue" state.
                    // We will trigger a custom handler in App.
                  }}
                  className={`px-5 py-2.5 font-bold text-xs hover:bg-zinc-800 border border-zinc-700 transition-all text-zinc-100 rounded-xl`}
                >
                  继续挑战 (追求4096)
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
