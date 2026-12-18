import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, RotateCw } from 'lucide-react';
import { HintRewardModal } from './components/AdOverlays';
import { Board2DCanvas } from './components/Board2DCanvas';
import { Cube3DCanvas } from './components/Cube3DCanvas';
import { LevelSelectModal, ResultModal } from './components/GameModals';
import { HomeScreen } from './components/HomeScreen';
import { LoadingScreen } from './components/LoadingScreen';
import { TopHud } from './components/TopHud';
import { admobService } from './services/admobService';
import {
  CubeFaceId,
  DifficultyMode,
  Level2DData,
  Level3DData,
  LevelProgress,
} from './types/game';
import {
  findNextHint2D,
  findNextHint3D,
  generate2DLevel,
  generate3DLevel,
} from './utils/puzzleGenerator';
import { soundEngine } from './utils/sound';

const STORAGE_KEY = 'vexora3d_progress_v2';
const LEGACY_STORAGE_KEY = 'vexora3d_progress_v1';
const MAX_HEARTS = 3;
const INITIAL_FREE_HINTS = 3;

function loadProgress(): LevelProgress {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ??
      localStorage.getItem(LEGACY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LevelProgress> & {
        highestUnlocked?: Record<DifficultyMode, number>;
      };
      const highest = parsed.highestUnlockedLevel ??
        parsed.highestUnlocked ?? { easy: 1, medium: 1, hard: 1 };
      const current = parsed.currentLevel ?? {
        easy: highest.easy || 1,
        medium: highest.medium || 1,
        hard: highest.hard || 1,
      };
      const completed = parsed.completedLevels ?? {
        easy: [],
        medium: [],
        hard: [],
      };
      return {
        currentLevel: {
          easy: Math.max(1, Math.min(current.easy || 1, highest.easy || 1)),
          medium: Math.max(
            1,
            Math.min(current.medium || 1, highest.medium || 1)
          ),
          hard: Math.max(1, Math.min(current.hard || 1, highest.hard || 1)),
        },
        highestUnlockedLevel: {
          easy: Math.max(1, highest.easy || 1),
          medium: Math.max(1, highest.medium || 1),
          hard: Math.max(1, highest.hard || 1),
        },
        completedLevels: {
          easy: Array.isArray(completed.easy) ? completed.easy : [],
          medium: Array.isArray(completed.medium) ? completed.medium : [],
          hard: Array.isArray(completed.hard) ? completed.hard : [],
        },
        levelsCompletedCount:
          typeof parsed.levelsCompletedCount === 'number'
            ? parsed.levelsCompletedCount
            : 0,
        hintsRemaining:
          typeof parsed.hintsRemaining === 'number'
            ? Math.max(0, parsed.hintsRemaining)
            : INITIAL_FREE_HINTS,
      };
    }
  } catch {
    // Fallback to fresh progress
  }
  return {
    currentLevel: { easy: 1, medium: 1, hard: 1 },
    highestUnlockedLevel: { easy: 1, medium: 1, hard: 1 },
    completedLevels: { easy: [], medium: [], hard: [] },
    levelsCompletedCount: 0,
    hintsRemaining: INITIAL_FREE_HINTS,
  };
}

const FACE_ORDER: { id: CubeFaceId; label: string }[] = [
  { id: 'front', label: 'Front' },
  { id: 'top', label: 'Top' },
  { id: 'right', label: 'Right' },
  { id: 'left', label: 'Left' },
  { id: 'back', label: 'Back' },
  { id: 'bottom', label: 'Bottom' },
];

interface MoveHistoryEntry {
  arrowId: string;
  faceId?: CubeFaceId;
}

type PendingAdAction = 'nextLevel' | 'rewardHints' | 'rewardHeart';

