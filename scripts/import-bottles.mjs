#!/usr/bin/env node
/**
 * Imports the Proximo product feed (a Salsify CSV export) into the El Mercado bottle shop.
 *
 *   node scripts/import-bottles.mjs "<path>/Tequila Town Proximo Agave Products.csv"
 *   node scripts/import-bottles.mjs <csv> --report     # also print a review of every product
 *
 * Writes shared/content/bottles.generated.ts. The CSV itself stays out of git: it carries
 * distributor codes and logistics data, and only consumer-facing fields are emitted here.
 * Prices are not in the feed; they live in shared/content/bottle-prices.ts, which this
 * script never touches, so re-importing an updated feed keeps them.
 *
 * The feed lists one row per SKU (case configs, tray packs, market variants). Rows are
 * grouped into one product per brand + variant + flavor, with each distinct consumer size
 * (750 ml, 1.75 L, 10 × 50 ml ...) offered as a size option.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'shared/content/bottles.generated.ts');

const args = process.argv.slice(2);
const csvPath = args.find((a) => !a.startsWith('--'));
const REPORT = args.includes('--report');
if (!csvPath) {
  console.error('Usage: node scripts/import-bottles.mjs <products.csv> [--report]');
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Decoding. Salsify exports from Excel arrive as UTF-8, Windows-1252 or DOS code page 850.
// ---------------------------------------------------------------------------
const CP850_HIGH =
  'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜø£Ø×ƒáíóúñÑªº¿®¬½¼¡«»░▒▓│┤ÁÂÀ©╣║╗╝¢¥┐└┴┬├─┼ãÃ╚╔╩╦╠═╬¤ðÐÊËÈıÍÎÏ┘┌█▄¦Ì▀ÓßÔÒõÕµþÞÚÛÙýÝ¯´\u00ad±‗¾¶§÷¸°¨·¹³²■\u00a0';

function decode(buf) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buf);
  } catch {
    // ñ is 0xA4 in cp850 and 0xF1 in cp1252: whichever shows up more often wins.
    let dos = 0;
    let win = 0;
    for (const b of buf) {
      if (b === 0xa4) dos++;
      else if (b === 0xf1) win++;
    }
    if (win > dos) return new TextDecoder('windows-1252').decode(buf);
    let s = '';
    for (const b of buf) s += b < 0x80 ? String.fromCharCode(b) : CP850_HIGH[b - 0x80];
    return s;
  }
}

/** RFC 4180 parser (quoted fields may contain commas, quotes and newlines). */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  const header = rows.shift().map((h) => h.trim());
  return rows.filter((r) => r.some((v) => v.trim())).map((r) => Object.fromEntries(header.map((h, i) => [h, (r[i] ?? '').trim()])));
}

// ---------------------------------------------------------------------------
// Text cleanup. The export replaced ®, ™, ©, curly quotes and dashes with "?".
// House style: no em or en dashes anywhere in copy.
// ---------------------------------------------------------------------------
const leftovers = new Set();

