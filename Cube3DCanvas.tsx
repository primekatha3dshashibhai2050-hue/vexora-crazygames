import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowPath,
  CubeFaceData,
  CubeFaceId,
  Direction,
  GridPoint,
  PixelMotifType,
} from '../types/game';
import { findArrowBlocker } from '../utils/puzzleGenerator';

interface Cube3DCanvasProps {
  levelKey: string;
  faces: Record<CubeFaceId, CubeFaceData>;
  hintTarget: { faceId: CubeFaceId; arrowId: string } | null;
  zoomScale: number;
  onZoomChange: (nextZoom: number) => void;
  onArrowEscape: (
    faceId: CubeFaceId,
    arrowId: string,
    durationMs: number
  ) => void;
  onBlockedTap: (faceId: CubeFaceId, arrowId: string) => void;
  snapFaceRequest: { faceId: CubeFaceId; nonce: number } | null;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

type Mat3 = [number, number, number, number, number, number, number, number, number];

interface FaceBasis {
  id: CubeFaceId;
  n: Vec3;
  u: Vec3;
  v: Vec3;
}

const FACE_BASES: FaceBasis[] = [
  { id: 'front', n: { x: 0, y: 0, z: 1 }, u: { x: 1, y: 0, z: 0 }, v: { x: 0, y: -1, z: 0 } },
  { id: 'back', n: { x: 0, y: 0, z: -1 }, u: { x: -1, y: 0, z: 0 }, v: { x: 0, y: -1, z: 0 } },
  { id: 'right', n: { x: 1, y: 0, z: 0 }, u: { x: 0, y: 0, z: -1 }, v: { x: 0, y: -1, z: 0 } },
  { id: 'left', n: { x: -1, y: 0, z: 0 }, u: { x: 0, y: 0, z: 1 }, v: { x: 0, y: -1, z: 0 } },
  { id: 'top', n: { x: 0, y: 1, z: 0 }, u: { x: 1, y: 0, z: 0 }, v: { x: 0, y: 0, z: 1 } },
  { id: 'bottom', n: { x: 0, y: -1, z: 0 }, u: { x: 1, y: 0, z: 0 }, v: { x: 0, y: 0, z: -1 } },
];

// Target rotation matrices to view each face cleanly at a slight tactile angle
const FACE_VIEW_ANGLES: Record<CubeFaceId, { rx: number; ry: number }> = {
  front: { rx: -0.32, ry: 0.42 },
  right: { rx: -0.32, ry: -Math.PI / 2 + 0.35 },
  back: { rx: -0.32, ry: Math.PI + 0.35 },
  left: { rx: -0.32, ry: Math.PI / 2 + 0.35 },
  top: { rx: Math.PI / 2 - 0.35, ry: 0.35 },
  bottom: { rx: -Math.PI / 2 + 0.35, ry: 0.35 },
};

const MOTIF_PATTERNS: Record<PixelMotifType, string[]> = {
  mushroom: [
    '.RRR.',
    'RGRGR',
    'RRRRR',
    '..T..',
    '.TTT.',
  ],
  heart: [
    '.R.R.',
    'RGRRR',
    'RRRRR',
    '.RRR.',
    '..R..',
  ],
  butterfly: [
    'TG.GT',
    'TTRTT',
    '.TRT.',
    'TTRTT',
    'T...T',
  ],
  crown: [
    'G.G.G',
    'GTGRG',
    'GGGGG',
    'GRTRG',
    '.....',
  ],
  gem: [
    '..T..',
    '.TGT.',
    'TGRGT',
    '.TGT.',
    '..T..',
  ],
  clover: [
    '.T.T.',
    'TTGTT',
    '.GRG.',
    'TTGTT',
    '.T.T.',
  ],
};

const PIXEL_PALETTE: Record<string, { main: string; hi: string }> = {
  R: { main: '#DC2626', hi: '#F87171' },
  G: { main: '#F59E0B', hi: '#FDE047' },
  T: { main: '#0D9488', hi: '#2DD4BF' },
};

const DIR_VEC: Record<Direction, { dx: number; dy: number }> = {
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
};

function mulMat3(a: Mat3, b: Mat3): Mat3 {
  return [
    a[0] * b[0] + a[1] * b[3] + a[2] * b[6],
    a[0] * b[1] + a[1] * b[4] + a[2] * b[7],
    a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
    a[3] * b[0] + a[4] * b[3] + a[5] * b[6],
    a[3] * b[1] + a[4] * b[4] + a[5] * b[7],
    a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
    a[6] * b[0] + a[7] * b[3] + a[8] * b[6],
    a[6] * b[1] + a[7] * b[4] + a[8] * b[7],
    a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
  ];
}

function rotXMat(angle: number): Mat3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [1, 0, 0, 0, c, -s, 0, s, c];
}

function rotYMat(angle: number): Mat3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [c, 0, s, 0, 1, 0, -s, 0, c];
}

function transformVec(m: Mat3, v: Vec3): Vec3 {
  return {
    x: m[0] * v.x + m[1] * v.y + m[2] * v.z,
    y: m[3] * v.x + m[4] * v.y + m[5] * v.z,
    z: m[6] * v.x + m[7] * v.y + m[8] * v.z,
  };
}

function orthonormalize(m: Mat3): Mat3 {
  const c0 = { x: m[0], y: m[3], z: m[6] };
  const c1 = { x: m[1], y: m[4], z: m[7] };
  const len0 = Math.hypot(c0.x, c0.y, c0.z) || 1;
  c0.x /= len0;
  c0.y /= len0;
  c0.z /= len0;

  const dot01 = c0.x * c1.x + c0.y * c1.y + c0.z * c1.z;
  c1.x -= dot01 * c0.x;
  c1.y -= dot01 * c0.y;
  c1.z -= dot01 * c0.z;
  const len1 = Math.hypot(c1.x, c1.y, c1.z) || 1;
  c1.x /= len1;
  c1.y /= len1;
  c1.z /= len1;

  const c2 = {
    x: c0.y * c1.z - c0.z * c1.y,
    y: c0.z * c1.x - c0.x * c1.z,
    z: c0.x * c1.y - c0.y * c1.x,
  };
  return [c0.x, c1.x, c2.x, c0.y, c1.y, c2.y, c0.z, c1.z, c2.z];
}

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

