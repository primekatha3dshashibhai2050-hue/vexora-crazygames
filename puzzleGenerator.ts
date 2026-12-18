import {
  ArrowPath,
  CubeFaceData,
  CubeFaceId,
  DifficultyMode,
  Direction,
  GridPoint,
  Level2DData,
  Level3DData,
  PixelMotifType,
} from '../types/game';

/** Deterministic PRNG (Mulberry32) so every level number is consistent & replayable. */
function createRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DIR_DELTAS: Record<Direction, { dr: number; dc: number }> = {
  up: { dr: -1, dc: 0 },
  down: { dr: 1, dc: 0 },
  left: { dr: 0, dc: -1 },
  right: { dr: 0, dc: 1 },
};

const ALL_DIRS: Direction[] = ['up', 'down', 'left', 'right'];

function getDirectionBetween(from: GridPoint, to: GridPoint): Direction {
  const dr = to.r - from.r;
  const dc = to.c - from.c;
  if (dr < 0) return 'up';
  if (dr > 0) return 'down';
  if (dc < 0) return 'left';
  return 'right';
}

/** Checks if a given arrow can currently escape without hitting any active arrow or blocked centerpiece. */
export function findArrowBlocker(
  arrow: ArrowPath,
  activeArrows: ArrowPath[],
  gridSize: number,
  blockedCenter?: { minR: number; maxR: number; minC: number; maxC: number }
): { blocked: boolean; hitPoint?: GridPoint; blockerId?: string } {
  const head = arrow.cells[arrow.cells.length - 1];
  const { dr, dc } = DIR_DELTAS[arrow.dir];

  const occupied = new Map<string, string>();
  for (const other of activeArrows) {
    if (other.cleared || other.id === arrow.id) continue;
    for (const cell of other.cells) {
      occupied.set(`${cell.r},${cell.c}`, other.id);
    }
  }

  let r = head.r + dr;
  let c = head.c + dc;
  while (r >= 0 && r < gridSize && c >= 0 && c < gridSize) {
    if (
      blockedCenter &&
      r >= blockedCenter.minR &&
      r <= blockedCenter.maxR &&
      c >= blockedCenter.minC &&
      c <= blockedCenter.maxC
    ) {
      return { blocked: true, hitPoint: { r, c } };
    }
    const key = `${r},${c}`;
    const blockerId = occupied.get(key);
    if (blockerId) {
      return { blocked: true, hitPoint: { r, c }, blockerId };
    }
    r += dr;
    c += dc;
  }

  return { blocked: false };
}

/** Verifies whether a list of arrows is 100% solvable via greedy peel-off. */
export function isPuzzleSolvable(
  arrows: ArrowPath[],
  gridSize: number,
  blockedCenter?: { minR: number; maxR: number; minC: number; maxC: number }
): boolean {
  const remaining = arrows.map((a) => ({ ...a, cleared: false }));
  let progress = true;
  while (progress) {
    progress = false;
    for (let i = 0; i < remaining.length; i++) {
      if (remaining[i].cleared) continue;
      const check = findArrowBlocker(
        remaining[i],
        remaining,
        gridSize,
        blockedCenter
      );
      if (!check.blocked) {
        remaining[i].cleared = true;
        progress = true;
      }
    }
  }
  return remaining.every((a) => a.cleared);
}

function buildMask(
  size: number,
  predicate: (r: number, c: number, nx: number, ny: number) => boolean
): boolean[][] {
  const mask: boolean[][] = [];
  const half = (size - 1) / 2;
  for (let r = 0; r < size; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < size; c++) {
      const nx = half === 0 ? 0 : (c - half) / half; // [-1 .. 1]
      const ny = half === 0 ? 0 : (r - half) / half; // [-1 .. 1]
      row.push(predicate(r, c, nx, ny));
    }
    mask.push(row);
  }
  return mask;
}

