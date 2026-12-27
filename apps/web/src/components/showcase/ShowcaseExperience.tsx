'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  Cpu,
  Gauge,
  MessageSquare,
  Radio,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { LiteStadiumFallback } from '@/components/showcase/LiteStadiumFallback';
import { useMatchSocket } from '@/hooks/useMatchSocket';
import { useMatchStore } from '@/store/useMatchStore';
import { cn } from '@/lib/utils';

const StadiumScene3D = dynamic(() => import('@/components/showcase/StadiumScene3D'), {
  ssr: false,
  loading: () => <LiteStadiumFallback progress={0} />,
});

const SCENES = [
  { id: 'intro', label: 'Intro', num: '01' },
  { id: 'features', label: 'Features', num: '02' },
  { id: 'architecture', label: 'Stack & AI', num: '03' },
  { id: 'enter', label: 'Enter Arena', num: '04' },
] as const;

const FEATURE_MODULES = [
  {
    icon: Zap,
    title: 'Sub-Second WebSocket Sync',
    subtitle: 'WS /ws?matchId=demo&since=:seq',
    desc: 'Monotonic sequence tracking with synchronous replay + subscribe guarantees zero missed deliveries on reconnect.',
    accent: 'text-stadium-gold border-stadium-gold/30 bg-stadium-gold/10',
  },
  {
    icon: Target,
    title: 'Over-Wise Predictions',
    subtitle: '0–5 · 6–10 · 11+ runs',
    desc: 'Atomic backend locking before ball 1, unique constraints for zero duplicates, and instant 10 / 3 / 0 leaderboard scoring.',
    accent: 'text-emerald-300 border-emerald-500/30 bg-emerald-500/10',
  },
  {
    icon: Sparkles,
    title: 'Grounded OpenRouter AI',
    subtitle: 'Commentary + Ask the Match',
    desc: 'Async ball-by-ball commentary that never blocks scores, plus conversational Q&A strictly grounded in verified match JSON.',
    accent: 'text-cyan-300 border-cyan-500/30 bg-cyan-500/10',
  },
  {
    icon: MessageSquare,
    title: 'Moderated Fan Chat',
    subtitle: '5 msg / 10s · HTTP 422',
    desc: 'Real-time stadium chat with sliding-window rate limiting and AI abuse moderation before any message broadcasts.',
    accent: 'text-amber-300 border-amber-500/30 bg-amber-500/10',
  },
];

const STACK_GROUPS = [
  {
    heading: 'Frontend Experience',
    items: ['Next.js 15', 'React 19', 'TypeScript', 'Tailwind CSS v4', 'Zustand', 'TanStack Query', 'Recharts', 'Three.js'],
  },
  {
    heading: 'Real-Time Backend',
    items: ['Node.js 24', 'Express 5', 'Native WebSocket (/ws)', 'Redis Pub/Sub', 'Zod', 'JWT + bcrypt', 'Helmet'],
  },
  {
    heading: 'Data & AI Layer',
    items: ['PostgreSQL (Prisma ORM)', 'SQLite Zero-Config Dev', 'OpenRouter LLM', 'Gemini Fallback', 'Async Commentary Queue'],
  },
];

const METRICS = [
  { value: '8 ms', label: 'Worst WS Latency (50 clients)' },
  { value: '50/50', label: 'Concurrent Test Clients' },
  { value: '0', label: 'Gaps or Duplicates on Replay' },
  { value: '100%', label: 'Data-Grounded Match Stats' },
];

function shouldDefaultToLiteMode(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return true;
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  if (nav.connection?.saveData) return true;
  if (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 2) return true;
  if (typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency <= 2) return true;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!gl) return true;
  } catch {
    return true;
  }
  return false;
}