function buildCurvedGridPoints(
  pts: { x: number; y: number }[],
  bodyEnd: { x: number; y: number },
  cornerRadiusGrid = 0.36
): { x: number; y: number }[] {
  const allPts = [...pts.slice(0, -1), bodyEnd];
  if (allPts.length < 2) return allPts;

  const out: { x: number; y: number }[] = [allPts[0]];
  for (let i = 1; i < allPts.length - 1; i++) {
    const prev = allPts[i - 1];
    const curr = allPts[i];
    const next = allPts[i + 1];

    const len1 = Math.hypot(curr.x - prev.x, curr.y - prev.y);
    const len2 = Math.hypot(next.x - curr.x, next.y - curr.y);
    const r = Math.min(cornerRadiusGrid, len1 * 0.46, len2 * 0.46);

    if (r > 0.04) {
      const u1x = (curr.x - prev.x) / len1;
      const u1y = (curr.y - prev.y) / len1;
      const u2x = (next.x - curr.x) / len2;
      const u2y = (next.y - curr.y) / len2;

      const p0 = { x: curr.x - u1x * r, y: curr.y - u1y * r };
      const p2 = { x: curr.x + u2x * r, y: curr.y + u2y * r };

      const arcSteps = 5;
      for (let s = 0; s <= arcSteps; s++) {
        const t = s / arcSteps;
        const omt = 1 - t;
        out.push({
          x: omt * omt * p0.x + 2 * omt * t * curr.x + t * t * p2.x,
          y: omt * omt * p0.y + 2 * omt * t * curr.y + t * t * p2.y,
        });
      }
    } else {
      out.push(curr);
    }
  }
  out.push(allPts[allPts.length - 1]);
  return out;
}

interface CubeUnthreadAnim {
  faceId: CubeFaceId;
  arrow: ArrowPath;
  startTime: number;
  duration: number;
  fullPath: { x: number; y: number }[];
  totalBodyLen: number;
  exitTravelLen: number;
  lastParticleAt: number;
}

interface CubeTrailSpark {
  faceId: CubeFaceId;
  gx: number;
  gy: number;
  vx: number;
  vy: number;
  lift: number;
  createdAt: number;
  duration: number;
}

interface CubeBlockedAnim {
  faceId: CubeFaceId;
  arrowId: string;
  hitPoint?: GridPoint;
  startTime: number;
}

