import type { Server } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import type { WsServerMessage } from '@krikbuzz/shared';
import type { AppDatabase } from '../services/db.js';
import type { EventBus } from '../services/eventBus.js';

interface ConnectedClient {
  ws: WebSocket;
  matchId: string;
  lastSentSeq: number;
  alive: boolean;
}

export class RealtimeGateway {
  private wss: WebSocketServer;
  private clients = new Set<ConnectedClient>();
  private unsubscribeFns = new Map<string, () => void>();
  private heartbeatTimer: NodeJS.Timeout;

  constructor(
    server: Server,
    private db: AppDatabase,
    private eventBus: EventBus,
    private validMatchIds: Set<string>
  ) {
    this.wss = new WebSocketServer({ server, path: '/ws' });

    for (const matchId of validMatchIds) {
      const unsub = this.eventBus.subscribe(matchId, (msg) => this.broadcast(matchId, msg));
      this.unsubscribeFns.set(matchId, unsub);
    }

    this.wss.on('connection', (ws, req) => {
      const url = new URL(req.url || '/ws', 'http://localhost');
      const matchId = url.searchParams.get('matchId') || 'demo';
      if (!this.validMatchIds.has(matchId)) {
        ws.close(1008, 'Unknown matchId');
        return;
      }

      const rawSince = url.searchParams.get('since');
      const parsedSince = rawSince !== null ? Number(rawSince) : 0;
      const since = Number.isFinite(parsedSince) && parsedSince >= 0 ? Math.floor(parsedSince) : 0;

      const latestDbSeq = this.db.getLastSeq(matchId);
      // If a client asks for a `since` cursor ahead of current DB seq (e.g. "only future live balls"),
      // anchor lastSentSeq at latestDbSeq so upcoming deliveries are never suppressed.
      const client: ConnectedClient = {
        ws,
        matchId,
        lastSentSeq: Math.min(since, latestDbSeq),
        alive: true,
      };

      ws.on('pong', () => {
        client.alive = true;
      });
      ws.on('error', () => {
        this.clients.delete(client);
      });
      ws.on('close', () => {
        this.clients.delete(client);
      });

      // Synchronous replay + live registration: prevents race conditions and guarantees zero missed deliveries
      const missedBalls = this.db.getBallsSince(matchId, since);
      for (const ball of missedBalls) {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify(ball));
          if (ball.seq > client.lastSentSeq) {
            client.lastSentSeq = ball.seq;
          }
        }
      }

      if (ws.readyState === WebSocket.OPEN) {
        ws.send(
          JSON.stringify({
            type: 'replay_complete',
            matchId,
            replayedCount: missedBalls.length,
            lastSeq: client.lastSentSeq,
          } satisfies WsServerMessage)
        );
      }

      this.clients.add(client);
    });

    // Heartbeat to prune dead sockets cleanly
    this.heartbeatTimer = setInterval(() => {
      for (const client of this.clients) {
        if (!client.alive) {
          this.clients.delete(client);
          client.ws.terminate();
          continue;
        }
        client.alive = false;
        if (client.ws.readyState === WebSocket.OPEN) {
          client.ws.ping();
        }
      }
    }, 30_000);
  }

  private broadcast(matchId: string, msg: WsServerMessage): void {
    const serialized = JSON.stringify(msg);
    for (const client of this.clients) {
      if (client.matchId !== matchId || client.ws.readyState !== WebSocket.OPEN) continue;
      if (msg.type === 'ball') {
        if (msg.seq <= client.lastSentSeq) continue; // Idempotency guard against replay overlap
        client.lastSentSeq = msg.seq;
      }
      client.ws.send(serialized);
    }
  }

  getClientCount(matchId?: string): number {
    if (!matchId) return this.clients.size;
    let count = 0;
    for (const c of this.clients) if (c.matchId === matchId) count++;
    return count;
  }

  close(): void {
    clearInterval(this.heartbeatTimer);
    for (const unsub of this.unsubscribeFns.values()) unsub();
    this.unsubscribeFns.clear();
    for (const client of this.clients) {
      try { client.ws.close(); } catch {}
    }
    this.clients.clear();
    this.wss.close();
  }
}
