import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const outDir = path.resolve(process.cwd(), 'public', 'icons');
const masterPath = path.resolve(process.cwd(), 'assets', 'icon-master.png');
const androidResDir = path.resolve(process.cwd(), 'android', 'app', 'src', 'main', 'res');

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

function paethPredictor(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function readPngHeaderSize(buf) {
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

function decodePng(buf) {
  const PNG_SIG = [137, 80, 78, 71, 13, 10, 26, 10];
  for (let i = 0; i < 8; i++) {
    if (buf[i] !== PNG_SIG[i]) {
      throw new Error('Not a valid PNG file');
    }
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 8;
  let colorType = 6;
  const idatChunks = [];

  while (offset < buf.length) {
    const len = buf.readUInt32BE(offset);
    const type = buf.subarray(offset + 4, offset + 8).toString('ascii');
    const data = buf.subarray(offset + 8, offset + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === 'IDAT') {
      idatChunks.push(data);
    } else if (type === 'IEND') {
      break;
    }
    offset += 12 + len;
  }

  if (bitDepth !== 8 || (colorType !== 6 && colorType !== 2)) {
    throw new Error(`Unsupported PNG format (bitDepth=${bitDepth}, colorType=${colorType})`);
  }

  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  const inflated = zlib.inflateSync(Buffer.concat(idatChunks));
  const raw = Buffer.alloc(height * stride);

  for (let y = 0; y < height; y++) {
    const inRow = y * (stride + 1);
    const filter = inflated[inRow];
    const outRow = y * stride;
    for (let x = 0; x < stride; x++) {
      const filt = inflated[inRow + 1 + x];
      const a = x >= bpp ? raw[outRow + x - bpp] : 0;
      const b = y > 0 ? raw[outRow - stride + x] : 0;
      const c = y > 0 && x >= bpp ? raw[outRow - stride + x - bpp] : 0;
      let val = filt;
      if (filter === 1) val = (filt + a) & 0xff;
      else if (filter === 2) val = (filt + b) & 0xff;
      else if (filter === 3) val = (filt + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) val = (filt + paethPredictor(a, b, c)) & 0xff;
      raw[outRow + x] = val;
    }
  }

  if (bpp === 4) {
    return { width, height, rgba: raw };
  }

  const rgba = Buffer.alloc(width * height * 4);
  for (let i = 0, j = 0; i < raw.length; i += 3, j += 4) {
    rgba[j] = raw[i];
    rgba[j + 1] = raw[i + 1];
    rgba[j + 2] = raw[i + 2];
    rgba[j + 3] = 255;
  }
  return { width, height, rgba };
}

/**
 * Hochwertiges Area-/Box-Resampling (mit optionalem Inset-Zoom für Maskable/Adaptive Safe-Zone)
 */
function resampleRgba(src, targetW, targetH, contentScale = 1.0) {
  const dst = Buffer.alloc(targetW * targetH * 4);
  const srcW = src.width;
  const srcH = src.height;
  const srcBuf = src.rgba;

  // Wenn contentScale < 1, wird das Motiv leicht eingezoomt und mit Randpixel-Clamping gefüllt
  const mapCoord = (coord, dstSize, srcSize) => {
    const norm = (coord + 0.5) / dstSize - 0.5;
    const scaled = norm / contentScale + 0.5;
    return Math.max(0, Math.min(srcSize - 0.0001, scaled * srcSize));
  };

  for (let dy = 0; dy < targetH; dy++) {
    const sy0 = mapCoord(dy - 0.5, targetH, srcH);
    const sy1 = mapCoord(dy + 0.5, targetH, srcH);
    const iy0 = Math.max(0, Math.floor(sy0));
    const iy1 = Math.min(srcH - 1, Math.floor(sy1));

    for (let dx = 0; dx < targetW; dx++) {
      const sx0 = mapCoord(dx - 0.5, targetW, srcW);
      const sx1 = mapCoord(dx + 0.5, targetW, srcW);
      const ix0 = Math.max(0, Math.floor(sx0));
      const ix1 = Math.min(srcW - 1, Math.floor(sx1));

      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let aSum = 0;
      let wSum = 0;

      for (let sy = iy0; sy <= iy1; sy++) {
        const wy = Math.min(sy + 1, sy1) - Math.max(sy, sy0);
        const yWeight = wy > 0 ? wy : 1;
        for (let sx = ix0; sx <= ix1; sx++) {
          const wx = Math.min(sx + 1, sx1) - Math.max(sx, sx0);
          const w = (wx > 0 ? wx : 1) * yWeight;
          const sIdx = (sy * srcW + sx) * 4;
          const alpha = srcBuf[sIdx + 3] / 255;
          rSum += srcBuf[sIdx] * alpha * w;
          gSum += srcBuf[sIdx + 1] * alpha * w;
          bSum += srcBuf[sIdx + 2] * alpha * w;
          aSum += srcBuf[sIdx + 3] * w;
          wSum += w;
        }
      }

      const dIdx = (dy * targetW + dx) * 4;
      if (aSum > 0 && wSum > 0) {
        const avgAlpha = aSum / wSum;
        const factor = 255 / aSum;
        dst[dIdx] = Math.min(255, Math.round(rSum * factor));
        dst[dIdx + 1] = Math.min(255, Math.round(gSum * factor));
        dst[dIdx + 2] = Math.min(255, Math.round(bSum * factor));
        dst[dIdx + 3] = Math.min(255, Math.round(avgAlpha));
      }
    }
  }
  return { width: targetW, height: targetH, rgba: dst };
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

function applyMask(img, shape = 'squircle') {
  if (shape === 'none') return img;
  const { width, height, rgba } = img;
  const out = Buffer.from(rgba);
  const aa = 1.4 / Math.min(width, height);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width - 0.5;
      const v = (y + 0.5) / height - 0.5;
      let dist = -1;
      if (shape === 'squircle') {
        dist = sdRoundedBox(u, v, 0.465, 0.465, 0.215);
      } else if (shape === 'circle') {
        dist = Math.hypot(u, v) - 0.465;
      }
      const alpha = Math.max(0, Math.min(1, 0.5 - dist / aa));
      const idx = (y * width + x) * 4;
      out[idx + 3] = Math.round(out[idx + 3] * alpha);
    }
  }
  return { width, height, rgba: out };
}

function renderSplashScreen(master, width, height) {
  const buf = Buffer.alloc(width * height * 4);
  const cx = width * 0.5;
  const cy = height * 0.5;
  const maxDist = Math.hypot(cx, cy) || 1;

  // Sanfter, moderner Smaragd-Hauch Hintergrund (#ffffff innen -> #ecfdf5 außen)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const d = Math.min(1, Math.hypot(x - cx, y - cy) / maxDist);
      const t = Math.pow(d, 1.3);
      const idx = (y * width + x) * 4;
      buf[idx] = Math.round(252 * (1 - t) + 236 * t);
      buf[idx + 1] = Math.round(254 * (1 - t) + 253 * t);
      buf[idx + 2] = Math.round(253 * (1 - t) + 245 * t);
      buf[idx + 3] = 255;
    }
  }

  const iconSize = Math.max(96, Math.round(Math.min(width, height) * 0.28));
  const icon = applyMask(resampleRgba(master, iconSize, iconSize, 1.0), 'squircle');
  const ox = Math.round((width - iconSize) * 0.5);
  const oy = Math.round((height - iconSize) * 0.5);

  // Weicher Schatten unter dem App-Symbol
  const shadowOffsetY = Math.round(iconSize * 0.05);
  const aa = 1.4 / iconSize;
  for (let y = 0; y < iconSize + shadowOffsetY * 2; y++) {
    const py = oy + y - shadowOffsetY;
    if (py < 0 || py >= height) continue;
    for (let x = -shadowOffsetY; x < iconSize + shadowOffsetY; x++) {
      const px = ox + x;
      if (px < 0 || px >= width) continue;
      const u = (x + 0.5) / iconSize - 0.5;
      const v = (y - shadowOffsetY * 1.5 + 0.5) / iconSize - 0.5;
      const d = sdRoundedBox(u, v, 0.45, 0.45, 0.215);
      const sAlpha = Math.max(0, Math.min(1, 0.5 - d / (aa * 8))) * 0.14;
      if (sAlpha <= 0) continue;
      const idx = (py * width + px) * 4;
      const inv = 1 - sAlpha;
      buf[idx] = Math.round(buf[idx] * inv + 4 * sAlpha);
      buf[idx + 1] = Math.round(buf[idx + 1] * inv + 75 * sAlpha);
      buf[idx + 2] = Math.round(buf[idx + 2] * inv + 55 * sAlpha);
    }
  }

  // App-Symbol drüber blenden
  for (let y = 0; y < iconSize; y++) {
    const py = oy + y;
    if (py < 0 || py >= height) continue;
    for (let x = 0; x < iconSize; x++) {
      const px = ox + x;
      if (px < 0 || px >= width) continue;
      const sIdx = (y * iconSize + x) * 4;
      const a = icon.rgba[sIdx + 3] / 255;
      if (a <= 0) continue;
      const inv = 1 - a;
      const dIdx = (py * width + px) * 4;
      buf[dIdx] = Math.round(buf[dIdx] * inv + icon.rgba[sIdx] * a);
      buf[dIdx + 1] = Math.round(buf[dIdx + 1] * inv + icon.rgba[sIdx + 1] * a);
      buf[dIdx + 2] = Math.round(buf[dIdx + 2] * inv + icon.rgba[sIdx + 2] * a);
    }
  }

  return encodePng(width, height, buf);
}

