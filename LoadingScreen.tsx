import React, { useEffect, useState } from 'react';
import { VexoraHeroLogo } from './BrandLogo';

interface LoadingScreenProps {
  onComplete: () => void;
}

const LOADING_DURATION_MS = 900;

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ onComplete }) => {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const start = performance.now();
    let raf = 0;
    let done = false;

    const tick = (now: number) => {
      const ratio = Math.min(1, (now - start) / LOADING_DURATION_MS);
      setProgress(ratio);
      if (ratio >= 1 && !done) {
        done = true;
        onComplete();
        return;
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [onComplete]);

  return (
    <div
      onClick={onComplete}
      role="status"
      aria-label="Loading Vexora 3D: Neon Arrow Escape"
      className="relative min-h-screen w-full bg-gradient-to-b from-[#070B19] via-[#0E142C] to-[#160D33] text-slate-100 flex flex-col items-center justify-center px-4 cursor-pointer select-none overflow-hidden"
    >
      {/* Subtle Studio Grid & Radial Aura */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none bg-studio-grid opacity-75"
      />
      <div
        aria-hidden="true"
        className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[360px] rounded-full bg-gradient-to-r from-cyan-500/16 via-violet-500/14 to-amber-400/14 blur-3xl pointer-events-none"
      />

      <div className="relative z-10 w-full max-w-md flex flex-col items-center gap-6">
        <VexoraHeroLogo iconSizeClass="w-32 h-32 sm:w-40 sm:h-40" />

        {/* Sleek Illuminated Progress Bar */}
        <div className="w-56 sm:w-64 flex flex-col items-center gap-2">
          <div className="w-full h-1.5 rounded-full bg-slate-800/90 border border-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-sky-300 to-amber-400 shadow-[0_0_12px_rgba(34,211,238,0.65)] transition-[width] duration-75"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
          <span className="text-xs font-medium tracking-wider text-slate-400">
            Loading Puzzles...
          </span>
        </div>
      </div>
    </div>
  );
};
