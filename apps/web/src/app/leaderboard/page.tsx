'use client';

import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Trophy, RefreshCw } from 'lucide-react';
import type { LeaderboardEntry } from '@krikbuzz/shared';
import { Navbar } from '@/components/Navbar';
import { LeaderboardTable } from '@/components/LeaderboardTable';
import { apiRequest } from '@/lib/api';
import { useMatchSocket } from '@/hooks/useMatchSocket';
import { useMatchStore } from '@/store/useMatchStore';

export default function LeaderboardPage() {
  useMatchSocket('demo');
  const liveLeaderboard = useMatchStore((s) => s.leaderboard);

  const { data, isFetching, refetch } = useQuery({
    queryKey: ['leaderboard', 'demo'],
    queryFn: () => apiRequest<{ leaderboard: LeaderboardEntry[] }>('/api/matches/demo/leaderboard'),
    refetchInterval: 10_000,
  });

  const entries = liveLeaderboard.length > 0 ? liveLeaderboard : data?.leaderboard ?? [];
  const chartData = entries.slice(0, 10).map((e) => ({ name: e.name, points: e.points }));

  return (
    <div className="min-h-screen">
      <Navbar showLiveStatus />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-stadium-gold">
              <Trophy className="h-5 w-5" />
              <span className="text-xs font-bold uppercase tracking-widest">Live Standings</span>
            </div>
            <h1 className="mt-1 font-display text-4xl font-extrabold text-white">
              Fan Prediction Leaderboard
            </h1>
            <p className="text-sm text-slate-400">
              Exact bucket: 10 pts · Adjacent bucket: 3 pts · Incorrect: 0 pts
            </p>
          </div>
          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {chartData.length > 0 && (
          <div className="glass-panel rounded-2xl p-5">
            <h2 className="mb-3 font-display text-xl font-bold text-white">Top Predictors Points</h2>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0b1914',
                      border: '1px solid rgba(245,197,66,0.35)',
                      borderRadius: '10px',
                      color: '#f8fafc',
                    }}
                  />
                  <Bar dataKey="points" fill="#f5c542" radius={[6, 6, 0, 0]} maxBarSize={42} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        <LeaderboardTable entries={entries} />
      </main>
    </div>
  );
}
