import React from 'react';
import { Power, QrCode, ScanFace, ScanLine, Clock, CalendarDays } from 'lucide-react';
import { GlassyWaveBackdrop } from './GlassyWaveBackdrop';

interface KioskCircuitScreensaverProps {
  now: Date;
  activeMode: 'QR' | 'FACE';
  onDismiss: (targetMode?: 'QR' | 'FACE') => void;
}

export const KioskCircuitScreensaver: React.FC<KioskCircuitScreensaverProps> = ({
  now,
  activeMode,
  onDismiss,
}) => {
  const timeString = now.toLocaleTimeString('vi-VN', { hour12: false });
  const dateString = now.toLocaleDateString('vi-VN', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const hour = now.getHours();
  const isDayShift = hour >= 8 && hour < 20;

  return (
    <div className="fixed inset-0 z-[100] bg-[#020814] text-slate-100 overflow-hidden select-none flex flex-col justify-between safe-area-inset-shell">
      {/* Shared Slow Smooth Video Background */}
      <GlassyWaveBackdrop variant="vivid" position="absolute" />

      {/* Subtle Ambient Vignette for Crisp Typography Contrast */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(2,8,20,0.12)_28%,rgba(2,6,15,0.52)_100%)]" />

      {/* Top Status & Quick Dismiss Header */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-5 sm:px-8 pt-5">
        <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-slate-950/65 border border-cyan-400/40 backdrop-blur-md shadow-lg">
          <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-pulse shadow-[0_0_10px_#22d3ee]" />
          <span className="text-[11px] sm:text-xs font-bold tracking-widest uppercase text-cyan-200">
            Màn Hình Nghỉ · Chế Độ Chờ Tiết Kiệm
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-950/65 border border-slate-700/70 backdrop-blur-md text-xs font-mono text-slate-100">
            <Clock className="w-3.5 h-3.5 text-cyan-400" />
            <span className="font-bold tabular-nums">{timeString}</span>
            <span className="text-slate-600">|</span>
            <CalendarDays className="w-3.5 h-3.5 text-emerald-400" />
            <span className="capitalize">{dateString}</span>
          </div>

          <button
            type="button"
            onClick={() => onDismiss()}
            className="px-3.5 py-1.5 rounded-full bg-rose-950/70 hover:bg-rose-900/80 border border-rose-400/50 text-rose-100 text-xs font-bold flex items-center gap-1.5 backdrop-blur-md cursor-pointer transition-all shadow-lg"
            title="Tắt màn hình nghỉ để chấm công"
          >
            <Power className="w-3.5 h-3.5 text-rose-400" />
            <span>Tắt Màn Hình Nghỉ</span>
          </button>
        </div>
      </div>

      {/* Center Advertising Showcase: Company Processor Emblem & Branding */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 text-center">
        <div className="relative flex items-center justify-center">
          {/* Outer Rotating Cyber Halo */}
          <div className="pointer-events-none absolute w-64 h-64 sm:w-80 sm:h-80 rounded-full border border-dashed border-cyan-400/35 animate-pcb-spin-slow" />
          <div className="pointer-events-none absolute w-52 h-52 sm:w-64 sm:h-64 rounded-full border border-emerald-400/25" />

          {/* IC Pins extending from central chip */}
          <div className="pointer-events-none absolute -top-5 flex gap-3">
            {[0, 1, 2, 3, 4].map((pin) => (
              <span
                key={`t-${pin}`}
                className="w-2 h-5 rounded-t-sm bg-gradient-to-t from-cyan-400 to-emerald-300 shadow-[0_0_10px_rgba(34,211,238,0.8)]"
              />
            ))}
          </div>
          <div className="pointer-events-none absolute -bottom-5 flex gap-3">
            {[0, 1, 2, 3, 4].map((pin) => (
              <span
                key={`b-${pin}`}
                className="w-2 h-5 rounded-b-sm bg-gradient-to-b from-cyan-400 to-sky-300 shadow-[0_0_10px_rgba(34,211,238,0.8)]"
              />
            ))}
          </div>
          <div className="pointer-events-none absolute -left-5 flex flex-col gap-3">
            {[0, 1, 2, 3, 4].map((pin) => (
              <span
                key={`l-${pin}`}
                className="w-5 h-2 rounded-l-sm bg-gradient-to-l from-emerald-400 to-cyan-300 shadow-[0_0_10px_rgba(16,185,129,0.8)]"
              />
            ))}
          </div>
          <div className="pointer-events-none absolute -right-5 flex flex-col gap-3">
            {[0, 1, 2, 3, 4].map((pin) => (
              <span
                key={`r-${pin}`}
                className="w-5 h-2 rounded-r-sm bg-gradient-to-r from-cyan-400 to-amber-300 shadow-[0_0_10px_rgba(34,211,238,0.8)]"
              />
            ))}
          </div>

          {/* Central Company Logo Microchip Core */}
          <div className="relative w-44 h-44 sm:w-52 sm:h-52 rounded-3xl bg-slate-950/60 border-2 border-cyan-400/75 backdrop-blur-md flex flex-col items-center justify-center p-4 animate-pcb-core-glow">
            {/* Inner bevel frame */}
            <div className="absolute inset-2 rounded-2xl border border-emerald-400/30 pointer-events-none" />

            {/* Official Newprotec Vina Vector Emblem */}
            <svg
              viewBox="0 0 80 80"
              className="w-20 h-20 sm:w-24 sm:h-24 drop-shadow-[0_0_16px_rgba(34,211,238,0.7)]"
            >
              <defs>
                <linearGradient id="npLogoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#22d3ee" />
                  <stop offset="50%" stopColor="#38bdf8" />
                  <stop offset="100%" stopColor="#10b981" />
                </linearGradient>
              </defs>
              <rect
                x="6"
                y="6"
                width="68"
                height="68"
                rx="16"
                fill="#061224"
                stroke="url(#npLogoGrad)"
                strokeWidth="3"
              />
              <path
                d="M23 57 V23 L57 57 V23"
                fill="none"
                stroke="url(#npLogoGrad)"
                strokeWidth="7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="23" cy="57" r="3.2" fill="#10b981" />
              <circle cx="23" cy="23" r="3.2" fill="#67e8f9" />
              <circle cx="57" cy="57" r="3.2" fill="#10b981" />
              <circle cx="57" cy="23" r="3.2" fill="#67e8f9" />
            </svg>

            <div className="mt-2 text-xs font-black tracking-[0.22em] text-cyan-300 uppercase">
              NEWPROTEC
            </div>
            <div className="text-[9px] font-mono tracking-[0.25em] text-emerald-300/90 uppercase">
              SMART MES V2.0
            </div>
          </div>
        </div>

        {/* Company Advertising Headline & Live Time */}
        <div className="mt-8 sm:mt-10 space-y-2 max-w-2xl">
          <h1 className="text-2xl sm:text-4xl font-black tracking-wider uppercase bg-gradient-to-r from-cyan-300 via-white to-emerald-300 bg-clip-text text-transparent drop-shadow-[0_0_24px_rgba(34,211,238,0.35)]">
            CÔNG TY TNHH NEWPROTEC VINA
          </h1>
          <p className="text-xs sm:text-sm font-semibold tracking-widest uppercase text-sky-200/90">
            Hệ Thống Chấm Công Thông Minh · Mã QR &amp; Nhận Diện Khuôn Mặt Tự Động
          </p>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <span className="px-4 py-1.5 rounded-2xl bg-slate-950/65 backdrop-blur-md border border-cyan-500/40 text-2xl sm:text-3xl font-black font-mono text-white tracking-widest tabular-nums shadow-lg">
              {timeString}
            </span>
            <span
              className={`px-3.5 py-2 rounded-2xl text-xs font-extrabold uppercase tracking-wider border ${
                isDayShift
                  ? 'bg-amber-950/70 border-amber-400/45 text-amber-200'
                  : 'bg-indigo-950/70 border-indigo-400/45 text-indigo-200'
              }`}
            >
              {isDayShift ? 'Ca Ngày (08:00 - 17:00)' : 'Ca Đêm (20:00 - 05:00)'}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Wake / Turn-Off Screensaver Action Bar */}
      <div className="relative z-10 pb-6 sm:pb-8 px-4 flex flex-col items-center gap-3">
        <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => onDismiss(activeMode)}
            className="group px-6 py-3.5 rounded-2xl bg-gradient-to-r from-cyan-500 via-sky-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-slate-950 font-black text-sm sm:text-base tracking-wide uppercase flex items-center gap-2.5 shadow-[0_0_32px_rgba(34,211,238,0.45)] cursor-pointer transition-all active:scale-95"
          >
            <ScanLine className="w-5 h-5 stroke-[2.5]" />
            <span>Tắt Màn Hình Nghỉ · Quét Chấm Công</span>
          </button>

          <button
            type="button"
            onClick={() => onDismiss('QR')}
            className="px-4 py-3.5 rounded-2xl bg-slate-950/70 hover:bg-slate-900/85 border border-emerald-400/55 text-emerald-300 text-xs sm:text-sm font-bold flex items-center gap-2 backdrop-blur-md cursor-pointer transition-all"
          >
            <QrCode className="w-4 h-4" />
            <span>Mở Mã QR</span>
          </button>

          <button
            type="button"
            onClick={() => onDismiss('FACE')}
            className="px-4 py-3.5 rounded-2xl bg-slate-950/70 hover:bg-slate-900/85 border border-sky-400/55 text-sky-300 text-xs sm:text-sm font-bold flex items-center gap-2 backdrop-blur-md cursor-pointer transition-all"
          >
            <ScanFace className="w-4 h-4" />
            <span>Mở Quét Khuôn Mặt</span>
          </button>
        </div>

        <p className="text-[11px] text-slate-400 font-medium">
          Nhấn nút <strong className="text-cyan-300">Tắt Màn Hình Nghỉ</strong> để kích hoạt lại trạm chấm công khi có nhân viên cần quét.
        </p>
      </div>
    </div>
  );
};
