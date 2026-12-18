import React, { useState } from 'react';
import { DifficultyMode } from '../types/game';

export const OFFICIAL_ICON_SRC = './assets/aistudio/1797217478630_8ca8484e.png';

interface OfficialIconProps {
  sizeClass?: string;
  roundedClass?: string;
}

/**
 * Official Vexora 3D app icon with rounded corners, subtle outer neon glow,
 * and automatic SVG fallback.
 */
export const VexoraOfficialIcon: React.FC<OfficialIconProps> = ({
  sizeClass = 'w-24 h-24 sm:w-28 sm:h-28',
  roundedClass = 'rounded-3xl',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 ${sizeClass} ${roundedClass} border border-cyan-300/45 bg-[#09122B] p-0.5 shadow-[0_0_32px_rgba(34,211,238,0.36),0_10px_28px_rgba(245,158,11,0.18)] overflow-hidden`}
    >
      {!imgFailed ? (
        <img
          src={OFFICIAL_ICON_SRC}
          alt="Vexora 3D: Neon Arrow Escape official app icon"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`w-full h-full object-cover ${roundedClass}`}
        />
      ) : (
        <svg viewBox="0 0 64 64" className="w-full h-full p-2" aria-hidden="true">
          <polygon points="32,8 54,20 32,32 10,20" fill="#38BDF8" stroke="#F59E0B" strokeWidth="2" />
          <polygon points="10,20 32,32 32,56 10,44" fill="#0369A1" stroke="#F59E0B" strokeWidth="2" />
          <polygon points="32,32 54,20 54,44 32,56" fill="#0F172A" stroke="#F59E0B" strokeWidth="2" />
        </svg>
      )}
    </div>
  );
};

interface VexoraHeroLogoProps {
  iconSizeClass?: string;
}

/**
 * Centerpiece branding lockup:
 * Official rounded glowing icon centered directly above the sculpted
 * "VEXORA 3D: NEON ARROW ESCAPE" 3D chrome-cyan & gold-bevel typography.
 */