function clean(raw, { name = false } = {}) {
  if (!raw) return '';
  let t = raw
    .replace(/\r\n?/g, '\n')
    .replace(/[\u00a0\u2000-\u200b\u202f]/g, ' ')
    .replace(/[®™]/g, '')
    .replace(/\s*--\s*/g, ', '); // "tequila -- made with" (a typed em dash)
  t = t
    .replace(/(\d)\s*[?–—]\s*(\d)/g, '$1 to $2') // aged 2?4 months
    .replace(/(^|\s)\?(?=\d{4}\b)/g, '$1©') // ?2026 Proximo
    .replace(/OLINAL\?/g, 'OLINALÁ')
    .replace(/(\p{L})\?{1,2}(s|t|ll|re|ve|d|m)\b/gu, "$1'$2") // world?s, it?s
    .replace(/(^|[\s(])\?(\S(?:[^?\n]{0,60}?\S)?)\?(?=[\s.,;:!)]|$)/gu, '$1"$2"') // ?tequilero?
    .replace(/([.!])\?(?=\s|$)/g, '$1') // closing quote after a sentence
    .replace(/([.!)])\s+\?\s+/g, '$1 ') // ". ? Share" (a stray dash between sentences)
    .replace(/\s+[?–—]\s+/g, ', ') // "ABV ? 25.4 proof", "brand ? Jose Cuervo"
    .replace(/([\p{L}\d)])[?–—](?=\p{L})/gu, '$1, ') // entertaining?just
    .replace(/(\S)\?(?=[\s,.;:)!"]|$)/gu, '$1') // trademarks: 1800?, Especial?
    .replace(/(^|\s)\?(?=\s|$)/g, '$1')
    .replace(/[–—]/g, ', ');
  // A spaced hyphen in running copy is a dash in disguise. In names it is a separator (NAME_FIXES).
  if (!name) {
    t = t
      .replace(/\s+-\s+(?=\p{Lu})/gu, '. ')
      .replace(/\s+-\s+/g, ', ')
      .replace(/(\([^()]*\bproof\))[ \t]+(?=[\p{Lu}\d])/giu, '$1. '); // "(40% ABV, 80 proof) 1800 has"
  }
  t = t
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\s+([,.;:!)])/g, '$1')
    .replace(/,\s*,/g, ',')
    .replace(/\.\s*\./g, '.')
    .trim();
  if (t.includes('?')) leftovers.add(t.slice(Math.max(0, t.indexOf('?') - 40), t.indexOf('?') + 30));
  return t;
}

// ---------------------------------------------------------------------------
// Catalog vocabulary
// ---------------------------------------------------------------------------
const BRANDS = [
  { id: 'reserva', match: /^Reserva de la Familia/i },
  { id: 'dobel', match: /^Maestro Dobel/i },
  { id: '1800', match: /^1800/ },
  { id: 'centenario', match: /^Gran Centenario/i },
  { id: 'cuervo', match: /^Jose Cuervo/i },
];
const brandOf = (b) => BRANDS.find((x) => x.match.test(b))?.id ?? fail(`Unknown brand "${b}"`);
const BRAND_RANK = Object.fromEntries(BRANDS.map((b, i) => [b.id, i]));

const CATEGORY_ORDER = ['blanco', 'reposado', 'anejo', 'extra-anejo', 'cristalino', 'gold', 'flavored', 'cocktails', 'mixers'];

function categorize(r) {
  const cat = r['Category'];
  const sub = clean(r['Sub Category']);
  if (/^Tequila$/i.test(cat)) {
    if (/^Blanco/i.test(sub)) return { category: 'blanco', type: 'Blanco' };
    if (/^Reposado/i.test(sub)) return { category: 'reposado', type: 'Reposado' };
    if (/^Añejo/i.test(sub)) return { category: 'anejo', type: 'Añejo' };
    if (/^Extra Añejo/i.test(sub)) return { category: 'extra-anejo', type: 'Extra Añejo' };
    if (/^Cristalino Extra/i.test(sub)) return { category: 'cristalino', type: 'Cristalino Extra Añejo' };
    if (/^Cristalino/i.test(sub)) return { category: 'cristalino', type: 'Cristalino' };
    if (/^Gold/i.test(sub)) return { category: 'gold', type: 'Gold' };
    if (/^Flavored/i.test(sub)) return { category: 'flavored', type: 'Flavored tequila' };
  }
  if (/^Prepared Cocktails$/i.test(cat)) {
    return { category: 'cocktails', type: /drink/i.test(sub) ? 'Ready to drink' : 'Ready to serve' };
  }
  if (/^Mix$/i.test(cat)) {
    if (/nectar/i.test(r['Variant'])) return { category: 'mixers', type: 'Agave nectar' };
    return { category: 'mixers', type: /1%/.test(sub) ? 'Margarita mix, 1% ABV' : 'Margarita mix' };
  }
  return fail(`Unmapped category "${cat} / ${sub}" for ${r['Display Name']}`);
}

