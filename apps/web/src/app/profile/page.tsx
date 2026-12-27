'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Award, CheckCircle2, Clock, Target, User } from 'lucide-react';
import type { PredictionRecord } from '@krikbuzz/shared';
import { Navbar } from '@/components/Navbar';
import { apiRequest } from '@/lib/api';
import { useAuthStore } from '@/store/useAuthStore';
import { cn } from '@/lib/utils';

export default function ProfilePage() {
  const { user, token, hydrated } = useAuthStore();

  const { data, isLoading } = useQuery({
    queryKey: ['my-predictions', user?.id],
    queryFn: () =>
      apiRequest<{ predictions: PredictionRecord[] }>('/api/matches/demo/predictions/me', {
        token,
      }),
    enabled: Boolean(token && user),
    refetchInterval: 6000,
  });

  const predictions = data?.predictions ?? [];
  const totalPoints = predictions.reduce((acc, p) => acc + (p.points ?? 0), 0);
  const scored = predictions.filter((p) => p.status === 'scored');
  const exact = scored.filter((p) => p.points === 10).length;
  const accuracy = scored.length > 0 ? Math.round((exact / scored.length) * 100) : 0;

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 space-y-6">
        {!hydrated ? (
          <div className="glass-panel rounded-2xl p-10 text-center text-sm text-slate-400">
            Loading profile…
          </div>
        ) : !user ? (
          <div className="glass-panel rounded-2xl p-10 text-center">
            <h1 className="font-display text-3xl font-bold text-white">Sign in to view your profile</h1>
            <p className="mt-2 text-sm text-slate-400">
              Track your total points, prediction accuracy, and over-by-over history.
            </p>
            <Link
              href="/login"
              className="mt-5 inline-flex rounded-xl bg-stadium-gold px-5 py-2.5 text-sm font-bold text-pitch-950 hover:bg-amber-300"
            >
              Log in
            </Link>
          </div>
        ) : (
          <>
            <div className="scoreboard-frame rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/20 border border-emerald-500/35 font-display text-3xl font-extrabold text-emerald-300">
                  {user.name.slice(0, 1).toUpperCase()}
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="font-display text-3xl font-bold text-white">{user.name}</h1>
                    <span className="rounded-full border border-stadium-gold/30 bg-stadium-gold/10 px-2.5 py-0.5 text-[11px] font-bold uppercase text-stadium-gold">
                      {user.role}
                    </span>
                  </div>
                  <p className="text-sm text-slate-400">{user.email}</p>
                </div>
              </div>
              <Link
                href="/dashboard"
                className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/20"
              >
                Back to Live Match
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                { label: 'Total Points', value: totalPoints, icon: Award, cls: 'text-stadium-gold' },
                { label: 'Predictions', value: predictions.length, icon: Target, cls: 'text-cyan-300' },
                { label: 'Exact Hits', value: exact, icon: CheckCircle2, cls: 'text-emerald-300' },
                { label: 'Accuracy', value: `${accuracy}%`, icon: User, cls: 'text-white' },
              ].map((stat) => {
                const Icon = stat.icon;
                return (
                  <div key={stat.label} className="glass-panel rounded-2xl p-4">
                    <div className="flex items-center gap-1.5 text-xs text-slate-400">
                      <Icon className="h-3.5 w-3.5" />
                      {stat.label}
                    </div>
                    <div className={cn('mt-1 font-display text-3xl font-extrabold tabular-nums', stat.cls)}>
                      {stat.value}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="glass-panel rounded-2xl p-5">
              <h2 className="mb-3 font-display text-2xl font-bold text-white">Prediction History</h2>
              {isLoading ? (
                <p className="py-6 text-center text-sm text-slate-400">Loading predictions…</p>
              ) : predictions.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-400">
                  No predictions yet. Head to the live match dashboard to make your first pick!
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-white/10 text-[11px] uppercase text-slate-400">
                        <th className="py-2 pr-3">Innings / Over</th>
                        <th className="py-2 px-3">Your Pick</th>
                        <th className="py-2 px-3 text-right">Actual Runs</th>
                        <th className="py-2 px-3 text-center">Status</th>
                        <th className="py-2 pl-3 text-right">Points</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 tabular-nums">
                      {predictions.map((p) => (
                        <tr key={p.id}>
                          <td className="py-2.5 pr-3 text-white font-medium">
                            Inn {p.innings} · Over {p.over}
                          </td>
                          <td className="py-2.5 px-3 text-slate-200">{p.bucket} runs</td>
                          <td className="py-2.5 px-3 text-right text-slate-300">
                            {p.actualRuns ?? '–'}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            {p.status === 'scored' ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                                <CheckCircle2 className="h-3 w-3" /> Scored
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 px-2 py-0.5 text-[11px] font-medium text-amber-200">
                                <Clock className="h-3 w-3" /> Pending
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 pl-3 text-right font-bold text-stadium-gold">
                            {p.points ?? '–'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
