#!/usr/bin/env node
/**
 * Local build-time cover image optimizer.
 * Converts source images from `assets/covers/` (PNG, JPG, WebP, SVG) into
 * optimized 2:3 book covers in `public/covers/<slug>.webp` (and thumbnail variants if requested).
 *
 * Usage:
 *   node scripts/optimize-images.mjs [--input assets/covers] [--output public/covers] [--width 480] [--quality 82]
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const args = process.argv.slice(2);
function getArg(flag, fallback) {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : fallback;
}

const inputDir = path.resolve(getArg('--input', 'assets/covers'));
const outputDir = path.resolve(getArg('--output', 'public/covers'));
const targetWidth = Number.parseInt(getArg('--width', '480'), 10);
const targetHeight = Math.round(targetWidth * 1.5); // Strict 2:3 editorial cover ratio
const quality = Number.parseInt(getArg('--quality', '82'), 10);
const maxBudgetKb = 80;

const SUPPORTED_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.avif', '.svg', '.tiff']);

async function main() {
  await fs.mkdir(outputDir, { recursive: true });

  let entries;
  try {
    entries = await fs.readdir(inputDir, { withFileTypes: true });
  } catch {
    console.log(`No source cover directory found at ${inputDir}. Nothing to optimize.`);
    return;
  }

  const files = entries.filter(
    (entry) => entry.isFile() && SUPPORTED_EXTS.has(path.extname(entry.name).toLowerCase()),
  );

  if (files.length === 0) {
    console.log(`No supported image files found in ${inputDir}.`);
    return;
  }

  let totalBytes = 0;
  let warnings = 0;

  for (const file of files) {
    const srcPath = path.join(inputDir, file.name);
    const slug = path
      .basename(file.name, path.extname(file.name))
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const destPath = path.join(outputDir, `${slug}.webp`);

    const info = await sharp(srcPath)
      .resize(targetWidth, targetHeight, { fit: 'cover', position: 'centre' })
      .webp({ quality, effort: 5 })
      .toFile(destPath);

    const kb = info.size / 1024;
    totalBytes += info.size;
    const flag = kb > maxBudgetKb ? ' [OVER 80 KB BUDGET]' : '';
    if (kb > maxBudgetKb) warnings++;

    console.log(
      `  ✓ ${file.name} -> public/covers/${slug}.webp (${info.width}x${info.height}, ${kb.toFixed(1)} KB)${flag}`,
    );
  }

  console.log(
    `\nOptimized ${files.length} cover(s) — total ${(totalBytes / 1024).toFixed(1)} KB (${warnings} budget warning(s)).`,
  );
}

main().catch((err) => {
  console.error('Cover optimization failed:', err);
  process.exit(1);
});
