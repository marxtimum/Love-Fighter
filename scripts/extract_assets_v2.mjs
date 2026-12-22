#!/usr/bin/env node
// Project Love Fighter V2 – Idempotent Base64 Asset Externalizer (V2-M1)
// Extracts inline data URIs from src/assets/*.js into public/assets/** and rewrites
// the JS modules to export relative ./assets/... URLs.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const PUBLIC_PORTRAITS_SRC = path.join(ROOT, 'public', 'portraits');
const ASSETS_DIR = path.join(ROOT, 'public', 'assets');
const LEGACY_OUT_DIR = path.join(ASSETS_DIR, 'legacy');
const PORTRAITS_OUT_DIR = path.join(ASSETS_DIR, 'portraits');

const LEGACY_JS = path.join(ROOT, 'src', 'assets', 'legacyImages.js');
const GANG_JS = path.join(ROOT, 'src', 'assets', 'gangPortraits.js');
const STREET_JS = path.join(ROOT, 'src', 'assets', 'streetGangPortraits.js');

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function extFromMime(mime) {
  const m = String(mime || '').toLowerCase();
  if (m.includes('png')) return 'png';
  if (m.includes('webp')) return 'webp';
  if (m.includes('gif')) return 'gif';
  return 'jpg';
}

function decodeDataUri(uri) {
  const match = /^data:([^;,]+);base64,([\s\S]+)$/.exec(uri);
  if (!match) return null;
  return {
    mime: match[1],
    ext: extFromMime(match[1]),
    buffer: Buffer.from(match[2], 'base64'),
  };
}

