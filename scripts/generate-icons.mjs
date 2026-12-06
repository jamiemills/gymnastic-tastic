import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const outDir = path.resolve(import.meta.dirname, '..', 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c >>> 0;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuffer, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function png(size, pixels) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y += 1) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x += 1) {
      const offset = y * (size * 4 + 1) + 1 + x * 4;
      const pixel = pixels(x, y, size);
      raw[offset] = pixel[0];
      raw[offset + 1] = pixel[1];
      raw[offset + 2] = pixel[2];
      raw[offset + 3] = pixel[3];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function pointInPolygon(x, y, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i][0];
    const yi = polygon[i][1];
    const xj = polygon[j][0];
    const yj = polygon[j][1];
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function starPolygon(cx, cy, outer, inner, points = 5) {
  const polygon = [];
  for (let i = 0; i < points * 2; i += 1) {
    const angle = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const radius = i % 2 === 0 ? outer : inner;
    polygon.push([cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius]);
  }
  return polygon;
}

function makeIcon(size, maskable) {
  const margin = maskable ? 0 : size * 0.06;
  const radius = maskable ? 0 : size * 0.24;
  const star = starPolygon(size * 0.5, size * 0.49, size * 0.28, size * 0.12);
  const ring = size * 0.35;
  return (x, y) => {
    const nx = x / size;
    const ny = y / size;
    if (!maskable) {
      const dx = Math.max(margin + radius - x, x - (size - margin - radius), 0);
      const dy = Math.max(margin + radius - y, y - (size - margin - radius), 0);
      if (dx * dx + dy * dy > radius * radius) return [0, 0, 0, 0];
    }
    const glow = Math.max(0, 1 - Math.hypot(nx - 0.32, ny - 0.24) * 1.7);
    let r = Math.round(18 + 30 * nx + glow * 40);
    let g = Math.round(12 + 18 * ny + glow * 22);
    let b = Math.round(34 + 42 * (1 - ny) + glow * 10);
    const cx = size * 0.5;
    const cy = size * 0.49;
    const dist = Math.hypot(x - cx, y - cy);
    if (dist < ring && dist > ring - size * 0.012) {
      r = 255; g = 211; b = 106;
    }
    if (dist < ring - size * 0.012 && dist > ring - size * 0.018) {
      r = Math.round(r * 0.7); g = Math.round(g * 0.7); b = Math.round(b * 0.7);
    }
    if (pointInPolygon(x, y, star)) {
      const highlight = Math.max(0, 1 - Math.hypot(nx - 0.45, ny - 0.4) * 2.2);
      r = Math.min(255, 255 + Math.round(highlight * 1));
      g = Math.min(255, 211 + Math.round(highlight * 35));
      b = Math.min(255, 106 + Math.round(highlight * 60));
    }
    return [r, g, b, 255];
  };
}

for (const [name, size, maskable] of [
  ['icon-192.png', 192, false],
  ['icon-512.png', 512, false],
  ['icon-maskable-512.png', 512, true],
  ['apple-touch-icon.png', 180, false],
]) {
  fs.writeFileSync(path.join(outDir, name), png(size, makeIcon(size, maskable)));
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192">
  <rect width="192" height="192" rx="42" fill="#0b1020"/>
  <circle cx="96" cy="94" r="67" fill="none" stroke="#ffd36a" stroke-width="3" opacity=".9"/>
  <path d="M96 43l13 34 36 1-29 22 10 35-30-20-30 20 10-35-29-22 36-1z" fill="#ffd36a"/>
  <circle cx="96" cy="94" r="58" fill="none" stroke="#ffd36a" stroke-width="1" opacity=".22"/>
</svg>`;
fs.writeFileSync(path.resolve(import.meta.dirname, '..', 'public', 'favicon.svg'), svg);
console.log('Generated icons in', outDir);
