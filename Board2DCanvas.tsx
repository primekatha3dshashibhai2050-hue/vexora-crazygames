import React, { useEffect, useRef, useState } from 'react';
import { ArrowPath, Direction, GridPoint } from '../types/game';
import { findArrowBlocker } from '../utils/puzzleGenerator';

interface Board2DCanvasProps {
  levelKey: string;
  mode: 'easy' | 'medium';
  gridSize: number;
  mask?: boolean[][];
  arrows: ArrowPath[];
  hintArrowId: string | null;
  zoomScale: number;
  onZoomChange: (nextZoom: number) => void;
  onArrowEscape: (arrowId: string, durationMs: number) => void;
  onBlockedTap: (arrowId: string) => void;
}

interface UnthreadingAnim {
  arrow: ArrowPath;
  startTime: number;
  duration: number;
  fullPath: { x: number; y: number }[];
  totalBodyLen: number;
  exitTravelLen: number;
  lastParticleAt: number;
}

interface TailParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  createdAt: number;
  duration: number;
  radius: number;
  color: string;
}

interface TrailDot {
  x: number;
  y: number;
  createdAt: number;
  duration: number;
  color: string;
}

interface BlockedAnim {
  arrowId: string;
  hitPoint?: GridPoint;
  startTime: number;
}

const MEDIUM_JEWEL_PALETTE = [
  '#67E8F9', // Soft Cyan
  '#FDA4AF', // Soft Coral
  '#86EFAC', // Soft Mint
  '#C4B5FD', // Soft Lavender
  '#FCD34D', // Warm Gold
];

const DIR_VEC: Record<Direction, { dx: number; dy: number }> = {
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
};

function distToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * vx + (py - y1) * vy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * vx), py - (y1 + t * vy));
}

function slicePolyline(
  pts: { x: number; y: number }[],
  startDist: number,
  endDist: number
): { x: number; y: number }[] {
  if (pts.length < 2 || endDist <= startDist) return [];
  const result: { x: number; y: number }[] = [];
  let accum = 0;

  for (let i = 0; i < pts.length - 1; i++) {
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const segLen = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    if (segLen < 1e-6) continue;
    const segStart = accum;
    const segEnd = accum + segLen;

    if (segEnd >= startDist && segStart <= endDist) {
      const t0 = Math.max(0, (startDist - segStart) / segLen);
      const t1 = Math.min(1, (endDist - segStart) / segLen);
      const a = { x: p1.x + (p2.x - p1.x) * t0, y: p1.y + (p2.y - p1.y) * t0 };
      const b = { x: p1.x + (p2.x - p1.x) * t1, y: p1.y + (p2.y - p1.y) * t1 };

      if (result.length === 0) {
        result.push(a);
      } else {
        const last = result[result.length - 1];
        if (Math.hypot(last.x - a.x, last.y - a.y) > 0.001) {
          result.push(a);
        }
      }
      result.push(b);
    }
    accum = segEnd;
  }
  return result;
}

function traceCurvedBody(
  ctx: CanvasRenderingContext2D,
  pts: { x: number; y: number }[],
  bodyEnd: { x: number; y: number },
  cornerRadius: number
) {
  const allPts = [...pts.slice(0, -1), bodyEnd];
  if (allPts.length < 2) return;

  ctx.beginPath();
  ctx.moveTo(allPts[0].x, allPts[0].y);

  for (let i = 1; i < allPts.length - 1; i++) {
    const prev = allPts[i - 1];
    const curr = allPts[i];
    const next = allPts[i + 1];

    const len1 = Math.hypot(curr.x - prev.x, curr.y - prev.y);
    const len2 = Math.hypot(next.x - curr.x, next.y - curr.y);
    const r = Math.min(cornerRadius, len1 * 0.46, len2 * 0.46);

    if (r > 0.5) {
      const u1x = (curr.x - prev.x) / len1;
      const u1y = (curr.y - prev.y) / len1;
      const u2x = (next.x - curr.x) / len2;
      const u2y = (next.y - curr.y) / len2;

      ctx.lineTo(curr.x - u1x * r, curr.y - u1y * r);
      ctx.quadraticCurveTo(
        curr.x,
        curr.y,
        curr.x + u2x * r,
        curr.y + u2y * r
      );
    } else {
      ctx.lineTo(curr.x, curr.y);
    }
  }

  const last = allPts[allPts.length - 1];
  ctx.lineTo(last.x, last.y);
}

