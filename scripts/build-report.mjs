#!/usr/bin/env node
/**
 * Analyzes the static `dist/` directory after Astro + Pagefind build.
 * Reports build duration, file counts, hosting quota headroom, JS bundle sizes,
 * cover sizes, Pagefind index size, representative page transfer budgets, and
 * verifies that no serverless/edge runtime functions were emitted.
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';

const DIST_DIR = path.resolve('dist');
const REPORT_OUT = path.resolve('build-report.json');

// Configurable hosting file-count limits (override via env if desired)
const CLOUDFLARE_MAX_FILES = Number.parseInt(process.env.HOSTING_MAX_FILES_CF || '20000', 10);
const VERCEL_WARN_FILES = Number.parseInt(process.env.HOSTING_WARN_FILES_VERCEL || '15000', 10);
const WARN_RATIO = 0.75;

const BUDGETS = {
  chapterHtmlGzipKb: 50,
  readerJsGzipKb: 30,
  chapterTransferKb: 150,
  coverImageMaxKb: 80,
};

async function walk(dir) {
  const results = [];
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...(await walk(fullPath)));
    } else if (entry.isFile()) {
      const stat = await fs.stat(fullPath);
      results.push({
        fullPath,
        relPath: path.relative(DIST_DIR, fullPath).replace(/\\/g, '/'),
        size: stat.size,
      });
    }
  }
  return results;
}

async function gzipSize(filePath) {
  const buf = await fs.readFile(filePath);
  return zlib.gzipSync(buf, { level: 9 }).length;
}

function kb(bytes) {
  return Number((bytes / 1024).toFixed(2));
}

async function estimatePageTransfer(htmlRelPath, allFilesMap) {
  const entry = allFilesMap.get(htmlRelPath);
  if (!entry) return null;

  const html = await fs.readFile(entry.fullPath, 'utf8');
  const htmlGzip = await gzipSize(entry.fullPath);

  const assetPaths = new Set();
  const attrRegex = /(?:href|src)=["'](\/_astro\/[^"']+|\/covers\/[^"']+)["']/g;
  let match;
  while ((match = attrRegex.exec(html)) !== null) {
    assetPaths.add(match[1].replace(/^\/+/, ''));
  }

  let cssGzip = 0;
  let jsGzip = 0;
  let imgBytes = 0;
  let requestCount = 1; // HTML document

  for (const rel of assetPaths) {
    const asset = allFilesMap.get(rel);
    if (!asset) continue;
    requestCount++;
    if (rel.endsWith('.css')) {
      cssGzip += await gzipSize(asset.fullPath);
    } else if (rel.endsWith('.js')) {
      jsGzip += await gzipSize(asset.fullPath);
    } else {
      imgBytes += asset.size;
    }
  }

  const totalTransfer = htmlGzip + cssGzip + jsGzip + imgBytes;
  return {
    page: `/${htmlRelPath.replace(/index\.html$/, '')}`,
    htmlRawKb: kb(entry.size),
    htmlGzipKb: kb(htmlGzip),
    cssGzipKb: kb(cssGzip),
    jsGzipKb: kb(jsGzip),
    imagesKb: kb(imgBytes),
    estimatedTransferKb: kb(totalTransfer),
    firstPartyRequests: requestCount,
  };
}

async function main() {
  const buildStartMs = Number.parseInt(process.env.BUILD_START_MS || '0', 10);
  const durationSeconds = buildStartMs
    ? Number(((Date.now() - buildStartMs) / 1000).toFixed(2))
    : null;

  let files;
  try {
    files = await walk(DIST_DIR);
  } catch {
    console.error('dist/ directory not found. Run astro build first.');
    process.exit(1);
  }

  const filesMap = new Map(files.map((f) => [f.relPath, f]));
  const totalFiles = files.length;
  const totalBytes = files.reduce((sum, f) => sum + f.size, 0);

  const chapterPages = files.filter((f) => /^novel\/[^/]+\/chapter\/\d+\/index\.html$/.test(f.relPath));
  const novelPages = files.filter((f) => /^novel\/[^/]+\/index\.html$/.test(f.relPath));
  const imageFiles = files.filter((f) => /\.(webp|avif|png|jpg|jpeg|svg)$/i.test(f.relPath));
  const pagefindFiles = files.filter((f) => f.relPath.startsWith('pagefind/'));
  const jsFiles = files.filter((f) => f.relPath.startsWith('_astro/') && f.relPath.endsWith('.js'));

  const totalImageBytes = imageFiles.reduce((sum, f) => sum + f.size, 0);
  const totalPagefindBytes = pagefindFiles.reduce((sum, f) => sum + f.size, 0);

  const jsBundles = [];
  for (const js of jsFiles) {
    jsBundles.push({
      file: js.relPath,
      rawKb: kb(js.size),
      gzipKb: kb(await gzipSize(js.fullPath)),
    });
  }
  jsBundles.sort((a, b) => b.gzipKb - a.gzipKb);

  const largestFiles = [...files]
    .sort((a, b) => b.size - a.size)
    .slice(0, 10)
    .map((f) => ({ file: f.relPath, sizeKb: kb(f.size) }));

  // Representative pages
  const sampleChapter = chapterPages[0]?.relPath;
  const sampleNovel = novelPages[0]?.relPath;
  const representatives = (
    await Promise.all([
      estimatePageTransfer('index.html', filesMap),
      sampleNovel ? estimatePageTransfer(sampleNovel, filesMap) : null,
      sampleChapter ? estimatePageTransfer(sampleChapter, filesMap) : null,
      estimatePageTransfer('search/index.html', filesMap),
    ])
  ).filter(Boolean);

  // Verify zero runtime functions emitted
  const runtimeArtifacts = files.filter(
    (f) =>
      f.relPath.includes('_worker.js') ||
      f.relPath.startsWith('server/') ||
      f.relPath.startsWith('functions/'),
  );

  // Warnings
  const warnings = [];
  if (runtimeArtifacts.length > 0) {
    warnings.push(`Unexpected runtime artifacts detected: ${runtimeArtifacts.map((r) => r.relPath).join(', ')}`);
  }
  if (totalFiles >= CLOUDFLARE_MAX_FILES * WARN_RATIO) {
    warnings.push(
      `Static file count (${totalFiles}) exceeds ${Math.round(WARN_RATIO * 100)}% of Cloudflare Pages limit (${CLOUDFLARE_MAX_FILES}).`,
    );
  }
  if (totalFiles >= VERCEL_WARN_FILES * WARN_RATIO) {
    warnings.push(
      `Static file count (${totalFiles}) exceeds ${Math.round(WARN_RATIO * 100)}% of configured Vercel warning threshold (${VERCEL_WARN_FILES}).`,
    );
  }

  for (const img of imageFiles) {
    if (img.relPath.startsWith('covers/') && kb(img.size) > BUDGETS.coverImageMaxKb) {
      warnings.push(`Cover ${img.relPath} is ${kb(img.size)} KB (> ${BUDGETS.coverImageMaxKb} KB budget).`);
    }
  }

  const chapterRep = representatives.find((r) => r.page.includes('/chapter/'));
  if (chapterRep) {
    if (chapterRep.htmlGzipKb > BUDGETS.chapterHtmlGzipKb) {
      warnings.push(
        `Chapter HTML gzip (${chapterRep.htmlGzipKb} KB) exceeds ${BUDGETS.chapterHtmlGzipKb} KB budget.`,
      );
    }
    if (chapterRep.jsGzipKb > BUDGETS.readerJsGzipKb) {
      warnings.push(
        `Chapter first-party JS gzip (${chapterRep.jsGzipKb} KB) exceeds ${BUDGETS.readerJsGzipKb} KB budget.`,
      );
    }
    if (chapterRep.estimatedTransferKb > BUDGETS.chapterTransferKb) {
      warnings.push(
        `Chapter estimated transfer (${chapterRep.estimatedTransferKb} KB) exceeds ${BUDGETS.chapterTransferKb} KB budget.`,
      );
    }
  }

  const report = {
    generatedAt: new Date().toISOString(),
    durationSeconds,
    totals: {
      staticFiles: totalFiles,
      totalOutputKb: kb(totalBytes),
      totalOutputMb: Number((totalBytes / (1024 * 1024)).toFixed(2)),
      novelPages: novelPages.length,
      chapterPages: chapterPages.length,
      totalImageKb: kb(totalImageBytes),
      totalSearchIndexKb: kb(totalPagefindBytes),
      runtimeFunctionsCount: runtimeArtifacts.length,
    },
    hostingThresholds: {
      cloudflarePagesMaxFiles: CLOUDFLARE_MAX_FILES,
      vercelWarningFiles: VERCEL_WARN_FILES,
      cloudflareUtilizationPct: Number(((totalFiles / CLOUDFLARE_MAX_FILES) * 100).toFixed(2)),
    },
    jsBundles,
    representativePages: representatives,
    largestFiles,
    warnings,
  };

  await fs.writeFile(REPORT_OUT, JSON.stringify(report, null, 2) + '\n', 'utf8');

  console.log('\n================ NOVELHOUSE STATIC BUILD REPORT ================');
  if (durationSeconds !== null) {
    console.log(`Build duration:         ${durationSeconds}s`);
  }
  console.log(`Total static files:     ${totalFiles} (${report.hostingThresholds.cloudflareUtilizationPct}% of ${CLOUDFLARE_MAX_FILES} CF limit)`);
  console.log(`Total output size:      ${report.totals.totalOutputMb} MB (${report.totals.totalOutputKb} KB)`);
  console.log(`Novel detail pages:     ${novelPages.length}`);
  console.log(`Chapter reader pages:   ${chapterPages.length}`);
  console.log(`Total image size:       ${report.totals.totalImageKb} KB (${imageFiles.length} files)`);
  console.log(`Pagefind search index:  ${report.totals.totalSearchIndexKb} KB (${pagefindFiles.length} files)`);
  console.log(`Runtime functions:      ${runtimeArtifacts.length} (expected: 0)`);

  console.log('\nFirst-party JS bundles:');
  for (const b of jsBundles) {
    console.log(`  - ${b.file}: ${b.rawKb} KB raw / ${b.gzipKb} KB gzip`);
  }

  console.log('\nRepresentative page transfer budgets (first-party):');
  for (const p of representatives) {
    console.log(
      `  - ${p.page}: HTML ${p.htmlGzipKb} KB gz | CSS ${p.cssGzipKb} KB gz | JS ${p.jsGzipKb} KB gz | Images ${p.imagesKb} KB | Total ~${p.estimatedTransferKb} KB (${p.firstPartyRequests} reqs)`,
    );
  }

  console.log('\nLargest static files:');
  for (const lf of largestFiles.slice(0, 5)) {
    console.log(`  - ${lf.file}: ${lf.sizeKb} KB`);
  }

  if (warnings.length > 0) {
    console.warn(`\nBudget / Hosting Warnings (${warnings.length}):`);
    for (const w of warnings) console.warn(`  ! ${w}`);
  } else {
    console.log('\nAll performance and hosting quota budgets passed.');
  }
  console.log(`Saved JSON report to ${path.basename(REPORT_OUT)}`);
  console.log('================================================================\n');
}

main().catch((err) => {
  console.error('Build report failed:', err);
  process.exit(1);
});
