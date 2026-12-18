import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Heart,
  Lock,
  Play,
  RotateCcw,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import { DifficultyMode } from '../types/game';

interface ResultModalProps {
  type: 'won' | 'lost';
  mode: DifficultyMode;
  levelNumber: number;
  heartsRemaining: number;
  elapsedSeconds: number;
  checkingNext?: boolean;
  checkingReward?: boolean;
  onNextLevel: () => void;
  onWatchHeartAd: () => void;
  onRetry: () => void;
}

export const ResultModal: React.FC<ResultModalProps> = ({
  type,
  mode,
  levelNumber,
  heartsRemaining,
  elapsedSeconds,
  checkingNext = false,
  checkingReward = false,
  onNextLevel,
  onWatchHeartAd,
  onRetry,
}) => {
  const isDark = mode === 'medium';
  const mins = Math.floor(elapsedSeconds / 60);
  const secs = elapsedSeconds % 60;
  const formattedTime = `${mins}:${secs.toString().padStart(2, '0')}`;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs">
      <div
        className={`w-full max-w-sm rounded-3xl p-6 border shadow-2xl transition-all ${
          isDark
            ? 'bg-[#1A213A] border-slate-700 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div className="flex flex-col items-center text-center">
          <div
            className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-4 ${
              type === 'won'
                ? isDark
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-blue-50 text-blue-600'
                : isDark
                ? 'bg-rose-500/20 text-rose-300'
                : 'bg-rose-50 text-rose-600'
            }`}
          >
            {type === 'won' ? (
              <Trophy className="w-7 h-7" />
            ) : (
              <Heart className="w-7 h-7" />
            )}
          </div>

          <h2 className="text-2xl font-bold tracking-tight mb-1">
            {type === 'won' ? `Level ${levelNumber} Cleared` : 'Out of Hearts'}
          </h2>
          <p
            className={`text-sm mb-5 ${
              isDark ? 'text-slate-300' : 'text-slate-600'
            }`}
          >
            {type === 'won'
              ? 'Every arrow path unthreaded cleanly.'
              : 'A blocked arrow cost your last heart. Try a different order.'}
          </p>

          {type === 'won' && (
            <div
              className={`w-full grid grid-cols-2 gap-3 p-3.5 rounded-2xl mb-6 border ${
                isDark
                  ? 'bg-[#14192D] border-slate-700/70'
                  : 'bg-slate-50 border-slate-200/80'
              }`}
            >
              <div>
                <div
                  className={`text-xs font-medium ${
                    isDark ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  Time
                </div>
                <div className="text-lg font-bold font-mono-tabular">
                  {formattedTime}
                </div>
              </div>
              <div>
                <div
                  className={`text-xs font-medium ${
                    isDark ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  Hearts Left
                </div>
                <div className="text-lg font-bold font-mono-tabular">
                  {heartsRemaining} / 3
                </div>
              </div>
            </div>
          )}

          <div className="w-full flex flex-col gap-2.5">
            {type === 'won' ? (
              <button
                onClick={onNextLevel}
                disabled={checkingNext}
                className={`w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
                  mode === 'hard'
                    ? 'bg-amber-500 hover:bg-amber-600 text-white'
                    : isDark
                    ? 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
                    : 'bg-slate-900 hover:bg-slate-800 text-white'
                }`}
              >
                <span>{checkingNext ? 'Loading...' : 'Next Level'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <>
                <div
                  className={`w-full rounded-2xl p-3.5 mb-1 border backdrop-blur-md ${
                    isDark
                      ? 'bg-white/5 border-amber-400/25'
                      : 'bg-amber-50/60 border-amber-200/90'
                  }`}
                >
                  <button
                    onClick={onWatchHeartAd}
                    disabled={checkingReward}
                    className="w-full inline-flex items-center justify-center gap-2.5 py-3 px-4 rounded-xl text-sm font-bold text-slate-950 bg-gradient-to-r from-amber-300 via-amber-400 to-orange-400 shadow-[0_8px_24px_rgba(245,158,11,0.35)] hover:brightness-105 transition-all cursor-pointer disabled:opacity-60"
                  >
                    <span className="w-6 h-6 rounded-full bg-slate-950/15 flex items-center justify-center">
                      <Play className="w-3.5 h-3.5 fill-slate-950" />
                    </span>
                    <span>
                      {checkingReward ? 'Loading Ad...' : 'Watch Ad • +1 Heart'}
                    </span>
                  </button>
                </div>

                <button
                  onClick={onRetry}
                  className={`w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    isDark
                      ? 'bg-rose-500 hover:bg-rose-400 text-white'
                      : 'bg-slate-900 hover:bg-slate-800 text-white'
                  }`}
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Try Again</span>
                </button>
              </>
            )}

            {type === 'won' && (
              <button
                onClick={onRetry}
                className={`w-full py-2.5 px-4 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                  isDark
                    ? 'text-slate-300 hover:bg-slate-800'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Replay Level
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface LevelSelectModalProps {
  mode: DifficultyMode;
  currentLevel: number;
  completedLevels: number[];
  highestUnlockedLevel: number;
  onSelectLevel: (level: number) => void;
  onClose: () => void;
}

const BATCH_SIZE = 100;

export const LevelSelectModal: React.FC<LevelSelectModalProps> = ({
  mode,
  currentLevel,
  completedLevels,
  highestUnlockedLevel,
  onSelectLevel,
  onClose,
}) => {
  const isDark = mode === 'medium';
  const maxShownLevel = highestUnlockedLevel + 20;
  const totalBatches = Math.max(1, Math.ceil(maxShownLevel / BATCH_SIZE));

  const [batchIndex, setBatchIndex] = useState(() =>
    Math.min(totalBatches - 1, Math.floor((currentLevel - 1) / BATCH_SIZE))
  );

  const completedSet = useMemo(() => new Set(completedLevels), [completedLevels]);

  const batchLevels = useMemo(() => {
    const start = batchIndex * BATCH_SIZE + 1;
    const end = Math.min(maxShownLevel, (batchIndex + 1) * BATCH_SIZE);
    const list: number[] = [];
    for (let lvl = start; lvl <= end; lvl++) {
      list.push(lvl);
    }
    return list;
  }, [batchIndex, maxShownLevel]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-lg rounded-3xl p-5 sm:p-6 border shadow-2xl ${
          isDark
            ? 'bg-[#1A213A] border-slate-700 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight">Select Level</h2>
            <p
              className={`text-xs mt-0.5 ${
                isDark ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              {mode === 'easy'
                ? 'Easy · Ink & Paper'
                : mode === 'medium'
                ? 'Medium · Pastel Jewel'
                : 'Hard · 3D Puzzle Box'}{' '}
              · Unlocked up to {highestUnlockedLevel}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close level selector"
            className={`p-2 rounded-full transition-colors cursor-pointer ${
              isDark
                ? 'hover:bg-slate-800 text-slate-300'
                : 'hover:bg-slate-100 text-slate-600'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Paginated Batches (1-100, 101-200, ...) */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-3">
          {Array.from({ length: totalBatches }).map((_, idx) => {
            const start = idx * BATCH_SIZE + 1;
            const end = Math.min(maxShownLevel, (idx + 1) * BATCH_SIZE);
            const active = idx === batchIndex;
            return (
              <button
                key={idx}
                onClick={() => setBatchIndex(idx)}
                className={`px-3 py-1.5 rounded-full text-xs font-mono-tabular font-semibold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                  active
                    ? isDark
                      ? 'bg-cyan-400 border-cyan-300 text-slate-950'
                      : 'bg-slate-900 border-slate-900 text-white'
                    : isDark
                    ? 'bg-[#14192D] border-slate-700 text-slate-300 hover:border-slate-500'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-300'
                }`}
              >
                {start}–{end}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-5 sm:grid-cols-6 gap-2 max-h-[320px] overflow-y-auto pr-1">
          {batchLevels.map((lvl) => {
            const unlocked = lvl <= highestUnlockedLevel;
            const completed = completedSet.has(lvl);
            const active = lvl === currentLevel;

            return (
              <button
                key={lvl}
                disabled={!unlocked}
                onClick={() => {
                  onSelectLevel(lvl);
                  onClose();
                }}
                className={`relative h-13 rounded-2xl border font-mono-tabular font-bold text-xs sm:text-sm flex flex-col items-center justify-center transition-all ${
                  !unlocked
                    ? isDark
                      ? 'bg-[#14192D]/60 border-slate-800 text-slate-600 cursor-not-allowed'
                      : 'bg-slate-50 border-slate-200/60 text-slate-300 cursor-not-allowed'
                    : active
                    ? isDark
                      ? 'bg-cyan-400 border-cyan-300 text-slate-950 ring-2 ring-cyan-300/40 cursor-pointer'
                      : 'bg-blue-600 border-blue-600 text-white ring-2 ring-blue-500/30 cursor-pointer'
                    : isDark
                    ? 'bg-[#14192D] border-slate-700 text-slate-200 hover:border-slate-500 cursor-pointer'
                    : 'bg-white border-slate-200 text-slate-900 hover:border-slate-400 cursor-pointer'
                }`}
              >
                {unlocked ? (
                  <>
                    <span>{lvl}</span>
                    {completed ? (
                      <Check
                        className={`w-3 h-3 mt-0.5 ${
                          active
                            ? isDark
                              ? 'text-slate-950'
                              : 'text-amber-300'
                            : 'text-emerald-500'
                        }`}
                      />
                    ) : (
                      active && (
                        <Star
                          className={`w-2.5 h-2.5 mt-0.5 ${
                            isDark
                              ? 'fill-slate-950 text-slate-950'
                              : 'fill-amber-300 text-amber-300'
                          }`}
                        />
                      )
                    )}
                  </>
                ) : (
                  <Lock className="w-3.5 h-3.5 opacity-60" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
