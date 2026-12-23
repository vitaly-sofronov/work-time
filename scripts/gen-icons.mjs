import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const outDir = resolve(dirname(fileURLToPath(import.meta.url)), '../public');
mkdirSync(outDir, { recursive: true });

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePng(size, pixels) {
  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (stride + 1)] = 0;
    pixels.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const TOP = [34, 197, 94];
const BOTTOM = [21, 128, 61];
const WHITE = [255, 255, 255];

function inRoundedSquare(u, v, r) {
  const dx = Math.max(Math.abs(u - 0.5) - (0.5 - r), 0);
  const dy = Math.max(Math.abs(v - 0.5) - (0.5 - r), 0);
  return Math.hypot(dx, dy) <= r;
}

function inClock(u, v) {
  const dx = u - 0.5;
  const dy = v - 0.5;
  const dist = Math.hypot(dx, dy);
  if (dist <= 0.285 && dist >= 0.215) return true;
  if (Math.abs(dx) <= 0.028 && dy <= 0.005 && dy >= -0.165) return true;
  if (Math.abs(dy) <= 0.028 && dx >= -0.005 && dx <= 0.135) return true;
  return false;
}

function sample(u, v, maskable) {
  const inside = maskable ? true : inRoundedSquare(u, v, 0.225);
  if (!inside) return [0, 0, 0, 0];
  let col = [
    Math.round(TOP[0] + (BOTTOM[0] - TOP[0]) * v),
    Math.round(TOP[1] + (BOTTOM[1] - TOP[1]) * v),
    Math.round(TOP[2] + (BOTTOM[2] - TOP[2]) * v),
  ];
  if (maskable) {
    const k = 0.72;
    if (inClock(0.5 + (u - 0.5) / k, 0.5 + (v - 0.5) / k)) col = WHITE;
  } else if (inClock(u, v)) {
    col = WHITE;
  }
  return [col[0], col[1], col[2], 255];
}

function render(size, maskable) {
  const px = Buffer.alloc(size * size * 4);
  const N = 3;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < N; sy++) {
        for (let sx = 0; sx < N; sx++) {
          const u = (x + (sx + 0.5) / N) / size;
          const v = (y + (sy + 0.5) / N) / size;
          const c = sample(u, v, maskable);
          r += c[0] * c[3];
          g += c[1] * c[3];
          b += c[2] * c[3];
          a += c[3];
        }
      }
      const i = (y * size + x) * 4;
      if (a > 0) {
        px[i] = Math.round(r / a);
        px[i + 1] = Math.round(g / a);
        px[i + 2] = Math.round(b / a);
        px[i + 3] = Math.round(a / (N * N));
      }
    }
  }
  return px;
}

writeFileSync(resolve(outDir, 'icon-192.png'), encodePng(192, render(192, false)));
writeFileSync(resolve(outDir, 'icon-512.png'), encodePng(512, render(512, false)));
writeFileSync(resolve(outDir, 'icon-maskable-512.png'), encodePng(512, render(512, true)));
console.log('Icons generated in', outDir);
