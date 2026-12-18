import React from 'react';
import { ArrowRight, Grid3x3, Volume2, VolumeX } from 'lucide-react';
import { DifficultyMode, LevelProgress } from '../types/game';
import { VexoraHeroLogo } from './BrandLogo';

interface HomeScreenProps {
  progress: LevelProgress;
  muted: boolean;
  onStartMode: (mode: DifficultyMode) => void;
  onOpenLevelsForMode: (mode: DifficultyMode) => void;
  onToggleMute: () => void;
}

interface ModeCardConfig {
  id: DifficultyMode;
  title: string;
  subtitle: string;
  accentBg: string;
  cardBorder: string;
  btnClass: string;
}

const MODE_CARDS: ModeCardConfig[] = [
  {
    id: 'easy',
    title: 'Easy',
    subtitle: 'Ink & Paper · Clean Silhouettes',
    accentBg: 'bg-slate-50',
    cardBorder: 'border-cyan-400/25 hover:border-cyan-300/60',
    btnClass:
      'bg-slate-900 hover:bg-slate-800 text-white shadow-[0_6px_18px_rgba(15,23,42,0.2)]',
  },
  {
    id: 'medium',
    title: 'Medium',
    subtitle: 'Pastel Jewel · Deep Tangles',
    accentBg: 'bg-[#14192D]',
    cardBorder: 'border-violet-400/30 hover:border-cyan-300/65',
    btnClass:
      'bg-gradient-to-r from-cyan-400 to-sky-400 hover:brightness-105 text-slate-950 shadow-[0_6px_20px_rgba(34,211,238,0.3)]',
  },
  {
    id: 'hard',
    title: 'Hard',
    subtitle: '360° 3D Cube · Pixel Inlays',
    accentBg: 'bg-gradient-to-br from-slate-100 to-slate-200',
    cardBorder: 'border-amber-400/35 hover:border-amber-300/75',
    btnClass:
      'bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 text-slate-950 shadow-[0_6px_20px_rgba(245,158,11,0.32)]',
  },
];

