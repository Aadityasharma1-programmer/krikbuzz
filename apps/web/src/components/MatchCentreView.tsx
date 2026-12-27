'use client';

import { useState } from 'react';
import { Award, ListOrdered, MessageSquare, Sparkles } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Scoreboard } from '@/components/Scoreboard';
import { CommentaryFeed } from '@/components/CommentaryFeed';
import { PredictionPanel } from '@/components/PredictionPanel';
import { FanChat } from '@/components/FanChat';
import { AskMatchPanel } from '@/components/AskMatchPanel';
import { LeaderboardTable } from '@/components/LeaderboardTable';
import { OverChart } from '@/components/OverChart';
import { useMatchSocket } from '@/hooks/useMatchSocket';
import { useMatchStore } from '@/store/useMatchStore';
import { cn } from '@/lib/utils';

export function MatchCentreView({ matchId = 'demo' }: { matchId?: string }) {
  useMatchSocket(matchId);
  const { score, balls, leaderboard, summaries, lastBallFlash, connection, replayedCount } =
    useMatchStore();
  const [centerTab, setCenterTab] = useState<'commentary' | 'scorecard'>('commentary');

  return (
    <div className="min-h-screen">
      <Navbar showLiveStatus />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {replayedCount > 0 && connection === 'live' && (
          <div className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-200">
            Reconnected — replayed <span className="font-bold">{replayedCount}</span> missed
            deliver{replayedCount === 1 ? 'y' : 'ies'} in sequence order.
          </div>
        )}

        {!score ? (
          <div className="scoreboard-frame rounded-2xl p-12 text-center">
            <p className="font-display text-2xl font-bold text-white">
              Connecting to live match…
            </p>
            <p className="mt-2 text-sm text-slate-400">
              Status: <span className="capitalize text-amber-300">{connection}</span>
            </p>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Primary Left/Main Column */}
            <div className="space-y-6 lg:col-span-8">
              <Scoreboard score={score} lastBallFlash={lastBallFlash} />

              {/* Innings Summary Highlights (Good-to-have G2) */}
              {summaries.length > 0 && (
                <div className="glass-panel rounded-2xl p-5 border-stadium-gold/25">
                  <div className="flex items-center gap-2 text-stadium-gold">
                    <Award className="h-4 w-4" />
                    <h2 className="font-display text-xl font-bold tracking-wide">
                      Innings Summary Highlights
                    </h2>
                  </div>
                  <div className="mt-3 space-y-3">
                    {summaries.map((sum) => (
                      <div key={sum.innings} className="rounded-xl bg-black/25 p-3.5 text-sm">
                        <p className="font-semibold text-white">
                          Innings {sum.innings}: {sum.battingTeam} — {sum.totalRuns}/{sum.wickets} ({sum.overs} ov)
                        </p>
                        <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-slate-300">
                          {sum.highlights.map((h, i) => (
                            <li key={i}>{h}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Runs per over chart */}
              <OverChart overHistory={score.overHistory} />

              {/* Tabs: Commentary vs Scorecard */}
              <div>
                <div className="mb-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCenterTab('commentary')}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-semibold transition-colors cursor-pointer',
                      centerTab === 'commentary'
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                        : 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
                    )}
                  >
                    <MessageSquare className="h-4 w-4" /> Commentary
                  </button>
                  <button
                    type="button"
                    onClick={() => setCenterTab('scorecard')}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-semibold transition-colors cursor-pointer',
                      centerTab === 'scorecard'
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                        : 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
                    )}
                  >
                    <ListOrdered className="h-4 w-4" /> Full Scorecard
                  </button>
                </div>

                {centerTab === 'commentary' ? (
                  <CommentaryFeed balls={balls} />
                ) : (
                  <div className="space-y-4">
                    <div className="glass-panel rounded-2xl p-5">
                      <h3 className="font-display text-xl font-bold text-white mb-3">
                        Batting — {score.team}
                      </h3>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <thead>
                            <tr className="border-b border-white/10 text-[11px] uppercase text-slate-400">
                              <th className="py-2 pr-3">Batter</th>
                              <th className="py-2 px-2">Status</th>
                              <th className="py-2 px-2 text-right">R</th>
                              <th className="py-2 px-2 text-right">B</th>
                              <th className="py-2 px-2 text-right">4s</th>
                              <th className="py-2 px-2 text-right">6s</th>
                              <th className="py-2 pl-2 text-right">SR</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/5 tabular-nums">
                            {score.allBatters.map((b) => (
                              <tr key={b.name}>
                                <td className="py-2 pr-3 font-medium text-white">
                                  {b.name}
                                  {b.onStrike && !b.out && (
                                    <span className="ml-1 text-stadium-gold">*</span>
                                  )}
                                </td>
                                <td className="py-2 px-2 text-xs text-slate-400">
                                  {b.out ? b.dismissal || 'out' : 'not out'}
                                </td>
                                <td className="py-2 px-2 text-right font-bold text-white">{b.runs}</td>
                                <td className="py-2 px-2 text-right text-slate-300">{b.balls}</td>
                                <td className="py-2 px-2 text-right text-slate-300">{b.fours}</td>
                                <td className="py-2 px-2 text-right text-slate-300">{b.sixes}</td>
                                <td className="py-2 pl-2 text-right text-slate-300">
                                  {b.strikeRate.toFixed(1)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="glass-panel rounded-2xl p-5">
                      <h3 className="font-display text-xl font-bold text-white mb-3">
                        Bowling — {score.against}
                      </h3>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <thead>
                            <tr className="border-b border-white/10 text-[11px] uppercase text-slate-400">
                              <th className="py-2 pr-3">Bowler</th>
                              <th className="py-2 px-2 text-right">O</th>
                              <th className="py-2 px-2 text-right">M</th>
                              <th className="py-2 px-2 text-right">R</th>
                              <th className="py-2 px-2 text-right">W</th>
                              <th className="py-2 pl-2 text-right">ECON</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/5 tabular-nums">
                            {score.allBowlers.map((bw) => (
                              <tr key={bw.name}>
                                <td className="py-2 pr-3 font-medium text-white">{bw.name}</td>
                                <td className="py-2 px-2 text-right text-slate-300">{bw.overs}</td>
                                <td className="py-2 px-2 text-right text-slate-300">{bw.maidens}</td>
                                <td className="py-2 px-2 text-right text-slate-300">{bw.runs}</td>
                                <td className="py-2 px-2 text-right font-bold text-emerald-300">
                                  {bw.wickets}
                                </td>
                                <td className="py-2 pl-2 text-right text-slate-300">
                                  {bw.economy.toFixed(2)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right Interactive Rail */}
            <div className="space-y-6 lg:col-span-4">
              <PredictionPanel matchId={matchId} score={score} />
              <AskMatchPanel matchId={matchId} />
              <FanChat matchId={matchId} />
              <LeaderboardTable entries={leaderboard} compact />
              <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
                <Sparkles className="h-3 w-3" /> Real-time sync powered by WebSocket + Redis-ready Pub/Sub
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
