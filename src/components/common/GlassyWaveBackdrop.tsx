import React, { useEffect, useRef, useState } from 'react';

interface GlassyWaveBackdropProps {
  /** Use 'vivid' on Login/Gate/Kiosk/Screensaver screens and 'balanced' behind data-dense workspace tabs */
  variant?: 'vivid' | 'balanced';
  /** Positioning mode so parent overlays can scope backdrop inside fixed containers cleanly */
  position?: 'fixed' | 'absolute';
  className?: string;
}

const PROCESSED_VIDEO_SRC = '/assets/backgrounds/ai-neural-backdrop.mp4';
const RAW_ATTACHMENT_VIDEO_SRC = '/assets/aistudio/Screenrecorder-2026-12-05-21-28-30-944_77e2819e.mp4';
const POSTER_IMAGE_SRC = '/assets/backgrounds/ai-neural-poster.jpg';

export const GlassyWaveBackdrop: React.FC<GlassyWaveBackdropProps> = ({
  variant = 'vivid',
  position = 'fixed',
  className = '',
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoFailed, setVideoFailed] = useState(false);

  const isBalanced = variant === 'balanced';
  const positionClass = position === 'absolute' ? 'absolute' : 'fixed';

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;

    const applySlowSmoothPlayback = () => {
      try {
        videoEl.defaultPlaybackRate = 0.85;
        videoEl.playbackRate = 0.85;
        videoEl.muted = true;
        if (videoEl.paused) {
          const playPromise = videoEl.play();
          if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => {});
          }
        }
      } catch {
        // Ignore browser autoplay constraints until user gesture
      }
    };

    applySlowSmoothPlayback();

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        applySlowSmoothPlayback();
      }
    };

    const handleUserGesture = () => {
      if (videoEl.paused) {
        applySlowSmoothPlayback();
      }
    };

    videoEl.addEventListener('loadedmetadata', applySlowSmoothPlayback);
    videoEl.addEventListener('canplay', applySlowSmoothPlayback);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);
    window.addEventListener('pointerdown', handleUserGesture, { passive: true });
    window.addEventListener('touchstart', handleUserGesture, { passive: true });

    return () => {
      videoEl.removeEventListener('loadedmetadata', applySlowSmoothPlayback);
      videoEl.removeEventListener('canplay', applySlowSmoothPlayback);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.removeEventListener('pointerdown', handleUserGesture);
      window.removeEventListener('touchstart', handleUserGesture);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none ${positionClass} inset-0 overflow-hidden z-0 bg-[#020814] ${className}`}
    >
      {/* Poster Fallback Layer */}
      <img
        src={POSTER_IMAGE_SRC}
        alt=""
        className={`absolute inset-0 w-full h-full object-cover object-center sm:object-[center_44%] select-none ${
          isBalanced ? 'opacity-70' : 'opacity-95'
        }`}
      />

      {/* Fullscreen Slow & Smooth Video Layer */}
      {!videoFailed && (
        <video
          ref={videoRef}
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          poster={POSTER_IMAGE_SRC}
          disablePictureInPicture
          onError={() => setVideoFailed(true)}
          className={`absolute inset-0 w-full h-full object-cover object-center sm:object-[center_44%] transition-opacity duration-700 ${
            isBalanced ? 'opacity-85 brightness-[0.82]' : 'opacity-100 brightness-100'
          }`}
        >
          <source src={PROCESSED_VIDEO_SRC} type="video/mp4" />
          <source src={RAW_ATTACHMENT_VIDEO_SRC} type="video/mp4" />
        </video>
      )}

      {/* Subtle Readability Scrim & Edge Vignette */}
      <div
        className={`absolute inset-0 ${
          isBalanced
            ? 'bg-[#020814]/45 bg-[radial-gradient(circle_at_center,rgba(2,8,20,0.18)_20%,rgba(2,6,15,0.68)_100%)]'
            : 'bg-[radial-gradient(circle_at_center,transparent_48%,rgba(2,6,15,0.42)_100%)]'
        }`}
      />
    </div>
  );
};
