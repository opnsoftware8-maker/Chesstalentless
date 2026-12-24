import fs from 'node:fs';
import path from 'node:path';

const srcDir = path.join(process.cwd(), 'node_modules', 'stockfish', 'bin');
const destDir = path.join(process.cwd(), 'public', 'stockfish');

const files = [
  'stockfish-19-lite-single.js',
  'stockfish-19-lite-single.wasm',
  'stockfish-19-single.js',
  'stockfish-19-single.wasm',
];

fs.mkdirSync(destDir, { recursive: true });

for (const name of files) {
  const src = path.join(srcDir, name);
  const dest = path.join(destDir, name);
  if (!fs.existsSync(src)) {
    console.warn(`[copy-stockfish] missing source file: ${src}`);
    continue;
  }
  const srcStat = fs.statSync(src);
  if (fs.existsSync(dest) && fs.statSync(dest).size === srcStat.size) {
    continue;
  }
  fs.copyFileSync(src, dest);
  console.log(`[copy-stockfish] copied ${name} (${(srcStat.size / (1024 * 1024)).toFixed(1)} MB)`);
}
