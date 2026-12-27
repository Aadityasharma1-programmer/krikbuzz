'use client';

import type { BallEvent } from '@krikbuzz/shared';
import { Sparkles, Radio } from 'lucide-react';
import { ballToneClass, cn } from '@/lib/utils';

function formatBallBadge(b: BallEvent): string {
  if (b.wicket) return 'W';
  if (b.extraType === 'wide') return b.runs > 1 ? `${b.runs}wd` : 'wd';
  if (b.extraType === 'noball') return b.batterRuns > 0 ? `${b.runs}nb` : 'nb';
  if (b.extraType === 'legbye') return `${b.extras}lb`;
  if (b.extraType === 'bye') return `${b.extras}b`;
  return String(b.batterRuns);
}

export function CommentaryFeed({ balls }: { balls: BallEvent[] }) {
  return (
    <div className="glass-panel rounded-2xl p-5">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Radio className="h-4 w-4 text-emerald-400" />
          <h2 className="font-display text-xl font-bold tracking-wide text-white">
            Ball-by-Ball Commentary
          </h2>
        </div>
        <span className="text-xs text-slate-400 tabular-nums">{balls.length} deliveries</span>
      </div>

      {balls.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/10 py-10 text-center text-sm text-slate-400">
          Waiting for the next delivery…
        </div>
      ) : (
        <ul className="max-h-[480px] space-y-2.5 overflow-y-auto pr-1">
          {balls.map((ball) => {
            const badge = formatBallBadge(ball);
            return (
              <li
                key={ball.seq}
                className={cn(
                  'rounded-xl border px-3.5 py-3 transition-colors',
                  ball.wicket
                    ? 'border-red-500/35 bg-red-500/8'
                    : ball.batterRuns === 6
                      ? 'border-emerald-500/30 bg-emerald-500/8'
                      : ball.batterRuns === 4
                        ? 'border-amber-400/30 bg-amber-400/6'
                        : 'border-white/6 bg-black/20 hover:border-white/15'
                )}
              >
                <div className="flex items-start gap-3">
                  <div className="flex shrink-0 flex-col items-center gap-1 pt-0.5">
                    <span
                      className={cn(
                        'inline-flex h-8 min-w-8 items-center justify-center rounded-full border px-2 text-xs font-bold tabular-nums',
                        ballToneClass(badge)
                      )}
                    >
                      {badge}
                    </span>
                    <span className="text-[11px] font-medium text-slate-400 tabular-nums">
                      {ball.over - 1}.{ball.ball}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-300">
                        {ball.bowler} to {ball.batter}
                        <span className="ml-2 text-slate-500 tabular-nums">#{ball.seq}</span>
                      </p>
                      {ball.commentaryStatus === 'ai' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-cyan-300">
                          <Sparkles className="h-2.5 w-2.5" /> AI
                        </span>
                      ) : ball.commentaryStatus === 'fallback' ? (
                        <span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] font-medium uppercase text-slate-400">
                          Live
                        </span>
                      ) : (
                        <span className="rounded-full bg-amber-400/10 px-2 py-0.5 text-[10px] font-medium uppercase text-amber-300 animate-pulse">
                          Writing…
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm leading-relaxed text-slate-100">
                      {ball.commentary || `${ball.bowler} delivers to ${ball.batter} (${ball.runs} run${ball.runs === 1 ? '' : 's'}).`}
                    </p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
