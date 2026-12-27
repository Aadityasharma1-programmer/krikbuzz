'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ShieldCheck,
  Play,
  Pause,
  FastForward,
  RotateCcw,
  Users,
  Database,
  Radio,
  Sparkles,
  Activity,
} from 'lucide-react';
import type { MatchSummary } from '@krikbuzz/shared';
import { Navbar } from '@/components/Navbar';
import { apiRequest } from '@/lib/api';
import { useAuthStore } from '@/store/useAuthStore';
import { cn } from '@/lib/utils';

interface AdminStatus {
  match: MatchSummary;
  connectedClients: number;
  redisConnected: boolean;
  dbProvider: string;
  aiConfigured: boolean;
  aiModel: string;
  uptimeSeconds: number;
  stats: {
    totalUsers: number;
    totalBalls: number;
    totalPredictions: number;
    totalChatMessages: number;
  };
}

export default function AdminPage() {
  const { user, token, hydrated } = useAuthStore();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [intervalMs, setIntervalMs] = useState(2500);

  const { data, isError, error } = useQuery({
    queryKey: ['admin-status'],
    queryFn: () => apiRequest<AdminStatus>('/api/admin/status', { token }),
    enabled: Boolean(token && user?.role === 'admin'),
    refetchInterval: 3000,
  });

  async function runAction(action: 'start' | 'stop' | 'ball' | 'reset') {
    if (!token) return;
    setBusy(true);
    setNotice(null);
    try {
      await apiRequest('/api/matches/demo/simulate', {
        method: 'POST',
        token,
        body: { action, intervalMs },
      });
      setNotice({ ok: true, text: `Simulator action "${action}" completed.` });
      await queryClient.invalidateQueries({ queryKey: ['admin-status'] });
    } catch (err) {
      setNotice({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen">
      <Navbar showLiveStatus />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-6">
        {!hydrated ? (
          <div className="glass-panel rounded-2xl p-10 text-center text-sm text-slate-400">
            Checking authorization…
          </div>
        ) : !user || user.role !== 'admin' ? (
          <div className="glass-panel rounded-2xl p-10 text-center">
            <ShieldCheck className="mx-auto h-10 w-10 text-red-400" />
            <h1 className="mt-3 font-display text-3xl font-bold text-white">
              Admin Authorization Required
            </h1>
            <p className="mt-2 text-sm text-slate-400">
              Administrative controls are enforced on the backend via RBAC. Sign in with an admin account.
            </p>
            <Link
              href="/login"
              className="mt-5 inline-flex rounded-xl bg-stadium-gold px-5 py-2.5 text-sm font-bold text-pitch-950 hover:bg-amber-300"
            >
              Go to Login
            </Link>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-stadium-gold text-xs font-bold uppercase tracking-widest">
                  <ShieldCheck className="h-4 w-4" />
                  Backend-Enforced RBAC
                </div>
                <h1 className="mt-1 font-display text-4xl font-extrabold text-white">
                  Admin Match Console
                </h1>
              </div>
              {data && (
                <span
                  className={cn(
                    'rounded-full border px-3.5 py-1 text-xs font-bold uppercase',
                    data.match.simulatorRunning
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : 'border-amber-400/40 bg-amber-400/15 text-amber-200'
                  )}
                >
                  Simulator {data.match.simulatorRunning ? 'Running' : 'Paused'}
                </span>
              )}
            </div>

            {isError && (
              <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200">
                {(error as Error).message}
              </div>
            )}

            {/* Simulator Controls */}
            <div className="scoreboard-frame rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-bold text-white">Simulator Controls</h2>
                  {data && (
                    <p className="text-sm text-slate-300 tabular-nums">
                      {data.match.score.team}: {data.match.score.runs}/{data.match.score.wickets} ({data.match.score.overs} ov) · Seq #{data.match.lastSeq}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <label htmlFor="speed">Ball interval:</label>
                  <select
                    id="speed"
                    value={intervalMs}
                    onChange={(e) => setIntervalMs(Number(e.target.value))}
                    className="rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 text-white"
                  >
                    <option value={1000}>1.0s (Fast)</option>
                    <option value={2000}>2.0s</option>
                    <option value={2500}>2.5s (Default)</option>
                    <option value={3000}>3.0s</option>
                    <option value={5000}>5.0s (Slow)</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction('start')}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-pitch-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
                >
                  <Play className="h-4 w-4" /> Start / Apply Speed
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction('stop')}
                  className="inline-flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-400/15 px-4 py-2.5 text-sm font-semibold text-amber-200 hover:bg-amber-400/25 disabled:opacity-50 cursor-pointer"
                >
                  <Pause className="h-4 w-4" /> Pause Simulator
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction('ball')}
                  className="inline-flex items-center gap-2 rounded-xl bg-stadium-gold px-4 py-2.5 text-sm font-bold text-pitch-950 hover:bg-amber-300 disabled:opacity-50 cursor-pointer"
                >
                  <FastForward className="h-4 w-4" /> Bowl 1 Ball
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction('reset')}
                  className="inline-flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/15 px-4 py-2.5 text-sm font-semibold text-red-200 hover:bg-red-500/25 disabled:opacity-50 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" /> Reset Match
                </button>
              </div>

              {notice && (
                <p
                  role="status"
                  className={cn('text-xs font-medium', notice.ok ? 'text-emerald-300' : 'text-red-300')}
                >
                  {notice.text}
                </p>
              )}
            </div>

            {/* System Telemetry */}
            {data && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="glass-panel rounded-2xl p-4">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <Radio className="h-4 w-4 text-emerald-400" /> Connected WS Clients
                  </div>
                  <div className="mt-1 font-display text-3xl font-extrabold text-white tabular-nums">
                    {data.connectedClients}
                  </div>
                </div>
                <div className="glass-panel rounded-2xl p-4">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <Database className="h-4 w-4 text-cyan-400" /> Database / Redis
                  </div>
                  <div className="mt-1 text-sm font-bold text-white uppercase">
                    {data.dbProvider} · {data.redisConnected ? 'Redis ON' : 'In-Process'}
                  </div>
                </div>
                <div className="glass-panel rounded-2xl p-4">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <Sparkles className="h-4 w-4 text-stadium-gold" /> AI Engine
                  </div>
                  <div className="mt-1 truncate text-sm font-bold text-white">{data.aiModel}</div>
                </div>
                <div className="glass-panel rounded-2xl p-4">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <Activity className="h-4 w-4 text-emerald-400" /> Uptime
                  </div>
                  <div className="mt-1 font-display text-3xl font-extrabold text-white tabular-nums">
                    {data.uptimeSeconds}s
                  </div>
                </div>
              </div>
            )}

            {data && (
              <div className="glass-panel rounded-2xl p-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[
                  { label: 'Registered Users', value: data.stats.totalUsers, icon: Users },
                  { label: 'Stored Balls', value: data.stats.totalBalls, icon: Activity },
                  { label: 'Predictions', value: data.stats.totalPredictions, icon: ShieldCheck },
                  { label: 'Chat Messages', value: data.stats.totalChatMessages, icon: Radio },
                ].map((s) => (
                  <div key={s.label}>
                    <p className="text-xs text-slate-400">{s.label}</p>
                    <p className="font-display text-2xl font-bold text-white tabular-nums">{s.value}</p>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
