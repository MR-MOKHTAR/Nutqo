// Draws the app's icons: node scripts/make-icons.mjs (needs sharp in the current folder's node_modules)
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
const sharp = createRequire(process.cwd() + '/')('sharp');

// the letter ن, its dot replaced by three sound bars; drawn on a 108 x 108 grid with the
// middle 66 always visible, as Android's adaptive icons ask for
const mark = (color) => `
  <g transform="translate(0 -4)" fill="none" stroke="${color}" stroke-width="7.5" stroke-linecap="round">
    <path d="M32 50 C30 72 40 80 54 80 C68 80 78 72 76 50"/>
    <path d="M54 36 V60"/>
    <path d="M42.5 43 V54"/>
    <path d="M65.5 43 V54"/>
  </g>`;
const svg = (body, box = '0 0 108 108') => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="1024" height="1024">${body}</svg>`);
const out = new URL('../assets/', import.meta.url);
const files = {
  'icon.png': svg(`<rect width="108" height="108" fill="#0C5C50"/>${mark('#F3FAF7')}`, '14 14 80 80'),
  'icon-foreground.png': svg(mark('#F3FAF7')),
  'icon-monochrome.png': svg(mark('#FFFFFF')),
  'splash.png': svg(mark('#F3FAF7'), '18 18 72 72'),
};
for (const [name, source] of Object.entries(files)) await writeFile(new URL(name, out), await sharp(source).png({ compressionLevel: 9 }).toBuffer());