export const VexoraHeroLogo: React.FC<VexoraHeroLogoProps> = ({
  iconSizeClass = 'w-24 h-24 sm:w-28 sm:h-28',
}) => {
  return (
    <div className="relative flex flex-col items-center select-none w-full max-w-[600px] mx-auto px-2">
      {/* Ambient cyan/violet radial aura */}
      <div
        aria-hidden="true"
        className="absolute -top-6 left-1/2 -translate-x-1/2 w-[320px] sm:w-[440px] h-[200px] rounded-full bg-gradient-to-r from-cyan-400/20 via-violet-500/20 to-amber-400/20 blur-3xl pointer-events-none"
      />

      {/* Official Centerpiece App Icon */}
      <div className="relative z-10 mb-2.5 sm:mb-3">
        <VexoraOfficialIcon sizeClass={iconSizeClass} roundedClass="rounded-3xl" />
      </div>

      {/* Sculpted 3D Title & Geometric Subtitle Banner */}
      <svg
        viewBox="0 96 680 144"
        className="relative z-10 w-full max-w-[520px] h-auto drop-shadow-[0_12px_30px_rgba(6,182,212,0.28)]"
        role="img"
        aria-label="Vexora 3D: Neon Arrow Escape"
      >
        <defs>
          <linearGradient id="vxChromeCyan" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="22%" stopColor="#CFFAFE" />
            <stop offset="48%" stopColor="#22D3EE" />
            <stop offset="56%" stopColor="#0284C7" />
            <stop offset="82%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#E0F2FE" />
          </linearGradient>

          <linearGradient id="vxGoldBevel" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="30%" stopColor="#F59E0B" />
            <stop offset="55%" stopColor="#FDE047" />
            <stop offset="80%" stopColor="#B45309" />
            <stop offset="100%" stopColor="#FBBF24" />
          </linearGradient>

          <linearGradient id="vxExtrude" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0C4A6E" />
            <stop offset="100%" stopColor="#04152D" />
          </linearGradient>

          <linearGradient id="vxBannerBg" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#3B0764" stopOpacity="0.92" />
            <stop offset="35%" stopColor="#1E1B4B" stopOpacity="0.96" />
            <stop offset="68%" stopColor="#4C1D95" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#78350F" stopOpacity="0.92" />
          </linearGradient>

          <linearGradient id="vxBannerStroke" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#A855F7" />
            <stop offset="28%" stopColor="#FDE047" />
            <stop offset="50%" stopColor="#22D3EE" />
            <stop offset="72%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#C084FC" />
          </linearGradient>

          <filter id="vxNeonGlow" x="-15%" y="-25%" width="130%" height="150%">
            <feGaussianBlur stdDeviation="4.5" result="blur" />
            <feColorMatrix
              in="blur"
              type="matrix"
              values="0 0 0 0 0.13   0 0 0 0 0.83   0 0 0 0 0.93  0 0 0 0.72 0"
              result="cyanGlow"
            />
            <feMerge>
              <feMergeNode in="cyanGlow" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* === MAIN TITLE: SCULPTED 3D CHROME-CYAN "VEXORA 3D" === */}
        <g filter="url(#vxNeonGlow)">
          {[7, 5, 3].map((offset) => (
            <text
              key={offset}
              x="340"
              y={166 + offset}
              textAnchor="middle"
              className="font-display-3d"
              fontSize="74"
              fontWeight="800"
              letterSpacing="5"
              fill="url(#vxExtrude)"
              stroke="#04152D"
              strokeWidth="4"
              strokeLinejoin="round"
            >
              VEXORA 3D
            </text>
          ))}

          <text
            x="340"
            y="166"
            textAnchor="middle"
            className="font-display-3d"
            fontSize="74"
            fontWeight="800"
            letterSpacing="5"
            fill="none"
            stroke="url(#vxGoldBevel)"
            strokeWidth="5.5"
            strokeLinejoin="round"
          >
            VEXORA 3D
          </text>

          <text
            x="340"
            y="166"
            textAnchor="middle"
            className="font-display-3d"
            fontSize="74"
            fontWeight="800"
            letterSpacing="5"
            fill="url(#vxChromeCyan)"
          >
            VEXORA 3D
          </text>

          <text
            x="340"
            y="165"
            textAnchor="middle"
            className="font-display-3d"
            fontSize="74"
            fontWeight="800"
            letterSpacing="5"
            fill="none"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="0.9"
          >
            VEXORA 3D
          </text>
        </g>

        {/* === SPARKLING 4-POINT STAR GLINTS === */}
        {[
          { x: 112, y: 116, s: 1.05, delay: '0s' },
          { x: 288, y: 109, s: 0.8, delay: '0.7s' },
          { x: 562, y: 120, s: 1.1, delay: '1.2s' },
          { x: 468, y: 168, s: 0.75, delay: '1.8s' },
          { x: 194, y: 170, s: 0.72, delay: '0.4s' },
        ].map((g, i) => (
          <g
            key={i}
            transform={`translate(${g.x}, ${g.y}) scale(${g.s})`}
            className="animate-glint"
            style={{ animationDelay: g.delay }}
          >
            <path
              d="M 0 -10 L 2.2 -2.2 L 10 0 L 2.2 2.2 L 0 10 L -2.2 2.2 L -10 0 L -2.2 -2.2 Z"
              fill="#FFFFFF"
            />
            <circle cx="0" cy="0" r="2.2" fill="#FEF08A" />
          </g>
        ))}

        {/* === SUBTITLE GEOMETRIC BANNER: "NEON ARROW ESCAPE" === */}
        <g transform="translate(340, 212)">
          <line x1="-246" y1="0" x2="-212" y2="0" stroke="#22D3EE" strokeWidth="2" opacity="0.7" />
          <line x1="212" y1="0" x2="246" y2="0" stroke="#FBBF24" strokeWidth="2" opacity="0.7" />

          <polygon
            points="-208,-18 208,-18 224,0 208,18 -208,18 -224,0"
            fill="url(#vxBannerBg)"
            stroke="url(#vxBannerStroke)"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <polygon
            points="-202,-13 202,-13 215,0 202,13 -202,13 -215,0"
            fill="none"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="0.9"
          />

          <text
            x="0"
            y="6"
            textAnchor="middle"
            className="font-display-3d"
            fontSize="17"
            fontWeight="700"
            letterSpacing="5.5"
            fill="#FEF9C3"
          >
            NEON ARROW ESCAPE
          </text>
        </g>
      </svg>
    </div>
  );
};

interface VexoraHeaderMarkProps {
  mode: DifficultyMode;
  levelNumber: number;
  onGoHome: () => void;
}

/**
 * Streamlined gameplay header logo showing the official rounded icon + "VEXORA 3D • Level [X]"
 */
export const VexoraHeaderMark: React.FC<VexoraHeaderMarkProps> = ({
  mode,
  levelNumber,
  onGoHome,
}) => {
  const isDark = mode === 'medium';

  return (
    <button
      onClick={onGoHome}
      title="Return to Home Screen"
      className="group inline-flex items-center gap-2.5 text-left rounded-xl py-0.5 pr-2 transition-opacity hover:opacity-90 cursor-pointer shrink-0"
    >
      <VexoraOfficialIcon
        sizeClass="w-7 h-7 sm:w-8 sm:h-8"
        roundedClass="rounded-lg"
      />

      <div className="flex items-baseline gap-1.5 whitespace-nowrap">
        <span
          className={`font-display-3d text-base sm:text-lg font-extrabold tracking-wide ${
            isDark
              ? 'bg-gradient-to-b from-white via-cyan-200 to-cyan-400 bg-clip-text text-transparent drop-shadow-[0_1px_6px_rgba(34,211,238,0.35)]'
              : 'text-slate-900'
          }`}
        >
          VEXORA 3D
        </span>
        <span
          aria-hidden="true"
          className={isDark ? 'text-amber-400/80 font-bold' : 'text-amber-500 font-bold'}
        >
          •
        </span>
        <span
          className={`text-xs sm:text-sm font-bold font-mono-tabular ${
            isDark ? 'text-amber-300' : 'text-blue-600'
          }`}
        >
          Level {levelNumber}
        </span>
      </div>
    </button>
  );
};
