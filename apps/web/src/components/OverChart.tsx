'use client';

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import type { OverSummary } from '@krikbuzz/shared';

export function OverChart({ overHistory }: { overHistory: OverSummary[] }) {
  const data = overHistory.map((o) => ({
    name: `O${o.over}`,
    runs: o.runs,
    wickets: o.wickets,
  }));

  return (
    <div className="glass-panel rounded-2xl p-5">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-stadium-gold" />
          <h2 className="font-display text-xl font-bold tracking-wide text-white">Runs Per Over</h2>
        </div>
        <span className="text-[11px] text-slate-400">Gold = 11+ runs · Red = Wicket</span>
      </div>

      {data.length === 0 ? (
        <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-white/10 text-sm text-slate-400">
          Complete the first over to populate the chart.
        </div>
      ) : (
        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
              <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} allowDecimals={false} />
              <Tooltip
                cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                contentStyle={{
                  backgroundColor: '#0b1914',
                  border: '1px solid rgba(52,211,153,0.3)',
                  borderRadius: '10px',
                  fontSize: '12px',
                  color: '#f8fafc',
                }}
                formatter={(value: number, _name: string, props: { payload?: { wickets?: number } }) => [
                  `${value} runs${props.payload?.wickets ? ` (${props.payload.wickets}W)` : ''}`,
                  'Over',
                ]}
              />
              <Bar dataKey="runs" radius={[6, 6, 0, 0]} maxBarSize={36}>
                {data.map((entry, idx) => (
                  <Cell
                    key={`cell-${idx}`}
                    fill={
                      entry.wickets > 0
                        ? '#ef4444'
                        : entry.runs >= 11
                          ? '#f5c542'
                          : '#10b981'
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