export default function App() {
  const [screen, setScreen] = useState<'loading' | 'home' | 'play'>('loading');
  const [mode, setMode] = useState<DifficultyMode>('easy');
  const [progress, setProgress] = useState<LevelProgress>(loadProgress);

  const levelNumber = progress.currentLevel[mode];
  const highestUnlockedLevel = progress.highestUnlockedLevel[mode];
  const hintsRemaining = progress.hintsRemaining;

  const [level2D, setLevel2D] = useState<Level2DData>(() =>
    generate2DLevel('easy', levelNumber)
  );
  const [level3D, setLevel3D] = useState<Level3DData>(() =>
    generate3DLevel(levelNumber)
  );

  const [hearts, setHearts] = useState<number>(MAX_HEARTS);
  const [status, setStatus] = useState<'playing' | 'won' | 'lost'>('playing');
  const [comboCount, setComboCount] = useState<number>(0);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [muted, setMuted] = useState<boolean>(false);
  const [zoomScale, setZoomScale] = useState<number>(1.0);
  const [levelModalMode, setLevelModalMode] = useState<DifficultyMode | null>(
    null
  );
  const [moveHistory, setMoveHistory] = useState<MoveHistoryEntry[]>([]);

  const [pendingAdAction, setPendingAdAction] =
    useState<PendingAdAction | null>(null);
  const [showHintRewardModal, setShowHintRewardModal] =
    useState<boolean>(false);

  const [hint2DId, setHint2DId] = useState<string | null>(null);
  const [hint3DTarget, setHint3DTarget] = useState<{
    faceId: CubeFaceId;
    arrowId: string;
  } | null>(null);
  const [snapFaceRequest, setSnapFaceRequest] = useState<{
    faceId: CubeFaceId;
    nonce: number;
  } | null>(null);
  const [restartNonce, setRestartNonce] = useState<number>(0);

  // Initialize CrazyGames SDK on app startup
  useEffect(() => {
    admobService.showBanner().catch(() => {});
  }, []);

  // Persist progress locally
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // Ignore storage quota errors
    }
  }, [progress]);

  // Load/generate puzzle whenever mode or levelNumber changes
  const initLevel = useCallback(
    (targetMode: DifficultyMode, targetLevel: number) => {
      if (targetMode === 'hard') {
        setLevel3D(generate3DLevel(targetLevel));
      } else {
        setLevel2D(generate2DLevel(targetMode, targetLevel));
      }
      setHearts(MAX_HEARTS);
      setStatus('playing');
      setComboCount(0);
      setElapsedSeconds(0);
      setHint2DId(null);
      setHint3DTarget(null);
      setMoveHistory([]);
      setZoomScale(1.0);
    },
    []
  );

  useEffect(() => {
    initLevel(mode, levelNumber);
  }, [mode, levelNumber, initLevel]);

  // Level timer & CrazyGames gameplayStart / gameplayStop lifecycle
  useEffect(() => {
    const isActivelyPlaying =
      screen === 'play' &&
      status === 'playing' &&
      !levelModalMode &&
      !showHintRewardModal &&
      !pendingAdAction;

    if (isActivelyPlaying) {
      void admobService.gameplayStart();
    } else {
      void admobService.gameplayStop();
    }
  }, [screen, status, levelModalMode, showHintRewardModal, pendingAdAction]);

  useEffect(() => {
    if (screen !== 'play' || status !== 'playing') return;
    const id = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [screen, status]);

  // Arrow counts
  const { totalArrows, remainingArrows } = useMemo(() => {
    if (mode === 'hard') {
      let total = 0;
      let rem = 0;
      Object.values(level3D.faces).forEach((face) => {
        total += face.arrows.length;
        rem += face.arrows.filter((a) => !a.cleared).length;
      });
      return { totalArrows: total, remainingArrows: rem };
    }
    const total = level2D.arrows.length;
    const rem = level2D.arrows.filter((a) => !a.cleared).length;
    return { totalArrows: total, remainingArrows: rem };
  }, [mode, level2D, level3D]);

  const markLevelWon = useCallback(
    (wonMode: DifficultyMode, wonLevel: number) => {
      soundEngine.playWin();
      setStatus('won');
      setProgress((prev) => {
        const existing = prev.completedLevels[wonMode] || [];
        const nextCompleted = existing.includes(wonLevel)
          ? existing
          : [...existing, wonLevel];
        const prevHighest = prev.highestUnlockedLevel[wonMode] || 1;
        const nextHighest =
          wonLevel >= prevHighest ? wonLevel + 1 : prevHighest;
        return {
          ...prev,
          completedLevels: {
            ...prev.completedLevels,
            [wonMode]: nextCompleted,
          },
          highestUnlockedLevel: {
            ...prev.highestUnlockedLevel,
            [wonMode]: nextHighest,
          },
          levelsCompletedCount: prev.levelsCompletedCount + 1,
        };
      });
    },
    []
  );

  const handle2DEscape = useCallback(
    (arrowId: string, durationMs: number) => {
      if (status !== 'playing') return;
      soundEngine.playEscape(comboCount, durationMs);
      setComboCount((c) => c + 1);
      setHint2DId(null);
      setMoveHistory((prev) => [...prev, { arrowId }]);

      setLevel2D((prev) => {
        const nextArrows = prev.arrows.map((a) =>
          a.id === arrowId ? { ...a, cleared: true } : a
        );
        if (nextArrows.every((a) => a.cleared)) {
          window.setTimeout(
            () => markLevelWon(prev.mode, prev.levelNumber),
            Math.max(1000, durationMs)
          );
        }
        return { ...prev, arrows: nextArrows };
      });
    },
    [comboCount, markLevelWon, status]
  );

  const handle3DEscape = useCallback(
    (faceId: CubeFaceId, arrowId: string, durationMs: number) => {
      if (status !== 'playing') return;
      soundEngine.playEscape(comboCount, durationMs);
      setComboCount((c) => c + 1);
      setHint3DTarget(null);
      setMoveHistory((prev) => [...prev, { arrowId, faceId }]);

      setLevel3D((prev) => {
        const face = prev.faces[faceId];
        const nextFaceArrows = face.arrows.map((a) =>
          a.id === arrowId ? { ...a, cleared: true } : a
        );
        const nextFaces = {
          ...prev.faces,
          [faceId]: { ...face, arrows: nextFaceArrows },
        };
        const allCleared = Object.values(nextFaces).every((f) =>
          f.arrows.every((a) => a.cleared)
        );
        if (allCleared) {
          window.setTimeout(
            () => markLevelWon('hard', prev.levelNumber),
            Math.max(1000, durationMs)
          );
        }
        return { ...prev, faces: nextFaces };
      });
    },
    [comboCount, markLevelWon, status]
  );

  const handleBlockedTap = useCallback(() => {
    if (status !== 'playing') return;
    soundEngine.playBlocked();
    setComboCount(0);
    setHearts((prev) => {
      const next = Math.max(0, prev - 1);
      if (next === 0) {
        setStatus('lost');
      }
      return next;
    });
  }, [status]);

  const handleUndo = () => {
    if (status !== 'playing' || moveHistory.length === 0) return;
    const lastMove = moveHistory[moveHistory.length - 1];
    setMoveHistory((prev) => prev.slice(0, -1));
    setHint2DId(null);
    setHint3DTarget(null);

    if (mode === 'hard' && lastMove.faceId) {
      const faceId = lastMove.faceId;
      setLevel3D((prev) => {
        const face = prev.faces[faceId];
        return {
          ...prev,
          faces: {
            ...prev.faces,
            [faceId]: {
              ...face,
              arrows: face.arrows.map((a) =>
                a.id === lastMove.arrowId ? { ...a, cleared: false } : a
              ),
            },
          },
        };
      });
    } else if (mode !== 'hard') {
      setLevel2D((prev) => ({
        ...prev,
        arrows: prev.arrows.map((a) =>
          a.id === lastMove.arrowId ? { ...a, cleared: false } : a
        ),
      }));
    }
  };

  const revealHintNow = useCallback(() => {
    if (mode === 'hard') {
      const found = findNextHint3D(level3D.faces);
      if (found) {
        soundEngine.playHint();
        setHint3DTarget({ faceId: found.faceId, arrowId: found.arrow.id });
        return true;
      }
    } else {
      const found = findNextHint2D(level2D.arrows, level2D.gridSize);
      if (found) {
        soundEngine.playHint();
        setHint2DId(found.id);
        return true;
      }
    }
    return false;
  }, [level2D, level3D, mode]);

  const handleHint = () => {
    if (status !== 'playing') return;
    // If already displaying an active hint, don't double-charge
    if ((mode === 'hard' && hint3DTarget) || (mode !== 'hard' && hint2DId)) {
      soundEngine.playHint();
      return;
    }

    if (hintsRemaining <= 0) {
      setShowHintRewardModal(true);
      return;
    }

    if (revealHintNow()) {
      setProgress((prev) => ({
        ...prev,
        hintsRemaining: Math.max(0, prev.hintsRemaining - 1),
      }));
    }
  };

  const handleRestart = () => {
    setRestartNonce((n) => n + 1);
    initLevel(mode, levelNumber);
  };

  const setCurrentLevelForMode = useCallback(
    (targetMode: DifficultyMode, nextLvl: number) => {
      setProgress((prev) => {
        const clamped = Math.max(
          1,
          Math.min(nextLvl, prev.highestUnlockedLevel[targetMode])
        );
        return {
          ...prev,
          currentLevel: {
            ...prev.currentLevel,
            [targetMode]: clamped,
          },
        };
      });
    },
    []
  );

  const handlePrevLevel = () => {
    if (levelNumber > 1) {
      setCurrentLevelForMode(mode, levelNumber - 1);
    }
  };

  const handleNextUnlockedLevel = () => {
    if (levelNumber < highestUnlockedLevel) {
      setCurrentLevelForMode(mode, levelNumber + 1);
    }
  };

  const handleNextLevelFromWin = async () => {
    if (pendingAdAction) return;
    setPendingAdAction('nextLevel');
    try {
      if (
        progress.levelsCompletedCount > 0 &&
        progress.levelsCompletedCount % 2 === 0
      ) {
        await admobService.showInterstitial();
      }

      const nextLvl = levelNumber + 1;
      setProgress((prev) => ({
        ...prev,
        highestUnlockedLevel: {
          ...prev.highestUnlockedLevel,
          [mode]: Math.max(prev.highestUnlockedLevel[mode], nextLvl),
        },
        currentLevel: {
          ...prev.currentLevel,
          [mode]: nextLvl,
        },
      }));
    } finally {
      setPendingAdAction(null);
    }
  };

  const handleWatchHintsAd = async () => {
    if (pendingAdAction) return;
    setPendingAdAction('rewardHints');
    try {
      const granted = await admobService.showRewardedAd('hints');
      if (granted) {
        soundEngine.playReward();
        setShowHintRewardModal(false);
        // Grant +2 Hints and immediately use 1 if reveal succeeds (or net +2 if not revealed)
        const revealed = revealHintNow();
        setProgress((prev) => ({
          ...prev,
          hintsRemaining: prev.hintsRemaining + (revealed ? 1 : 2),
        }));
      }
    } finally {
      setPendingAdAction(null);
    }
  };

  const handleWatchHeartAd = async () => {
    if (pendingAdAction) return;
    setPendingAdAction('rewardHeart');
    try {
      const granted = await admobService.showRewardedAd('heart');
      if (granted) {
        soundEngine.playReward();
        setHearts(1);
        setStatus('playing');
      }
    } finally {
      setPendingAdAction(null);
    }
  };

  const handleSelectMode = (nextMode: DifficultyMode) => {
    setMode(nextMode);
  };

  const handleStartFromHome = (nextMode: DifficultyMode) => {
    setMode(nextMode);
    setScreen('play');
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  const pageThemeClass =
    mode === 'easy'
      ? 'bg-[#F8FAFC] text-slate-900'
      : mode === 'medium'
      ? 'bg-[#14192D] text-slate-100'
      : 'bg-gradient-to-b from-[#EDF1F7] via-[#E5EBF3] to-[#DCE3EE] text-slate-900';

  const minZoom = mode === 'hard' ? 0.85 : 1.0;
  const maxZoom = mode === 'hard' ? 2.0 : 2.6;

  const handleZoomIn = () => {
    setZoomScale((z) => Number(Math.min(maxZoom, z + 0.25).toFixed(2)));
  };

  const handleZoomOut = () => {
    setZoomScale((z) => Number(Math.max(minZoom, z - 0.25).toFixed(2)));
  };

  const handleZoomReset = () => {
    setZoomScale(1.0);
  };

  return (
    <>
      {screen === 'loading' ? (
        <LoadingScreen onComplete={() => setScreen('home')} />
      ) : screen === 'home' ? (
        <HomeScreen
          progress={progress}
          muted={muted}
          onStartMode={handleStartFromHome}
          onOpenLevelsForMode={(targetMode) => setLevelModalMode(targetMode)}
          onToggleMute={handleToggleMute}
        />
      ) : (
        <div
          className={`min-h-screen w-full flex flex-col justify-between pb-4 transition-colors duration-300 ${pageThemeClass}`}
        >
          {/* Subtle Paper Dot Texture for Easy Mode */}
          {mode === 'easy' && (
            <div
              aria-hidden="true"
              className="fixed inset-0 pointer-events-none opacity-45 bg-paper-dots"
            />
          )}

          <div className="relative z-10 w-full flex-1 flex flex-col">
            <TopHud
              mode={mode}
              levelNumber={levelNumber}
              highestUnlockedLevel={highestUnlockedLevel}
              hearts={hearts}
              maxHearts={MAX_HEARTS}
              remainingArrows={remainingArrows}
              totalArrows={totalArrows}
              canUndo={status === 'playing' && moveHistory.length > 0}
              zoomScale={zoomScale}
              minZoom={minZoom}
              maxZoom={maxZoom}
              muted={muted}
              hintsRemaining={hintsRemaining}
              onGoHome={() => setScreen('home')}
              onSelectMode={handleSelectMode}
              onPrevLevel={handlePrevLevel}
              onNextUnlockedLevel={handleNextUnlockedLevel}
              onOpenLevels={() => setLevelModalMode(mode)}
              onUndo={handleUndo}
              onZoomIn={handleZoomIn}
              onZoomOut={handleZoomOut}
              onZoomReset={handleZoomReset}
              onHint={handleHint}
              onRestart={handleRestart}
              onToggleMute={handleToggleMute}
            />

            {/* Primary Playable Stage */}
            <main className="flex-1 flex flex-col items-center justify-center px-4 py-3 sm:py-5 overflow-hidden">
              {mode === 'hard' ? (
                <div className="w-full max-w-2xl flex flex-col items-center">
                  <Cube3DCanvas
                    levelKey={`${mode}-${levelNumber}-${restartNonce}`}
                    faces={level3D.faces}
                    hintTarget={hint3DTarget}
                    zoomScale={zoomScale}
                    onZoomChange={setZoomScale}
                    onArrowEscape={handle3DEscape}
                    onBlockedTap={handleBlockedTap}
                    snapFaceRequest={snapFaceRequest}
                  />

                  {/* Quick Cube Face Navigator */}
                  <div className="mt-2 flex flex-col items-center gap-2">
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      {FACE_ORDER.map((faceMeta) => {
                        const face = level3D.faces[faceMeta.id];
                        const cleared = face.arrows.every((a) => a.cleared);
                        const remainingOnFace = face.arrows.filter(
                          (a) => !a.cleared
                        ).length;
                        return (
                          <button
                            key={faceMeta.id}
                            onClick={() =>
                              setSnapFaceRequest({
                                faceId: faceMeta.id,
                                nonce: Date.now(),
                              })
                            }
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all whitespace-nowrap cursor-pointer ${
                              cleared
                                ? 'bg-amber-50 border-amber-300 text-amber-800'
                                : 'bg-white/90 border-slate-200 text-slate-700 hover:bg-white hover:border-slate-300 shadow-xs'
                            }`}
                          >
                            {cleared && <Check className="w-3 h-3 text-amber-600" />}
                            <span>{faceMeta.label}</span>
                            {!cleared && (
                              <span className="font-mono-tabular text-[11px] text-slate-400">
                                {remainingOnFace}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                    <p className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                      <RotateCw className="w-3.5 h-3.5" />
                      <span>
                        Drag to rotate · Pinch or scroll to zoom · Tap clear arrows
                      </span>
                    </p>
                  </div>
                </div>
              ) : (
                <div className="w-full flex flex-col items-center">
                  <Board2DCanvas
                    levelKey={`${mode}-${levelNumber}-${restartNonce}`}
                    mode={mode}
                    gridSize={level2D.gridSize}
                    mask={level2D.mask}
                    arrows={level2D.arrows}
                    hintArrowId={hint2DId}
                    zoomScale={zoomScale}
                    onZoomChange={setZoomScale}
                    onArrowEscape={handle2DEscape}
                    onBlockedTap={handleBlockedTap}
                  />
                  <p
                    className={`mt-4 text-xs sm:text-sm font-medium text-center ${
                      mode === 'easy' ? 'text-slate-500' : 'text-slate-400'
                    }`}
                  >
                    {level2D.silhouetteName ? `${level2D.silhouetteName} · ` : ''}
                    {zoomScale > 1.02
                      ? 'Drag to pan · Tap clear arrows to unthread'
                      : 'Pinch or use + to zoom · Hold touch for precision loupe'}
                  </p>
                </div>
              )}
            </main>
          </div>

          {status !== 'playing' && (
            <ResultModal
              type={status}
              mode={mode}
              levelNumber={levelNumber}
              heartsRemaining={hearts}
              elapsedSeconds={elapsedSeconds}
              checkingNext={pendingAdAction === 'nextLevel'}
              checkingReward={pendingAdAction === 'rewardHeart'}
              onNextLevel={handleNextLevelFromWin}
              onWatchHeartAd={handleWatchHeartAd}
              onRetry={handleRestart}
            />
          )}
        </div>
      )}

      {levelModalMode && (
        <LevelSelectModal
          mode={levelModalMode}
          currentLevel={progress.currentLevel[levelModalMode]}
          completedLevels={progress.completedLevels[levelModalMode]}
          highestUnlockedLevel={progress.highestUnlockedLevel[levelModalMode]}
          onSelectLevel={(lvl) => {
            setCurrentLevelForMode(levelModalMode, lvl);
            setMode(levelModalMode);
            setScreen('play');
          }}
          onClose={() => setLevelModalMode(null)}
        />
      )}

      {showHintRewardModal && (
        <HintRewardModal
          mode={mode}
          busy={pendingAdAction === 'rewardHints'}
          onWatchAd={handleWatchHintsAd}
          onClose={() => setShowHintRewardModal(false)}
        />
      )}
    </>
  );
}