function createEasySilhouette(
  levelNumber: number
): { gridSize: number; silhouetteName: string; mask: boolean[][] } {
  const baseSize = Math.min(16, 13 + Math.floor((levelNumber - 1) / 3));
  const shapes = [
    'Rounded Square',
    'Octagon',
    'Diamond',
    'Hexagon',
    'Cross',
    'Shield',
  ];
  const shape = shapes[(levelNumber - 1) % shapes.length];
  const gridSize = shape === 'Diamond' || shape === 'Cross' ? baseSize + 2 : baseSize;

  const mask = buildMask(gridSize, (r, c, nx, ny) => {
    const ax = Math.abs(nx);
    const ay = Math.abs(ny);
    switch (shape) {
      case 'Rounded Square':
        return !(ax > 0.85 && ay > 0.85);
      case 'Octagon':
        return ax + ay <= 1.54;
      case 'Diamond':
        return ax + ay <= 1.24;
      case 'Hexagon':
        return ax <= 0.92 && ax * 0.52 + ay <= 1.12;
      case 'Cross':
        return ax <= 0.54 || ay <= 0.54;
      case 'Shield':
        return ny < 0.25 ? ax <= 0.92 : ax * 0.82 + (ny - 0.15) * 0.82 <= 1.02;
      default: {
        void r;
        void c;
        return true;
      }
    }
  });

  return { gridSize, silhouetteName: shape, mask };
}

function createMediumSilhouette(
  levelNumber: number
): { gridSize: number; silhouetteName: string; mask: boolean[][] } {
  const baseSize = Math.min(25, 21 + Math.floor((levelNumber - 1) / 2));
  const shapes = ['Brain', 'Hourglass', 'Heart', 'Diamond', 'Labyrinth'];
  const shape = shapes[(levelNumber - 1) % shapes.length];
  const gridSize = shape === 'Diamond' || shape === 'Hourglass' ? baseSize + 2 : baseSize;

  const mask = buildMask(gridSize, (r, c, nx, ny) => {
    const ax = Math.abs(nx);
    const ay = Math.abs(ny);
    switch (shape) {
      case 'Brain': {
        const leftLobe = Math.hypot((nx + 0.34) / 0.65, ny / 0.88) <= 1.0;
        const rightLobe = Math.hypot((nx - 0.34) / 0.65, ny / 0.88) <= 1.0;
        const centralNotch = ax < 0.07 && Math.abs(ny) > 0.68;
        return (leftLobe || rightLobe) && !centralNotch;
      }
      case 'Hourglass': {
        const waist = 0.36 + 0.64 * Math.pow(ay, 1.1);
        return ax <= waist && ay <= 0.98;
      }
      case 'Heart': {
        const x = nx * 1.14;
        const y = -ny * 1.14 + 0.18;
        const eq = Math.pow(x * x + y * y - 1, 3) - x * x * y * y * y;
        return eq <= 0.12;
      }
      case 'Diamond': {
        return ax + ay <= 1.2;
      }
      case 'Labyrinth':
      default: {
        const inCornerCut =
          (r === 0 || r === gridSize - 1) &&
          (c === 0 || c === gridSize - 1);
        const midNotch =
          ax < 0.15 && ay > 0.74 && ay < 0.92;
        return !inCornerCut && !midNotch;
      }
    }
  });

  return { gridSize, silhouetteName: shape, mask };
}

/**
 * Generates an ultra-dense, winding, 85%-95% occupied set of interlocking arrows
 * that is strictly 100% solvable.
 */
