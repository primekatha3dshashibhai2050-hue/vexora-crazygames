import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Grid3x3,
  Heart,
  Home,
  Lightbulb,
  RotateCcw,
  Undo2,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { DifficultyMode } from '../types/game';
import { VexoraHeaderMark } from './BrandLogo';

interface TopHudProps {
  mode: DifficultyMode;
  levelNumber: number;
  highestUnlockedLevel: number;
  hearts: number;
  maxHearts: number;
  remainingArrows: number;
  totalArrows: number;
  canUndo: boolean;
  zoomScale: number;
  minZoom: number;
  maxZoom: number;
  muted: boolean;
  hintsRemaining: number;
  onGoHome: () => void;
  onSelectMode: (mode: DifficultyMode) => void;
  onPrevLevel: () => void;
  onNextUnlockedLevel: () => void;
  onOpenLevels: () => void;
  onUndo: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
  onHint: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
}

export const TopHud: React.FC<TopHudProps> = ({
  mode,
  levelNumber,
  highestUnlockedLevel,
  hearts,
  maxHearts,
  remainingArrows,
  totalArrows,
  canUndo,
  zoomScale,
  minZoom,
  maxZoom,
  muted,
  hintsRemaining,
  onGoHome,
  onSelectMode,
  onPrevLevel,
  onNextUnlockedLevel,
  onOpenLevels,
  onUndo,
  onZoomIn,
  onZoomOut,
  onZoomReset,
  onHint,
  onRestart,
  onToggleMute,
}) => {
  const isDark = mode === 'medium';
  const canGoPrev = levelNumber > 1;
  const canGoNext = levelNumber < highestUnlockedLevel;

  return (
    <header className="w-full max-w-4xl mx-auto px-4 pt-3 pb-2 flex flex-col gap-2.5">
      {/* Row 1: Home + Streamlined Brand ("VEXORA 3D • Level [X]"), Mode Selector, Sound */}
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={onGoHome}
            aria-label="Home screen"
            title="Home screen"
            className={`p-2 rounded-full border transition-colors shrink-0 cursor-pointer ${
              isDark
                ? 'bg-[#1D2541] border-slate-700/70 text-slate-200 hover:bg-[#263155]'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-xs'
            }`}
          >
            <Home className="w-4 h-4" />
          </button>

          <VexoraHeaderMark
            mode={mode}
            levelNumber={levelNumber}
            onGoHome={onGoHome}
          />
        </div>

        {/* Mode Segmented Control */}
        <div
          role="tablist"
          aria-label="Difficulty Mode"
          className={`flex items-center gap-1 p-1 rounded-full border ${
            isDark
              ? 'bg-[#1D2541] border-slate-700/70'
              : 'bg-slate-100/90 border-slate-200'
          }`}
        >
          {(
            [
              { id: 'easy', label: 'Easy' },
              { id: 'medium', label: 'Medium' },
              { id: 'hard', label: 'Hard 3D' },
            ] as const
          ).map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={active}
                onClick={() => onSelectMode(tab.id)}
                className={`px-3 sm:px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  active
                    ? isDark
                      ? 'bg-[#2C375E] text-white shadow-sm'
                      : 'bg-white text-slate-900 shadow-sm'
                    : isDark
                    ? 'text-slate-300 hover:text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <button
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute sound' : 'Mute sound'}
          className={`p-2 rounded-full border transition-colors shrink-0 cursor-pointer ${
            isDark
              ? 'bg-[#1D2541] border-slate-700/70 text-slate-200 hover:bg-[#263155]'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-xs'
          }`}
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Row 2: Level Navigation (< Level N > + # Grid), Hearts, Cleared Count, and Tools */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          {/* Quick < Level N > + # Selector Cluster */}
          <div
            className={`inline-flex items-center rounded-full border p-0.5 ${
              isDark
                ? 'bg-[#1D2541] border-slate-700/70 text-slate-100'
                : 'bg-white border-slate-200 text-slate-900 shadow-xs'
            }`}
          >
            <button
              onClick={onPrevLevel}
              disabled={!canGoPrev}
              aria-label="Previous level"
              title="Previous level"
              className={`p-1.5 rounded-full transition-colors ${
                canGoPrev
                  ? isDark
                    ? 'hover:bg-[#2A355B] text-slate-200 cursor-pointer'
                    : 'hover:bg-slate-100 text-slate-700 cursor-pointer'
                  : 'opacity-30 cursor-not-allowed'
              }`}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={onOpenLevels}
              title="Open level selector"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                isDark ? 'hover:bg-[#2A355B]' : 'hover:bg-slate-100'
              }`}
            >
              <Grid3x3 className="w-3.5 h-3.5 opacity-75" />
              <span className="font-mono-tabular">Lvl {levelNumber}</span>
            </button>

            <button
              onClick={onNextUnlockedLevel}
              disabled={!canGoNext}
              aria-label="Next unlocked level"
              title="Next unlocked level"
              className={`p-1.5 rounded-full transition-colors ${
                canGoNext
                  ? isDark
                    ? 'hover:bg-[#2A355B] text-slate-200 cursor-pointer'
                    : 'hover:bg-slate-100 text-slate-700 cursor-pointer'
                  : 'opacity-30 cursor-not-allowed'
              }`}
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Hearts Pill */}
          <div
            aria-label={`${hearts} of ${maxHearts} hearts remaining`}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border ${
              isDark
                ? 'bg-[#1D2541] border-slate-700/70'
                : 'bg-white border-slate-200 shadow-xs'
            }`}
          >
            {Array.from({ length: maxHearts }).map((_, idx) => {
              const alive = idx < hearts;
              return (
                <Heart
                  key={idx}
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    alive
                      ? 'fill-rose-600 text-rose-600 scale-100'
                      : isDark
                      ? 'text-slate-600 scale-90'
                      : 'text-slate-300 scale-90'
                  }`}
                />
              );
            })}
          </div>

          {/* Remaining Arrows Pill */}
          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border whitespace-nowrap ${
              isDark
                ? 'bg-[#1D2541] border-slate-700/70 text-slate-200'
                : 'bg-white border-slate-200 text-slate-700 shadow-xs'
            }`}
          >
            <span className="font-mono-tabular">
              {totalArrows - remainingArrows}/{totalArrows}
            </span>
          </div>
        </div>

        {/* Gameplay Utility Controls (Undo, Zoom, Hint, Restart) */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo last move"
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold border transition-all whitespace-nowrap shrink-0 ${
              !canUndo
                ? isDark
                  ? 'bg-[#1D2541]/60 border-slate-800 text-slate-600 cursor-not-allowed'
                  : 'bg-white/60 border-slate-200 text-slate-300 cursor-not-allowed'
                : isDark
                ? 'bg-[#1D2541] border-slate-700/70 text-slate-200 hover:bg-[#273258] cursor-pointer'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-xs cursor-pointer'
            }`}
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Undo</span>
          </button>

          {/* - / 1.0x / + Zoom Controls */}
          <div
            className={`inline-flex items-center rounded-full border p-0.5 shrink-0 ${
              isDark
                ? 'bg-[#1D2541] border-slate-700/70 text-slate-200'
                : 'bg-white border-slate-200 text-slate-700 shadow-xs'
            }`}
          >
            <button
              onClick={onZoomOut}
              disabled={zoomScale <= minZoom + 0.01}
              aria-label="Zoom out"
              title="Zoom out"
              className={`p-1.5 rounded-full transition-colors ${
                zoomScale <= minZoom + 0.01
                  ? 'opacity-30 cursor-not-allowed'
                  : isDark
                  ? 'hover:bg-[#273258] cursor-pointer'
                  : 'hover:bg-slate-100 cursor-pointer'
              }`}
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onZoomReset}
              title="Reset zoom"
              className={`px-1.5 py-0.5 rounded-full font-mono-tabular text-[11px] font-semibold transition-colors cursor-pointer ${
                isDark ? 'hover:bg-[#273258]' : 'hover:bg-slate-100'
              }`}
            >
              {zoomScale.toFixed(1)}x
            </button>
            <button
              onClick={onZoomIn}
              disabled={zoomScale >= maxZoom - 0.01}
              aria-label="Zoom in"
              title="Zoom in"
              className={`p-1.5 rounded-full transition-colors ${
                zoomScale >= maxZoom - 0.01
                  ? 'opacity-30 cursor-not-allowed'
                  : isDark
                  ? 'hover:bg-[#273258] cursor-pointer'
                  : 'hover:bg-slate-100 cursor-pointer'
              }`}
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            onClick={onHint}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              hintsRemaining === 0
                ? isDark
                  ? 'bg-amber-500/15 border-amber-400/40 text-amber-300 hover:bg-amber-500/25'
                  : 'bg-amber-50 border-amber-300 text-amber-700 hover:bg-amber-100/80 shadow-xs'
                : isDark
                ? 'bg-[#1D2541] border-slate-700/70 text-amber-300 hover:bg-[#273258]'
                : 'bg-white border-slate-200 text-blue-600 hover:bg-blue-50/70 shadow-xs'
            }`}
          >
            <Lightbulb className="w-3.5 h-3.5" />
            <span>Hint</span>
            <span className="font-mono-tabular text-[11px] opacity-80">
              {hintsRemaining}
            </span>
          </button>

          <button
            onClick={onRestart}
            title="Restart level"
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              isDark
                ? 'bg-[#1D2541] border-slate-700/70 text-slate-200 hover:bg-[#273258]'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-xs'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Restart</span>
          </button>
        </div>
      </div>
    </header>
  );
};