/** Hand-tuned names where the feed's variant name reads awkwardly on a product card. */
const NAME_FIXES = [
  [/^Tequila (Blanco|Reposado)\s+(?:-\s+)?((?:Carolina|Detroit|Miami|Houston|Jacksonville|New York|Los Angeles|Raiders|San Francisco|Chicago).*)$/, '$1 $2 Edition'],
  [/^Tri-Nation Fútbol Reposado Tequila$/, 'Reposado Tri-Nation Fútbol Edition'],
  [/\bFutbol\b/g, 'Fútbol'],
  [/^Tequila Coconut$/, 'Coconut Tequila'],
  [/^Coconut, Cucumber & Jalapeño, and Blanco$/, 'Flavored Tequila Trio'],
  [/^Colección Friedberg$/, 'Colección Friedeberg'],
  [/ONORA - LACA DE OLINALÁ$/, 'Onora Laca de Olinalá'],
  [/\bOrganico\b/, 'Orgánico'],
  [/\+ \(2\) /, '+ Two '],
  [/\s+-\s+/g, ' '],
  [/\s{2,}/g, ' '],
];

function productName(variant, flavor) {
  let name = clean(variant, { name: true }).replace(/^1800\s+/, '');
  const f = clean(flavor, { name: true });
  const words = (s) => s.toLowerCase().split(/[^\p{L}\d]+/u).filter(Boolean);
  if (f && !f.includes(',') && !words(f).every((w) => words(name).includes(w))) name = `${name} ${f}`;
  for (const [re, to] of NAME_FIXES) name = name.replace(re, to);
  return name.trim();
}

const slug = (s) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/\+/g, ' with ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

// Sizes: "750 ml", "1.75 L", "23.28 oz", with "10 × 50 ml" for multipacks.
function volumeMl(size) {
  const m = /([\d.]+)\s*(ml|l|oz)\b/i.exec(size);
  if (!m) return 0;
  const n = Number(m[1]);
  return m[2].toLowerCase() === 'l' ? n * 1000 : m[2].toLowerCase() === 'oz' ? n * 29.5735 : n;
}

function formatSize(raw) {
  const m = /([\d.]+)\s*(ml|l|oz)\b/i.exec(raw);
  if (!m) return clean(raw);
  const unit = m[2].toLowerCase();
  return `${Number(m[1])} ${unit === 'l' ? 'L' : unit}`;
}

function offering(r) {
  const size = formatSize(r['Size']);
  const pack = /(\d+)\s*x\s*[\d.]+\s*(?:ml|l|oz)\b/i.exec(r['Display Name']);
  const n = pack ? Number(pack[1]) : 1;
  const can = /alum|can/i.test(r['Material']);
  const label = n > 1 ? `${n} × ${size}${can ? ' cans' : ''}` : `${size}${can ? ' can' : ''}`;
  return { label, ml: volumeMl(size) * n, unitMl: volumeMl(size) };
}

const IMAGE_HOST = 'https://images.salsify.com/';
function image(r) {
  for (const k of ['Front Bottle Transparent Background Image', 'Front Bottle Image']) {
    const u = (r[k] ?? '').split(/[\s|,]+/)[0].trim();
    if (u.startsWith(IMAGE_HOST) && /^[\w:/.\-]+$/.test(u)) return u;
  }
  return null;
}

function tastingNotes(raw) {
  const t = clean(raw);
  if (!t) return [];
  const re = /\b(Color|Colour|Appearance|Aroma|Nose|Flavor|Flavour|Taste|Palate|Body|Finish|Mouthfeel)\s*:\s*/gi;
  const parts = [];
  let m;
  let last = null;
  while ((m = re.exec(t))) {
    if (last) parts.push([last.label, t.slice(last.end, m.index)]);
    last = { label: m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(), end: re.lastIndex };
  }
  if (last) parts.push([last.label, t.slice(last.end)]);
  if (!parts.length) return [['Notes', t.replace(/\n+/g, ' ')]];
  return parts
    .map(([label, text]) => [label.replace('Colour', 'Color').replace('Flavour', 'Flavor'), text.replace(/\s+/g, ' ').replace(/[\s,;]+$/, '').trim()])
    .map(([label, text]) => [label, /[.!]$/.test(text) ? text : `${text}.`])
    .filter(([, text]) => text.length > 1);
}

