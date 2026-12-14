#!/usr/bin/env node
/**
 * Ships the bottle photography inside the app instead of hot-linking the supplier CDN.
 *
 *   node scripts/optimize-bottle-images.mjs [--cache <dir>]
 *
 * Reads every image URL in shared/content/bottles.generated.ts, downloads the originals
 * (transparent PNGs, ~1.7 MB each) into a cache folder outside the repo, then for each:
 * trims the empty transparent margin so every bottle fills its frame the same way, fits it
 * in a 900 px box and encodes WebP with alpha (~30 to 60 KB). Output goes to
 * mobile/assets/bottles/<short id>.webp, plus mobile/src/features/shop/bottle-images.generated.ts
 * mapping each Salsify image id to its bundled asset. Bottles keep their remote URL as a
 * fallback, so a feed update with new photos still renders before this script is re-run.
 *
 * Re-run after `npm run bottles` whenever the feed brings new photos. Cached originals are
 * reused, and assets no longer referenced are deleted.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CATALOG = join(ROOT, 'shared/content/bottles.generated.ts');
const OUT_DIR = join(ROOT, 'mobile/assets/bottles');
const MAP = join(ROOT, 'mobile/src/features/shop/bottle-images.generated.ts');

const BOX = 900; // longest side in px: sharp on a 3x phone hero, ~5x the card size
const QUALITY = 80;
const MAX_BYTES = 40 * 1024 * 1024;
const CONCURRENCY = 6;

const argv = process.argv.slice(2);
const cacheArg = argv.indexOf('--cache');
const CACHE = cacheArg >= 0 ? argv[cacheArg + 1] : join(tmpdir(), 'tequila-town-bottle-originals');
mkdirSync(CACHE, { recursive: true });
mkdirSync(OUT_DIR, { recursive: true });

// Only Salsify's image CDN, only plain public ids: nothing else gets fetched or written.
const URL_RE = /^https:\/\/images\.salsify\.com\/image\/upload\/s--[\w-]{6,16}--\/([a-z0-9]{8,64})\.png$/;
const imageId = (url) => URL_RE.exec(url)?.[1] ?? null;

const urls = [...new Set(readFileSync(CATALOG, 'utf8').match(/https:\/\/images\.salsify\.com\/[^"]+/g) ?? [])];
// Short file names keep repo paths well under Windows' 260-character limit.
const fileName = (id) => `${id.slice(0, 12)}.webp`;
const bad = urls.filter((u) => !imageId(u));
if (bad.length) {
  console.error('Refusing unexpected image URLs:\n  ' + bad.join('\n  '));
  process.exit(1);
}
if (new Set(urls.map((u) => fileName(imageId(u)))).size !== urls.length) {
  console.error('Two images share a short file name; lengthen fileName().');
  process.exit(1);
}

const isPng = (b) => b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;

async function download(url, file) {
  if (existsSync(file) && isPng(readFileSync(file))) return 'cached';
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(90_000), redirect: 'error' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const len = Number(res.headers.get('content-length') ?? 0);
      if (len > MAX_BYTES) throw new Error(`too large (${len} bytes)`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > MAX_BYTES || !isPng(buf)) throw new Error('not a PNG');
      writeFileSync(file, buf);
      return 'downloaded';
    } catch (e) {
      if (attempt >= 3) throw new Error(`${url}: ${e.message}`);
      await new Promise((r) => setTimeout(r, 1500 * attempt));
    }
  }
}

const WHITE = 242; // at or above: backdrop white
const SOFT = 212; // between SOFT and WHITE: anti-aliased edge, partly see-through

/**
 * A few "transparent background" files in the feed are flat on opaque white. Flood-fill the
 * white inward from the border (so white labels and glass inside the outline are untouched),
 * clear it, and feather the one-pixel rim so the bottle sits cleanly on a tinted backdrop.
 * Returns how many pixels were cleared (0 when the image already had a transparent border).
 */