const ModePreviewGlyph: React.FC<{ mode: DifficultyMode }> = ({ mode }) => {
  if (mode === 'easy') {
    return (
      <svg viewBox="0 0 64 64" className="w-12 h-12" aria-hidden="true">
        <rect x="6" y="6" width="52" height="52" rx="12" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
        <path
          d="M 18 44 L 18 28 Q 18 22 24 22 L 38 22 Q 44 22 44 28 L 44 37 L 49 37"
          fill="none"
          stroke="#0F172A"
          strokeWidth="3.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <polygon points="54,37 44,31 46,37 44,43" fill="#2563EB" />
      </svg>
    );
  }
  if (mode === 'medium') {
    return (
      <svg viewBox="0 0 64 64" className="w-12 h-12" aria-hidden="true">
        <rect x="6" y="6" width="52" height="52" rx="12" fill="#1A213A" stroke="#334155" strokeWidth="2" />
        <path
          d="M 16 44 L 34 44 Q 40 44 40 38 L 40 24 Q 40 18 34 18 L 22 18"
          fill="none"
          stroke="#67E8F9"
          strokeWidth="3.6"
          strokeLinecap="round"
        />
        <polygon points="14,18 25,12 22,18 25,24" fill="#FCD34D" />
        <path
          d="M 20 31 L 28 31 L 28 37"
          fill="none"
          stroke="#FDA4AF"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <polygon points="28,43 23,35 33,35" fill="#FDA4AF" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 64" className="w-12 h-12" aria-hidden="true">
      <polygon points="32,8 54,20 32,32 10,20" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.8" strokeLinejoin="round" />
      <polygon points="10,20 32,32 32,56 10,44" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="1.8" strokeLinejoin="round" />
      <polygon points="32,32 54,20 54,44 32,56" fill="#CBD5E1" stroke="#94A3B8" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M 24 20 L 38 20 L 42 17" fill="none" stroke="#0F172A" strokeWidth="2.8" strokeLinecap="round" />
      <polygon points="46,15 37,15 41,21" fill="#F59E0B" />
      <path d="M 18 35 L 25 39 L 25 46" fill="none" stroke="#F97316" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
};

export const HomeScreen: React.FC<HomeScreenProps> = ({
  progress,
  muted,
  onStartMode,
  onOpenLevelsForMode,
  onToggleMute,
}) => {
  return (
    <div className="relative min-h-screen w-full bg-gradient-to-b from-[#070B19] via-[#0E142C] to-[#160D33] text-slate-100 flex flex-col justify-between pb-4 overflow-x-hidden">
      {/* Subtle Architectural Studio Grid & Ambient Glow */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none bg-studio-grid opacity-75"
      />
      <div
        aria-hidden="true"
        className="fixed top-0 left-1/2 -translate-x-1/2 w-[780px] h-[340px] bg-gradient-to-b from-cyan-500/12 via-violet-500/8 to-transparent blur-3xl pointer-events-none"
      />

      {/* Top Subtle Utility Bar (Sound Toggle only — clean studio stage) */}
      <div className="relative z-10 w-full max-w-5xl mx-auto px-4 pt-3 flex items-center justify-end">
        <button
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute sound' : 'Mute sound'}
          className="p-2.5 rounded-full bg-slate-900/75 border border-white/12 text-slate-200 hover:bg-slate-800 hover:border-cyan-400/40 transition-colors cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Centered Logo + Difficulty Selection Cards */}
      <main className="relative z-10 flex-1 w-full max-w-5xl mx-auto px-4 py-2 sm:py-4 flex flex-col items-center justify-center gap-5 sm:gap-7">
        {/* Grand 3D Studio Title & Logo */}
        <VexoraHeroLogo />

        {/* Centered Difficulty Cards Grid */}
        <section
          aria-label="Choose Difficulty Mode"
          className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-5"
        >
          {MODE_CARDS.map((card) => {
            const currentLvl = progress.currentLevel[card.id] || 1;
            const highestLvl = progress.highestUnlockedLevel[card.id] || 1;
            const clearedCount = (progress.completedLevels[card.id] || []).length;

            return (
              <div
                key={card.id}
                onClick={() => onStartMode(card.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onStartMode(card.id);
                  }
                }}
                className={`group relative rounded-2xl bg-slate-900/75 backdrop-blur-md border p-4 sm:p-5 flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 shadow-[0_16px_40px_rgba(2,6,23,0.45)] cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 ${card.cardBorder}`}
              >
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div className="min-w-0">
                    <h2 className="text-xl font-bold tracking-tight text-white">
                      {card.title}
                    </h2>
                    <p className="text-xs text-slate-300 mt-0.5 leading-snug">
                      {card.subtitle}
                    </p>
                  </div>
                  <div
                    className={`shrink-0 rounded-xl p-1 border border-white/10 ${card.accentBg}`}
                  >
                    <ModePreviewGlyph mode={card.id} />
                  </div>
                </div>

                {/* Clean Unboxed Metadata */}
                <div className="flex items-center gap-2 text-xs text-slate-300 mb-4 font-mono-tabular">
                  <span>Level {currentLvl}</span>
                  <span aria-hidden="true" className="text-slate-500">
                    ·
                  </span>
                  <span>{clearedCount} Cleared</span>
                  {highestLvl > 1 && (
                    <>
                      <span aria-hidden="true" className="text-slate-500">
                        ·
                      </span>
                      <span className="text-cyan-300">Best {highestLvl}</span>
                    </>
                  )}
                </div>

                {/* Card Action Row */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onStartMode(card.id);
                    }}
                    className={`flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${card.btnClass}`}
                  >
                    <span>Play Level {currentLvl}</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenLevelsForMode(card.id);
                    }}
                    title={`Select ${card.title} level`}
                    aria-label={`Select ${card.title} level`}
                    className="p-2.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-white/12 text-slate-200 transition-colors shrink-0 cursor-pointer"
                  >
                    <Grid3x3 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
};
