import React, { useId } from 'react';

interface GlassyWaveBackdropProps {
  /** Use 'vivid' on Login/Gate/Kiosk screens and 'balanced' behind data-dense workspace tabs */
  variant?: 'vivid' | 'balanced';
}

export const GlassyWaveBackdrop: React.FC<GlassyWaveBackdropProps> = ({
  variant = 'vivid',
}) => {
  const uid = useId().replace(/:/g, '');
  const ribbonCyanAId = `ribbonCyanA-${uid}`;
  const ribbonDeepAId = `ribbonDeepA-${uid}`;
  const waveSoftGlowId = `waveSoftGlow-${uid}`;
  const ribbonCyanBId = `ribbonCyanB-${uid}`;

  const isBalanced = variant === 'balanced';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-0"
    >
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_25%_20%,rgba(14,116,144,0.34),transparent_60%),radial-gradient(ellipse_at_80%_78%,rgba(2,132,199,0.28),transparent_58%),linear-gradient(145deg,#020810_0%,#041522_45%,#020912_100%)]" />

      {/* Flowing Liquid Ribbon Layer A */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className={`absolute -inset-12 w-[112%] h-[112%] animate-glassy-wave-a ${
          isBalanced ? 'opacity-65' : 'opacity-90'
        }`}
      >
        <defs>
          <linearGradient id={ribbonCyanAId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#082f49" stopOpacity="0.15" />
            <stop offset="35%" stopColor="#0ea5e9" stopOpacity="0.48" />
            <stop offset="55%" stopColor="#67e8f9" stopOpacity="0.78" />
            <stop offset="80%" stopColor="#0284c7" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#041524" stopOpacity="0.05" />
          </linearGradient>
          <linearGradient id={ribbonDeepAId} x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#04121f" stopOpacity="0.9" />
            <stop offset="50%" stopColor="#0c4a6e" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#030d18" stopOpacity="0.95" />
          </linearGradient>
          <filter id={waveSoftGlowId} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="12" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <path
          d="M-120,260 C220,70 460,520 820,320 C1120,150 1320,380 1580,190 L1580,540 C1280,690 1010,360 720,560 C410,770 160,460 -120,620 Z"
          fill={`url(#${ribbonDeepAId})`}
        />
        <path
          d="M-140,340 C190,150 470,540 830,340 C1140,170 1330,410 1590,220"
          fill="none"
          stroke={`url(#${ribbonCyanAId})`}
          strokeWidth="26"
          filter={`url(#${waveSoftGlowId})`}
        />
        <path
          d="M-140,346 C190,156 470,546 830,346 C1140,176 1330,416 1590,226"
          fill="none"
          stroke="#a5f3fc"
          strokeOpacity="0.45"
          strokeWidth="3"
        />
      </svg>

      {/* Flowing Counter Ribbon Layer B */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className={`absolute -inset-10 w-[110%] h-[110%] animate-glassy-wave-b ${
          isBalanced ? 'opacity-60' : 'opacity-85'
        }`}
      >
        <defs>
          <linearGradient id={ribbonCyanBId} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#031524" stopOpacity="0.1" />
            <stop offset="30%" stopColor="#06b6d4" stopOpacity="0.42" />
            <stop offset="58%" stopColor="#38bdf8" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#082f49" stopOpacity="0.15" />
          </linearGradient>
        </defs>
        <path
          d="M-100,660 C240,420 580,820 960,550 C1220,370 1390,620 1560,460 L1560,920 L-100,920 Z"
          fill="#041524"
          fillOpacity="0.65"
        />
        <path
          d="M-120,620 C240,380 560,760 940,510 C1220,320 1380,580 1560,430"
          fill="none"
          stroke={`url(#${ribbonCyanBId})`}
          strokeWidth="20"
        />
        <path
          d="M-100,520 C260,720 620,280 980,540 C1240,710 1410,490 1580,590"
          fill="none"
          stroke="#22d3ee"
          strokeOpacity="0.28"
          strokeWidth="12"
        />
        <path
          d="M-120,622 C240,382 560,762 940,512 C1220,322 1380,582 1560,432"
          fill="none"
          stroke="#cffafe"
          strokeOpacity="0.38"
          strokeWidth="2.5"
        />
      </svg>

      {/* Ambient Refractor Glows & Edge Vignette */}
      <div
        className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] rounded-full blur-[110px] animate-glassy-orb ${
          isBalanced ? 'bg-cyan-500/10' : 'bg-cyan-500/14'
        }`}
      />
      <div
        className={`absolute inset-0 ${
          isBalanced
            ? 'bg-[radial-gradient(circle_at_center,rgba(2,8,16,0.22)_25%,rgba(2,6,15,0.78)_100%)]'
            : 'bg-[radial-gradient(circle_at_center,transparent_38%,rgba(2,6,15,0.72)_100%)]'
        }`}
      />
    </div>
  );
};