export const Cube3DCanvas: React.FC<Cube3DCanvasProps> = ({
  levelKey,
  faces,
  hintTarget,
  zoomScale,
  onZoomChange,
  onArrowEscape,
  onBlockedTap,
  snapFaceRequest,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const zoomRef = useRef(zoomScale);
  zoomRef.current = zoomScale;
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);

  const [hoveredTarget, setHoveredTarget] = useState<{
    faceId: CubeFaceId;
    arrowId: string;
  } | null>(null);

  const facesRef = useRef(faces);
  facesRef.current = faces;

  // Initial luxury isometric-like view showing Top, Front, and Right faces clearly
  const rotMatRef = useRef<Mat3>(mulMat3(rotXMat(0.46), rotYMat(-0.62)));
  const velRef = useRef<{ vx: number; vy: number }>({ vx: 0, vy: 0 });
  const targetMatRef = useRef<Mat3 | null>(null);

  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    moved: false,
  });

  const unthreadingRef = useRef<Map<string, CubeUnthreadAnim>>(new Map());
  const trailSparksRef = useRef<CubeTrailSpark[]>([]);
  const blockedRef = useRef<CubeBlockedAnim | null>(null);

  useEffect(() => {
    unthreadingRef.current.clear();
    trailSparksRef.current = [];
    blockedRef.current = null;
  }, [levelKey]);

  // If an arrow is restored via Undo while animating, cancel its unthread animation
  useEffect(() => {
    Object.values(faces).forEach((face) => {
      for (const a of face.arrows) {
        if (!a.cleared && unthreadingRef.current.has(a.id)) {
          unthreadingRef.current.delete(a.id);
        }
      }
    });
  }, [faces]);

  // Smoothly rotate toward requested face (e.g. from Hint or Quick-View buttons)
  useEffect(() => {
    if (!snapFaceRequest) return;
    const angles = FACE_VIEW_ANGLES[snapFaceRequest.faceId];
    targetMatRef.current = orthonormalize(
      mulMat3(rotXMat(-angles.rx), rotYMat(angles.ry))
    );
    velRef.current = { vx: 0, vy: 0 };
  }, [snapFaceRequest]);

  // Also rotate smoothly toward hinted face if hint becomes active
  useEffect(() => {
    if (!hintTarget) return;
    const angles = FACE_VIEW_ANGLES[hintTarget.faceId];
    targetMatRef.current = orthonormalize(
      mulMat3(rotXMat(-angles.rx), rotYMat(angles.ry))
    );
    velRef.current = { vx: 0, vy: 0 };
  }, [hintTarget]);

  const getProjectionParams = (canvas: HTMLCanvasElement) => {
    const rect = canvas.getBoundingClientRect();
    const minDim = Math.min(rect.width, rect.height);
    const camDist = 4.6;
    const scale = minDim * 1.18 * zoomRef.current;
    const cx = rect.width / 2;
    const cy = rect.height * 0.47;
    return { width: rect.width, height: rect.height, camDist, scale, cx, cy };
  };

  const project3D = (
    p: Vec3,
    cx: number,
    cy: number,
    scale: number,
    camDist: number
  ) => {
    const denom = Math.max(0.5, camDist - p.z);
    return {
      x: cx + (p.x * scale) / denom,
      y: cy - (p.y * scale) / denom,
      depth: denom,
    };
  };

  /** Maps a continuous grid coordinate (gx, gy) on a face to local 3D point on cube surface. */
  const faceGridToLocal3D = (
    basis: FaceBasis,
    gx: number,
    gy: number,
    gridSize: number,
    lift = 0.006
  ): Vec3 => {
    const innerSpan = 1.72; // Leaves clean tactile ivory border around the 7x7 grid
    const cellSpan = innerSpan / gridSize;
    const uCoord = -innerSpan / 2 + (gx + 0.5) * cellSpan;
    const vCoord = -innerSpan / 2 + (gy + 0.5) * cellSpan;
    const nOffset = 1 + lift;
    return {
      x: basis.n.x * nOffset + basis.u.x * uCoord + basis.v.x * vCoord,
      y: basis.n.y * nOffset + basis.u.y * uCoord + basis.v.y * vCoord,
      z: basis.n.z * nOffset + basis.u.z * uCoord + basis.v.z * vCoord,
    };
  };

  /** Exact ray-plane hit testing in 3D against all visible faces. */
  const hitTestCube = (
    clientX: number,
    clientY: number
  ): { faceId: CubeFaceId; arrow: ArrowPath } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;

    const { camDist, scale, cx, cy } = getProjectionParams(canvas);
    const rx = (sx - cx) / scale;
    const ry = (cy - sy) / scale;
    const rot = rotMatRef.current;

    let bestHit: {
      faceId: CubeFaceId;
      arrow: ArrowPath;
      dist: number;
      camDepth: number;
    } | null = null;

    for (const basis of FACE_BASES) {
      const nw = transformVec(rot, basis.n);
      if (nw.z <= 0.05) continue; // Back-facing

      const uw = transformVec(rot, basis.u);
      const vw = transformVec(rot, basis.v);

      // Plane: P(d) = (d*rx, d*ry, camDist - d), (P - nw) . nw = 0
      const denom = rx * nw.x + ry * nw.y - nw.z;
      if (Math.abs(denom) < 1e-5) continue;
      const d = (1 - camDist * nw.z) / denom;
      if (d <= 0) continue;

      const hitP: Vec3 = { x: d * rx, y: d * ry, z: camDist - d };
      const rel: Vec3 = { x: hitP.x - nw.x, y: hitP.y - nw.y, z: hitP.z - nw.z };

      const uLocal = rel.x * uw.x + rel.y * uw.y + rel.z * uw.z;
      const vLocal = rel.x * vw.x + rel.y * vw.y + rel.z * vw.z;

      // Check if point falls inside the cube face [-1, 1]^2
      if (Math.abs(uLocal) > 1.0 || Math.abs(vLocal) > 1.0) continue;

      const faceData = facesRef.current[basis.id];
      const innerSpan = 1.72;
      const cellSpan = innerSpan / faceData.gridSize;
      const gx = (uLocal + innerSpan / 2) / cellSpan - 0.5;
      const gy = (vLocal + innerSpan / 2) / cellSpan - 0.5;

      // +4px screen forgiveness translated into grid units
      const approxCellPx =
        ((scale / d) * (1.72 / faceData.gridSize)) * Math.max(0.4, nw.z);
      const hitThresholdGrid = 0.5 + 4 / Math.max(10, approxCellPx);

      for (const arrow of faceData.arrows) {
        if (arrow.cleared || unthreadingRef.current.has(arrow.id)) continue;

        let minDist = 999;
        for (let i = 0; i < arrow.cells.length - 1; i++) {
          const a = arrow.cells[i];
          const b = arrow.cells[i + 1];
          const segDist = distToSegment(gx, gy, a.c, a.r, b.c, b.r);
          if (segDist < minDist) minDist = segDist;
        }
        const head = arrow.cells[arrow.cells.length - 1];
        const headDist = Math.hypot(gx - head.c, gy - head.r);
        if (headDist < minDist) minDist = headDist;

        if (minDist < hitThresholdGrid) {
          if (
            !bestHit ||
            d < bestHit.camDepth - 0.01 ||
            (Math.abs(d - bestHit.camDepth) < 0.01 && minDist < bestHit.dist)
          ) {
            bestHit = {
              faceId: basis.id,
              arrow,
              dist: minDist,
              camDepth: d,
            };
          }
        }
      }
    }

    return bestHit ? { faceId: bestHit.faceId, arrow: bestHit.arrow } : null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartRef.current = { dist: Math.max(10, dist), zoom: zoomRef.current };
      dragRef.current.active = false;
      return;
    }

    targetMatRef.current = null;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      moved: false,
    };
    velRef.current = { vx: 0, vy: 0 };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const nextZoom = Math.max(
        0.85,
        Math.min(2.0, pinchStartRef.current.zoom * (dist / pinchStartRef.current.dist))
      );
      onZoomChange(Number(nextZoom.toFixed(2)));
      return;
    }

    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      const totalMoved = Math.hypot(
        e.clientX - dragRef.current.startX,
        e.clientY - dragRef.current.startY
      );
      if (totalMoved > 5) {
        dragRef.current.moved = true;
        setHoveredTarget(null);
      }

      const sensitivity = 0.0072;
      const deltaRot = mulMat3(rotXMat(dy * sensitivity), rotYMat(dx * sensitivity));
      rotMatRef.current = orthonormalize(mulMat3(deltaRot, rotMatRef.current));
      velRef.current = {
        vx: dx * sensitivity * 0.75,
        vy: dy * sensitivity * 0.75,
      };
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
    } else {
      const hit = hitTestCube(e.clientX, e.clientY);
      setHoveredTarget(
        hit ? { faceId: hit.faceId, arrowId: hit.arrow.id } : null
      );
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }

    const wasTap =
      dragRef.current.active &&
      !dragRef.current.moved &&
      pointersRef.current.size === 0;
    dragRef.current.active = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (!wasTap) return;

    const hit = hitTestCube(e.clientX, e.clientY);
    if (!hit) return;

    const face = facesRef.current[hit.faceId];
    const blocker = findArrowBlocker(
      hit.arrow,
      face.arrows,
      face.gridSize,
      face.centerBox
    );

    if (blocker.blocked) {
      blockedRef.current = {
        faceId: hit.faceId,
        arrowId: hit.arrow.id,
        hitPoint: blocker.hitPoint,
        startTime: performance.now(),
      };
      onBlockedTap(hit.faceId, hit.arrow.id);
      return;
    }

    // Trigger glowing golden-orange unthread animation shooting off the cube edge!
    const { dx, dy } = DIR_VEC[hit.arrow.dir];
    const bodyPts = hit.arrow.cells.map((c) => ({ x: c.c, y: c.r }));
    const head = bodyPts[bodyPts.length - 1];
    const exitPt = {
      x: head.x + dx * (face.gridSize + 2.4),
      y: head.y + dy * (face.gridSize + 2.4),
    };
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
      950 + Math.max(0, hit.arrow.cells.length - 4) * 16
    );
    unthreadingRef.current.set(hit.arrow.id, {
      faceId: hit.faceId,
      arrow: hit.arrow,
      startTime: now,
      duration: extractDuration,
      fullPath,
      totalBodyLen,
      exitTravelLen: totalBodyLen + face.gridSize * 0.95 + 1.8,
      lastParticleAt: now - 30,
    });

    onArrowEscape(hit.faceId, hit.arrow.id, extractDuration);
  };

  useEffect(() => {
    let rafId = 0;
    // Studio key light from top-left-front for clear top / left / right shading
    const lightLen = Math.hypot(0.36, 0.82, 0.44);
    const lightDir = {
      x: 0.36 / lightLen,
      y: 0.82 / lightLen,
      z: 0.44 / lightLen,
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

      // Smooth inertia or target face interpolation
      if (targetMatRef.current) {
        const cur = rotMatRef.current;
        const tgt = targetMatRef.current;
        let maxDiff = 0;
        const next: Mat3 = [...cur] as Mat3;
        for (let i = 0; i < 9; i++) {
          const diff = tgt[i] - cur[i];
          if (Math.abs(diff) > maxDiff) maxDiff = Math.abs(diff);
          next[i] = cur[i] + diff * 0.14;
        }
        rotMatRef.current = orthonormalize(next);
        if (maxDiff < 0.008) {
          rotMatRef.current = tgt;
          targetMatRef.current = null;
        }
      } else if (!dragRef.current.active) {
        const { vx, vy } = velRef.current;
        if (Math.abs(vx) > 0.0002 || Math.abs(vy) > 0.0002) {
          const deltaRot = mulMat3(rotXMat(vy), rotYMat(vx));
          rotMatRef.current = orthonormalize(mulMat3(deltaRot, rotMatRef.current));
          velRef.current.vx *= 0.92;
          velRef.current.vy *= 0.92;
        }
      }

      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, rect.width, rect.height);

      const { camDist, scale, cx, cy } = getProjectionParams(canvas);
      const rot = rotMatRef.current;

      // 1. Soft floating shadow directly beneath the 3D cube
      const shadowY = cy + (scale / camDist) * 1.38;
      const shadowRx = (scale / camDist) * 1.12;
      const shadowRy = (scale / camDist) * 0.25;
      const grad = ctx.createRadialGradient(
        cx,
        shadowY,
        shadowRx * 0.12,
        cx,
        shadowY,
        shadowRx
      );
      grad.addColorStop(0, 'rgba(15, 23, 42, 0.22)');
      grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.09)');
      grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.save();
      ctx.translate(cx, shadowY);
      ctx.scale(1, shadowRy / shadowRx);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, shadowRx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 2. Collect visible faces and sort back-to-front
      const visibleFaces = FACE_BASES.map((basis) => {
        const nw = transformVec(rot, basis.n);
        return { basis, nw };
      })
        .filter((f) => f.nw.z > 0.005)
        .sort((a, b) => a.nw.z - b.nw.z);

      const blocked = blockedRef.current;
      const blockedProgress =
        blocked && now - blocked.startTime < 420
          ? 1 - (now - blocked.startTime) / 420
          : 0;
      if (blocked && now - blocked.startTime >= 420) {
        blockedRef.current = null;
      }

      // 3. Draw each visible ivory-white cube face with directional 3D lighting
      for (const { basis, nw } of visibleFaces) {
        const faceData = facesRef.current[basis.id];
        const uw = transformVec(rot, basis.u);
        const vw = transformVec(rot, basis.v);

        const toWorld = (local: Vec3): Vec3 => transformVec(rot, local);

        // Directional shading for crisp depth separation between Top, Left, Right faces
        const lightDot =
          nw.x * lightDir.x + nw.y * lightDir.y + nw.z * lightDir.z;
        // Map [-0.5 .. 1.0] -> subtle clean ivory brightness range (#E3EAF2 .. #FFFFFF)
        const shade = Math.max(0, Math.min(1, (lightDot + 0.35) / 1.25));
        const rCol = Math.round(226 + shade * (255 - 226));
        const gCol = Math.round(233 + shade * (255 - 233));
        const bCol = Math.round(242 + shade * (255 - 242));
        const faceFill = `rgb(${rCol}, ${gCol}, ${bCol})`;

        // Outer beveled face corners
        const cornersLocal: Vec3[] = [
          {
            x: basis.n.x - basis.u.x - basis.v.x,
            y: basis.n.y - basis.u.y - basis.v.y,
            z: basis.n.z - basis.u.z - basis.v.z,
          },
          {
            x: basis.n.x + basis.u.x - basis.v.x,
            y: basis.n.y + basis.u.y - basis.v.y,
            z: basis.n.z + basis.u.z - basis.v.z,
          },
          {
            x: basis.n.x + basis.u.x + basis.v.x,
            y: basis.n.y + basis.u.y + basis.v.y,
            z: basis.n.z + basis.u.z + basis.v.z,
          },
          {
            x: basis.n.x - basis.u.x + basis.v.x,
            y: basis.n.y - basis.u.y + basis.v.y,
            z: basis.n.z - basis.u.z + basis.v.z,
          },
        ];
        const cornersScreen = cornersLocal.map((c) =>
          project3D(toWorld(c), cx, cy, scale, camDist)
        );

        // Face polygon
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cornersScreen[0].x, cornersScreen[0].y);
        for (let i = 1; i < 4; i++) {
          ctx.lineTo(cornersScreen[i].x, cornersScreen[i].y);
        }
        ctx.closePath();
        ctx.fillStyle = faceFill;
        ctx.fill();

        // Sleek beveled cube border
        ctx.lineWidth = 2.4;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#94A3B8';
        ctx.stroke();

        // Inner bevel rim (0.93 scale on face)
        const bevelSpan = 0.93;
        const innerCorners = [
          {
            x: basis.n.x - basis.u.x * bevelSpan - basis.v.x * bevelSpan,
            y: basis.n.y - basis.u.y * bevelSpan - basis.v.y * bevelSpan,
            z: basis.n.z - basis.u.z * bevelSpan - basis.v.z * bevelSpan,
          },
          {
            x: basis.n.x + basis.u.x * bevelSpan - basis.v.x * bevelSpan,
            y: basis.n.y + basis.u.y * bevelSpan - basis.v.y * bevelSpan,
            z: basis.n.z + basis.u.z * bevelSpan - basis.v.z * bevelSpan,
          },
          {
            x: basis.n.x + basis.u.x * bevelSpan + basis.v.x * bevelSpan,
            y: basis.n.y + basis.u.y * bevelSpan + basis.v.y * bevelSpan,
            z: basis.n.z + basis.u.z * bevelSpan + basis.v.z * bevelSpan,
          },
          {
            x: basis.n.x - basis.u.x * bevelSpan + basis.v.x * bevelSpan,
            y: basis.n.y - basis.u.y * bevelSpan + basis.v.y * bevelSpan,
            z: basis.n.z - basis.u.z * bevelSpan + basis.v.z * bevelSpan,
          },
        ].map((c) => project3D(toWorld(c), cx, cy, scale, camDist));

        ctx.beginPath();
        ctx.moveTo(innerCorners[0].x, innerCorners[0].y);
        for (let i = 1; i < 4; i++) {
          ctx.lineTo(innerCorners[i].x, innerCorners[i].y);
        }
        ctx.closePath();
        ctx.lineWidth = 1;
        ctx.strokeStyle =
          shade > 0.65
            ? 'rgba(255, 255, 255, 0.85)'
            : 'rgba(148, 163, 184, 0.35)';
        ctx.stroke();

        // Subtle grid dots on walkable outer cells
        for (let r = 0; r < faceData.gridSize; r++) {
          for (let c = 0; c < faceData.gridSize; c++) {
            if (
              r >= faceData.centerBox.minR &&
              r <= faceData.centerBox.maxR &&
              c >= faceData.centerBox.minC &&
              c <= faceData.centerBox.maxC
            ) {
              continue;
            }
            const p3 = toWorld(
              faceGridToLocal3D(basis, c, r, faceData.gridSize, 0.002)
            );
            const p2 = project3D(p3, cx, cy, scale, camDist);
            ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
            ctx.beginPath();
            ctx.arc(p2.x, p2.y, 1.35 * nw.z + 0.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // 4. Centerpiece Inlaid Pixel-Art Frame & 5x5 Mosaic
        const { minR, maxR, minC, maxC } = faceData.centerBox;
        const innerSpan = 1.72;
        const cellSpan = innerSpan / faceData.gridSize;
        const boxU0 = -innerSpan / 2 + minC * cellSpan + 0.015;
        const boxU1 = -innerSpan / 2 + (maxC + 1) * cellSpan - 0.015;
        const boxV0 = -innerSpan / 2 + minR * cellSpan + 0.015;
        const boxV1 = -innerSpan / 2 + (maxR + 1) * cellSpan - 0.015;

        const faceCleared = faceData.arrows.every((a) => a.cleared);
        const boxCorners = [
          { u: boxU0, v: boxV0 },
          { u: boxU1, v: boxV0 },
          { u: boxU1, v: boxV1 },
          { u: boxU0, v: boxV1 },
        ].map((pt) => {
          const p3: Vec3 = {
            x: basis.n.x * 1.003 + basis.u.x * pt.u + basis.v.x * pt.v,
            y: basis.n.y * 1.003 + basis.u.y * pt.u + basis.v.y * pt.v,
            z: basis.n.z * 1.003 + basis.u.z * pt.u + basis.v.z * pt.v,
          };
          return project3D(toWorld(p3), cx, cy, scale, camDist);
        });

        // Subtle recessed enamel plate behind the pixel art
        ctx.beginPath();
        ctx.moveTo(boxCorners[0].x, boxCorners[0].y);
        for (let i = 1; i < 4; i++) ctx.lineTo(boxCorners[i].x, boxCorners[i].y);
        ctx.closePath();
        ctx.fillStyle = faceCleared
          ? 'rgba(254, 243, 199, 0.72)'
          : 'rgba(241, 245, 249, 0.88)';
        ctx.fill();
        ctx.lineWidth = faceCleared ? 1.8 : 1;
        ctx.strokeStyle = faceCleared ? '#F59E0B' : 'rgba(148, 163, 184, 0.45)';
        ctx.stroke();

        // Draw 5x5 Pixel Art Mosaic in true 3D perspective
        const pattern = MOTIF_PATTERNS[faceData.motif];
        const pRows = 5;
        const pCols = 5;
        const padFrac = 0.1;
        const spanU = (boxU1 - boxU0) * (1 - padFrac * 2);
        const spanV = (boxV1 - boxV0) * (1 - padFrac * 2);
        const startU = boxU0 + (boxU1 - boxU0) * padFrac;
        const startV = boxV0 + (boxV1 - boxV0) * padFrac;
        const pxW = spanU / pCols;
        const pxH = spanV / pRows;
        const gap = pxW * 0.1;

        for (let pr = 0; pr < pRows; pr++) {
          for (let pc = 0; pc < pCols; pc++) {
            const ch = pattern[pr][pc];
            if (ch === '.' || !PIXEL_PALETTE[ch]) continue;
            const pal = PIXEL_PALETTE[ch];
            const u0 = startU + pc * pxW + gap;
            const u1 = startU + (pc + 1) * pxW - gap;
            const v0 = startV + pr * pxH + gap;
            const v1 = startV + (pr + 1) * pxH - gap;

            const quad = [
              { u: u0, v: v0 },
              { u: u1, v: v0 },
              { u: u1, v: v1 },
              { u: u0, v: v1 },
            ].map((pt) => {
              const p3: Vec3 = {
                x: basis.n.x * 1.008 + basis.u.x * pt.u + basis.v.x * pt.v,
                y: basis.n.y * 1.008 + basis.u.y * pt.u + basis.v.y * pt.v,
                z: basis.n.z * 1.008 + basis.u.z * pt.u + basis.v.z * pt.v,
              };
              return project3D(toWorld(p3), cx, cy, scale, camDist);
            });

            ctx.beginPath();
            ctx.moveTo(quad[0].x, quad[0].y);
            for (let k = 1; k < 4; k++) ctx.lineTo(quad[k].x, quad[k].y);
            ctx.closePath();
            ctx.fillStyle = pal.main;
            ctx.fill();
            ctx.lineWidth = 0.7;
            ctx.strokeStyle = pal.hi;
            ctx.stroke();
          }
        }

        // Helper to draw a 3D-projected curved needle arrow on this face
        const drawFaceArrow = (
          ptsGrid: { x: number; y: number }[],
          dir: Direction,
          color: string,
          tipColor: string,
          widthScale: number,
          glowColor: string | null,
          alpha = 1,
          lift = 0.012
        ) => {
          if (ptsGrid.length < 2) return;

          const headG = ptsGrid[ptsGrid.length - 1];
          const prevG = ptsGrid[ptsGrid.length - 2];
          const segAngle = Math.atan2(headG.y - prevG.y, headG.x - prevG.x);
          const fdx = Math.cos(segAngle);
          const fdy = Math.sin(segAngle);
          const pxv = -fdy;
          const pyv = fdx;

          // Smooth curved corners in face grid space before perspective projection
          const segLenG = Math.hypot(headG.x - prevG.x, headG.y - prevG.y);
          const shortenG = Math.min(segLenG * 0.45, 0.24);
          const bodyEndG = {
            x: headG.x - fdx * shortenG,
            y: headG.y - fdy * shortenG,
          };
          const curvedGrid = buildCurvedGridPoints(ptsGrid, bodyEndG, 0.36);

          const screenPts: { x: number; y: number }[] = [];
          for (let i = 0; i < curvedGrid.length - 1; i++) {
            const a = curvedGrid[i];
            const b = curvedGrid[i + 1];
            const steps = Math.max(
              1,
              Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 3)
            );
            for (let s = 0; s < (i === curvedGrid.length - 2 ? steps + 1 : steps); s++) {
              const t = s / steps;
              const gx = a.x + (b.x - a.x) * t;
              const gy = a.y + (b.y - a.y) * t;
              const p3 = toWorld(
                faceGridToLocal3D(basis, gx, gy, faceData.gridSize, lift)
              );
              const p2 = project3D(p3, cx, cy, scale, camDist);
              screenPts.push({ x: p2.x, y: p2.y });
            }
          }

          // Sharp elongated triangular needle arrowhead in face coordinates
          const headTipG = { x: headG.x + fdx * 0.35, y: headG.y + fdy * 0.35 };
          const headBackLeftG = {
            x: headG.x - fdx * 0.35 + pxv * 0.2,
            y: headG.y - fdy * 0.35 + pyv * 0.2,
          };
          const headNotchG = { x: headG.x - fdx * 0.21, y: headG.y - fdy * 0.21 };
          const headBackRightG = {
            x: headG.x - fdx * 0.35 - pxv * 0.2,
            y: headG.y - fdy * 0.35 - pyv * 0.2,
          };

          const headPoly = [
            headTipG,
            headBackLeftG,
            headNotchG,
            headBackRightG,
          ].map((pt) => {
            const p3 = toWorld(
              faceGridToLocal3D(basis, pt.x, pt.y, faceData.gridSize, lift)
            );
            return project3D(p3, cx, cy, scale, camDist);
          });

          // Estimate projected stroke width scaled by face foreshortening & crisp parallel spacing
          const approxCellPx =
            ((scale / camDist) * (1.72 / faceData.gridSize)) *
            (0.45 + 0.55 * nw.z);
          const strokePx = Math.max(
            2.1,
            Math.min(approxCellPx * 0.28 * widthScale, approxCellPx - 1.8)
          );

          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = color;
          ctx.fillStyle = tipColor;
          ctx.lineWidth = strokePx;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          if (glowColor) {
            ctx.shadowColor = glowColor;
            ctx.shadowBlur = 14;
          } else {
            ctx.shadowColor = 'rgba(15, 23, 42, 0.22)';
            ctx.shadowBlur = 2.5;
            ctx.shadowOffsetX = 0.8;
            ctx.shadowOffsetY = 1.2;
          }

          ctx.beginPath();
          ctx.moveTo(screenPts[0].x, screenPts[0].y);
          for (let i = 1; i < screenPts.length; i++) {
            ctx.lineTo(screenPts[i].x, screenPts[i].y);
          }
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(headPoly[0].x, headPoly[0].y);
          ctx.lineTo(headPoly[1].x, headPoly[1].y);
          ctx.lineTo(headPoly[2].x, headPoly[2].y);
          ctx.lineTo(headPoly[3].x, headPoly[3].y);
          ctx.closePath();
          ctx.fill();

          ctx.save();
          ctx.lineWidth = 0.85;
          ctx.strokeStyle = glowColor
            ? 'rgba(255, 255, 255, 0.6)'
            : 'rgba(255, 255, 255, 0.22)';
          ctx.stroke();
          ctx.restore();

          ctx.restore();

          // Unused parameter guard
          void dir;
          void uw;
          void vw;
        };

        // 5. Draw idle deep-navy/black arrows on this face
        for (const arrow of faceData.arrows) {
          if (arrow.cleared || unthreadingRef.current.has(arrow.id)) continue;

          const ptsGrid = arrow.cells.map((c) => ({ x: c.c, y: c.r }));
          const head = ptsGrid[ptsGrid.length - 1];
          const { dx, dy } = DIR_VEC[arrow.dir];
          const extendedPts = [
            ...ptsGrid.slice(0, -1),
            { x: head.x + dx * 0.14, y: head.y + dy * 0.14 },
          ];

          const isHovered =
            hoveredTarget?.faceId === basis.id &&
            hoveredTarget.arrowId === arrow.id;
          const isHinted =
            hintTarget?.faceId === basis.id && hintTarget.arrowId === arrow.id;
          const isBlocked =
            blocked?.faceId === basis.id &&
            blocked.arrowId === arrow.id &&
            blockedProgress > 0;

          let color = '#0F172A';
          let tipColor = '#0F172A';
          let widthScale = 1.0;
          let glow: string | null = null;

          if (isBlocked) {
            color = '#DC2626';
            tipColor = '#DC2626';
            widthScale = 1.08;
          } else if (isHinted) {
            const pulse = 0.5 + 0.5 * Math.sin(now * 0.009);
            color = '#F97316';
            tipColor = '#F59E0B';
            widthScale = 1.12 + pulse * 0.12;
            glow = '#F59E0B';
          } else if (isHovered) {
            color = '#1D4ED8';
            tipColor = '#2563EB';
            widthScale = 1.15;
          }

          drawFaceArrow(
            extendedPts,
            arrow.dir,
            color,
            tipColor,
            widthScale,
            glow,
            1
          );
        }

        // Blocked impact ring on this face
        if (
          blocked &&
          blocked.faceId === basis.id &&
          blocked.hitPoint &&
          blockedProgress > 0
        ) {
          const hp3 = toWorld(
            faceGridToLocal3D(
              basis,
              blocked.hitPoint.c,
              blocked.hitPoint.r,
              faceData.gridSize,
              0.018
            )
          );
          const hp2 = project3D(hp3, cx, cy, scale, camDist);
          ctx.save();
          ctx.globalAlpha = blockedProgress;
          ctx.strokeStyle = '#DC2626';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(hp2.x, hp2.y, 10 + (1 - blockedProgress) * 10, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        ctx.restore();
      }

      // 6. Render glowing golden-orange tail-tracking trail sparks (above cube faces!)
      trailSparksRef.current = trailSparksRef.current.filter((spark) => {
        const elapsed = now - spark.createdAt;
        if (elapsed < 0 || elapsed > spark.duration) return false;

        const basis = FACE_BASES.find((b) => b.id === spark.faceId);
        if (!basis) return false;
        const nw = transformVec(rot, basis.n);
        if (nw.z < -0.25) return false;

        const faceData = facesRef.current[spark.faceId];
        const t = elapsed / spark.duration;
        const alpha = 1 - t;
        const gx = spark.gx + spark.vx * elapsed * 0.001;
        const gy = spark.gy + spark.vy * elapsed * 0.001;
        const p3 = transformVec(
          rot,
          faceGridToLocal3D(basis, gx, gy, faceData.gridSize, spark.lift)
        );
        const p2 = project3D(p3, cx, cy, scale, camDist);

        ctx.save();
        ctx.globalAlpha = alpha * 0.92;
        ctx.shadowColor = '#F97316';
        ctx.shadowBlur = 12;
        ctx.fillStyle = t < 0.38 ? '#FDE047' : '#F97316';
        ctx.beginPath();
        ctx.arc(p2.x, p2.y, 4.0 * (1 - t * 0.55), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return true;
      });

      // 7. Render active unthreading arrows with curved joints, elongated needle tips & tail particle trail
      unthreadingRef.current.forEach((anim, id) => {
        const rawT = (now - anim.startTime) / anim.duration;
        if (rawT >= 1) {
          unthreadingRef.current.delete(id);
          return;
        }
        const basis = FACE_BASES.find((b) => b.id === anim.faceId);
        if (!basis) return;
        const faceData = facesRef.current[anim.faceId];

        // Smooth easeInOutQuad needle-unthreading curve
        const ease =
          rawT < 0.5
            ? 2 * rawT * rawT
            : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
        const startDist = ease * anim.exitTravelLen;
        const endDist = startDist + anim.totalBodyLen + 0.14;

        const sliced = slicePolyline(anim.fullPath, startDist, endDist);
        if (sliced.length >= 2) {
          const alpha = rawT > 0.8 ? Math.max(0, 1 - (rawT - 0.8) / 0.2) : 1;

          // Emit real-time glowing golden-orange particles right behind the moving tail tip
          if (now - anim.lastParticleAt >= 24 && rawT < 0.92) {
            anim.lastParticleAt = now;
            const tailG = sliced[0];
            const nextG = sliced[1];
            const ang = Math.atan2(tailG.y - nextG.y, tailG.x - nextG.x);
            const spread = (Math.random() - 0.5) * 0.9;
            const outDistTail = Math.max(
              0,
              -tailG.x - 0.3,
              tailG.x - (faceData.gridSize - 0.7),
              -tailG.y - 0.3,
              tailG.y - (faceData.gridSize - 0.7)
            );
            trailSparksRef.current.push({
              faceId: anim.faceId,
              gx: tailG.x + (Math.random() - 0.5) * 0.12,
              gy: tailG.y + (Math.random() - 0.5) * 0.12,
              vx: Math.cos(ang + spread) * 0.75,
              vy: Math.sin(ang + spread) * 0.75,
              lift: 0.02 + outDistTail * 0.04,
              createdAt: now,
              duration: 500,
            });
          }

          const headG = sliced[sliced.length - 1];
          const prevG = sliced[sliced.length - 2];
          const segAngleG = Math.atan2(headG.y - prevG.y, headG.x - prevG.x);
          const fdx = Math.cos(segAngleG);
          const fdy = Math.sin(segAngleG);
          const segLenG = Math.hypot(headG.x - prevG.x, headG.y - prevG.y);
          const shortenG = Math.min(segLenG * 0.45, 0.24);
          const bodyEndG = {
            x: headG.x - fdx * shortenG,
            y: headG.y - fdy * shortenG,
          };
          const curvedSliced = buildCurvedGridPoints(sliced, bodyEndG, 0.36);

          // Project curved sliced polyline into 3D space (lifting off edge)
          const screenPts: { x: number; y: number }[] = [];
          for (let i = 0; i < curvedSliced.length - 1; i++) {
            const a = curvedSliced[i];
            const b = curvedSliced[i + 1];
            const steps = Math.max(
              1,
              Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 3)
            );
            for (let s = 0; s < (i === curvedSliced.length - 2 ? steps + 1 : steps); s++) {
              const frac = s / steps;
              const gx = a.x + (b.x - a.x) * frac;
              const gy = a.y + (b.y - a.y) * frac;
              const outDist = Math.max(
                0,
                -gx - 0.3,
                gx - (faceData.gridSize - 0.7),
                -gy - 0.3,
                gy - (faceData.gridSize - 0.7)
              );
              const p3 = transformVec(
                rot,
                faceGridToLocal3D(
                  basis,
                  gx,
                  gy,
                  faceData.gridSize,
                  0.018 + outDist * 0.04
                )
              );
              const p2 = project3D(p3, cx, cy, scale, camDist);
              screenPts.push({ x: p2.x, y: p2.y });
            }
          }

          if (screenPts.length >= 2) {
            const last = screenPts[screenPts.length - 1];
            const prev = screenPts[screenPts.length - 2];
            const angle = Math.atan2(last.y - prev.y, last.x - prev.x);

            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.shadowColor = '#F97316';
            ctx.shadowBlur = 16;
            ctx.strokeStyle = '#F97316';
            ctx.lineWidth = 7.5;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';

            ctx.beginPath();
            ctx.moveTo(screenPts[0].x, screenPts[0].y);
            for (let i = 1; i < screenPts.length; i++) {
              ctx.lineTo(screenPts[i].x, screenPts[i].y);
            }
            ctx.stroke();

            // Bright gold silk core inside the orange glow
            ctx.shadowBlur = 4;
            ctx.strokeStyle = '#FDE047';
            ctx.lineWidth = 3.2;
            ctx.stroke();

            // Elongated golden triangular needle arrowhead
            ctx.fillStyle = '#FBBF24';
            ctx.beginPath();
            ctx.moveTo(last.x + Math.cos(angle) * 9.5, last.y + Math.sin(angle) * 9.5);
            ctx.lineTo(
              last.x - Math.cos(angle) * 12 + Math.cos(angle - Math.PI / 2) * 6.2,
              last.y - Math.sin(angle) * 12 + Math.sin(angle - Math.PI / 2) * 6.2
            );
            ctx.lineTo(last.x - Math.cos(angle) * 8.5, last.y - Math.sin(angle) * 8.5);
            ctx.lineTo(
              last.x - Math.cos(angle) * 12 + Math.cos(angle + Math.PI / 2) * 6.2,
              last.y - Math.sin(angle) * 12 + Math.sin(angle + Math.PI / 2) * 6.2
            );
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
        }
      });

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [hoveredTarget, hintTarget]);

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (e.ctrlKey || Math.abs(e.deltaY) > 0) {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.14 : -0.14;
      const next = Math.max(0.85, Math.min(2.0, zoomRef.current + delta));
      onZoomChange(Number(next.toFixed(2)));
    }
  };

  return (
    <div className="relative w-full max-w-[540px] h-[420px] sm:h-[480px] select-none">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={() => {
          setHoveredTarget(null);
        }}
        onWheel={handleWheel}
        className={`w-full h-full touch-none ${
          hoveredTarget ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
        }`}
      />
    </div>
  );
};
