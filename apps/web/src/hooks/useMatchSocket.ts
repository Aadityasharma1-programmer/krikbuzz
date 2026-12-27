'use client';

import { useEffect, useRef } from 'react';
import type {
  BallEvent,
  ChatMessageDTO,
  InningsSummaryHighlight,
  LeaderboardEntry,
  MatchSummary,
  WsServerMessage,
} from '@krikbuzz/shared';
import { apiRequest } from '@/lib/api';
import { WS_BASE_URL } from '@/lib/utils';
import { useMatchStore } from '@/store/useMatchStore';

export function useMatchSocket(matchId = 'demo') {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const disposedRef = useRef(false);

  useEffect(() => {
    disposedRef.current = false;
    const store = useMatchStore.getState();

    async function bootstrapAndConnect() {
      try {
        store.setConnection('connecting');
        const [matchRes, chatRes, boardRes] = await Promise.all([
          apiRequest<{ match: MatchSummary; summaries: InningsSummaryHighlight[] }>(
            `/api/matches/${matchId}`
          ),
          apiRequest<{ messages: ChatMessageDTO[] }>(`/api/matches/${matchId}/chat`),
          apiRequest<{ leaderboard: LeaderboardEntry[] }>(`/api/matches/${matchId}/leaderboard`),
        ]);

        const m = matchRes.match;
        const seedSince = Math.max(0, m.lastSeq - 40);
        const ballsRes = await apiRequest<{ balls: BallEvent[] }>(
          `/api/matches/${matchId}/balls?since=${seedSince}`
        );

        if (disposedRef.current) return;

        useMatchStore.getState().hydrateMatch({
          matchId: m.id,
          lastSeq: m.lastSeq,
          score: m.score,
          balls: ballsRes.balls,
          chat: chatRes.messages,
          leaderboard: boardRes.leaderboard,
          summaries: matchRes.summaries,
          simulatorRunning: m.simulatorRunning,
          intervalMs: m.intervalMs,
        });

        connectWs();
      } catch {
        if (disposedRef.current) return;
        useMatchStore.getState().setConnection('offline');
        reconnectTimerRef.current = setTimeout(bootstrapAndConnect, 2000);
      }
    }

    function connectWs() {
      if (disposedRef.current) return;
      const currentLastSeq = useMatchStore.getState().lastSeq;
      const ws = new WebSocket(`${WS_BASE_URL}/ws?matchId=${encodeURIComponent(matchId)}&since=${currentLastSeq}`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposedRef.current) return;
        useMatchStore.getState().setConnection('live');
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as WsServerMessage;
          const st = useMatchStore.getState();
          switch (msg.type) {
            case 'ball':
              st.applyBall(msg);
              break;
            case 'commentary':
              st.applyCommentary(msg.ballSeq, msg.text, msg.status);
              break;
            case 'chat':
              st.appendChat(msg.message);
              break;
            case 'leaderboard':
              st.setLeaderboard(msg.leaderboard);
              break;
            case 'innings_summary':
              st.addSummary(msg.summary);
              break;
            case 'simulator_status':
              st.setSimulatorStatus(msg.running, msg.intervalMs, msg.status);
              break;
            case 'replay_complete':
              if (msg.replayedCount > 0) {
                st.setReplayedCount(msg.replayedCount);
              }
              break;
          }
        } catch {
          // ignore malformed event
        }
      };

      ws.onclose = () => {
        if (disposedRef.current) return;
        useMatchStore.getState().setConnection('reconnecting');
        reconnectTimerRef.current = setTimeout(connectWs, 1200);
      };

      ws.onerror = () => {
        ws.close();
      };
    }

    void bootstrapAndConnect();

    return () => {
      disposedRef.current = true;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [matchId]);
}