function clearWhiteBackdrop(px, w, h) {
  const min3 = (p) => Math.min(px[p * 4], px[p * 4 + 1], px[p * 4 + 2]);
  const opaqueWhite = (p) => px[p * 4 + 3] > 200 && min3(p) >= WHITE;
  let border = 0;
  let whiteBorder = 0;
  const edge = [];
  for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x);
  for (let y = 1; y < h - 1; y++) edge.push(y * w, y * w + w - 1);
  for (const p of edge) {
    border++;
    if (opaqueWhite(p)) whiteBorder++;
  }
  if (whiteBorder / border < 0.5) return 0;

  const bg = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;
  for (const p of edge) if (!bg[p] && opaqueWhite(p)) (bg[p] = 1), (queue[tail++] = p);
  while (head < tail) {
    const p = queue[head++];
    const x = p % w;
    for (const n of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) {
      if (n >= 0 && n < w * h && !bg[n] && opaqueWhite(n)) (bg[n] = 1), (queue[tail++] = n);
    }
  }
  for (let p = 0; p < w * h; p++) {
    if (bg[p]) {
      px[p * 4 + 3] = 0;
      continue;
    }
    const x = p % w;
    const touchesBg = (x > 0 && bg[p - 1]) || (x < w - 1 && bg[p + 1]) || (p >= w && bg[p - w]) || (p + w < w * h && bg[p + w]);
    const m = min3(p);
    if (touchesBg && m > SOFT) px[p * 4 + 3] = Math.round((px[p * 4 + 3] * (WHITE - m)) / (WHITE - SOFT));
  }
  return tail;
}

async function optimize(src, dest) {
  // Read with fs: libvips can't open paths past Windows' 260-character limit.
  const { data: px, info: raw } = await sharp(readFileSync(src), { limitInputPixels: 150_000_000, failOn: 'error' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const cleared = clearWhiteBackdrop(px, raw.width, raw.height);
  // Trim against a fully transparent corner (a few stray edge pixels are tolerated).
  const { data, info } = await sharp(px, { raw: { width: raw.width, height: raw.height, channels: 4 } })
    .trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 8 })
    .png({ compressionLevel: 1 })
    .toBuffer({ resolveWithObject: true });
  const out = await sharp(data)
    .resize({ width: BOX, height: BOX, fit: 'inside', withoutEnlargement: true, kernel: 'lanczos3' })
    .webp({ quality: QUALITY, alphaQuality: 90, effort: 6, smartSubsample: true })
    .toBuffer({ resolveWithObject: true });
  writeFileSync(dest, out.data);
  return { bytes: out.data.length, width: out.info.width, height: out.info.height, trimmedFrom: `${info.width}x${info.height}`, cleared };
}

let next = 0;
let originalBytes = 0;
let outBytes = 0;
const done = [];
const counts = { cached: 0, downloaded: 0 };
async function worker() {
  while (next < urls.length) {
    const url = urls[next++];
    const id = imageId(url);
    const raw = join(CACHE, `${id}.png`);
    counts[await download(url, raw)]++;
    originalBytes += statSync(raw).size;
    const r = await optimize(raw, join(OUT_DIR, fileName(id)));
    outBytes += r.bytes;
    done.push({ id, ...r });
    if (done.length % 25 === 0) console.log(`  ${done.length}/${urls.length}`);
  }
}
console.log(`${urls.length} bottle images -> ${OUT_DIR}`);
await Promise.all(Array.from({ length: CONCURRENCY }, worker));

// Drop assets the catalog no longer references.
const keep = new Set(done.map((d) => fileName(d.id)));
const stale = readdirSync(OUT_DIR).filter((f) => f.endsWith('.webp') && !keep.has(f));
for (const f of stale) unlinkSync(join(OUT_DIR, f));

done.sort((a, b) => a.id.localeCompare(b.id));
const lines = [
  '// Generated by scripts/optimize-bottle-images.mjs. Do not edit by hand.',
  `// ${done.length} bottle photos, ${(outBytes / 1024 / 1024).toFixed(1)} MB as WebP (originals: ${(originalBytes / 1024 / 1024).toFixed(0)} MB of PNG).`,
  '// Keyed by the Salsify image id in each catalog URL; values are bundled assets with their pixel size.',
  'export const bottleImages: Record<string, { asset: number; width: number; height: number }> = {',
  ...done.map((d) => `  ${JSON.stringify(d.id)}: { asset: require('../../../assets/bottles/${fileName(d.id)}'), width: ${d.width}, height: ${d.height} },`),
  '};',
  '',
];
writeFileSync(MAP, lines.join('\n'));

const sizes = done.map((d) => d.bytes).sort((a, b) => a - b);
const kb = (n) => `${Math.round(n / 1024)} KB`;
console.log(`Done (${counts.downloaded} downloaded, ${counts.cached} from cache, ${stale.length} stale removed).`);
console.log(`Originals ${(originalBytes / 1024 / 1024).toFixed(1)} MB -> WebP ${(outBytes / 1024 / 1024).toFixed(1)} MB`);
console.log(`White backdrops cut out: ${done.filter((d) => d.cleared).map((d) => fileName(d.id)).join(', ') || 'none'}`);
console.log(`Per image: median ${kb(sizes[Math.floor(sizes.length / 2)])}, largest ${kb(sizes[sizes.length - 1])}, smallest ${kb(sizes[0])}`);
