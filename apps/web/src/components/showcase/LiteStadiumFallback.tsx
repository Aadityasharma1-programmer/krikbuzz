'use client';

export function LiteStadiumFallback({ progress }: { progress: number }) {
  const shiftY = (progress - 0.5) * -40;
  const ringScale = 0.85 + progress * 0.3;

  return (
    <div
      className="relative h-full w-full overflow-hidden bg-gradient-to-b from-[#040a08] via-[#071711] to-[#040907]"
      aria-hidden="true"
    >
      {/* Floodlight glow beams */}
      <div
        className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-amber-300/10 blur-3xl transition-transform duration-300"
        style={{ transform: `translate3d(${progress * 30}px, ${shiftY * 0.6}px, 0)` }}
      />
      <div
        className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-emerald-400/12 blur-3xl transition-transform duration-300"
        style={{ transform: `translate3d(${-progress * 30}px, ${shiftY * 0.6}px, 0)` }}
      />

      {/* Lightweight SVG Cricket Stadium + Orbital Rings */}
      <svg
        viewBox="0 0 1200 800"
        className="h-full w-full opacity-65 transition-transform duration-300"
        style={{ transform: `translate3d(0, ${shiftY}px, 0) scale(${ringScale})` }}
      >
        <defs>
          <radialGradient id="turfGrad" cx="50%" cy="62%" r="48%">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.24" />
            <stop offset="60%" stopColor="#0b4630" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#040a08" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Outfield ellipse */}
        <ellipse cx="600" cy="520" rx="520" ry="230" fill="url(#turfGrad)" stroke="#f5c542" strokeOpacity="0.28" strokeWidth="2" />
        <ellipse cx="600" cy="520" rx="290" ry="125" fill="none" stroke="#d1fae5" strokeOpacity="0.16" strokeWidth="1.5" strokeDasharray="8 8" />

        {/* Pitch strip */}
        <rect x="572" y="450" width="56" height="140" rx="4" fill="#c4ab7e" fillOpacity="0.26" stroke="#ffffff" strokeOpacity="0.3" strokeWidth="1" />

        {/* Shot trajectory arcs */}
        <path d="M600 500 Q 430 220 220 440" fill="none" stroke="#f5c542" strokeOpacity="0.45" strokeWidth="2" />
        <path d="M600 500 Q 770 190 980 430" fill="none" stroke="#10b981" strokeOpacity="0.45" strokeWidth="2" />
        <path d="M600 500 Q 640 160 760 350" fill="none" stroke="#22d3ee" strokeOpacity="0.38" strokeWidth="1.8" />

        {/* Abstract tech/AI orbital ring */}
        <ellipse cx="600" cy="240" rx="180" ry="52" fill="none" stroke="#22d3ee" strokeOpacity="0.32" strokeWidth="1.5" transform="rotate(-10 600 240)" />
        <ellipse cx="600" cy="240" rx="140" ry="40" fill="none" stroke="#f5c542" strokeOpacity="0.3" strokeWidth="1.5" transform="rotate(14 600 240)" />

        {/* Hero crimson cricket ball dot */}
        <circle cx="600" cy="240" r="18" fill="#c81e30" stroke="#f3d28f" strokeWidth="2" />
      </svg>
    </div>
  );
}
