import React, { useEffect, useState } from 'react';

const STORAGE_KEY = 'mg_motos_splash_last_seen_ms';
const ONE_HOUR_MS = 60 * 60 * 1000;
const SPLASH_DURATION_MS = 2450;

export const MgMotosHourlySplash: React.FC = () => {
  const [visible, setVisible] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const forced = params.get('splash') === '1';

    if (!forced && (import.meta.env?.MODE === 'test' || navigator.webdriver)) {
      return;
    }

    let hideTimer: number | null = null;
    let fadeTimer: number | null = null;
    let hourlyTimer: number | null = null;

    const triggerSplash = () => {
      try {
        window.localStorage.setItem(STORAGE_KEY, String(Date.now()));
      } catch {
        // ignore storage errors
      }
      setFadingOut(false);
      setVisible(true);

      fadeTimer = window.setTimeout(() => {
        setFadingOut(true);
      }, SPLASH_DURATION_MS - 350);

      hideTimer = window.setTimeout(() => {
        setVisible(false);
        setFadingOut(false);
      }, SPLASH_DURATION_MS);
    };

    const scheduleNextCheck = () => {
      let lastSeen = 0;
      try {
        lastSeen = Number(window.localStorage.getItem(STORAGE_KEY) || '0');
      } catch {
        lastSeen = 0;
      }

      const elapsed = Date.now() - lastSeen;
      if (forced || !lastSeen || elapsed >= ONE_HOUR_MS) {
        triggerSplash();
        hourlyTimer = window.setTimeout(() => {
          scheduleNextCheck();
        }, ONE_HOUR_MS);
      } else {
        const remaining = Math.max(1000, ONE_HOUR_MS - elapsed);
        hourlyTimer = window.setTimeout(() => {
          scheduleNextCheck();
        }, remaining);
      }
    };

    scheduleNextCheck();

    return () => {
      if (hideTimer !== null) window.clearTimeout(hideTimer);
      if (fadeTimer !== null) window.clearTimeout(fadeTimer);
      if (hourlyTimer !== null) window.clearTimeout(hourlyTimer);
    };
  }, []);

  if (!visible) return null;

  const letters = ['M', 'G', '\u00A0', 'M', 'O', 'T', 'O', 'S'];

  return (
    <div
      role="presentation"
      data-testid="mg-motos-hourly-splash"
      onClick={() => setVisible(false)}
      className={`fixed inset-0 z-[100] flex items-center justify-center bg-zinc-950/90 backdrop-blur-md transition-opacity duration-300 cursor-pointer ${
        fadingOut ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <style>{`
        @keyframes mg1cWheelie {
          0%   { transform: translate3d(-100px, 0, 0) scale(0.94) rotate(0deg); opacity: 0; }
          26%  { transform: translate3d(0, 0, 0) scale(1) rotate(0deg); opacity: 1; }
          52%  { transform: translate3d(0, -5px, 0) scale(1.02) rotate(-12deg); opacity: 1; }
          76%  { transform: translate3d(0, 1.5px, 0) scale(1) rotate(1.5deg); opacity: 1; }
          100% { transform: translate3d(0, 0, 0) scale(1) rotate(0deg); opacity: 1; }
        }
        @keyframes mg1cSpin {
          0%   { transform: rotate(0deg); }
          100% { transform: rotate(720deg); }
        }
        @keyframes mg1cBandFade {
          0%   { opacity: 0.75; }
          65%  { opacity: 0.65; }
          100% { opacity: 0; }
        }
        @keyframes mg1cBottomCut {
          0%, 62% { opacity: 1; stroke-dashoffset: 0; }
          100%    { opacity: 0; stroke-dashoffset: 92; }
        }
        @keyframes mg1cPuff {
          0%   { transform: translate3d(0, 0, 0) scale(0.4); opacity: 0; }
          25%  { opacity: 0.85; }
          100% { transform: translate3d(-55px, -10px, 0) scale(1.8); opacity: 0; }
        }
        @keyframes mg1cLetterPop {
          0%   { transform: translate3d(0, 16px, 0) scale(0.88); opacity: 0; }
          70%  { transform: translate3d(0, -2px, 0) scale(1.03); opacity: 1; }
          100% { transform: translate3d(0, 0, 0) scale(1); opacity: 1; }
        }
        @keyframes mg1cShine {
          0%   { transform: translate3d(-180px, 0, 0) skewX(-24deg); opacity: 0; }
          35%  { opacity: 0.85; }
          100% { transform: translate3d(460px, 0, 0) skewX(-24deg); opacity: 0; }
        }
        .mg1c-bike { transform-origin: 92px 132px; animation: mg1cWheelie 1.6s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
        .mg1c-spin-r { transform-origin: 92px 132px; animation: mg1cSpin 1.25s cubic-bezier(0.2, 0.8, 0.2, 1) forwards, mg1cBandFade 1.55s ease-out forwards; }
        .mg1c-spin-f { transform-origin: 308px 132px; animation: mg1cSpin 1.25s cubic-bezier(0.2, 0.8, 0.2, 1) forwards, mg1cBandFade 1.55s ease-out forwards; }
        .mg1c-bottom { stroke-dasharray: 92; animation: mg1cBottomCut 1.55s ease-out forwards; }
        .mg1c-puff { animation: mg1cPuff 0.75s 0.22s ease-out forwards; opacity: 0; }
        .mg1c-letter { opacity: 0; animation: mg1cLetterPop 0.42s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
        .mg1c-shine { animation: mg1cShine 0.95s 1.15s ease-in-out forwards; opacity: 0; }
        @media (prefers-reduced-motion: reduce) {
          .mg1c-bike, .mg1c-spin-r, .mg1c-spin-f, .mg1c-bottom, .mg1c-puff, .mg1c-letter, .mg1c-shine {
            animation: none !important;
            opacity: 1 !important;
          }
          .mg1c-bottom, .mg1c-spin-r, .mg1c-spin-f, .mg1c-puff, .mg1c-shine {
            opacity: 0 !important;
          }
        }
      `}</style>

      <div className="relative mx-4 w-full max-w-[360px] rounded-3xl bg-white px-6 py-5 shadow-2xl overflow-hidden border border-zinc-200/80">
        <svg
          viewBox="0 0 400 224"
          className="w-full h-auto overflow-visible"
          role="img"
          aria-label="MG Motos"
        >
          <defs>
            <linearGradient id="mg1cShineGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
              <stop offset="50%" stopColor="#ffffff" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
          </defs>

          <circle cx="52" cy="134" r="6" fill="#E4E4E7" className="mg1c-puff" />

          <g className="mg1c-bike">
            {/* Roda Traseira 360° limpa + corte inferior */}
            <g>
              <path d="M 52 146 A 40 40 0 1 1 132 146" fill="none" stroke="#C81E1E" strokeWidth="13" strokeLinecap="butt" />
              <path d="M 132 146 A 40 40 0 0 1 52 146" fill="none" stroke="#C81E1E" strokeWidth="13" strokeLinecap="butt" className="mg1c-bottom" />
              <circle cx="92" cy="132" r="40" fill="none" stroke="#FCA5A5" strokeWidth="4" strokeDasharray="14 238" strokeLinecap="round" className="mg1c-spin-r" />
            </g>

            {/* Roda Dianteira 360° limpa + corte inferior */}
            <g>
              <path d="M 268 146 A 40 40 0 1 1 348 146" fill="none" stroke="#C81E1E" strokeWidth="13" strokeLinecap="butt" />
              <path d="M 348 146 A 40 40 0 0 1 268 146" fill="none" stroke="#C81E1E" strokeWidth="13" strokeLinecap="butt" className="mg1c-bottom" />
              <circle cx="308" cy="132" r="40" fill="none" stroke="#FCA5A5" strokeWidth="4" strokeDasharray="14 238" strokeLinecap="round" className="mg1c-spin-f" />
            </g>

            {/* Escapamento & Balança */}
            <polygon points="74,140 164,108 168,128 84,148" fill="#18181B" />
            <line x1="176" y1="90" x2="258" y2="48" stroke="#18181B" strokeWidth="7" strokeLinecap="round" />

            {/* Motor Central */}
            <circle cx="196" cy="124" r="22" fill="none" stroke="#18181B" strokeWidth="5.5" strokeDasharray="95 28" />
            <circle cx="196" cy="124" r="12" fill="none" stroke="#18181B" strokeWidth="4" />
            <circle cx="196" cy="124" r="4" fill="#18181B" />

            {/* Carenagem Vermelha, Tanque, Rabeta e Frente */}
            <path d="M 60 38 L 138 34 L 160 54 L 134 58 L 96 48 Z" fill="#C81E1E" />
            <path d="M 152 54 Q 186 24 236 44 L 210 66 Q 178 60 152 54 Z" fill="#C81E1E" />
            <path d="M 248 20 Q 288 38 318 66 L 304 82 L 266 64 L 284 48 Z" fill="#C81E1E" />
            <path d="M 206 78 L 266 66 L 282 80 L 246 144 L 188 144 L 222 126 L 204 96 Z" fill="#C81E1E" />
            <path d="M 256 96 Q 278 78 302 82 L 288 92 Q 272 92 262 104 Z" fill="#C81E1E" />
          </g>

          {/* Letras MG MOTOS */}
          <g>
            {letters.map((ch, i) => (
              <text
                key={`${ch}-${i}`}
                x={44 + i * 44}
                y="206"
                fontFamily="Impact, 'Arial Narrow', 'Franklin Gothic Condensed', sans-serif"
                fontSize="60"
                fontWeight="900"
                fill="#18181B"
                className="mg1c-letter"
                style={{ animationDelay: `${(0.82 + i * 0.055).toFixed(3)}s` }}
              >
                {ch}
              </text>
            ))}
          </g>

          <rect x="0" y="0" width="44" height="230" fill="url(#mg1cShineGrad)" className="mg1c-shine" />
        </svg>
      </div>
    </div>
  );
};
