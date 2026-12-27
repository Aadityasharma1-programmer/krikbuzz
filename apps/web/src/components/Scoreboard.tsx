'use client';

import type { ScoreSnapshot } from '@krikbuzz/shared';
import { Flame, Target, TrendingUp, Users } from 'lucide-react';
import { ballToneClass, cn } from '@/lib/utils';

export function Scoreboard({
  score,
  lastBallFlash,
}: {
  score: ScoreSnapshot;
  lastBallFlash: 'none' | 'four' | 'six' | 'wicket';
}) {
  const flashBadge =
    lastBallFlash === 'wicket'
      ? { label: 'WICKET!', cls: 'bg-red-500/20 text-red-300 border-red-500/50' }
      : lastBallFlash === 'six'
        ? { label: 'SIX!', cls: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50' }
        : lastBallFlash === 'four'
          ? { label: 'FOUR!', cls: 'bg-amber-400/20 text-amber-200 border-amber-400/50' }
          : null;

  return (
    <section
      aria-live="polite"
      className={cn(
        'scoreboard-frame relative overflow-hidden rounded-2xl p-5 sm:p-7 transition-all duration-300',
        lastBallFlash === 'wicket' && 'ring-2 ring-red-500/60',
        lastBallFlash === 'six' && 'ring-2 ring-emerald-400/60',
        lastBallFlash === 'four' && 'ring-2 ring-amber-400/50'
      )}
    >
      {/* Top glow line */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-stadium-gold/60 to-transparent" />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-widest text-emerald-300">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/15 border border-red-500/35 px-2.5 py-0.5 text-red-300">
              <span className="h-1.5 w-1.5 rounded-full bg-red-400 animate-live-ping" />
              {score.matchStatus === 'live' ? 'LIVE T20' : score.matchStatus.toUpperCase()}
            </span>
            <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-slate-300">
              Innings {score.innings}
            </span>
            {flashBadge && (
              <span className={cn('rounded-full border px-2.5 py-0.5 font-bold', flashBadge.cls)}>
                {flashBadge.label}
              </span>
            )}
          </div>

          <h1 className="mt-3 font-display text-2xl font-bold tracking-wide text-white sm:text-3xl">
            {score.team}{' '}
            <span className="text-base font-sans font-normal text-slate-400">vs {score.against}</span>
          </h1>
          {score.resultText && (
            <p className="mt-1 text-sm font-semibold text-stadium-gold">{score.resultText}</p>
          )}
        </div>

        {/* Big Score */}
        <div className="text-left sm:text-right">
          <div
            key={`${score.runs}-${score.wickets}-${score.overs}`}
            className="animate-score-pulse font-display text-6xl font-extrabold leading-none tracking-tight text-stadium-gold tabular-nums sm:text-7xl"
          >
            {score.runs}/{score.wickets}
          </div>
          <div className="mt-1 flex items-center gap-3 text-sm text-slate-300 sm:justify-end tabular-nums">
            <span className="font-semibold text-white">{score.overs} ov</span>
            <span className="text-slate-500">·</span>
            <span>CRR {score.runRate.toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* Match telemetry pills */}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-white/8 bg-black/25 px-3.5 py-2.5">
          <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-slate-400">
            <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
            Run Rate
          </div>
          <div className="mt-1 text-lg font-bold text-white tabular-nums">{score.runRate.toFixed(2)}</div>
        </div>
        <div className="rounded-xl border border-white/8 bg-black/25 px-3.5 py-2.5">
          <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-slate-400">
            <Users className="h-3.5 w-3.5 text-cyan-400" />
            Partnership
          </div>
          <div className="mt-1 text-lg font-bold text-white tabular-nums">
            {score.partnership.runs} <span className="text-xs font-normal text-slate-400">({score.partnership.balls})</span>
          </div>
        </div>
        <div className="rounded-xl border border-white/8 bg-black/25 px-3.5 py-2.5">
          <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-slate-400">
            <Target className="h-3.5 w-3.5 text-stadium-gold" />
            {score.target !== null ? 'Target / RRR' : 'Next Over Open'}
          </div>
          <div className="mt-1 text-lg font-bold text-white tabular-nums">
            {score.target !== null
              ? `${score.target} / ${score.requiredRate?.toFixed(2) ?? '–'}`
              : `Over ${score.nextOver.over}`}
          </div>
        </div>
        <div className="rounded-xl border border-white/8 bg-black/25 px-3.5 py-2.5">
          <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-slate-400">
            <Flame className="h-3.5 w-3.5 text-amber-400" />
            Bowler
          </div>
          <div className="mt-1 truncate text-sm font-bold text-white tabular-nums">
            {score.bowler.name}{' '}
            <span className="text-emerald-300">
              {score.bowler.wickets}/{score.bowler.runs}
            </span>{' '}
            <span className="text-xs font-normal text-slate-400">({score.bowler.overs})</span>
          </div>
        </div>
      </div>

      {/* Active batters strip */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {score.batters.map((b, i) => (
          <div
            key={b.name}
            className={cn(
              'flex items-center justify-between rounded-xl border px-4 py-2.5',
              i === 0
                ? 'border-emerald-500/35 bg-emerald-500/8'
                : 'border-white/8 bg-black/20'
            )}
          >
            <div>
              <div className="flex items-center gap-1.5 text-sm font-semibold text-white">
                {b.name}
                {i === 0 && <span className="text-stadium-gold font-bold">*</span>}
              </div>
              <div className="text-xs text-slate-400 tabular-nums">
                {b.fours}×4 · {b.sixes}×6 · SR {b.strikeRate.toFixed(1)}
              </div>
            </div>
            <div className="text-right tabular-nums">
              <span className="font-display text-2xl font-bold text-white">{b.runs}</span>
              <span className="ml-1 text-xs text-slate-400">({b.balls})</span>
            </div>
          </div>
        ))}
      </div>

      {/* Recent balls strip */}
      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/10 pt-4">
        <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-slate-400">Recent</span>
        {score.recentBalls.length === 0 ? (
          <span className="text-xs text-slate-500">Waiting for first delivery…</span>
        ) : (
          score.recentBalls.slice(-12).map((badge, idx) => (
            <span
              key={`${idx}-${badge}`}
              className={cn(
                'inline-flex h-8 min-w-8 items-center justify-center rounded-full border px-2 text-xs font-bold tabular-nums',
                ballToneClass(badge)
              )}
            >
              {badge}
            </span>
          ))
        )}
      </div>
    </section>
  );
}
