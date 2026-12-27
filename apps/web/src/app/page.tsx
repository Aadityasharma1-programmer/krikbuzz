'use client';

import Link from 'next/link';
import { ArrowRight, Radio, ShieldCheck, Sparkles, Target, Zap, MessageSquare } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { useMatchSocket } from '@/hooks/useMatchSocket';
import { useMatchStore } from '@/store/useMatchStore';
import { ballToneClass, cn } from '@/lib/utils';

const FEATURES = [
  {
    icon: Zap,
    title: 'Sub-Second Live Sync',
    desc: 'Monotonic sequence numbers with synchronous missed-ball replay so disconnects never cost a delivery.',
    color: 'text-stadium-gold bg-stadium-gold/10 border-stadium-gold/25',
  },
  {
    icon: Target,
    title: 'Over-Level Predictions',
    desc: 'Predict 0–5, 6–10, or 11+ runs before each over locks. Backend enforces zero duplicates and instant scoring.',
    color: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/25',
  },
  {
    icon: Sparkles,
    title: 'Grounded AI Match Assistant',
    desc: 'Async ball-by-ball commentary and Ask the Match powered by verified database stats — zero hallucinations.',
    color: 'text-cyan-300 bg-cyan-500/10 border-cyan-500/25',
  },
  {
    icon: MessageSquare,
    title: 'Moderated Fan Chat',
    desc: 'Real-time stadium chat scoped to the match with sliding-window rate limits and AI abuse moderation.',
    color: 'text-amber-300 bg-amber-500/10 border-amber-500/25',
  },
];

export default function LandingPage() {
  useMatchSocket('demo');
  const { score, connection, lastSeq } = useMatchStore();

  return (
    <div className="min-h-screen">
      <Navbar showLiveStatus />

      <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-20">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          {/* Left Hero */}
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-emerald-300">
              <Radio className="h-3.5 w-3.5 animate-pulse" />
              Always-Live Real-Time Cricket Centre
            </div>

            <h1 className="mt-5 font-display text-5xl font-extrabold leading-[0.95] tracking-tight text-white sm:text-6xl lg:text-7xl">
              EVERY BALL LIVE.
              <br />
              <span className="bg-gradient-to-r from-stadium-gold via-amber-300 to-emerald-400 bg-clip-text text-transparent">
                EVERY OVER PLAYED.
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Follow the ongoing T20 clash with sub-second WebSocket updates, reconnect replay, live
              over-by-over predictions, moderated fan chat, and grounded AI commentary.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-stadium-gold px-6 py-3 text-sm font-bold text-pitch-950 shadow-lg shadow-amber-950/30 hover:bg-amber-300 transition-colors"
              >
                Watch Live Match
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/showcase"
                className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-6 py-3 text-sm font-semibold text-cyan-200 hover:bg-cyan-500/20 transition-colors"
              >
                Explore 3D Tour
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-6 py-3 text-sm font-semibold text-emerald-200 hover:bg-emerald-500/20 transition-colors"
              >
                Create Free Fan Account
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-6 text-xs text-slate-400">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                Zero missed balls on reconnect
              </span>
              <span className="flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-cyan-400" />
                100% data-grounded AI answers
              </span>
            </div>
          </div>

          {/* Right Live Preview Card */}
          <div className="lg:col-span-5">
            <Link
              href="/dashboard"
              className="scoreboard-frame block rounded-3xl p-6 transition-transform hover:-translate-y-1"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/40 bg-red-500/15 px-2.5 py-0.5 font-bold uppercase text-red-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-red-400 animate-live-ping" />
                  {connection === 'live' ? 'Live Now' : 'Connecting…'}
                </span>
                <span className="text-slate-400 tabular-nums">Seq #{lastSeq}</span>
              </div>

              {score ? (
                <>
                  <div className="mt-5">
                    <p className="text-xs uppercase tracking-widest text-emerald-300">
                      Innings {score.innings} · Match ID: demo
                    </p>
                    <h2 className="mt-1 font-display text-2xl font-bold text-white">
                      {score.team} vs {score.against}
                    </h2>
                  </div>

                  <div className="mt-4 flex items-baseline justify-between border-y border-white/10 py-4">
                    <div className="font-display text-6xl font-extrabold text-stadium-gold tabular-nums">
                      {score.runs}/{score.wickets}
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="text-lg font-bold text-white">{score.overs} ov</div>
                      <div className="text-xs text-slate-400">CRR {score.runRate.toFixed(2)}</div>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {score.recentBalls.slice(-6).map((b, i) => (
                      <span
                        key={`${i}-${b}`}
                        className={cn(
                          'inline-flex h-8 min-w-8 items-center justify-center rounded-full border px-2 text-xs font-bold tabular-nums',
                          ballToneClass(b)
                        )}
                      >
                        {b}
                      </span>
                    ))}
                  </div>

                  <div className="mt-5 flex items-center justify-between text-xs font-semibold text-emerald-300">
                    <span>Open full match centre</span>
                    <ArrowRight className="h-4 w-4" />
                  </div>
                </>
              ) : (
                <div className="py-16 text-center text-sm text-slate-400">
                  Loading live scoreboard…
                </div>
              )}
            </Link>
          </div>
        </div>

        {/* Features */}
        <section className="mt-20 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="glass-panel rounded-2xl p-5">
                <div className={cn('inline-flex h-10 w-10 items-center justify-center rounded-xl border', f.color)}>
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-display text-xl font-bold text-white">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{f.desc}</p>
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
}
