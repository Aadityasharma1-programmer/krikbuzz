import { EventEmitter } from 'node:events';
import { Redis } from 'ioredis';
import type { WsServerMessage } from '@krikbuzz/shared';

const CHANNEL_PREFIX = 'krikbuzz:events:';

export class EventBus {
  private local = new EventEmitter();
  private pub: Redis | null = null;
  private sub: Redis | null = null;
  private redisEnabled = false;
  private rateLimitStore = new Map<string, number[]>();

  constructor(private redisUrl?: string) {
    this.local.setMaxListeners(200);
  }

  async connect(): Promise<void> {
    if (!this.redisUrl) return;
    try {
      this.pub = new Redis(this.redisUrl, { maxRetriesPerRequest: 2, lazyConnect: true });
      this.sub = new Redis(this.redisUrl, { maxRetriesPerRequest: 2, lazyConnect: true });
      this.pub.on('error', () => {});
      this.sub.on('error', () => {});
      await Promise.all([this.pub.connect(), this.sub.connect()]);
      await this.sub.psubscribe(`${CHANNEL_PREFIX}*`);
      this.sub.on('pmessage', (_pattern: string, channel: string, raw: string) => {
        const matchId = channel.slice(CHANNEL_PREFIX.length);
        try {
          const msg = JSON.parse(raw) as WsServerMessage;
          this.local.emit(matchId, msg);
        } catch {
          // ignore malformed pub/sub message
        }
      });
      this.redisEnabled = true;
      console.log('[EventBus] Connected to Redis Pub/Sub');
    } catch (err) {
      console.warn('[EventBus] Redis unavailable, using in-process Pub/Sub fallback:', (err as Error).message);
      this.redisEnabled = false;
      this.pub?.disconnect();
      this.sub?.disconnect();
      this.pub = null;
      this.sub = null;
    }
  }

  isRedisConnected(): boolean {
    return this.redisEnabled;
  }

  async publish(matchId: string, msg: WsServerMessage): Promise<void> {
    if (this.redisEnabled && this.pub) {
      await this.pub.publish(`${CHANNEL_PREFIX}${matchId}`, JSON.stringify(msg));
    } else {
      this.local.emit(matchId, msg);
    }
  }

  subscribe(matchId: string, listener: (msg: WsServerMessage) => void): () => void {
    this.local.on(matchId, listener);
    return () => this.local.off(matchId, listener);
  }

  /**
   * Sliding-window rate limit check (distributed via Redis sorted sets when available).
   */
  async checkRateLimit(key: string, maxRequests: number, windowMs: number): Promise<{ allowed: boolean; retryAfterMs: number }> {
    const now = Date.now();
    if (this.redisEnabled && this.pub) {
      const redisKey = `krikbuzz:rl:${key}`;
      const minScore = now - windowMs;
      const member = `${now}-${Math.random().toString(36).slice(2, 8)}`;
      const tx = this.pub.multi();
      tx.zremrangebyscore(redisKey, 0, minScore);
      tx.zcard(redisKey);
      const res = await tx.exec();
      const count = Number(res?.[1]?.[1] ?? 0);
      if (count >= maxRequests) {
        const oldest = await this.pub.zrange(redisKey, 0, 0, 'WITHSCORES');
        const oldestTs = Number(oldest?.[1] ?? now);
        return { allowed: false, retryAfterMs: Math.max(0, oldestTs + windowMs - now) };
      }
      await this.pub.zadd(redisKey, now, member);
      await this.pub.pexpire(redisKey, windowMs);
      return { allowed: true, retryAfterMs: 0 };
    }

    const recent = (this.rateLimitStore.get(key) ?? []).filter((t) => now - t < windowMs);
    if (recent.length >= maxRequests) {
      const retryAfterMs = Math.max(0, recent[0] + windowMs - now);
      return { allowed: false, retryAfterMs };
    }
    recent.push(now);
    this.rateLimitStore.set(key, recent);
    return { allowed: true, retryAfterMs: 0 };
  }

  async close(): Promise<void> {
    if (this.pub) await this.pub.quit().catch(() => {});
    if (this.sub) await this.sub.quit().catch(() => {});
  }
}
