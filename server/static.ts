import fs from 'node:fs';
import path from 'node:path';
import type http from 'node:http';

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
};

const DEFAULT_DENY = new Set([
  'server',
  'test',
  'node_modules',
  '.agents',
  '.git',
  'package.json',
  'package-lock.json',
]);

export interface StaticOptions {
  root: string;
  urlPath: string;
  deny?: Set<string>;
}

export function resolvePath(root: string, urlPath: string, deny = DEFAULT_DENY): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  if (decoded.includes('\u0000')) return null;
  const cleaned = decoded.replace(/^\/+/, '');
  const normalized = path.normalize(cleaned);
  if (normalized.startsWith('..') || path.isAbsolute(normalized)) return null;
  for (const segment of normalized.split(path.sep)) {
    if (segment.startsWith('.') || deny.has(segment)) return null;
  }
  const full = path.resolve(root, normalized);
  const rootResolved = path.resolve(root);
  if (full !== rootResolved && !full.startsWith(rootResolved + path.sep)) return null;
  return full;
}

export function serveStatic(req: http.IncomingMessage, res: http.ServerResponse, options: StaticOptions): boolean {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('method not allowed');
    return true;
  }
  let urlPath = options.urlPath || '/';
  if (urlPath.endsWith('/')) urlPath += 'index.html';
  const filePath = resolvePath(options.root, urlPath, options.deny);
  if (!filePath) return false;

  let stat: fs.Stats;
  try {
    stat = fs.statSync(filePath);
  } catch {
    return false;
  }
  if (stat.isDirectory()) {
    return serveStatic(req, res, { ...options, urlPath: `${urlPath}/index.html` });
  }
  const type = MIME[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': type,
    'Content-Length': stat.size,
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  });
  if (req.method === 'HEAD') {
    res.end();
    return true;
  }
  const stream = fs.createReadStream(filePath);
  stream.on('error', () => res.destroy());
  stream.pipe(res);
  return true;
}