export function ShowcaseExperience() {
  useMatchSocket('demo');
  const { score, lastSeq, connection } = useMatchStore();

  const [mounted, setMounted] = useState(false);
  const [liteMode, setLiteMode] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [activeScene, setActiveScene] = useState(0);
  const [progress, setProgress] = useState(0);
  const progressRef = useRef(0);

  const handleContextError = useCallback(() => {
    setLiteMode(true);
  }, []);

  useEffect(() => {
    setMounted(true);
    setLiteMode(shouldDefaultToLiteMode());
    const updateMobile = () => setIsMobile(window.innerWidth < 768);
    updateMobile();
    window.addEventListener('resize', updateMobile);
    return () => window.removeEventListener('resize', updateMobile);
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      const scrollable = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const p = Math.max(0, Math.min(1, window.scrollY / scrollable));
      progressRef.current = p;
      setProgress(p);
      setActiveScene(Math.min(SCENES.length - 1, Math.floor(p * SCENES.length + 0.25)));
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToScene = (id: string) => {
    const el = document.getElementById(id);
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="relative min-h-screen bg-[#050c09] text-white">
      <Navbar showLiveStatus />

      {/* Fixed Full-Viewport 3D World / Lite Fallback */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        {mounted && !liteMode ? (
          <StadiumScene3D
            progressRef={progressRef}
            isMobile={isMobile}
            onContextError={handleContextError}
          />
        ) : (
          <LiteStadiumFallback progress={progress} />
        )}
        {/* Readability vignette so HUD text always pops cleanly */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/20 to-black/65" />
      </div>

      {/* Mode toggle (3D / Lite) for slow devices */}
      <div className="fixed bottom-4 left-4 z-30 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setLiteMode((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-pitch-950/85 px-3 py-1.5 text-xs font-semibold text-emerald-200 backdrop-blur-md hover:border-stadium-gold/50 hover:text-stadium-gold transition-colors cursor-pointer"
          title="Toggle between 3D WebGL and lightweight 2D mode"
        >
          {liteMode ? <Gauge className="h-3.5 w-3.5" /> : <Cpu className="h-3.5 w-3.5" />}
          <span>{liteMode ? 'Lite Mode · Enable 3D' : '3D On · Switch Lite'}</span>
        </button>
      </div>

      {/* Vertical Scene Progress Dots */}
      <aside
        aria-label="Scene navigation"
        className="fixed right-3 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-3 sm:right-6 sm:flex"
      >
        {SCENES.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            onClick={() => scrollToScene(s.id)}
            className="group flex items-center justify-end gap-2 cursor-pointer"
            aria-label={`Jump to ${s.label}`}
          >
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider transition-all',
                activeScene === idx
                  ? 'bg-stadium-gold/20 text-stadium-gold opacity-100'
                  : 'text-slate-400 opacity-0 group-hover:opacity-100'
              )}
            >
              {s.num} {s.label}
            </span>
            <span
              className={cn(
                'h-2.5 w-2.5 rounded-full border transition-all',
                activeScene === idx
                  ? 'scale-125 border-stadium-gold bg-stadium-gold shadow-sm shadow-amber-400/60'
                  : 'border-white/30 bg-white/10 group-hover:border-emerald-300'
              )}
            />
          </button>
        ))}
      </aside>

      {/* Bottom Scroll Progress Line */}
      <div className="fixed inset-x-0 bottom-0 z-30 h-0.5 bg-white/10">
        <div
          className="h-full bg-gradient-to-r from-emerald-400 via-stadium-gold to-cyan-400 transition-[width] duration-75"
          style={{ width: `${Math.round(progress * 100)}%` }}
        />
      </div>

      {/* Scrollable 4-Scene Content Layer */}
      <main className="relative z-10">
        {/* ================= SCENE 1: INTRO ================= */}
        <section
          id="intro"
          className="flex min-h-[100svh] flex-col items-center justify-center px-4 py-20 text-center sm:px-6"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/40 bg-pitch-950/75 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-emerald-300 backdrop-blur-md">
            <Radio className="h-3.5 w-3.5 animate-pulse" />
            Scene 01 · The Live Stadium
          </div>

          <h1 className="mt-5 font-display text-5xl font-extrabold leading-[0.92] tracking-tight text-white drop-shadow-2xl sm:text-7xl lg:text-8xl">
            KRIKBUZZ <span className="text-stadium-gold">LIVE</span>
          </h1>
          <p className="mt-4 max-w-xl text-base text-slate-200 drop-shadow sm:text-lg">
            A real-time cricket match centre engineered for sub-second WebSocket sync, over-wise
            predictions, moderated fan chat, and grounded AI intelligence.
          </p>

          {/* Live Score Ticker inside 3D World */}
          <div className="mt-7 inline-flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-stadium-gold/35 bg-pitch-950/80 px-5 py-3 backdrop-blur-md">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-red-300">
              <span className="h-2 w-2 rounded-full bg-red-400 animate-live-ping" />
              {connection === 'live' ? 'Live Now' : connection}
            </span>
            {score ? (
              <span className="font-display text-2xl font-bold text-stadium-gold tabular-nums">
                {score.team} {score.runs}/{score.wickets} ({score.overs} ov)
              </span>
            ) : (
              <span className="text-xs text-slate-300">Connecting to demo match…</span>
            )}
            <span className="text-xs text-slate-400 tabular-nums">Seq #{lastSeq}</span>
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl bg-stadium-gold px-6 py-3 text-sm font-bold text-pitch-950 hover:bg-amber-300 transition-colors"
            >
              Open Live Match <ArrowRight className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={() => scrollToScene('features')}
              className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-black/40 px-5 py-3 text-sm font-semibold text-white backdrop-blur-md hover:border-emerald-400/60 transition-colors cursor-pointer"
            >
              Explore 3D Tour <ArrowDown className="h-4 w-4" />
            </button>
          </div>
        </section>

        {/* ================= SCENE 2: FEATURES / MODULES ================= */}
        <section
          id="features"
          className="flex min-h-[100svh] items-center px-4 py-20 sm:px-6"
        >
          <div className="mx-auto w-full max-w-6xl">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-stadium-gold/40 bg-pitch-950/75 px-3.5 py-1 text-xs font-bold uppercase tracking-widest text-stadium-gold backdrop-blur-md">
                Scene 02 · Match Centre Modules
              </span>
              <h2 className="mt-3 font-display text-4xl font-extrabold text-white drop-shadow sm:text-6xl">
                Built Like a Live Broadcast
              </h2>
              <p className="mt-2 text-sm text-slate-200 sm:text-base">
                Four tightly coupled real-time systems keeping every fan synchronized without a
                single page refresh.
              </p>
            </div>

            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {FEATURE_MODULES.map((mod) => {
                const Icon = mod.icon;
                return (
                  <div
                    key={mod.title}
                    className="rounded-2xl border border-white/12 bg-pitch-950/78 p-5 backdrop-blur-lg transition-transform hover:-translate-y-0.5 hover:border-emerald-400/40"
                  >
                    <div className="flex items-start gap-3.5">
                      <span
                        className={cn(
                          'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border',
                          mod.accent
                        )}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <div>
                        <h3 className="font-display text-2xl font-bold text-white">{mod.title}</h3>
                        <p className="text-[11px] font-mono text-emerald-300/90">{mod.subtitle}</p>
                        <p className="mt-2 text-sm leading-relaxed text-slate-300">{mod.desc}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ================= SCENE 3: TECH STACK & AI CORE ================= */}
        <section
          id="architecture"
          className="flex min-h-[100svh] items-center px-4 py-20 sm:px-6"
        >
          <div className="mx-auto w-full max-w-6xl">
            <div className="ml-auto max-w-2xl text-left sm:text-right">
              <span className="inline-flex items-center gap-2 rounded-full border border-cyan-400/40 bg-pitch-950/75 px-3.5 py-1 text-xs font-bold uppercase tracking-widest text-cyan-200 backdrop-blur-md">
                Scene 03 · Architecture & AI Core
              </span>
              <h2 className="mt-3 font-display text-4xl font-extrabold text-white drop-shadow sm:text-6xl">
                Engineered to Scale
              </h2>
              <p className="mt-2 text-sm text-slate-200 sm:text-base">
                Event-driven delivery pipeline with Redis Pub/Sub readiness, strict RBAC, and
                non-blocking LLM workers.
              </p>
            </div>

            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {STACK_GROUPS.map((g) => (
                <div
                  key={g.heading}
                  className="rounded-2xl border border-cyan-400/20 bg-pitch-950/80 p-5 backdrop-blur-lg"
                >
                  <h3 className="font-display text-xl font-bold text-stadium-gold">{g.heading}</h3>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {g.items.map((item) => (
                      <span
                        key={item}
                        className="rounded-full border border-white/12 bg-white/6 px-2.5 py-1 text-xs font-medium text-slate-100"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {METRICS.map((m) => (
                <div
                  key={m.label}
                  className="rounded-2xl border border-emerald-500/25 bg-pitch-950/82 p-4 text-center backdrop-blur-lg"
                >
                  <div className="font-display text-3xl font-extrabold text-emerald-300 tabular-nums sm:text-4xl">
                    {m.value}
                  </div>
                  <div className="mt-1 text-xs text-slate-300">{m.label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ================= SCENE 4: ENTER ARENA / LINKS ================= */}
        <section
          id="enter"
          className="flex min-h-[100svh] flex-col items-center justify-center px-4 py-20 text-center sm:px-6"
        >
          <div className="mx-auto max-w-2xl rounded-3xl border border-stadium-gold/35 bg-pitch-950/82 p-7 backdrop-blur-xl sm:p-10">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-1 text-xs font-bold uppercase tracking-widest text-emerald-300">
              Scene 04 · Step Onto the Pitch
            </span>
            <h2 className="mt-4 font-display text-4xl font-extrabold text-white sm:text-6xl">
              Ready for the Next Over?
            </h2>
            <p className="mt-3 text-sm text-slate-300 sm:text-base">
              Jump directly into the live match centre, climb the prediction leaderboard, chat with
              fans, or manage the simulator from the RBAC-protected admin console.
            </p>

            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              <Link
                href="/dashboard"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-stadium-gold px-5 py-3 text-sm font-bold text-pitch-950 hover:bg-amber-300 transition-colors"
              >
                <Radio className="h-4 w-4" /> Launch Live Dashboard
              </Link>
              <Link
                href="/leaderboard"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-5 py-3 text-sm font-semibold text-emerald-100 hover:bg-emerald-500/25 transition-colors"
              >
                <Trophy className="h-4 w-4" /> View Leaderboard
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/6 px-5 py-3 text-sm font-semibold text-white hover:bg-white/12 transition-colors"
              >
                <Sparkles className="h-4 w-4" /> Create Fan Account
              </Link>
              <Link
                href="/admin"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/6 px-5 py-3 text-sm font-semibold text-white hover:bg-white/12 transition-colors"
              >
                <ShieldCheck className="h-4 w-4" /> Admin Console
              </Link>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-white/10 pt-5 text-xs text-slate-400">
              <span>API: <code className="text-emerald-300">/api/matches/demo</code></span>
              <span>WS: <code className="text-cyan-300">/ws?matchId=demo</code></span>
              <span>Health: <code className="text-stadium-gold">/api/health</code></span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
