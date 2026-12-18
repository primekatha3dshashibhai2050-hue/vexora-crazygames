export type DifficultyMode = 'easy' | 'medium' | 'hard';

export type Direction = 'up' | 'down' | 'left' | 'right';

export interface GridPoint {
  r: number;
  c: number;
}

export interface ArrowPath {
  id: string;
  /** Ordered cells from tail (index 0) to head (last index). */
  cells: GridPoint[];
  /** Exit direction from the head cell. */
  dir: Direction;
  /** Color index used in Medium mode's pastel-jewel palette. */
  colorIndex: number;
  /** Whether the arrow has already escaped the board. */
  cleared: boolean;
}

export type PixelMotifType =
  | 'mushroom'
  | 'heart'
  | 'butterfly'
  | 'crown'
  | 'gem'
  | 'clover';

export type CubeFaceId = 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom';

export interface CubeFaceData {
  faceId: CubeFaceId;
  motif: PixelMotifType;
  gridSize: number;
  /** Centerpiece bounding box in grid coordinates (inclusive). */
  centerBox: {
    minR: number;
    maxR: number;
    minC: number;
    maxC: number;
  };
  arrows: ArrowPath[];
}

export interface Level2DData {
  mode: 'easy' | 'medium';
  levelNumber: number;
  gridSize: number;
  silhouetteName?: string;
  mask?: boolean[][];
  arrows: ArrowPath[];
}

export interface Level3DData {
  mode: 'hard';
  levelNumber: number;
  gridSize: number;
  faces: Record<CubeFaceId, CubeFaceData>;
}

export interface LevelProgress {
  currentLevel: Record<DifficultyMode, number>;
  highestUnlockedLevel: Record<DifficultyMode, number>;
  completedLevels: Record<DifficultyMode, number[]>;
  levelsCompletedCount: number;
  hintsRemaining: number;
}
