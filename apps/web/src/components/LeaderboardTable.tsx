'use client';

import Link from 'next/link';
import { Trophy, ArrowRight } from 'lucide-react';
import type { LeaderboardEntry } from '@krikbuzz/shared';
import { cn } from '@/lib/utils';

export function LeaderboardTable({
  entries,
  compact = false,
}: {
  entries: LeaderboardEntry[];
  compact?: boolean;
}) {
  const rows = compact ? entries.slice(0, 5) : entries;

  return (
    <div className="glass-panel rounded-2xl p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-stadium-gold" />
          <h2 className="font-display text-xl font-bold tracking-wide text-white">
            {compact ? 'Top Predictors' : 'Prediction Leaderboard'}
          </h2>
        </div>
        {compact && (
          <Link
            href="/leaderboard"
            className="inline-flex items-center gap-1 text-xs font-medium text-emerald-300 hover:underline"
          >
            View all <ArrowRight className="h-3 w-3" />
          </Link>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/10 py-8 text-center text-sm text-slate-400">
          No predictions scored yet. Make the first prediction!
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-2 pr-3">Rank</th>
                <th className="py-2 pr-3">Fan</th>
                <th className="py-2 px-2 text-right">Pts</th>
                <th className="py-2 px-2 text-right">Exact</th>
                {!compact && <th className="py-2 px-2 text-right">Adj.</th>}
                <th className="py-2 pl-2 text-right">Total</th>
                {!compact && <th className="py-2 pl-3 text-right">Accuracy</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 tabular-nums">
              {rows.map((r) => (
                <tr key={r.userId} className="hover:bg-white/[0.03]">
                  <td className="py-2.5 pr-3 font-bold">
                    <span
                      className={cn(
                        'inline-flex h-6 w-6 items-center justify-center rounded-full text-xs',
                        r.rank === 1
                          ? 'bg-stadium-gold/25 text-stadium-gold'
                          : r.rank === 2
                            ? 'bg-slate-300/20 text-slate-200'
                            : r.rank === 3
                              ? 'bg-amber-700/30 text-amber-300'
                              : 'text-slate-400'
                      )}
                    >
                      {r.rank}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 font-medium text-white">{r.name}</td>
                  <td className="py-2.5 px-2 text-right font-bold text-stadium-gold">{r.points}</td>
                  <td className="py-2.5 px-2 text-right text-emerald-300">{r.correct}</td>
                  {!compact && <td className="py-2.5 px-2 text-right text-amber-300">{r.adjacent}</td>}
                  <td className="py-2.5 pl-2 text-right text-slate-300">{r.total}</td>
                  {!compact && (
                    <td className="py-2.5 pl-3 text-right text-slate-200">{r.accuracy}%</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
