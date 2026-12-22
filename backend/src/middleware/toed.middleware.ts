import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import * as crypto from 'crypto';

interface TrapHitEntry {
  count: number;
  expiresAt: number;
}

function doubleSha256Hex(input: string): string {
  const first = crypto.createHash('sha256').update(input).digest();
  return crypto.createHash('sha256').update(first).digest('hex');
}

function doubleSha256Buffer(input: string): Buffer {
  const first = crypto.createHash('sha256').update(input).digest();
  return Buffer.from(crypto.createHash('sha256').update(first).digest());
}

function isValidKey(provided: string | undefined, expectedHex: string): boolean {
  if (!provided) return false;
  const actual = doubleSha256Buffer(provided);
  const expected = Buffer.from(expectedHex, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function seedThreeBodyCoord(seedInput: string): [number, number, number, number] {
  const digest = crypto.createHash('sha256').update(seedInput).digest();
  const toRange = (offset: number, scale: number) => {
    const val = digest.readUInt16BE(offset) / 65535;
    return (val * 2 - 1) * scale;
  };
  return [
    Number(toRange(0, 1.5).toFixed(4)),
    Number(toRange(2, 1.5).toFixed(4)),
    Number(toRange(4, 0.8).toFixed(4)),
    Number(toRange(6, 0.8).toFixed(4)),
  ];
}

function nextThreeBodyCoord(state: number[]) {
  const dt = 0.01;
  const [x, y, vx, vy] = state;
  const r = Math.sqrt(x * x + y * y + 0.01);
  const ax = -x / (r * r * r);
  const ay = -y / (r * r * r);
  return [x + vx * dt, y + vy * dt, vx + ax * dt, vy + ay * dt];
}

function computeTrapProfile(hits: number) {
  const intervalMs = Math.min(8000, 1500 + (hits - 1) * 1500);
  const maxSteps = Math.min(10, 4 + hits);
  return { intervalMs, maxSteps };
}

@Injectable()
export class ToedMiddleware implements NestMiddleware {
  private readonly validHash: string =
    process.env.TOED_ADMIN_HASH ||
  doubleSha256Hex(crypto.randomBytes(32).toString('hex'));

  private readonly trapHits = new Map<string, TrapHitEntry>();
  private readonly activePerIp = new Map<string, number>();
  private activeGlobal = 0;

  private readonly ttlMs = Number(process.env.TOED_HIT_TTL_MS || 15 * 60 * 1000);
  private readonly maxPerIp = Number.isFinite(Number(process.env.TOED_MAX_ACTIVE_PER_IP))
                              ? Number(process.env.TOED_MAX_ACTIVE_PER_IP)
                              : 2;
  private readonly maxGlobal = Number.isFinite(Number(process.env.TOED_MAX_ACTIVE_GLOBAL))
                              ? Number(process.env.TOED_MAX_ACTIVE_GLOBAL)
                              : 32;
  //-- 
  private readonly instanceId = crypto.randomBytes(3).toString('hex');
  //--
  private recordTrapHit(ip: string, now: number): number {
    // Pembersihan ringan entri kedaluwarsa agar Map tidak menumpuk
    for (const [key, entry] of this.trapHits.entries()) {
      if (entry.expiresAt <= now) {
        this.trapHits.delete(key);
      }
    }

    const current = this.trapHits.get(ip);
    const nextCount = !current || current.expiresAt <= now ? 1 : current.count + 1;
    this.trapHits.set(ip, { count: nextCount, expiresAt: now + this.ttlMs });
    return nextCount;
  }

  use(req: Request, res: Response, next: NextFunction) {
    const rawKey = req.headers['x-toed-key'];
    const provided = Array.isArray(rawKey) ? rawKey[0] : rawKey;

    if (isValidKey(provided, this.validHash)) {
      if (!res.headersSent) {
        res.setHeader('X-Toed-Mode', 'pass');
      }
      return next();
    }

    const ip = req.ip || 'unknown';
    const now = Date.now();
    const hits = this.recordTrapHit(ip, now);
    const currentIpActive = this.activePerIp.get(ip) ?? 0;

    if (res.headersSent || res.writableEnded) {
      return;
    }

    if (currentIpActive >= this.maxPerIp || this.activeGlobal >= this.maxGlobal) {
      const mode = currentIpActive >= this.maxPerIp ? 'cap-ip' : 'cap-global';

      // debug only
      console.log(
        `[TOED v1] inst=${this.instanceId} Trap capped (${mode}) on ${req.originalUrl} from ${ip} (activeIp=${currentIpActive}, activeGlobal=${this.activeGlobal}, hits=${hits})`,
      );

      res.status(429);
      res.setHeader('X-Toed-Mode', mode);
      res.setHeader('X-Toed-Hits', String(hits));
      res.setHeader('Retry-After', '10');
      res.json({ status: 'rate_limited', mode, hits });
      return;
    }

    this.activePerIp.set(ip, currentIpActive + 1);
    this.activeGlobal += 1;

    const { intervalMs, maxSteps } = computeTrapProfile(hits);
    const seed = seedThreeBodyCoord(`${ip}|${req.originalUrl}|hit:${hits}`);
    //--
    const nextIpActive = (this.activePerIp.get(ip) ?? 0) + 1;
    this.activePerIp.set(ip, nextIpActive);
    this.activeGlobal += 1;
    //--
    console.log(
      `[TOED v1] inst=${this.instanceId} Trap triggered on ${req.originalUrl} from ${ip} (hits=${hits}, activeIp=${nextIpActive}/${this.maxPerIp}, activeGlobal=${this.activeGlobal}, interval=${intervalMs}ms, steps=${maxSteps})`,
    );

    res.status(200);
    res.setHeader('X-Toed-Mode', 'tarpit');
    res.setHeader('X-Toed-Hits', String(hits));
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let state: number[] = [...seed];
    let step = 0;
    let closed = false;
    let released = false;
    let timer: NodeJS.Timeout | null = null;

    const releaseSlot = () => {
      if (released) return;
      released = true;

      const left = (this.activePerIp.get(ip) ?? 1) - 1;
      if (left > 0) {
        this.activePerIp.set(ip, left);
      } else {
        this.activePerIp.delete(ip);
      }
      this.activeGlobal = Math.max(0, this.activeGlobal - 1);
    };

    const cleanup = () => {
      closed = true;
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
      releaseSlot();
    };

    req.on('close', cleanup);
    req.on('aborted', cleanup);
    res.on('close', cleanup);

    res.write(`{"status":"syncing","hits":${hits},"intervalMs":${intervalMs},"nodes":[`);

    timer = setInterval(() => {
      if (closed || res.writableEnded || res.destroyed) {
        return cleanup();
      }

      state = nextThreeBodyCoord(state);
      const chunk = JSON.stringify({
        step,
        c: state.map((n) => Number(n.toFixed(5))),
      });
      res.write(step === 0 ? chunk : `,${chunk}`);
      step++;

      if (step >= maxSteps) {
        if (!res.writableEnded) {
          res.end(']}');
        }
        cleanup();
      }
    }, intervalMs);
  }
}