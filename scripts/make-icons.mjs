// Draws the app's icons: node scripts/make-icons.mjs (needs sharp in the current folder's node_modules)
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
const sharp = createRequire(process.cwd() + '/')('sharp');

// a pen's nib with the bars of a sound cut out of it, the middle one running on as the nib's slit;
// drawn on a 108 x 108 grid with the middle 66 always visible, as Android's adaptive icons ask for
const NIB = 'M42 26 H66 C69 26 71 27.5 71.8 30.3 L76.5 46 C78 51 77.4 55 75 59.5 L57 84.2 C55.4 86.4 52.6 86.4 51 84.2 L33 59.5 C30.6 55 30 51 31.5 46 L36.2 30.3 C37 27.5 39 26 42 26 Z';
const mark = (color) => `
  <mask id="cut">
    <path d="${NIB}" fill="#fff"/>
    <path d="M54 35 V63 M43.8 41 V53 M64.2 41 V53" stroke="#000" stroke-width="5" stroke-linecap="round"/>
    <path d="M54 63 V90" stroke="#000" stroke-width="2.6"/>
  </mask>
  <rect width="108" height="108" fill="${color}" mask="url(#cut)"/>`;
const svg = (body, box = '0 0 108 108') => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="1024" height="1024">${body}</svg>`);
const out = new URL('../assets/', import.meta.url);
const files = {
  'icon.png': svg(`<rect width="108" height="108" fill="#0C5C50"/>${mark('#F3FAF7')}`, '14 14 80 80'),
  'icon-foreground.png': svg(mark('#F3FAF7')),
  'icon-monochrome.png': svg(mark('#FFFFFF')),
  'splash.png': svg(mark('#F3FAF7'), '18 18 72 72'),
};
for (const [name, source] of Object.entries(files)) await writeFile(new URL(name, out), await sharp(source).png({ compressionLevel: 9 }).toBuffer());
