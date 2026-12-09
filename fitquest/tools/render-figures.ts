/**
 * Art QA: renders every exercise keyframe pair into one contact sheet PNG so the
 * illustrations can be eyeballed. Dev-only tool, not shipped in the app.
 *   npx tsx tools/render-figures.ts
 * Labels use a 7-segment vector font because the sandbox has no system fonts.
 */
import sharp from 'sharp';
import { EXERCISES, renderStaticSvg } from '../packages/core/src/index.js';
import fs from 'node:fs';

const SEGMAP: Record<string, string> = {
  '0': 'abcedf', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc',
  '5': 'afgcd', '6': 'afgecd', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg',
};
// segment endpoints in a 10x18 box
const SEGS: Record<string, [number, number, number, number]> = {
  a: [1, 0, 9, 0], b: [10, 1, 10, 8], c: [10, 10, 10, 17],
  d: [1, 18, 9, 18], e: [0, 10, 0, 17], f: [0, 1, 0, 8], g: [1, 9, 9, 9],
};
function digits(n: number, x: number, y: number, scale = 1.5, color = '#A3E635') {
  const s = String(n);
  let out = '';
  [...s].forEach((ch, i) => {
    const ox = x + i * 14 * scale;
    for (const seg of SEGMAP[ch] ?? '') {
      const [x1, y1, x2, y2] = SEGS[seg];
      out += `<line x1="${ox + x1 * scale}" y1="${y + y1 * scale}" x2="${ox + x2 * scale}" y2="${y + y2 * scale}" stroke="${color}" stroke-width="${2.2 * scale}" stroke-linecap="round"/>`;
    }
  });
  return out;
}

const CELL = 200;
const LABEL = 40;
const COLS = 6;
const rows = Math.ceil(EXERCISES.length / COLS);
const W = COLS * (CELL * 2 + 12) + 20;
const H = rows * (CELL + LABEL + 14) + 20;

let cells = '';
EXERCISES.forEach((ex, i) => {
  const col = i % COLS;
  const row = Math.floor(i / COLS);
  const x = 10 + col * (CELL * 2 + 12);
  const y = 10 + row * (CELL + LABEL + 14);
  const a = renderStaticSvg(ex, 0, CELL);
  const b = renderStaticSvg(ex, 0.5, CELL);
  cells += `<g transform="translate(${x},${y})">${a.replace('<svg ', '<svg x="0" y="0" ')}</g>`;
  cells += `<g transform="translate(${x + CELL + 4},${y})">${b.replace('<svg ', '<svg x="0" y="0" ')}</g>`;
  cells += digits(i + 1, x + 6, y + CELL + 8, 1.4);
});

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<rect width="${W}" height="${H}" fill="#0B1020"/>${cells}</svg>`;

fs.writeFileSync('tools/figures.svg', svg);
await sharp(Buffer.from(svg), { density: 96 }).png().toFile('tools/figures.png');

// halves for inspection
const m = await sharp('tools/figures.png').metadata();
const half = Math.floor(m.width! / 2);
await sharp('tools/figures.png').extract({ left: 0, top: 0, width: half, height: m.height! }).resize(1250).png().toFile('tools/qa-left.png');
await sharp('tools/figures.png').extract({ left: half, top: 0, width: m.width! - half, height: m.height! }).resize(1250).png().toFile('tools/qa-right.png');
console.log(`Rendered ${EXERCISES.length} exercises → tools/figures.png`);
