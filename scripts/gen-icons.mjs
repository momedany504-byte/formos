// Generates the PWA manifest PNG icons from scratch (no external deps):
// solid #0A0D10 background with a cyan border ring and green bar accent.
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function makePng(size, maskable) {
  const px = Buffer.alloc(size * size * 4);
  const bg = [0x0a, 0x0d, 0x10];
  const cyan = [0x06, 0xb6, 0xd4];
  const green = [0x22, 0xc5, 0x5e];
  const pad = maskable ? Math.round(size * 0.18) : Math.round(size * 0.06);
  const barY = Math.round(size * 0.46);
  const barH = Math.round(size * 0.08);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const inBorder = x >= pad && x < size - pad && y >= pad && y < size - pad;
      const edge = inBorder && (x < pad + 6 || x >= size - pad - 6 || y < pad + 6 || y >= size - pad - 6);
      const inBar = x >= size * 0.28 && x < size * 0.72 && y >= barY && y < barY + barH;
      let [r, g, b] = bg;
      if (edge) [r, g, b] = cyan;
      if (inBar && !edge) [r, g, b] = green;
      px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 0xff;
    }
  }
  // PNG: IHDR + IDAT + IEND, filter byte 0 per scanline
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    px.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync('public/icons', { recursive: true });
writeFileSync('public/icons/icon-192.png', makePng(192, false));
writeFileSync('public/icons/icon-512.png', makePng(512, false));
writeFileSync('public/icons/icon-512-maskable.png', makePng(512, true));
console.log('icons written');