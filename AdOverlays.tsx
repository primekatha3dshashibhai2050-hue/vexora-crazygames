import React from 'react';
import { Lightbulb, Play } from 'lucide-react';
import { DifficultyMode } from '../types/game';

interface HintRewardModalProps {
  mode: DifficultyMode;
  busy?: boolean;
  onWatchAd: () => void;
  onClose: () => void;
}

/**
 * Clean prompt when hints reach 0 to watch a rewarded ad for +2 Hints.
 */
export const HintRewardModal: React.FC<HintRewardModalProps> = ({
  mode,
  busy = false,
  onWatchAd,
  onClose,
}) => {
  const isDark = mode === 'medium';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-sm rounded-3xl p-6 border shadow-2xl backdrop-blur-xl ${
          isDark
            ? 'bg-[#1A213A]/90 border-white/15 text-slate-100'
            : 'bg-white/90 border-slate-200/90 text-slate-900'
        }`}
      >
        <div className="flex flex-col items-center text-center">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400/25 to-orange-500/20 border border-amber-400/40 flex items-center justify-center text-amber-500 mb-4">
            <Lightbulb className="w-7 h-7" />
          </div>

          <h2 className="text-xl font-bold tracking-tight mb-1.5">
            Out of Hints
          </h2>
          <p
            className={`text-sm mb-6 ${
              isDark ? 'text-slate-300' : 'text-slate-600'
            }`}
          >
            Watch a short video ad to unlock 2 extra hints and reveal a clear
            arrow path.
          </p>

          <div className="w-full flex flex-col gap-2.5">
            <button
              onClick={onWatchAd}
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2.5 py-3.5 px-5 rounded-2xl text-sm font-bold text-slate-950 bg-gradient-to-r from-amber-300 via-amber-400 to-orange-400 shadow-[0_8px_24px_rgba(245,158,11,0.35)] hover:brightness-105 transition-all cursor-pointer disabled:opacity-60"
            >
              <span className="w-6 h-6 rounded-full bg-slate-950/15 flex items-center justify-center">
                <Play className="w-3.5 h-3.5 fill-slate-950" />
              </span>
              <span>{busy ? 'Loading Ad...' : 'Watch Ad • +2 Hints'}</span>
            </button>

            <button
              onClick={onClose}
              className={`w-full py-2.5 px-4 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                isDark
                  ? 'text-slate-300 hover:bg-white/8'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Maybe Later
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