function copyExistingPortraits() {
  ensureDir(PORTRAITS_OUT_DIR);
  if (!fs.existsSync(PUBLIC_PORTRAITS_SRC)) {
    return 0;
  }
  let copied = 0;
  for (const entry of fs.readdirSync(PUBLIC_PORTRAITS_SRC, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    if (!/\.(jpe?g|png|webp)$/i.test(entry.name)) continue;
    const src = path.join(PUBLIC_PORTRAITS_SRC, entry.name);
    const dest = path.join(PORTRAITS_OUT_DIR, entry.name);
    if (!fs.existsSync(dest)) {
      fs.copyFileSync(src, dest);
      copied++;
    } else {
      // Keep destination if already present (idempotent, avoids clobbering edited assets)
      const srcStat = fs.statSync(src);
      const destStat = fs.statSync(dest);
      if (destStat.size === 0 && srcStat.size > 0) {
        fs.copyFileSync(src, dest);
        copied++;
      }
    }
  }
  return copied;
}

function extractLegacyImages() {
  ensureDir(LEGACY_OUT_DIR);
  const src = fs.readFileSync(LEGACY_JS, 'utf8');

  // Idempotency guard: skip extraction if module already uses ./assets/ URLs
  if (src.includes('./assets/legacy/') && !src.includes('data:image/')) {
    const existing = fs.readdirSync(LEGACY_OUT_DIR).filter((f) => /^img_\d+\.(jpe?g|png|webp|gif)$/i.test(f));
    console.log(`[legacyImages] Already externalized (${existing.length} files in public/assets/legacy). Skipping.`);
    return existing.length;
  }

  const dataUriRe = /["'](data:image\/[^"']+)["']/g;
  const urls = [];
  let match;
  let index = 0;

  while ((match = dataUriRe.exec(src)) !== null) {
    const decoded = decodeDataUri(match[1]);
    if (!decoded) {
      throw new Error(`Invalid data URI at legacy index ${index}`);
    }
    const pad = String(index).padStart(2, '0');
    const filename = `img_${pad}.${decoded.ext}`;
    const outPath = path.join(LEGACY_OUT_DIR, filename);
    if (!fs.existsSync(outPath) || fs.statSync(outPath).size === 0) {
      fs.writeFileSync(outPath, decoded.buffer);
    }
    urls.push(`./assets/legacy/${filename}`);
    index++;
  }

  if (urls.length === 0) {
    throw new Error('No data:image URIs found in src/assets/legacyImages.js');
  }

  const lines = [
    '// Auto-externalized Retro Pop-Art assets (V2-M1) – served from public/assets/legacy/',
    'export const LEGACY_IMAGES = [',
    ...urls.map((u) => `  "${u}",`),
    '];',
    '',
  ];
  fs.writeFileSync(LEGACY_JS, lines.join('\n'), 'utf8');
  console.log(`[legacyImages] Extracted ${urls.length} assets to public/assets/legacy/ and rewrote src/assets/legacyImages.js.`);
  return urls.length;
}

function findExistingPortraitFile(key) {
  const candidates = [
    `${key}.jpg`,
    `${key}.jpeg`,
    `${key}.png`,
    `${key}.webp`,
    `gang_${key}.jpg`,
    `gang_${key}.jpeg`,
    `gang_${key}.png`,
    `gang_${key}.webp`,
  ];
  for (const name of candidates) {
    const full = path.join(PORTRAITS_OUT_DIR, name);
    if (fs.existsSync(full) && fs.statSync(full).size > 0) {
      return name;
    }
  }
  return null;
}

function extractPortraitMapModule(filePath, exportName, headerComment) {
  ensureDir(PORTRAITS_OUT_DIR);
  const src = fs.readFileSync(filePath, 'utf8');

  if (src.includes('./assets/portraits/') && !src.includes('data:image/')) {
    console.log(`[${exportName}] Already externalized. Skipping.`);
    return 0;
  }

  const exportCheck = new RegExp(`export\\s+const\\s+${exportName}\\s*=\\s*\\{`);
  if (!exportCheck.test(src)) {
    throw new Error(`Expected export const ${exportName} = { ... } in ${filePath}`);
  }

  const entryRe = /^\s*([a-zA-Z0-9_]+)\s*:\s*["'](data:image\/[^"']+)["']\s*,?/gm;
  const entries = [];
  let match;

  while ((match = entryRe.exec(src)) !== null) {
    const [, key, uri] = match;
    let filename = findExistingPortraitFile(key);
    if (!filename) {
      const decoded = decodeDataUri(uri);
      if (!decoded) {
        throw new Error(`Invalid data URI for ${exportName}.${key}`);
      }
      filename = `${key}.${decoded.ext}`;
      const outPath = path.join(PORTRAITS_OUT_DIR, filename);
      fs.writeFileSync(outPath, decoded.buffer);
    }
    entries.push({ key, url: `./assets/portraits/${filename}` });
  }

  if (entries.length === 0) {
    throw new Error(`No entries found in ${filePath}`);
  }

  const lines = [
    headerComment,
    `export const ${exportName} = {`,
    ...entries.map((e) => `  ${e.key}: '${e.url}',`),
    '};',
    '',
  ];
  fs.writeFileSync(filePath, lines.join('\n'), 'utf8');
  console.log(`[${exportName}] Mapped ${entries.length} entries to ./assets/portraits/ in ${path.relative(ROOT, filePath)}.`);
  return entries.length;
}

function main() {
  const copied = copyExistingPortraits();
  console.log(`[portraits] Copied ${copied} file(s) from public/portraits/ to public/assets/portraits/.`);
  const legacyCount = extractLegacyImages();
  const gangCount = extractPortraitMapModule(
    GANG_JS,
    'GANG_PORTRAITS',
    '// Externalized Retro Pop-Art Gang Member Portraits (V2-M1)'
  );
  const streetCount = extractPortraitMapModule(
    STREET_JS,
    'STREET_GANG_PORTRAITS',
    '// Externalized Retro Pop-Art Street Gang Portraits (V2-M1)'
  );
  console.log(`Done: legacy=${legacyCount}, gang=${gangCount}, street=${streetCount}`);
}

main();
