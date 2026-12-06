import crypto from 'node:crypto';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createStore, type ScoreStore } from './db.ts';
import { serveStatic } from './static.ts';
import { validateScore } from './validate.ts';

const DEFAULT_ROOT = path.resolve(import.meta.dirname, '..');
const DEFAULT_DB = path.join(os.homedir(), '.local', 'state', 'gymnastic-tastic', 'gym.db');

export function defaultDbPath(): string {
  return process.env.GYM_DB || DEFAULT_DB;
}

function sendJson(res: http.ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  });
  res.end(body);
}

function readJson(req: http.IncomingMessage, limit: number): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > limit) {
        reject(Object.assign(new Error('payload too large'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(Object.assign(new Error('invalid json'), { statusCode: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function clientIp(req: http.IncomingMessage): string {
  const socket = req.socket?.remoteAddress ?? '';
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return socket;
}

export function hashIp(ip: string): string {
  return crypto.createHash('sha256').update(`gymnastic-tastic:${ip}`).digest('hex').slice(0, 24);
}

export interface RateLimitOptions {
  perWindow?: number;
  windowMs?: number;
  perHour?: number;
}

export function createRateLimiter(options: RateLimitOptions = {}) {
  const perWindow = options.perWindow ?? 1;
  const windowMs = options.windowMs ?? 15_000;
  const perHour = options.perHour ?? 30;
  const entries = new Map<string, number[]>();

  function allowed(key: string): boolean {
    const now = Date.now();
    const history = (entries.get(key) ?? []).filter((stamp) => now - stamp < 3_600_000);
    const recent = history.filter((stamp) => now - stamp < windowMs).length;
    if (recent >= perWindow || history.length >= perHour) {
      entries.set(key, history);
      return false;
    }
    history.push(now);
    entries.set(key, history);
    if (entries.size > 5000) entries.clear();
    return true;
  }

  return { allowed };
}

function clampLimit(value: string | null): number {
  const parsed = Number.parseInt(value ?? '', 10);
  if (!Number.isFinite(parsed)) return 50;
  return Math.max(1, Math.min(50, parsed));
}

function weeklySince(): string {
  const now = new Date();
  const day = (now.getUTCDay() + 6) % 7;
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - day));
  return start.toISOString();
}

export interface GameServerOptions {
  root?: string;
  dbPath?: string;
  store?: ScoreStore;
  rateLimit?: RateLimitOptions;
  writeEnabled?: boolean;
}

export function createGameServer(options: GameServerOptions = {}) {
  const root = path.resolve(options.root ?? DEFAULT_ROOT);
  const store = options.store ?? createStore(options.dbPath ?? defaultDbPath());
  const limiter = createRateLimiter(options.rateLimit);
  const writeEnabled = options.writeEnabled !== false;

  const server = http.createServer((req, res) => {
    let parsed: URL;
    try {
      parsed = new URL(req.url ?? '/', 'http://localhost');
    } catch {
      sendJson(res, 400, { error: 'bad request' });
      return;
    }
    const pathname = parsed.pathname;

    if (pathname === '/api/health') {
      sendJson(res, 200, { ok: true, time: new Date().toISOString() });
      return;
    }

    if (pathname === '/api/leaderboard') {
      if (req.method === 'GET') {
        const period = parsed.searchParams.get('period') === 'weekly' ? 'weekly' : 'all';
        const since = period === 'weekly' ? weeklySince() : null;
        sendJson(res, 200, {
          period,
          updatedAt: new Date().toISOString(),
          entries: store.top(clampLimit(parsed.searchParams.get('limit')), since),
        });
        return;
      }

      if (req.method === 'POST') {
        if (!writeEnabled) {
          sendJson(res, 503, { error: 'leaderboard unavailable' });
          return;
        }
        const ip = clientIp(req);
        readJson(req, 8192)
          .then((payload) => {
            const result = validateScore(payload);
            if (!result.ok) {
              sendJson(res, 400, { error: result.error });
              return;
            }
            const limiterKey = result.value.clientId ? `client:${result.value.clientId}` : `ip:${ip}`;
            if (!limiter.allowed(limiterKey)) {
              sendJson(res, 429, { error: 'too many scores, try again shortly' });
              return;
            }
            const stored = store.insert(result.value, hashIp(`${ip}:${result.value.clientId}`));
            const ranked = store.rankFor((stored.entry as { id?: number }).id ?? 0);
            sendJson(res, stored.duplicate ? 200 : 201, {
              rank: ranked?.rank ?? null,
              entry: ranked?.entry ?? stored.entry,
            });
          })
          .catch((error: Error & { statusCode?: number }) => {
            sendJson(res, error.statusCode ?? 400, { error: error.message });
          });
        return;
      }

      res.writeHead(405, { Allow: 'GET, POST', 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'method not allowed' }));
      return;
    }

    if (pathname.startsWith('/api/')) {
      sendJson(res, 404, { error: 'not found' });
      return;
    }

    if (serveStatic(req, res, { root, urlPath: pathname === '/' ? '/index.html' : pathname })) {
      return;
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end('not found');
  });

  server.on('close', () => store.close());

  return { server, store };
}

function parseArgs(argv: string[]) {
  const result: { port: number; dbPath?: string; root?: string } = { port: 4320 };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--port') result.port = Number.parseInt(argv[++i] ?? '', 10) || 4320;
    else if (arg === '--db') result.dbPath = argv[++i];
    else if (arg === '--root') result.root = argv[++i];
  }
  return result;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const args = parseArgs(process.argv.slice(2));
  const app = createGameServer({ root: args.root, dbPath: args.dbPath });
  app.server.listen(args.port, '0.0.0.0', () => {
    console.log(`gymnastic-tastic server port=${args.port}`);
  });
  const stop = () => app.server.close(() => process.exit(0));
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}
