import fs from 'node:fs';
import path from 'node:path';
import prettier from 'prettier';

const ROOT = '/home/antigravity/project-love-fighter';
const INPUT_HTML = '/tmp/v1_0.html';

const html = fs.readFileSync(INPUT_HTML, 'utf8');

const headMatch = html.match(/<head>([\s\S]*?)<\/head>/i);
if (!headMatch) throw new Error('Could not find <head>');

const scriptMatch = html.match(/<script[^>]*>([\s\S]*?)<\/script>/i);
if (!scriptMatch) throw new Error('Could not find <script>');

const styleMatch = html.match(/<style[^>]*>([\s\S]*?)<\/style>/i);
if (!styleMatch) throw new Error('Could not find <style>');

let rawJs = scriptMatch[1];
let rawCss = styleMatch[1].replace(/\/\*\$vite\$:\d+\*\//g, '').trim();

// Extract all base64 image data URIs cleanly
const images = [];
const imgRegex = /data:image\/[a-zA-Z0-9+.-]+;base64,[A-Za-z0-9+/=]+/g;
const jsWithPlaceholders = rawJs.replace(imgRegex, (match, offset, str) => {
  const prev = str[offset - 1];
  const next = str[offset + match.length];
  const idx = images.length;
  images.push(match);
  // If wrapped in backticks/quotes, we need to break out of the string literal cleanly.
  if (prev === '`' && next === '`') {
    return `__PLF_IMG_SLOT_${idx}__`;
  }
  if (prev === '"' && next === '"') {
    return `__PLF_IMG_SLOT_${idx}__`;
  }
  if (prev === "'" && next === "'") {
    return `__PLF_IMG_SLOT_${idx}__`;
  }
  return `__PLF_IMG_INLINE_${idx}__`;
});

let cleanJs = jsWithPlaceholders
  .replace(/`__PLF_IMG_SLOT_(\d+)__`/g, 'LEGACY_IMAGES[$1]')
  .replace(/"__PLF_IMG_SLOT_(\d+)__"/g, 'LEGACY_IMAGES[$1]')
  .replace(/'__PLF_IMG_SLOT_(\d+)__'/g, 'LEGACY_IMAGES[$1]');

// Check if any inline slots remain
const inlineMatches = cleanJs.match(/__PLF_IMG_INLINE_\d+__/g);
if (inlineMatches) {
  console.warn('Found inline image slots:', inlineMatches.length);
  cleanJs = cleanJs.replace(/__PLF_IMG_INLINE_(\d+)__/g, '${LEGACY_IMAGES[$1]}');
}

// Write src/assets/legacyImages.js
const imgFile = `// Auto-extracted base64 Pop-Art assets from Project_Love_Fighter_v1_0.html\nexport const LEGACY_IMAGES = [\n${images.map((u) => `  "${u}"`).join(',\n')}\n];\n`;
fs.writeFileSync(path.join(ROOT, 'src/assets/legacyImages.js'), imgFile, 'utf8');

// Write src/styles/legacy.css
fs.writeFileSync(path.join(ROOT, 'src/styles/legacy.css'), rawCss + '\n', 'utf8');

// Try formatting JS with prettier so editing is super clean
let formattedJs;
try {
  formattedJs = await prettier.format(cleanJs, {
    parser: 'babel',
    printWidth: 120,
    singleQuote: true,
    semi: true,
    trailingComma: 'es5',
  });
} catch (err) {
  console.warn('Prettier failed, keeping raw JS with line breaks:', err.message);
  formattedJs = cleanJs;
}

const header = `import { LEGACY_IMAGES } from './assets/legacyImages.js';\n\n`;
fs.writeFileSync(path.join(ROOT, 'src/legacyGame.js'), header + formattedJs, 'utf8');

// Extract Google Fonts links from <head>
const fontLinks = (headMatch[1].match(/<link[^>]*>/gi) || []).join('\n    ');
const newHtml = `<!DOCTYPE html>
<html lang="de">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta
      name="description"
      content="Project Love Fighter v1.1 – Das Neo-Retro Liebes- & Unterwelt-Strategiespiel für Prollo des Vertrauens & Mausi, inspiriert von Crime Fighter (1993)."
    />
    <title>Project Love Fighter (v1.1) – Prollo des Vertrauens vs. Mausi</title>
    ${fontLinks}
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.js"></script>
  </body>
</html>
`;
fs.writeFileSync(path.join(ROOT, 'index.html'), newHtml, 'utf8');

console.log(`Unpacked ${images.length} images (${(imgFile.length / 1024 / 1024).toFixed(2)} MB)`);
console.log(`CSS bytes: ${rawCss.length}`);
console.log(`JS bytes (formatted): ${formattedJs.length}, lines: ${formattedJs.split('\n').length}`);