function generateDenseSolvableBoard(options: {
  gridSize: number;
  seed: number;
  minLength: number;
  maxLength: number;
  minArrowsTarget: number;
  targetFillRatio: number;
  bendBias: number;
  walkableMask?: boolean[][];
  blockedCenter?: { minR: number; maxR: number; minC: number; maxC: number };
  idPrefix: string;
}): ArrowPath[] {
  const {
    gridSize,
    seed,
    minLength,
    maxLength,
    minArrowsTarget,
    targetFillRatio,
    bendBias,
    walkableMask,
    blockedCenter,
    idPrefix,
  } = options;

  const isForbidden = (r: number, c: number) => {
    if (r < 0 || r >= gridSize || c < 0 || c >= gridSize) return true;
    if (walkableMask && !walkableMask[r][c]) return true;
    if (
      blockedCenter &&
      r >= blockedCenter.minR &&
      r <= blockedCenter.maxR &&
      c >= blockedCenter.minC &&
      c <= blockedCenter.maxC
    ) {
      return true;
    }
    return false;
  };

  let bestArrows: ArrowPath[] = [];
  let bestScore = -1;

  for (let attempt = 0; attempt < 22; attempt++) {
    const rng = createRng(seed + attempt * 7919);
    const gridOwner: number[][] = Array.from({ length: gridSize }, () =>
      Array(gridSize).fill(-1)
    );

    const walkableCells: GridPoint[] = [];
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        if (!isForbidden(r, c)) walkableCells.push({ r, c });
      }
    }

    const totalWalkable = walkableCells.length;
    if (totalWalkable < 8) return [];

    // Helper: count free orthogonal neighbors of (r, c)
    const freeDegree = (r: number, c: number) => {
      let deg = 0;
      for (const dir of ALL_DIRS) {
        const nr = r + DIR_DELTAS[dir].dr;
        const nc = c + DIR_DELTAS[dir].dc;
        if (!isForbidden(nr, nc) && gridOwner[nr][nc] === -1) deg++;
      }
      return deg;
    };

    // Shuffle cells first, then sort loosely by degree (Warnsdorff heuristic)
    for (let i = walkableCells.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [walkableCells[i], walkableCells[j]] = [
        walkableCells[j],
        walkableCells[i],
      ];
    }

    const snakes: GridPoint[][] = [];
    let filledCount = 0;

    // 1. Pack elongated multi-segment winding needle arrows (3 to 6 long straight runs per arrow)
    for (const start of walkableCells) {
      if (filledCount / totalWalkable >= targetFillRatio) break;
      if (gridOwner[start.r][start.c] !== -1) continue;

      const snakeId = snakes.length;
      const targetLen =
        minLength + Math.floor(rng() * (maxLength - minLength + 1));
      const cells: GridPoint[] = [start];
      gridOwner[start.r][start.c] = snakeId;

      let curr = start;
      let prevDir: Direction | null = null;
      let straightRunLen = 0;
      const tailRunMin = gridSize <= 10 ? 2 : 3;
      let currentDesiredRun = tailRunMin + Math.floor(rng() * 2); // Longer straight tail section

      for (let step = 1; step < targetLen; step++) {
        const candidates: { pt: GridPoint; dir: Direction; weight: number }[] =
          [];
        for (const dir of ALL_DIRS) {
          const nr = curr.r + DIR_DELTAS[dir].dr;
          const nc = curr.c + DIR_DELTAS[dir].dc;
          if (!isForbidden(nr, nc) && gridOwner[nr][nc] === -1) {
            const deg = freeDegree(nr, nc);
            const isSameDir = prevDir !== null && dir === prevDir;
            let dirFactor = 1.0;
            if (prevDir !== null) {
              if (straightRunLen < currentDesiredRun) {
                // Strong momentum to build long graceful straight needle segments
                dirFactor = isSameDir ? 5.2 : 0.38;
              } else {
                // After a straight run, encourage a clean 90-degree bend
                dirFactor = isSameDir ? 0.45 : bendBias;
              }
            }
            const warnsdorff = deg === 0 ? 0.55 : 1 + (3 - Math.min(3, deg)) * 0.55;
            candidates.push({
              pt: { r: nr, c: nc },
              dir,
              weight: dirFactor * warnsdorff,
            });
          }
        }
        if (candidates.length === 0) break;

        const sumW = candidates.reduce((s, x) => s + x.weight, 0);
        let rPick = rng() * sumW;
        let chosen = candidates[0];
        for (const cand of candidates) {
          rPick -= cand.weight;
          if (rPick <= 0) {
            chosen = cand;
            break;
          }
        }

        if (chosen.dir === prevDir) {
          straightRunLen++;
        } else {
          straightRunLen = 1;
          currentDesiredRun = 2 + Math.floor(rng() * (gridSize <= 10 ? 2 : 3));
        }

        cells.push(chosen.pt);
        gridOwner[chosen.pt.r][chosen.pt.c] = snakeId;
        prevDir = chosen.dir;
        curr = chosen.pt;
      }

      if (cells.length >= 3) {
        snakes.push(cells);
        filledCount += cells.length;
      } else {
        for (const p of cells) gridOwner[p.r][p.c] = -1;
      }
    }

    // 2. Gap-fill pass: first extend existing snake tails/heads to elongate arrows further!
    let merged = true;
    while (merged) {
      merged = false;
      for (const cell of walkableCells) {
        if (gridOwner[cell.r][cell.c] !== -1) continue;

        let extended = false;
        for (const dir of ALL_DIRS) {
          const nr = cell.r + DIR_DELTAS[dir].dr;
          const nc = cell.c + DIR_DELTAS[dir].dc;
          if (isForbidden(nr, nc)) continue;
          const ownerId = gridOwner[nr][nc];
          if (ownerId === -1) continue;
          const snake = snakes[ownerId];
          if (snake.length >= maxLength + 4) continue;
          const tail = snake[0];
          const head = snake[snake.length - 1];
          if (tail.r === nr && tail.c === nc) {
            snake.unshift(cell);
            gridOwner[cell.r][cell.c] = ownerId;
            filledCount++;
            extended = true;
            merged = true;
            break;
          } else if (head.r === nr && head.c === nc) {
            snake.push(cell);
            gridOwner[cell.r][cell.c] = ownerId;
            filledCount++;
            extended = true;
            merged = true;
            break;
          }
        }
        if (extended) continue;
      }
    }

    // Secondary pass: form additional multi-turn chains where enough space remains (skip tiny 2-cell clutter)
    const minExtraChain = gridSize <= 10 ? 3 : 4;
    for (const cell of walkableCells) {
      if (gridOwner[cell.r][cell.c] !== -1) continue;
      const chain: GridPoint[] = [cell];
      gridOwner[cell.r][cell.c] = snakes.length;
      let curr = cell;
      for (let k = 0; k < 7; k++) {
        let nextPt: GridPoint | null = null;
        for (const dir of ALL_DIRS) {
          const nr = curr.r + DIR_DELTAS[dir].dr;
          const nc = curr.c + DIR_DELTAS[dir].dc;
          if (!isForbidden(nr, nc) && gridOwner[nr][nc] === -1) {
            nextPt = { r: nr, c: nc };
            break;
          }
        }
        if (!nextPt) break;
        chain.push(nextPt);
        gridOwner[nextPt.r][nextPt.c] = snakes.length;
        curr = nextPt;
      }
      if (chain.length >= minExtraChain) {
        snakes.push(chain);
        filledCount += chain.length;
      } else {
        for (const p of chain) {
          gridOwner[p.r][p.c] = -1;
        }
      }
    }

    // 3. Guaranteed 100% Solvable Peel-Off + Smart Cycle-Splitter (preserves density!)
    const rayClear = (
      head: GridPoint,
      dir: Direction,
      selfCells: GridPoint[],
      activeOcc: Set<string>
    ): boolean => {
      const selfKeys = new Set(selfCells.map((p) => `${p.r},${p.c}`));
      const { dr, dc } = DIR_DELTAS[dir];
      let r = head.r + dr;
      let c = head.c + dc;
      while (r >= 0 && r < gridSize && c >= 0 && c < gridSize) {
        if (
          blockedCenter &&
          r >= blockedCenter.minR &&
          r <= blockedCenter.maxR &&
          c >= blockedCenter.minC &&
          c <= blockedCenter.maxC
        ) {
          return false;
        }
        const key = `${r},${c}`;
        if (!selfKeys.has(key) && activeOcc.has(key)) {
          return false;
        }
        r += dr;
        c += dc;
      }
      return true;
    };

    const workingSnakes: (GridPoint[] | null)[] = snakes.map((s) => [...s]);
    const remainingIds = new Set<number>(workingSnakes.map((_, idx) => idx));
    const chosenArrows: ArrowPath[] = [];
    let initialFreeCount = 0;
    let stepNum = 0;

    while (remainingIds.size > 0) {
      const activeOcc = new Set<string>();
      for (const id of remainingIds) {
        const s = workingSnakes[id];
        if (!s) continue;
        for (const p of s) activeOcc.add(`${p.r},${p.c}`);
      }

      const peelable: { id: number; cells: GridPoint[]; dir: Direction }[] = [];
      for (const id of remainingIds) {
        const cells = workingSnakes[id];
        if (!cells || cells.length < 2) {
          remainingIds.delete(id);
          continue;
        }
        const fwdDir = getDirectionBetween(
          cells[cells.length - 2],
          cells[cells.length - 1]
        );
        const revCells = [...cells].reverse();
        const revDir = getDirectionBetween(
          revCells[revCells.length - 2],
          revCells[revCells.length - 1]
        );

        const opts: { cells: GridPoint[]; dir: Direction }[] = [];
        if (rayClear(cells[cells.length - 1], fwdDir, cells, activeOcc)) {
          opts.push({ cells, dir: fwdDir });
        }
        if (rayClear(revCells[revCells.length - 1], revDir, revCells, activeOcc)) {
          opts.push({ cells: revCells, dir: revDir });
        }
        if (opts.length > 0) {
          peelable.push({ id, ...opts[Math.floor(rng() * opts.length)] });
        }
      }

      if (peelable.length === 0) {
        let brokeCycle = false;
        for (const id of remainingIds) {
          const cells = workingSnakes[id];
          if (!cells || cells.length < 5) continue;
          for (let splitIdx = 2; splitIdx < cells.length - 2; splitIdx++) {
            const leftPart = cells.slice(0, splitIdx + 1);
            const rightPart = cells.slice(splitIdx + 1);
            if (leftPart.length < 2 || rightPart.length < 2) continue;

            const leftDir = getDirectionBetween(
              leftPart[leftPart.length - 2],
              leftPart[leftPart.length - 1]
            );
            const rightRev = [...rightPart].reverse();
            const rightRevDir = getDirectionBetween(
              rightRev[rightRev.length - 2],
              rightRev[rightRev.length - 1]
            );

            if (
              rayClear(
                leftPart[leftPart.length - 1],
                leftDir,
                leftPart,
                activeOcc
              )
            ) {
              chosenArrows.push({
                id: `${idPrefix}-${chosenArrows.length}`,
                cells: leftPart,
                dir: leftDir,
                colorIndex: chosenArrows.length % 5,
                cleared: false,
              });
              workingSnakes[id] = rightPart;
              brokeCycle = true;
              break;
            }
            if (
              rayClear(
                rightRev[rightRev.length - 1],
                rightRevDir,
                rightRev,
                activeOcc
              )
            ) {
              chosenArrows.push({
                id: `${idPrefix}-${chosenArrows.length}`,
                cells: rightRev,
                dir: rightRevDir,
                colorIndex: chosenArrows.length % 5,
                cleared: false,
              });
              workingSnakes[id] = leftPart;
              brokeCycle = true;
              break;
            }
          }
          if (brokeCycle) break;
        }

        if (!brokeCycle) {
          let shortestId = -1;
          let shortestLen = 999;
          for (const id of remainingIds) {
            const len = workingSnakes[id]?.length ?? 999;
            if (len < shortestLen) {
              shortestLen = len;
              shortestId = id;
            }
          }
          if (shortestId !== -1) remainingIds.delete(shortestId);
        }
        continue;
      }

      if (stepNum === 0) initialFreeCount = peelable.length;

      const picked = peelable[Math.floor(rng() * peelable.length)];
      remainingIds.delete(picked.id);
      chosenArrows.push({
        id: `${idPrefix}-${chosenArrows.length}`,
        cells: picked.cells,
        dir: picked.dir,
        colorIndex: chosenArrows.length % 5,
        cleared: false,
      });
      stepNum++;
    }

    const totalCellsUsed = chosenArrows.reduce((s, a) => s + a.cells.length, 0);
    const fillRatio = totalCellsUsed / totalWalkable;
    const avgLen =
      chosenArrows.length > 0 ? totalCellsUsed / chosenArrows.length : 0;
    const bendCount = chosenArrows.reduce((sum, a) => {
      let bends = 0;
      for (let i = 2; i < a.cells.length; i++) {
        const d1 = getDirectionBetween(a.cells[i - 2], a.cells[i - 1]);
        const d2 = getDirectionBetween(a.cells[i - 1], a.cells[i]);
        if (d1 !== d2) bends++;
      }
      return sum + bends;
    }, 0);

    const interlockBonus = Math.max(0, chosenArrows.length - initialFreeCount) * 2.5;
    const countMatchBonus = chosenArrows.length >= minArrowsTarget ? 100 : 0;
    const score =
      fillRatio * 500 +
      avgLen * 32 +
      chosenArrows.length * 3 +
      bendCount * 2 +
      interlockBonus +
      countMatchBonus;

    if (
      score > bestScore &&
      chosenArrows.length >= 4 &&
      isPuzzleSolvable(chosenArrows, gridSize, blockedCenter)
    ) {
      bestScore = score;
      bestArrows = chosenArrows;
    }
  }

  return bestArrows;
}

