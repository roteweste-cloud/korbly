import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const outDir = path.resolve(process.cwd(), 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

// CRC32 table for valid PNG chunks
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, combined, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter type 0
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }
  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function sdRoundedBox(px, py, bx, by, r) {
  const qx = Math.abs(px) - bx + r;
  const qy = Math.abs(py) - by + r;
  return (
    Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) +
    Math.min(Math.max(qx, qy), 0) -
    r
  );
}

function sdSegment(px, py, ax, ay, bx, by) {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const denom = bax * bax + bay * bay || 1;
  const h = Math.max(0, Math.min(1, (pax * bax + pay * bay) / denom));
  return Math.hypot(pax - bax * h, pay - bay * h);
}

function blend(dst, idx, r, g, b, alpha) {
  if (alpha <= 0) return;
  const a = Math.min(1, Math.max(0, alpha));
  const inv = 1 - a;
  dst[idx] = Math.round(dst[idx] * inv + r * a);
  dst[idx + 1] = Math.round(dst[idx + 1] * inv + g * a);
  dst[idx + 2] = Math.round(dst[idx + 2] * inv + b * a);
  dst[idx + 3] = Math.round(Math.min(255, dst[idx + 3] + 255 * a * (1 - dst[idx + 3] / 255)));
}

function renderIcon(size, maskable = false) {
  const buf = Buffer.alloc(size * size * 4);
  const aa = 1.35 / size;
  const inset = maskable ? 0.0 : 0.04;
  const radius = maskable ? 0.0 : 0.22;
  const scale = maskable ? 0.78 : 1.0;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size - 0.5;
      const v = (y + 0.5) / size - 0.5;
      const idx = (y * size + x) * 4;

      // Background squircle
      const bgDist = maskable
        ? -1
        : sdRoundedBox(u, v, 0.5 - inset, 0.5 - inset, radius);
      const bgAlpha = Math.max(0, Math.min(1, 0.5 - bgDist / aa));

      if (bgAlpha > 0) {
        // Emerald gradient from #10b981 (top-left) to #047857 (bottom-right)
        const t = Math.max(0, Math.min(1, (u + v + 1) * 0.5));
        const r = Math.round(16 * (1 - t) + 4 * t);
        const g = Math.round(185 * (1 - t) + 120 * t);
        const b = Math.round(129 * (1 - t) + 87 * t);
        buf[idx] = r;
        buf[idx + 1] = g;
        buf[idx + 2] = b;
        buf[idx + 3] = Math.round(bgAlpha * 255);
      }

      // Scaled motif coordinates
      const sx = u / scale;
      const sy = v / scale;

      // White basket body (trapezoid approximated by rounded box + angled top)
      const rimDist = sdSegment(sx, sy, -0.25, -0.02, 0.25, -0.02) - 0.035;
      const handleL = sdSegment(sx, sy, -0.15, -0.04, -0.05, -0.22) - 0.03;
      const handleR = sdSegment(sx, sy, 0.15, -0.04, 0.05, -0.22) - 0.03;
      const bodyDist = sdRoundedBox(sx, sy - 0.12, 0.2, 0.13, 0.05);

      const basketDist = Math.min(rimDist, handleL, handleR, bodyDist);
      const basketAlpha = Math.max(0, Math.min(1, 0.5 - basketDist / (aa / scale)));
      blend(buf, idx, 255, 255, 255, basketAlpha * bgAlpha);

      // Emerald checkmark inside basket body
      const chk1 = sdSegment(sx, sy, -0.08, 0.11, -0.01, 0.18) - 0.026;
      const chk2 = sdSegment(sx, sy, -0.01, 0.18, 0.11, 0.06) - 0.026;
      const chkDist = Math.min(chk1, chk2);
      const chkAlpha = Math.max(0, Math.min(1, 0.5 - chkDist / (aa / scale)));
      blend(buf, idx, 5, 150, 105, chkAlpha * bgAlpha);
    }
  }

  return encodePng(size, size, buf);
}

const files = [
  { name: 'apple-touch-icon-180.png', size: 180, maskable: false },
  { name: 'icon-192.png', size: 192, maskable: false },
  { name: 'icon-512.png', size: 512, maskable: false },
  { name: 'icon-maskable-512.png', size: 512, maskable: true },
];

for (const file of files) {
  const png = renderIcon(file.size, file.maskable);
  fs.writeFileSync(path.join(outDir, file.name), png);
  console.log(`Generated ${file.name} (${png.length} bytes)`);
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#10b981"/>
      <stop offset="100%" stop-color="#047857"/>
    </linearGradient>
  </defs>
  <rect x="6" y="6" width="116" height="116" rx="28" fill="url(#g)"/>
  <path d="M44 58 L56 32 M84 58 L72 32" stroke="#fff" stroke-width="8" stroke-linecap="round"/>
  <rect x="30" y="54" width="68" height="10" rx="5" fill="#fff"/>
  <path d="M36 64 L92 64 L85 96 C84 100 80 103 76 103 L52 103 C48 103 44 100 43 96 Z" fill="#fff"/>
  <path d="M51 82 L60 91 L78 73" fill="none" stroke="#059669" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`;
fs.writeFileSync(path.join(outDir, 'favicon.svg'), svg, 'utf8');
console.log('Generated favicon.svg');

// Optional Android Launcher-Icons erzeugen, falls Capacitor Android-Projekt existiert
const androidResDir = path.resolve(process.cwd(), 'android', 'app', 'src', 'main', 'res');
if (fs.existsSync(androidResDir)) {
  const mipmaps = [
    { dir: 'mipmap-mdpi', size: 48 },
    { dir: 'mipmap-hdpi', size: 72 },
    { dir: 'mipmap-xhdpi', size: 96 },
    { dir: 'mipmap-xxhdpi', size: 144 },
    { dir: 'mipmap-xxxhdpi', size: 192 },
  ];
  for (const mm of mipmaps) {
    const mmDir = path.join(androidResDir, mm.dir);
    fs.mkdirSync(mmDir, { recursive: true });
    const squarePng = renderIcon(mm.size, true);
    const roundPng = renderIcon(mm.size, false);
    fs.writeFileSync(path.join(mmDir, 'ic_launcher.png'), roundPng);
    fs.writeFileSync(path.join(mmDir, 'ic_launcher_round.png'), roundPng);
    fs.writeFileSync(path.join(mmDir, 'ic_launcher_foreground.png'), squarePng);
    console.log(`Generated Android ${mm.dir} icons (${mm.size}px)`);
  }
}
