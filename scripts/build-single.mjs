// Baut aus dem Vite-Build in dist/ eine einzelne, per Doppelklick spielbare HTML-Datei.
// Aufruf: npm run build:single
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const assets = join(root, 'dist', 'assets');
const files = readdirSync(assets);

function readSingle(extension) {
  const matches = files.filter((file) => file.endsWith(extension));
  if (matches.length !== 1) {
    throw new Error(`Erwartet genau eine ${extension}-Datei in dist/assets, gefunden: ${matches.length}`);
  }
  return readFileSync(join(assets, matches[0]), 'utf8');
}

// Schließende Tags im eingebetteten Code würden den umgebenden Block vorzeitig beenden.
const css = readSingle('.css').replace(/<\/style/gi, '<\\/style');
const js = readSingle('.js').replace(/<\/script/gi, '<\\/script');

const html = `<!doctype html>
<html lang="de">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>The Battle Dogs</title>
<style>${css}</style>
</head>
<body>
<div id="root"></div>
<script type="module">${js}</script>
</body>
</html>
`;

const target = join(root, 'sofort-spielen.html');
writeFileSync(target, html, 'utf8');
console.log(`sofort-spielen.html geschrieben (${Math.round(html.length / 1024)} kB)`);