export function generate2DLevel(
  mode: 'easy' | 'medium',
  levelNumber: number
): Level2DData {
  const isEasy = mode === 'easy';

  if (isEasy) {
    const { gridSize, silhouetteName, mask } = createEasySilhouette(levelNumber);
    const seed = 104729 + levelNumber * 12997 + gridSize * 313;
    const arrows = generateDenseSolvableBoard({
      gridSize,
      seed,
      minLength: 7,
      maxLength: 14,
      minArrowsTarget: 18,
      targetFillRatio: 0.93,
      bendBias: 3.1,
      walkableMask: mask,
      idPrefix: `easy-L${levelNumber}`,
    });

    return {
      mode: 'easy',
      levelNumber,
      gridSize,
      silhouetteName,
      mask,
      arrows,
    };
  }

  // Medium: Long, graceful multi-segment winding arrows (3 to 7 segments) inside dense silhouettes
  const { gridSize, silhouetteName, mask } = createMediumSilhouette(levelNumber);
  const seed = 309123 + levelNumber * 17903 + gridSize * 419;
  const arrows = generateDenseSolvableBoard({
    gridSize,
    seed,
    minLength: 8,
    maxLength: 17,
    minArrowsTarget: 38,
    targetFillRatio: 0.94,
    bendBias: 3.3,
    walkableMask: mask,
    idPrefix: `medium-L${levelNumber}`,
  });

  return {
    mode: 'medium',
    levelNumber,
    gridSize,
    silhouetteName,
    mask,
    arrows,
  };
}

