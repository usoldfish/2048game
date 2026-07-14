import { Tile, GridSize } from "./types";

// Helper to generate a unique tile ID
export const generateId = (): string => {
  return "tile_" + Math.random().toString(36).substring(2, 11) + "_" + Date.now();
};

// Create empty grid
export const createEmptyGrid = (size: GridSize): (Tile | null)[][] => {
  const grid: (Tile | null)[][] = [];
  for (let r = 0; r < size; r++) {
    const row: (Tile | null)[] = [];
    for (let c = 0; c < size; c++) {
      row.push(null);
    }
    grid.push(row);
  }
  return grid;
};

// Find all empty cells
export const getEmptyCells = (grid: (Tile | null)[][]): { r: number; c: number }[] => {
  const empty: { r: number; c: number }[] = [];
  grid.forEach((row, r) => {
    row.forEach((cell, c) => {
      if (cell === null) {
        empty.push({ r, c });
      }
    });
  });
  return empty;
};

// Spawn a random tile (2 or 4) on an empty cell
export const spawnRandomTile = (grid: (Tile | null)[][]): (Tile | null)[][] => {
  const newGrid = grid.map((row) => [...row]);
  const empty = getEmptyCells(newGrid);
  if (empty.length === 0) return newGrid;

  const { r, c } = empty[Math.floor(Math.random() * empty.length)];
  const val = Math.random() < 0.9 ? 2 : 4;
  newGrid[r][c] = {
    id: generateId(),
    value: val,
    row: r,
    col: c,
    isNew: true,
  };
  return newGrid;
};

// Deep copy the tiles to store in history
export const cloneTiles = (grid: (Tile | null)[][]): Tile[] => {
  const tiles: Tile[] = [];
  grid.forEach((row) => {
    row.forEach((cell) => {
      if (cell) {
        tiles.push({ ...cell, isNew: false, isMerged: false });
      }
    });
  });
  return tiles;
};

// Restore grid from raw tile list
export const restoreGrid = (tiles: Tile[], size: GridSize): (Tile | null)[][] => {
  const grid = createEmptyGrid(size);
  tiles.forEach((t) => {
    if (t.row < size && t.col < size) {
      grid[t.row][t.col] = { ...t };
    }
  });
  return grid;
};

// Check if there are any moves possible
export const checkGameOver = (grid: (Tile | null)[][]): boolean => {
  const size = grid.length;
  // If there are empty cells, game is not over
  if (getEmptyCells(grid).length > 0) return false;

  // Check horizontal matches
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size - 1; c++) {
      if (grid[r][c]?.value === grid[r][c + 1]?.value) {
        return false;
      }
    }
  }

  // Check vertical matches
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r][c]?.value === grid[r + 1][c]?.value) {
        return false;
      }
    }
  }

  return true;
};

// Rotate grid 90 degrees clockwise
const rotateClockwise = (grid: (Tile | null)[][]): (Tile | null)[][] => {
  const size = grid.length;
  const rotated = createEmptyGrid(size as GridSize);
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const tile = grid[r][c];
      if (tile) {
        rotated[c][size - 1 - r] = {
          ...tile,
          row: c,
          col: size - 1 - r,
        };
      }
    }
  }
  return rotated;
};

// Slide tiles in a single row to the left and merge
const slideLeftRow = (row: (Tile | null)[]): { newRow: (Tile | null)[]; scoreGained: number; changed: boolean } => {
  const size = row.length;
  // Get all active tiles in the row
  const activeTiles = row.filter((tile): tile is Tile => tile !== null);
  const result: (Tile | null)[] = [];
  let scoreGained = 0;
  let changed = false;

  let i = 0;
  while (i < activeTiles.length) {
    const current = activeTiles[i];
    const next = activeTiles[i + 1];

    if (next && current.value === next.value) {
      // Merge
      const mergedVal = current.value * 2;
      result.push({
        id: current.id, // keep current's id
        value: mergedVal,
        row: 0, // placeholder, will re-index later
        col: 0,
        isMerged: true,
      });
      scoreGained += mergedVal;
      changed = true;
      i += 2; // skip next tile
    } else {
      result.push({
        ...current,
        isNew: false,
        isMerged: false,
      });
      i += 1;
    }
  }

  // Pad the rest of the row with null
  while (result.length < size) {
    result.push(null);
  }

  // Check if anything actually changed positions or values
  const rowChanged = row.some((tile, idx) => {
    const resTile = result[idx];
    if (tile === null && resTile === null) return false;
    if (tile === null || resTile === null) return true;
    return tile.value !== resTile.value || tile.id !== resTile.id;
  });

  return {
    newRow: result,
    scoreGained,
    changed: changed || rowChanged,
  };
};

// Handle complete movement in a specific direction: "LEFT" | "RIGHT" | "UP" | "DOWN"
export const moveGrid = (
  grid: (Tile | null)[][],
  direction: "LEFT" | "RIGHT" | "UP" | "DOWN"
): { newGrid: (Tile | null)[][]; scoreGained: number; moved: boolean } => {
  const size = grid.length;
  let tempGrid = grid.map((row) => row.map((tile) => (tile ? { ...tile } : null)));
  let rotationsCount = 0;

  // Convert movement to Left movement via rotations
  // LEFT: 0 rotations
  // UP: 3 rotations clockwise (or 1 CCW)
  // RIGHT: 2 rotations
  // DOWN: 1 rotation clockwise
  if (direction === "UP") {
    rotationsCount = 3;
  } else if (direction === "RIGHT") {
    rotationsCount = 2;
  } else if (direction === "DOWN") {
    rotationsCount = 1;
  }

  // Apply clockwise rotations before sliding
  for (let i = 0; i < rotationsCount; i++) {
    tempGrid = rotateClockwise(tempGrid);
  }

  let totalScoreGained = 0;
  let gridChanged = false;

  // Slide left each row
  const slidGrid = createEmptyGrid(size as GridSize);
  for (let r = 0; r < size; r++) {
    const { newRow, scoreGained, changed } = slideLeftRow(tempGrid[r]);
    totalScoreGained += scoreGained;
    if (changed) gridChanged = true;

    // Apply indices to tiles
    for (let c = 0; c < size; c++) {
      const tile = newRow[c];
      if (tile) {
        slidGrid[r][c] = {
          ...tile,
          row: r,
          col: c,
        };
      } else {
        slidGrid[r][c] = null;
      }
    }
  }

  // Rotate back to original orientation
  // Original = rotations back = (4 - rotationsCount) % 4
  let finalGrid = slidGrid;
  const reverseRotations = (4 - rotationsCount) % 4;
  for (let i = 0; i < reverseRotations; i++) {
    finalGrid = rotateClockwise(finalGrid);
  }

  // Re-sync final visual positions row/col
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const tile = finalGrid[r][c];
      if (tile) {
        finalGrid[r][c] = {
          ...tile,
          row: r,
          col: c,
        };
      }
    }
  }

  return {
    newGrid: finalGrid,
    scoreGained: totalScoreGained,
    moved: gridChanged,
  };
};
