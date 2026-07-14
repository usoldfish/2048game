export type GridSize = 3 | 4 | 5;

export interface Tile {
  id: string;
  value: number;
  row: number;
  col: number;
  isNew?: boolean;
  isMerged?: boolean;
}

export interface GameState {
  grid: (Tile | null)[][];
  score: number;
  bestScore: number;
  isGameOver: boolean;
  isGameWon: boolean;
  size: GridSize;
  history: {
    grid: Tile[];
    score: number;
  }[];
}

export interface LeaderboardEntry {
  id: string;
  username: string;
  score: number;
  maxTile: number;
  gridSize: number;
  theme: string;
  date: string;
}

export interface ThemeSkin {
  id: string;
  name: string;
  bgClass: string;
  cardBgClass: string;
  gridBgClass: string;
  emptyCellClass: string;
  fontClass: string;
  accentText: string;
  buttonClass: string;
  textColor: string;
  tileStyles: Record<number, { bg: string; text: string; shadow?: string; border?: string; glow?: string }>;
}