const sentence = (s) => (s && !/[.!]$/.test(s) ? `${s}.` : s);

function fail(msg) {
  console.error(msg);
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Build
// ---------------------------------------------------------------------------
const rows = parseCsv(decode(readFileSync(csvPath)));
if (!rows.length || !('Display Name' in rows[0]) || !('Variant' in rows[0])) fail('This does not look like the Proximo product export.');

const families = new Map();
for (const r of rows) {
  const key = [r['Brand'], r['Variant'], r['Flavor']].map((v) => clean(v).toLowerCase()).join('|');
  if (!families.has(key)) families.set(key, []);
  families.get(key).push(r);
}

const mode = (xs) => {
  const c = new Map();
  for (const x of xs) c.set(x, (c.get(x) ?? 0) + 1);
  return [...c.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
};

const aboutTexts = [];
const aboutIndex = (t) => {
  if (!t) return -1;
  let i = aboutTexts.indexOf(t);
  if (i < 0) i = aboutTexts.push(t) - 1;
  return i;
};

const products = [];
const ids = new Set();
for (const rs of families.values()) {
  // Representative row: active, single unit, prefer the 750 ml.
  const score = (r) => (/^ZB/.test(r['SAP Status']) ? 4 : 0) + (/tray|cluster/i.test(r['Display Name']) ? 0 : 2) + (/^750/.test(r['Size']) ? 1 : 0);
  const rep = [...rs].sort((a, b) => score(b) - score(a))[0];
  const brand = brandOf(clean(rep['Brand']));
  const { category, type } = categorize(rep);
  const name = productName(rep['Variant'], rep['Flavor']);
  const gift = rs.some((r) => /^yes$/i.test(r['VAP/Gift Pack']));
  const limited = rs.some((r) => /^yes$/i.test(r['Limited Edition/LTO']));

  const id = `${brand}-${slug(name)}`;
  if (ids.has(id)) fail(`Duplicate product id ${id}`);
  ids.add(id);

  // One size option per distinct consumer offering; tray packs and market duplicates collapse.
  const sizes = new Map();
  for (const r of [...rs].sort((a, b) => score(b) - score(a))) {
    const o = offering(r);
    if (!sizes.has(o.label)) sizes.set(o.label, { ...o, image: image(r) });
  }
  // Single bottles smallest to largest, then multipacks.
  const sizeList = [...sizes.values()].sort((a, b) => Number(a.ml !== a.unitMl) - Number(b.ml !== b.unitMl) || a.ml - b.ml);
  const mainImage = sizeList.find((s) => /^750 ml/.test(s.label))?.image ?? image(rep) ?? sizeList.find((s) => s.image)?.image;
  if (!mainImage) fail(`No image for ${name}`);

  const num = (v) => (v === '' ? NaN : Number(v));
  const abvs = rs.map((r) => num(r['ABV (percent)'])).filter((n) => Number.isFinite(n) && n >= 0 && n <= 100);
  const abv = abvs.length ? Number(mode(abvs)) : null;
  const proofs = rs.map((r) => num(r['Proof'])).filter((n) => Number.isFinite(n) && n > 0);
  const highlights = [...new Set([1, 2, 3, 4, 5].map((n) => sentence(clean(rep[`Feature Bullet ${n}`]))).filter(Boolean))];
  const tagline = sentence(clean(rep['Variant Short Description'])) || sentence(clean(rep['B2C Variant Description']));
  const story = clean(rep['Variant Long Description']);

  products.push({
    id,
    name,
    brand,
    category,
    type,
    abv: abv === null ? null : Math.round(abv * 100) / 100,
    proof: proofs.length ? Number(mode(proofs)) : null,
    origin: clean(rep['Country of Origin']) || null,
    gift,
    limited,
    image: mainImage,
    sizes: sizeList.map((s) => (s.image && s.image !== mainImage ? { label: s.label, image: s.image } : { label: s.label })),
    tagline,
    story: story && story !== tagline ? story : '',
    tasting: tastingNotes(rep['Tasting Notes']),
    highlights,
    about: aboutIndex(clean(rep['Brand Short Description'])),
    legal: clean(rep['Mandatory Legal Language']).replace(/\n+/g, ' '),
    keywords: clean(rep['Keywords'] ?? rep[' Keywords'])
      .toLowerCase()
      .split(/\s*[,;]\s*/)
      .filter(Boolean)
      .slice(0, 16)
      .join(', '),
  });
}

// Core bottles lead each shelf; editions (team, artist, anniversary, limited) follow.
const special = (p) => p.limited || /\b(edition|artist|aniversario)\b/i.test(p.name);
products.sort(
  (a, b) =>
    CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category) ||
    Number(a.gift) - Number(b.gift) ||
    Number(special(a)) - Number(special(b)) ||
    BRAND_RANK[a.brand] - BRAND_RANK[b.brand] ||
    a.name.localeCompare(b.name, 'en'),
);

// ---------------------------------------------------------------------------
// Emit
// ---------------------------------------------------------------------------
const q = (s) => JSON.stringify(s);
const lines = [];
lines.push('/* eslint-disable */');
lines.push('// Generated by scripts/import-bottles.mjs from the Proximo product feed. Do not edit by hand:');
lines.push('// re-run the importer with the updated CSV instead. Prices live in bottle-prices.ts.');
lines.push(`// ${rows.length} feed rows, ${products.length} products.`);
lines.push("import type { BottleRecord } from './bottles';");
lines.push('');
lines.push('const ABOUT = [');
for (const t of aboutTexts) lines.push(`  ${q(t)},`);
lines.push('] as const;');
lines.push('');
lines.push('export const bottleRecords: BottleRecord[] = [');
for (const p of products) {
  lines.push('  {');
  for (const k of ['id', 'name', 'brand', 'category', 'type']) lines.push(`    ${k}: ${q(p[k])},`);
  lines.push(`    abv: ${p.abv},`);
  lines.push(`    proof: ${p.proof},`);
  lines.push(`    origin: ${q(p.origin)},`);
  if (p.gift) lines.push('    gift: true,');
  if (p.limited) lines.push('    limited: true,');
  lines.push(`    image: ${q(p.image)},`);
  lines.push(`    sizes: [${p.sizes.map((s) => (s.image ? `{ label: ${q(s.label)}, image: ${q(s.image)} }` : `{ label: ${q(s.label)} }`)).join(', ')}],`);
  lines.push(`    tagline: ${q(p.tagline)},`);
  if (p.story) lines.push(`    story: ${q(p.story)},`);
  if (p.tasting.length) lines.push(`    tasting: [${p.tasting.map(([l, t]) => `[${q(l)}, ${q(t)}]`).join(', ')}],`);
  if (p.highlights.length) lines.push(`    highlights: [${p.highlights.map(q).join(', ')}],`);
  if (p.about >= 0) lines.push(`    about: ABOUT[${p.about}],`);
  if (p.legal) lines.push(`    legal: ${q(p.legal)},`);
  if (p.keywords) lines.push(`    keywords: ${q(p.keywords)},`);
  lines.push('  },');
}
lines.push('];');
lines.push('');
writeFileSync(OUT, lines.join('\n'));

const byCat = Object.fromEntries(CATEGORY_ORDER.map((c) => [c, products.filter((p) => p.category === c).length]));
console.log(`Imported ${rows.length} rows into ${products.length} products -> ${OUT}`);
console.log(byCat);
if (leftovers.size) {
  console.log(`\n${leftovers.size} snippets still contain "?" (check they are real questions):`);
  for (const l of leftovers) console.log('  ', JSON.stringify(l));
}
if (REPORT) {
  for (const p of products) {
    console.log(`\n[${p.category}] ${p.brand} | ${p.name}${p.gift ? ' (gift)' : ''}${p.limited ? ' (limited)' : ''}  abv=${p.abv} proof=${p.proof}`);
    console.log(`   sizes: ${p.sizes.map((s) => s.label + (s.image ? '*' : '')).join(' / ')}`);
    console.log(`   ${p.tagline}`);
  }
}
