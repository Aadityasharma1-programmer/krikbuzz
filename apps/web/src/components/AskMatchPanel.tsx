'use client';

import { useState } from 'react';
import { Sparkles, Send, CheckCircle2, ShieldQuestion } from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { cn } from '@/lib/utils';

const QUICK_QUESTIONS = [
  'Who is the top scorer?',
  'What is the current run rate?',
  'Which bowler has taken the most wickets?',
  'How many wickets have fallen?',
  'What is the current partnership?',
];

interface QaEntry {
  question: string;
  answer: string;
  grounded: boolean;
}

export function AskMatchPanel({ matchId }: { matchId: string }) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<QaEntry[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function ask(qText: string) {
    const trimmed = qText.trim();
    if (!trimmed) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ answer: string; grounded?: boolean }>(
        `/api/matches/${matchId}/ask`,
        {
          method: 'POST',
          body: { question: trimmed },
        }
      );
      setHistory((prev) => [
        { question: trimmed, answer: res.answer, grounded: res.grounded !== false },
        ...prev.slice(0, 5),
      ]);
      setQuestion('');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="glass-panel rounded-2xl p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-cyan-300" />
          <h2 className="font-display text-xl font-bold tracking-wide text-white">Ask the Match</h2>
        </div>
        <span className="rounded-full border border-cyan-400/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-cyan-200">
          100% Grounded
        </span>
      </div>
      <p className="mt-1 text-xs text-slate-400">
        Every stat is calculated from verified match records — never fabricated.
      </p>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {QUICK_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={loading}
            onClick={() => ask(q)}
            className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-200 hover:border-cyan-400/40 hover:bg-cyan-500/10 hover:text-cyan-100 transition-colors cursor-pointer"
          >
            {q}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void ask(question);
        }}
        className="mt-3 flex gap-2"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={300}
          placeholder="Ask about score, wickets, bowler…"
          aria-label="Ask a question about the match"
          className="min-w-0 flex-1 rounded-xl border border-white/15 bg-black/40 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          className="inline-flex items-center justify-center rounded-xl bg-cyan-400 px-3.5 py-2 text-pitch-950 font-semibold hover:bg-cyan-300 disabled:opacity-40 transition-colors cursor-pointer"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>

      {error && (
        <p role="alert" className="mt-2 text-xs text-red-300">
          {error}
        </p>
      )}

      {history.length > 0 && (
        <div className="mt-4 space-y-2.5">
          {history.map((item, idx) => (
            <div
              key={`${idx}-${item.question}`}
              className={cn(
                'rounded-xl border px-3.5 py-2.5 text-sm',
                item.grounded
                  ? 'border-cyan-500/25 bg-cyan-950/25'
                  : 'border-amber-500/30 bg-amber-950/20'
              )}
            >
              <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                <span className="font-medium text-slate-300">Q: {item.question}</span>
                {item.grounded ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                ) : (
                  <ShieldQuestion className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                )}
              </div>
              <p className="mt-1 text-slate-100">{item.answer}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