function drawRoundedArrow(
  ctx: CanvasRenderingContext2D,
  pts: { x: number; y: number }[],
  strokeWidth: number,
  cornerRadius: number,
  color: string,
  tipAccentColor: string | null,
  shadowBlur: number,
  isEasyTheme: boolean,
  alpha = 1
) {
  if (pts.length < 2) return;
  const last = pts[pts.length - 1];
  const prev = pts[pts.length - 2];
  const angle = Math.atan2(last.y - prev.y, last.x - prev.x);

  // Sleek elongated triangular needle arrowhead
  const headLen = strokeWidth * 2.95;
  const headWidth = strokeWidth * 1.76;

  const segLen = Math.hypot(last.x - prev.x, last.y - prev.y);
  const shorten = Math.min(segLen * 0.52, headLen * 0.64);
  const bodyEnd = {
    x: last.x - Math.cos(angle) * shorten,
    y: last.y - Math.sin(angle) * shorten,
  };

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Tactile depth layer: subtle crisp drop shadow on Easy paper, soft glow on Medium
  if (isEasyTheme) {
    ctx.shadowColor = 'rgba(15, 23, 42, 0.16)';
    ctx.shadowBlur = 2.5;
    ctx.shadowOffsetX = 0.8;
    ctx.shadowOffsetY = 1.4;
  } else if (shadowBlur > 0) {
    ctx.shadowColor = color;
    ctx.shadowBlur = shadowBlur;
  } else {
    ctx.shadowBlur = 0;
  }

  ctx.strokeStyle = color;
  ctx.lineWidth = strokeWidth;
  traceCurvedBody(ctx, pts, bodyEnd, cornerRadius);
  ctx.stroke();

  // Inner silk highlight core on Medium jewel tubes for tactile 3D depth
  if (!isEasyTheme) {
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = Math.max(1, strokeWidth * 0.28);
    traceCurvedBody(ctx, pts, bodyEnd, cornerRadius);
    ctx.stroke();
    ctx.restore();
  }

  // Sharp elongated triangular needle arrowhead with crisp luminous rim
  const tipFill = tipAccentColor ?? color;
  ctx.fillStyle = tipFill;
  if (!isEasyTheme && shadowBlur > 0) {
    ctx.shadowColor = tipAccentColor ?? color;
    ctx.shadowBlur = shadowBlur + 2;
  }
  ctx.beginPath();
  ctx.moveTo(
    last.x + Math.cos(angle) * (strokeWidth * 0.55),
    last.y + Math.sin(angle) * (strokeWidth * 0.55)
  );
  ctx.lineTo(
    last.x -
      Math.cos(angle) * headLen +
      Math.cos(angle - Math.PI / 2) * (headWidth * 0.5),
    last.y -
      Math.sin(angle) * headLen +
      Math.sin(angle - Math.PI / 2) * (headWidth * 0.5)
  );
  ctx.lineTo(
    last.x - Math.cos(angle) * (headLen * 0.78),
    last.y - Math.sin(angle) * (headLen * 0.78)
  );
  ctx.lineTo(
    last.x -
      Math.cos(angle) * headLen +
      Math.cos(angle + Math.PI / 2) * (headWidth * 0.5),
    last.y -
      Math.sin(angle) * headLen +
      Math.sin(angle + Math.PI / 2) * (headWidth * 0.5)
  );
  ctx.closePath();
  ctx.fill();

  ctx.save();
  ctx.shadowBlur = isEasyTheme ? 0 : 4;
  ctx.shadowColor = tipFill;
  ctx.strokeStyle = isEasyTheme
    ? tipAccentColor
      ? 'rgba(255, 255, 255, 0.65)'
      : 'rgba(15, 23, 42, 0.9)'
    : 'rgba(255, 255, 255, 0.52)';
  ctx.lineWidth = 0.85;
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

export const Board2DCanvas: React.FC<Board2DCanvasProps> = ({
  levelKey,
  mode,
  gridSize,
  mask,
  arrows,
  hintArrowId,
  zoomScale,
  onZoomChange,
  onArrowEscape,
  onBlockedTap,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [boardShake, setBoardShake] = useState(false);

  const panRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const zoomRef = useRef<number>(zoomScale);
  zoomRef.current = zoomScale;

  // Multi-touch pinch + pan + touch loupe tracking
  const pointersRef = useRef<
    Map<number, { x: number; y: number; startX: number; startY: number; type: string }>
  >(new Map());
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);
  const panDragRef = useRef<{
    active: boolean;
    moved: boolean;
    lastX: number;
    lastY: number;
    pointerType: string;
    downTime: number;
  }>({
    active: false,
    moved: false,
    lastX: 0,
    lastY: 0,
    pointerType: 'mouse',
    downTime: 0,
  });
  const loupeRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const unthreadingRef = useRef<Map<string, UnthreadingAnim>>(new Map());
  const trailDotsRef = useRef<TrailDot[]>([]);
  const tailParticlesRef = useRef<TailParticle[]>([]);
  const blockedRef = useRef<BlockedAnim | null>(null);
  const arrowsRef = useRef<ArrowPath[]>(arrows);
  arrowsRef.current = arrows;

  const isEasy = mode === 'easy';

  // Reset transient animations & pan when level changes
  useEffect(() => {
    unthreadingRef.current.clear();
    trailDotsRef.current = [];
    tailParticlesRef.current = [];
    blockedRef.current = null;
    panRef.current = { x: 0, y: 0 };
    loupeRef.current.active = false;
  }, [levelKey, gridSize, mode]);

  // Reset pan smoothly when zoom returns to 1.0
  useEffect(() => {
    if (zoomScale <= 1.01) {
      panRef.current = { x: 0, y: 0 };
    } else if (canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      const maxPan = ((zoomScale - 1) * Math.min(rect.width, rect.height)) * 0.52;
      panRef.current.x = Math.max(-maxPan, Math.min(maxPan, panRef.current.x));
      panRef.current.y = Math.max(-maxPan, Math.min(maxPan, panRef.current.y));
    }
  }, [zoomScale]);

  // Cancel in-flight unthreading animation if restored via Undo
  useEffect(() => {
    for (const a of arrows) {
      if (!a.cleared && unthreadingRef.current.has(a.id)) {
        unthreadingRef.current.delete(a.id);
      }
    }
  }, [arrows]);

  const getBoardMetrics = (canvas: HTMLCanvasElement) => {
    const rect = canvas.getBoundingClientRect();
    const size = Math.min(rect.width, rect.height);
    const pad = Math.max(16, size * 0.065);
    const cellSize = (size - pad * 2) / gridSize;
    return { width: rect.width, height: rect.height, size, pad, cellSize };
  };

  const toCanvasPt = (
    gx: number,
    gy: number,
    pad: number,
    cellSize: number
  ) => ({
    x: pad + (gx + 0.5) * cellSize,
    y: pad + (gy + 0.5) * cellSize,
  });

  /** Converts viewport client coords to board-local coords accounting for zoom & pan. */
  const clientToBoardLocal = (
    clientX: number,
    clientY: number
  ): { x: number; y: number } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const z = zoomRef.current;
    const px = panRef.current.x;
    const py = panRef.current.y;
    return {
      x: (sx - cx - px) / z + cx,
      y: (sy - cy - py) / z + cy,
    };
  };

  const hitTestArrow = (
    clientX: number,
    clientY: number,
    extraForgivenessPx = 4
  ): ArrowPath | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const local = clientToBoardLocal(clientX, clientY);
    if (!local) return null;

    const { pad, cellSize } = getBoardMetrics(canvas);
    // +4px touch-hit forgiveness scaled inversely by zoom so dense mazes tap effortlessly
    const hitThreshold =
      Math.max(cellSize * 0.5, 9) + extraForgivenessPx / zoomRef.current;

    let bestArrow: ArrowPath | null = null;
    let bestDist = hitThreshold;

    for (const arrow of arrowsRef.current) {
      if (arrow.cleared || unthreadingRef.current.has(arrow.id)) continue;

      const pts = arrow.cells.map((c) => toCanvasPt(c.c, c.r, pad, cellSize));
      for (let i = 0; i < pts.length - 1; i++) {
        const d = distToSegment(
          local.x,
          local.y,
          pts[i].x,
          pts[i].y,
          pts[i + 1].x,
          pts[i + 1].y
        );
        if (d < bestDist) {
          bestDist = d;
          bestArrow = arrow;
        }
      }
      const head = pts[pts.length - 1];
      const dHead = Math.hypot(local.x - head.x, local.y - head.y);
      if (dHead < bestDist) {
        bestDist = dHead;
        bestArrow = arrow;
      }
    }
    return bestArrow;
  };

  const triggerArrowTap = (clientX: number, clientY: number) => {
    const hit = hitTestArrow(clientX, clientY, 4);
    if (!hit) return;

    const blocker = findArrowBlocker(hit, arrowsRef.current, gridSize);
    if (blocker.blocked) {
      blockedRef.current = {
        arrowId: hit.id,
        hitPoint: blocker.hitPoint,
        startTime: performance.now(),
      };
      setBoardShake(false);
      requestAnimationFrame(() => setBoardShake(true));
      onBlockedTap(hit.id);
      return;
    }

    const { dx, dy } = DIR_VEC[hit.dir];
    const bodyPts = hit.cells.map((c) => ({ x: c.c, y: c.r }));
    const head = bodyPts[bodyPts.length - 1];
    const exitDist = gridSize + 2.2;
    const exitPt = { x: head.x + dx * exitDist, y: head.y + dy * exitDist };
    const fullPath = [...bodyPts, exitPt];

    let totalBodyLen = 0;
    for (let i = 0; i < bodyPts.length - 1; i++) {
      totalBodyLen += Math.hypot(
        bodyPts[i + 1].x - bodyPts[i].x,
        bodyPts[i + 1].y - bodyPts[i].y
      );
    }

    const now = performance.now();
    const extractDuration = Math.min(
      1100,
      950 + Math.max(0, hit.cells.length - 4) * 16
    );
    unthreadingRef.current.set(hit.id, {
      arrow: hit,
      startTime: now,
      duration: extractDuration,
      fullPath,
      totalBodyLen,
      exitTravelLen: totalBodyLen + gridSize * 0.92 + 1.5,
      lastParticleAt: now - 30,
    });

    const dotColor = isEasy
      ? '#94A3B8'
      : MEDIUM_JEWEL_PALETTE[hit.colorIndex % MEDIUM_JEWEL_PALETTE.length];
    hit.cells.forEach((cell, idx) => {
      trailDotsRef.current.push({
        x: cell.c,
        y: cell.r,
        createdAt: now + idx * 42,
        duration: 980,
        color: dotColor,
      });
    });

    onArrowEscape(hit.id, extractDuration);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    pointersRef.current.set(e.pointerId, {
      x: sx,
      y: sy,
      startX: sx,
      startY: sy,
      type: e.pointerType,
    });

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartRef.current = { dist: Math.max(10, dist), zoom: zoomRef.current };
      loupeRef.current.active = false;
      panDragRef.current.active = false;
      return;
    }

    panDragRef.current = {
      active: true,
      moved: false,
      lastX: sx,
      lastY: sy,
      pointerType: e.pointerType,
      downTime: performance.now(),
    };

    if (e.pointerType === 'touch' && zoomRef.current <= 1.05 && gridSize >= 10) {
      loupeRef.current = { x: sx, y: sy, active: false };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, {
        ...pointersRef.current.get(e.pointerId)!,
        x: sx,
        y: sy,
      });
    }

    // Two-finger pinch-to-zoom
    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const nextZoom = Math.max(
        1.0,
        Math.min(2.6, pinchStartRef.current.zoom * (dist / pinchStartRef.current.dist))
      );
      onZoomChange(Number(nextZoom.toFixed(2)));
      return;
    }

    if (panDragRef.current.active) {
      const dx = sx - panDragRef.current.lastX;
      const dy = sy - panDragRef.current.lastY;
      const ptr = pointersRef.current.get(e.pointerId);
      const totalMoved = ptr
        ? Math.hypot(sx - ptr.startX, sy - ptr.startY)
        : 0;

      if (totalMoved > 6) {
        panDragRef.current.moved = true;
      }

      if (zoomRef.current > 1.02 && panDragRef.current.moved) {
        const maxPan =
          ((zoomRef.current - 1) * Math.min(rect.width, rect.height)) * 0.52;
        panRef.current = {
          x: Math.max(-maxPan, Math.min(maxPan, panRef.current.x + dx)),
          y: Math.max(-maxPan, Math.min(maxPan, panRef.current.y + dy)),
        };
      } else if (
        panDragRef.current.pointerType === 'touch' &&
        zoomRef.current <= 1.05 &&
        gridSize >= 10
      ) {
        // Touch loupe magnifier while sliding finger on dense unzoomed boards
        loupeRef.current = { x: sx, y: sy, active: true };
        const hit = hitTestArrow(e.clientX, e.clientY, 4);
        setHoveredId(hit ? hit.id : null);
      }

      panDragRef.current.lastX = sx;
      panDragRef.current.lastY = sy;
      return;
    }

    // Mouse hover highlight
    const hit = hitTestArrow(e.clientX, e.clientY, 4);
    setHoveredId(hit ? hit.id : null);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (pointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }

    const wasLoupeSelection =
      loupeRef.current.active && panDragRef.current.pointerType === 'touch';
    loupeRef.current.active = false;

    const wasTap =
      panDragRef.current.active &&
      (!panDragRef.current.moved || wasLoupeSelection);
    panDragRef.current.active = false;

    if (wasTap && pointersRef.current.size === 0) {
      triggerArrowTap(e.clientX, e.clientY);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (e.ctrlKey || Math.abs(e.deltaY) > 0) {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.16 : -0.16;
      const next = Math.max(1.0, Math.min(2.6, zoomRef.current + delta));
      onZoomChange(Number(next.toFixed(2)));
    }
  };

  // Continuous 60fps render loop (with zoom/pan + touch loupe)
  useEffect(() => {
    let rafId = 0;

    const drawBoardContents = (
      ctx: CanvasRenderingContext2D,
      canvas: HTMLCanvasElement,
      now: number
    ) => {
      const { pad, cellSize } = getBoardMetrics(canvas);
      // Crisp 1.5px+ breathing gap between parallel arrows
      const strokeWidth = Math.max(
        2.4,
        Math.min(9.2, Math.min(cellSize * 0.36, cellSize - 2.2))
      );

      // 1. Silhouette subtle cell pad & Grid Dots
      const dotRadius = Math.max(1.1, cellSize * 0.055);
      for (let r = 0; r < gridSize; r++) {
        for (let c = 0; c < gridSize; c++) {
          if (mask && !mask[r][c]) continue;
          const pt = toCanvasPt(c, r, pad, cellSize);

          if (mask) {
            ctx.fillStyle = isEasy
              ? 'rgba(241, 245, 249, 0.72)'
              : 'rgba(30, 41, 74, 0.55)';
            const tilePad = cellSize * 0.04;
            ctx.fillRect(
              pt.x - cellSize / 2 + tilePad,
              pt.y - cellSize / 2 + tilePad,
              cellSize - tilePad * 2,
              cellSize - tilePad * 2
            );
          }

          ctx.fillStyle = isEasy ? '#CBD5E1' : 'rgba(148, 163, 184, 0.24)';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, dotRadius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 2. Vacated Trail Dots
      trailDotsRef.current = trailDotsRef.current.filter((dot) => {
        const elapsed = now - dot.createdAt;
        if (elapsed < 0) return true;
        if (elapsed > dot.duration) return false;

        const t = elapsed / dot.duration;
        const alpha = (1 - t) * (isEasy ? 0.55 : 0.45);
        const pt = toCanvasPt(dot.x, dot.y, pad, cellSize);
        const radius = Math.max(1.5, cellSize * 0.09 * (1 - t * 0.35));

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = dot.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return true;
      });

      // 3. Active Idle Arrows
      const blocked = blockedRef.current;
      const blockedProgress =
        blocked && now - blocked.startTime < 420
          ? 1 - (now - blocked.startTime) / 420
          : 0;
      if (blocked && now - blocked.startTime >= 420) {
        blockedRef.current = null;
      }

      for (const arrow of arrowsRef.current) {
        if (arrow.cleared || unthreadingRef.current.has(arrow.id)) continue;

        const pts = arrow.cells.map((c) => toCanvasPt(c.c, c.r, pad, cellSize));
        const head = pts[pts.length - 1];
        const { dx, dy } = DIR_VEC[arrow.dir];
        const protrudedPts = [
          ...pts.slice(0, -1),
          {
            x: head.x + dx * cellSize * 0.14,
            y: head.y + dy * cellSize * 0.14,
          },
        ];

        const isHovered = hoveredId === arrow.id;
        const isHinted = hintArrowId === arrow.id;
        const isBlocked = blocked?.arrowId === arrow.id && blockedProgress > 0;

        let color = isEasy
          ? '#0F172A'
          : MEDIUM_JEWEL_PALETTE[arrow.colorIndex % MEDIUM_JEWEL_PALETTE.length];
        let tipAccent: string | null = null;
        let shadowBlur = isEasy ? 0 : 2.5;
        let width = strokeWidth;

        if (isBlocked) {
          color = '#DC2626';
          shadowBlur = isEasy ? 0 : 4;
        } else if (isHinted) {
          const pulse = 0.5 + 0.5 * Math.sin(now * 0.009);
          color = isEasy ? '#2563EB' : '#FDE047';
          tipAccent = isEasy ? '#F59E0B' : '#FFFFFF';
          width = strokeWidth * (1.1 + pulse * 0.12);
          shadowBlur = isEasy ? 0 : 5;
        } else if (isHovered) {
          if (isEasy) {
            color = '#2563EB';
          }
          width = strokeWidth * 1.12;
          shadowBlur = isEasy ? 0 : 4;
        }

        const cornerRadius = cellSize * 0.36;
        drawRoundedArrow(
          ctx,
          protrudedPts,
          width,
          cornerRadius,
          color,
          tipAccent,
          shadowBlur,
          isEasy,
          1
        );
      }

      // 4. Tail-tracking glowing particle trail
      tailParticlesRef.current = tailParticlesRef.current.filter((ptcl) => {
        const elapsed = now - ptcl.createdAt;
        if (elapsed < 0 || elapsed > ptcl.duration) return false;
        const t = elapsed / ptcl.duration;
        const alpha = (1 - t) * (isEasy ? 0.75 : 0.85);
        const cxPt = ptcl.x + ptcl.vx * elapsed * 0.001;
        const cyPt = ptcl.y + ptcl.vy * elapsed * 0.001;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.shadowColor = ptcl.color;
        ctx.shadowBlur = isEasy ? 6 : 10;
        ctx.fillStyle = ptcl.color;
        ctx.beginPath();
        ctx.arc(cxPt, cyPt, ptcl.radius * (1 - t * 0.55), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return true;
      });

      // 5. Unthreading Animations (950ms-1100ms easeInOutQuad)
      unthreadingRef.current.forEach((anim, id) => {
        const rawT = (now - anim.startTime) / anim.duration;
        if (rawT >= 1) {
          unthreadingRef.current.delete(id);
          return;
        }

        const ease =
          rawT < 0.5
            ? 2 * rawT * rawT
            : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
        const startDist = ease * anim.exitTravelLen;
        const endDist = startDist + anim.totalBodyLen + 0.14;

        const slicedGrid = slicePolyline(anim.fullPath, startDist, endDist);
        if (slicedGrid.length >= 2) {
          const canvasPts = slicedGrid.map((p) =>
            toCanvasPt(p.x, p.y, pad, cellSize)
          );
          const alpha = rawT > 0.82 ? Math.max(0, 1 - (rawT - 0.82) / 0.18) : 1;

          const bodyColor = isEasy
            ? '#2563EB'
            : MEDIUM_JEWEL_PALETTE[
                anim.arrow.colorIndex % MEDIUM_JEWEL_PALETTE.length
              ];
          const tipColor = isEasy ? '#F59E0B' : '#FFFFFF';

          // Emit subtle glowing particle trail right behind the moving tail tip
          if (now - anim.lastParticleAt >= 24 && rawT < 0.92) {
            anim.lastParticleAt = now;
            const tailPt = canvasPts[0];
            const nextPt = canvasPts[1];
            const ang = Math.atan2(tailPt.y - nextPt.y, tailPt.x - nextPt.x);
            const spread = (Math.random() - 0.5) * 0.9;
            tailParticlesRef.current.push({
              x: tailPt.x + (Math.random() - 0.5) * 2.5,
              y: tailPt.y + (Math.random() - 0.5) * 2.5,
              vx: Math.cos(ang + spread) * 18,
              vy: Math.sin(ang + spread) * 18,
              createdAt: now,
              duration: 460,
              radius: Math.max(1.8, strokeWidth * 0.42),
              color: isEasy ? '#F59E0B' : bodyColor,
            });
          }

          drawRoundedArrow(
            ctx,
            canvasPts,
            strokeWidth * 1.1,
            cellSize * 0.36,
            bodyColor,
            tipColor,
            isEasy ? 0 : 6,
            isEasy,
            alpha
          );
        }
      });

      // 5. Blocked collision ring
      if (blocked && blocked.hitPoint && blockedProgress > 0) {
        const hitCanvas = toCanvasPt(
          blocked.hitPoint.c,
          blocked.hitPoint.r,
          pad,
          cellSize
        );
        ctx.save();
        ctx.globalAlpha = blockedProgress;
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = 2.2;
        const ringR = cellSize * (0.3 + (1 - blockedProgress) * 0.25);
        ctx.beginPath();
        ctx.arc(hitCanvas.x, hitCanvas.y, ringR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    };

    const render = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      // Activate touch loupe smoothly after holding 110ms on dense touch boards
      if (
        panDragRef.current.active &&
        panDragRef.current.pointerType === 'touch' &&
        zoomRef.current <= 1.05 &&
        gridSize >= 10 &&
        now - panDragRef.current.downTime > 110
      ) {
        loupeRef.current.active = true;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, rect.width, rect.height);

      // Apply Zoom & Pan transform
      const cx = rect.width / 2;
      const cy = rect.height / 2;
      ctx.save();
      ctx.translate(cx + panRef.current.x, cy + panRef.current.y);
      ctx.scale(zoomRef.current, zoomRef.current);
      ctx.translate(-cx, -cy);

      drawBoardContents(ctx, canvas, now);
      ctx.restore();

      // Render Touch Loupe Magnifier when sliding finger on dense touch board
      if (loupeRef.current.active) {
        const lx = loupeRef.current.x;
        const ly = loupeRef.current.y;
        const loupeRadius = 42;
        const loupeCenterY = Math.max(loupeRadius + 8, ly - 68);
        const loupeCenterX = Math.max(
          loupeRadius + 8,
          Math.min(rect.width - loupeRadius - 8, lx)
        );
        const mag = 1.9;

        ctx.save();
        ctx.shadowColor = 'rgba(15, 23, 42, 0.28)';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(loupeCenterX, loupeCenterY, loupeRadius, 0, Math.PI * 2);
        ctx.fillStyle = isEasy ? '#FFFFFF' : '#1A213A';
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.beginPath();
        ctx.arc(loupeCenterX, loupeCenterY, loupeRadius, 0, Math.PI * 2);
        ctx.clip();

        // Draw magnified board centered around finger position (lx, ly)
        const boardX = (lx - cx - panRef.current.x) / zoomRef.current + cx;
        const boardY = (ly - cy - panRef.current.y) / zoomRef.current + cy;
        ctx.translate(loupeCenterX, loupeCenterY);
        ctx.scale(mag, mag);
        ctx.translate(-boardX, -boardY);
        drawBoardContents(ctx, canvas, now);
        ctx.restore();

        // Loupe crisp ring + center crosshair
        ctx.save();
        ctx.strokeStyle = isEasy ? '#2563EB' : '#FCD34D';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(loupeCenterX, loupeCenterY, loupeRadius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = isEasy
          ? 'rgba(37, 99, 235, 0.45)'
          : 'rgba(252, 211, 77, 0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(loupeCenterX - 6, loupeCenterY);
        ctx.lineTo(loupeCenterX + 6, loupeCenterY);
        ctx.moveTo(loupeCenterX, loupeCenterY - 6);
        ctx.lineTo(loupeCenterX, loupeCenterY + 6);
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [gridSize, hoveredId, hintArrowId, isEasy, mask]);

  return (
    <div
      onAnimationEnd={() => setBoardShake(false)}
      className={`relative w-full max-w-[470px] aspect-square rounded-3xl overflow-hidden transition-colors duration-300 select-none ${
        boardShake ? 'animate-board-shake' : ''
      } ${
        isEasy
          ? 'bg-white border border-slate-200/90 shadow-[0_22px_55px_rgba(15,23,42,0.08)]'
          : 'bg-[#1A213A] border border-slate-700/60 shadow-[0_24px_60px_rgba(6,10,24,0.55)]'
      }`}
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={() => {
          setHoveredId(null);
          loupeRef.current.active = false;
        }}
        onWheel={handleWheel}
        className={`w-full h-full rounded-3xl touch-none ${
          zoomScale > 1.02
            ? hoveredId
              ? 'cursor-pointer'
              : 'cursor-grab active:cursor-grabbing'
            : hoveredId
            ? 'cursor-pointer'
            : 'cursor-default'
        }`}
      />
    </div>
  );
};