if (!fs.existsSync(masterPath)) {
  throw new Error(`Master icon missing at ${masterPath}`);
}

const master = decodePng(fs.readFileSync(masterPath));
console.log(`Loaded master icon: ${master.width}x${master.height}`);

const pwaFiles = [
  { name: 'icon-512.png', size: 512, shape: 'squircle', scale: 1.0 },
  { name: 'icon-192.png', size: 192, shape: 'squircle', scale: 1.0 },
  { name: 'icon-maskable-512.png', size: 512, shape: 'none', scale: 0.9 },
  { name: 'apple-touch-icon-180.png', size: 180, shape: 'none', scale: 0.96 },
];

for (const file of pwaFiles) {
  const img = applyMask(resampleRgba(master, file.size, file.size, file.scale), file.shape);
  const png = encodePng(img.width, img.height, img.rgba);
  fs.writeFileSync(path.join(outDir, file.name), png);
  console.log(`Generated ${file.name} (${png.length} bytes)`);
}

// Hochwertiges mehrschichtiges Vektor-Favicon passend zum neuen Master-Icon
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#10b981"/>
      <stop offset="55%" stop-color="#059669"/>
      <stop offset="100%" stop-color="#047857"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="48%" r="46%">
      <stop offset="0%" stop-color="#34d399" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#047857" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="basket" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="100%" stop-color="#f3efe4"/>
    </linearGradient>
    <filter id="shadow" x="-15%" y="-15%" width="130%" height="140%">
      <feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#022c22" flood-opacity="0.28"/>
    </filter>
  </defs>
  <rect x="4" y="4" width="120" height="120" rx="28" fill="url(#bg)"/>
  <rect x="4" y="4" width="120" height="120" rx="28" fill="url(#glow)"/>

  <!-- Frisches Blatt & Obst hinter dem Korbrand -->
  <path d="M35 55 C31 41 37 33 49 38 C53 45 50 53 42 56 Z" fill="#6ee7b7"/>
  <path d="M39 43 L44 53 M42 47 L47 44" stroke="#059669" stroke-width="2" stroke-linecap="round"/>
  <path d="M68 55 C68 42 86 41 90 55 Z" fill="#fb7185"/>
  <path d="M81 40 C83 36 87 35 89 37 C87 41 83 41 81 40 Z" fill="#6ee7b7"/>

  <g filter="url(#shadow)">
    <!-- Korbkörper -->
    <path d="M32 60 L96 60 L88 94 C87 99 83 102 78 102 L50 102 C45 102 41 99 40 94 Z" fill="url(#basket)"/>
    <!-- Korbrand -->
    <rect x="26" y="53" width="76" height="10" rx="5" fill="#ffffff"/>
    <!-- Henkel -->
    <path d="M46 57 L58 34 C61 29 67 29 70 34 L82 57" fill="none" stroke="#fffdf8" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/>
  </g>

  <!-- Subtile Rillen & Smaragd-Häkchen-Siegel -->
  <path d="M43 72 H85 M45 81 H83 M47 90 H81" stroke="#e7e1d2" stroke-width="2.2" stroke-linecap="round"/>
  <circle cx="64" cy="80" r="14" fill="#059669" stroke="#ffffff" stroke-width="2"/>
  <path d="M57 80.5 L62 85.5 L72 74.5" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`;
fs.writeFileSync(path.join(outDir, 'favicon.svg'), svg, 'utf8');
console.log('Generated favicon.svg');

if (fs.existsSync(androidResDir)) {
  const mipmaps = [
    { dir: 'mipmap-mdpi', launcherSize: 48, fgSize: 108 },
    { dir: 'mipmap-hdpi', launcherSize: 72, fgSize: 162 },
    { dir: 'mipmap-xhdpi', launcherSize: 96, fgSize: 216 },
    { dir: 'mipmap-xxhdpi', launcherSize: 144, fgSize: 324 },
    { dir: 'mipmap-xxxhdpi', launcherSize: 192, fgSize: 432 },
  ];
  for (const mm of mipmaps) {
    const mmDir = path.join(androidResDir, mm.dir);
    fs.mkdirSync(mmDir, { recursive: true });
    const squircle = applyMask(resampleRgba(master, mm.launcherSize, mm.launcherSize, 1.0), 'squircle');
    const round = applyMask(resampleRgba(master, mm.launcherSize, mm.launcherSize, 1.0), 'circle');
    // Adaptive Icon Foreground: 108dp canvas; Motiv sitzt bereits sauber in innerer 60%-Safe-Zone
    const fg = resampleRgba(master, mm.fgSize, mm.fgSize, 0.92);

    fs.writeFileSync(path.join(mmDir, 'ic_launcher.png'), encodePng(squircle.width, squircle.height, squircle.rgba));
    fs.writeFileSync(path.join(mmDir, 'ic_launcher_round.png'), encodePng(round.width, round.height, round.rgba));
    fs.writeFileSync(path.join(mmDir, 'ic_launcher_foreground.png'), encodePng(fg.width, fg.height, fg.rgba));
    console.log(`Generated Android ${mm.dir} (${mm.launcherSize}px / fg ${mm.fgSize}px)`);
  }

  // Alle Splash-Screens mit dem neuen Korbly-Branding ersetzen
  const resEntries = fs.readdirSync(androidResDir, { withFileTypes: true });
  for (const entry of resEntries) {
    if (!entry.isDirectory() || !entry.name.startsWith('drawable')) continue;
    const splashFile = path.join(androidResDir, entry.name, 'splash.png');
    if (!fs.existsSync(splashFile)) continue;
    const { width, height } = readPngHeaderSize(fs.readFileSync(splashFile));
    const splashPng = renderSplashScreen(master, width, height);
    fs.writeFileSync(splashFile, splashPng);
    console.log(`Generated branded splash ${entry.name}/splash.png (${width}x${height})`);
  }
}

/**
 * Erzeugt eine Windows-.ico-Datei (Multi-Resolution PNG-in-ICO, kompatibel ab Windows Vista / Tauri / NSIS)
 */
function encodeIco(pngBuffersWithSize) {
  const count = pngBuffersWithSize.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // Reserved
  header.writeUInt16LE(1, 2); // Type: 1 = ICO
  header.writeUInt16LE(count, 4);

  const dirEntries = [];
  let offset = 6 + count * 16;

  for (const { size, data } of pngBuffersWithSize) {
    const entry = Buffer.alloc(16);
    entry[0] = size >= 256 ? 0 : size; // width (0 = 256)
    entry[1] = size >= 256 ? 0 : size; // height (0 = 256)
    entry[2] = 0; // color palette
    entry[3] = 0; // reserved
    entry.writeUInt16LE(1, 4); // color planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += data.length;
  }

  return Buffer.concat([header, ...dirEntries, ...pngBuffersWithSize.map((p) => p.data)]);
}

const tauriIconsDir = path.resolve(process.cwd(), 'src-tauri', 'icons');
if (fs.existsSync(path.resolve(process.cwd(), 'src-tauri'))) {
  fs.mkdirSync(tauriIconsDir, { recursive: true });
  const tauriPngs = [
    { name: '32x32.png', size: 32 },
    { name: '128x128.png', size: 128 },
    { name: '128x128@2x.png', size: 256 },
    { name: 'icon.png', size: 512 },
  ];
  for (const file of tauriPngs) {
    const img = applyMask(resampleRgba(master, file.size, file.size, 1.0), 'squircle');
    const png = encodePng(img.width, img.height, img.rgba);
    fs.writeFileSync(path.join(tauriIconsDir, file.name), png);
    console.log(`Generated Tauri ${file.name} (${png.length} bytes)`);
  }

  const icoSizes = [16, 32, 48, 64, 128, 256];
  const icoFrames = icoSizes.map((size) => {
    const img = applyMask(resampleRgba(master, size, size, 1.0), 'squircle');
    return { size, data: encodePng(img.width, img.height, img.rgba) };
  });
  const icoBuf = encodeIco(icoFrames);
  fs.writeFileSync(path.join(tauriIconsDir, 'icon.ico'), icoBuf);
  console.log(`Generated Tauri icon.ico (${icoBuf.length} bytes)`);
}