const CUBE_FACES: CubeFaceId[] = [
  'front',
  'top',
  'right',
  'left',
  'back',
  'bottom',
];

const MOTIF_POOL: PixelMotifType[] = [
  'mushroom',
  'heart',
  'butterfly',
  'crown',
  'gem',
  'clover',
];

export function generate3DLevel(levelNumber: number): Level3DData {
  // 9x9 (72 walkable cells/face -> ~80-115 arrows) progressing to 11x11 (~120-165 arrows)
  const gridSize = levelNumber >= 4 ? 11 : 9;
  const mid = Math.floor(gridSize / 2);
  const centerBox = {
    minR: mid - 1,
    maxR: mid + 1,
    minC: mid - 1,
    maxC: mid + 1,
  };

  const faces = {} as Record<CubeFaceId, CubeFaceData>;

  CUBE_FACES.forEach((faceId, idx) => {
    const motif = MOTIF_POOL[(idx + levelNumber - 1) % MOTIF_POOL.length];
    const seed = 777111 + levelNumber * 49999 + idx * 8191;
    const arrows = generateDenseSolvableBoard({
      gridSize,
      seed,
      minLength: gridSize >= 11 ? 6 : 5,
      maxLength: gridSize >= 11 ? 13 : 11,
      minArrowsTarget: 10,
      targetFillRatio: 0.93,
      bendBias: 3.1,
      blockedCenter: centerBox,
      idPrefix: `hard-L${levelNumber}-${faceId}`,
    });

    faces[faceId] = {
      faceId,
      motif,
      gridSize,
      centerBox,
      arrows,
    };
  });

  return {
    mode: 'hard',
    levelNumber,
    gridSize,
    faces,
  };
}

/** Find one currently escapable arrow for the Hint system. */
export function findNextHint2D(
  arrows: ArrowPath[],
  gridSize: number
): ArrowPath | null {
  for (const arrow of arrows) {
    if (arrow.cleared) continue;
    const res = findArrowBlocker(arrow, arrows, gridSize);
    if (!res.blocked) return arrow;
  }
  return null;
}

export function findNextHint3D(
  faces: Record<CubeFaceId, CubeFaceData>
): { faceId: CubeFaceId; arrow: ArrowPath } | null {
  for (const faceId of CUBE_FACES) {
    const face = faces[faceId];
    for (const arrow of face.arrows) {
      if (arrow.cleared) continue;
      const res = findArrowBlocker(
        arrow,
        face.arrows,
        face.gridSize,
        face.centerBox
      );
      if (!res.blocked) {
        return { faceId, arrow };
      }
    }
  }
  return null;
}

export function getDifficultyLabel(mode: DifficultyMode): string {
  switch (mode) {
    case 'easy':
      return 'Easy · Ink & Paper';
    case 'medium':
      return 'Medium · Pastel Jewel';
    case 'hard':
      return 'Hard · 3D Puzzle Box';
  }
}
