'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Lock, CheckCircle2, Target, AlertCircle } from 'lucide-react';
import { PREDICTION_BUCKETS, type PredictionBucket, type ScoreSnapshot } from '@krikbuzz/shared';
import { apiRequest, ApiError } from '@/lib/api';
import { useAuthStore } from '@/store/useAuthStore';
import { cn } from '@/lib/utils';

const BUCKET_META: Record<PredictionBucket, { label: string; hint: string }> = {
  '0-5': { label: '0–5 runs', hint: 'Tight over' },
  '6-10': { label: '6–10 runs', hint: 'Steady pace' },
  '11+': { label: '11+ runs', hint: 'Big over!' },
};

export function PredictionPanel({
  matchId,
  score,
}: {
  matchId: string;
  score: ScoreSnapshot | null;
}) {
  const { token, user, clearSession } = useAuthStore();
  const [submitting, setSubmitting] = useState<PredictionBucket | null>(null);
  const [submittedMap, setSubmittedMap] = useState<Record<string, PredictionBucket>>({});
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const openOver = score?.nextOver;
  const overKey = openOver ? `${openOver.innings}-${openOver.over}` : '';
  const alreadyPicked = overKey ? submittedMap[overKey] : undefined;
  const isClosed = !score || score.matchStatus === 'completed' || (openOver?.over ?? 99) > 20;

  async function submitPrediction(bucket: PredictionBucket) {
    if (!openOver || !token) return;
    setSubmitting(bucket);
    setFeedback(null);
    try {
      await apiRequest(`/api/matches/${matchId}/predictions`, {
        method: 'POST',
        token,
        body: { innings: openOver.innings, over: openOver.over, bucket },
      });
      setSubmittedMap((prev) => ({ ...prev, [overKey]: bucket }));
      setFeedback({
        type: 'ok',
        text: `Locked in "${bucket}" runs for Innings ${openOver.innings}, Over ${openOver.over}!`,
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearSession();
      }
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setSubmitting(null);
    }
  }

  return (
    <div className="glass-panel rounded-2xl p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-stadium-gold" />
            <h2 className="font-display text-xl font-bold tracking-wide text-white">
              {openOver ? `Predict Over ${openOver.over}` : 'Over Predictor'}
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            Exact: <span className="text-emerald-300 font-semibold">10 pts</span> · Adjacent:{' '}
            <span className="text-amber-300 font-semibold">3 pts</span> · Locks on ball 1
          </p>
        </div>
        {openOver && (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
            {isClosed ? <Lock className="h-3 w-3" /> : null}
            {isClosed ? 'Locked' : `Inn ${openOver.innings}`}
          </span>
        )}
      </div>

      {!user ? (
        <div className="mt-4 rounded-xl border border-dashed border-white/15 bg-black/20 p-4 text-center">
          <p className="text-sm text-slate-300">Sign in to predict upcoming overs and climb the leaderboard.</p>
          <Link
            href="/login"
            className="mt-3 inline-flex rounded-lg bg-stadium-gold px-4 py-1.5 text-xs font-bold text-pitch-950 hover:bg-amber-300 transition-colors"
          >
            Log in to Predict
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-3 gap-2.5">
            {PREDICTION_BUCKETS.map((bucket) => {
              const selected = alreadyPicked === bucket;
              const disabled = isClosed || Boolean(alreadyPicked) || submitting !== null;
              return (
                <button
                  key={bucket}
                  type="button"
                  disabled={disabled}
                  onClick={() => submitPrediction(bucket)}
                  className={cn(
                    'flex flex-col items-center rounded-xl border px-2 py-3 text-center transition-all cursor-pointer disabled:cursor-not-allowed',
                    selected
                      ? 'border-stadium-gold bg-stadium-gold/20 text-stadium-gold shadow-lg shadow-amber-950/30'
                      : disabled
                        ? 'border-white/8 bg-white/5 text-slate-500'
                        : 'border-emerald-500/25 bg-black/30 text-white hover:border-stadium-gold/60 hover:bg-stadium-gold/10'
                  )}
                >
                  <span className="font-display text-lg font-bold tracking-wide">
                    {submitting === bucket ? '…' : BUCKET_META[bucket].label}
                  </span>
                  <span className="text-[11px] opacity-75">{BUCKET_META[bucket].hint}</span>
                </button>
              );
            })}
          </div>

          {feedback && (
            <div
              role="status"
              className={cn(
                'mt-3 flex items-start gap-2 rounded-lg border px-3 py-2 text-xs',
                feedback.type === 'ok'
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                  : 'border-red-500/35 bg-red-500/10 text-red-200'
              )}
            >
              {feedback.type === 'ok' ? (
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              ) : (
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
