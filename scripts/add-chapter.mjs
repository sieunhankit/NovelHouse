#!/usr/bin/env node
/**
 * Appends a new Markdown chapter to an existing novel and updates novel.json updatedAt.
 * Compatible with both manual publishing and external AI Novel Engine pipelines.
 *
 * Usage:
 *   node scripts/add-chapter.mjs --slug my-novel --title "The Crossing" --file ./draft.md [--number 4] [--draft] [--published-at 2026-12-01T10:00:00Z]
 */

import fs from 'node:fs/promises';
import path from 'node:path';

const args = process.argv.slice(2);
function getArg(flag, fallback = '') {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : fallback;
}
function hasFlag(flag) {
  return args.includes(flag);
}

async function main() {
  const slug = getArg('--slug');
  const title = getArg('--title');
  const bodyFile = getArg('--file');
  const inlineBody = getArg('--body');
  const explicitNum = getArg('--number');
  const publishedAt = getArg('--published-at', new Date().toISOString());
  const isDraft = hasFlag('--draft');

  if (!slug || !title) {
    console.error(
      'Usage: node scripts/add-chapter.mjs --slug <novel-slug> --title "<Chapter Title>" [--file path.md | --body "text"] [--number N] [--draft] [--published-at ISO]',
    );
    process.exit(1);
  }

  const novelDir = path.resolve('src/content/novels', slug);
  const novelJsonPath = path.join(novelDir, 'novel.json');
  const chaptersDir = path.join(novelDir, 'chapters');

  let novelJson;
  try {
    novelJson = JSON.parse(await fs.readFile(novelJsonPath, 'utf8'));
  } catch {
    console.error(`Novel not found: ${novelJsonPath}`);
    process.exit(1);
  }

  await fs.mkdir(chaptersDir, { recursive: true });
  const existingFiles = (await fs.readdir(chaptersDir)).filter((f) => f.endsWith('.md'));

  let nextNumber;
  if (explicitNum) {
    nextNumber = Number.parseInt(explicitNum, 10);
  } else {
    let maxNum = 0;
    for (const file of existingFiles) {
      const m = file.match(/^(\d+)\.md$/);
      if (m) maxNum = Math.max(maxNum, Number.parseInt(m[1], 10));
    }
    nextNumber = maxNum + 1;
  }

  if (!Number.isInteger(nextNumber) || nextNumber <= 0) {
    console.error(`Invalid chapter number: ${nextNumber}`);
    process.exit(1);
  }

  const padded = String(nextNumber).padStart(3, '0');
  const outPath = path.join(chaptersDir, `${padded}.md`);

  try {
    await fs.access(outPath);
    console.error(`Chapter file already exists: ${outPath}`);
    process.exit(1);
  } catch {}

  let body = inlineBody;
  if (bodyFile) {
    body = (await fs.readFile(path.resolve(bodyFile), 'utf8')).trim();
  }
  if (!body) {
    body = 'Write chapter prose here.';
  }

  const now = new Date().toISOString();
  const frontmatter = `---
novelSlug: "${slug}"
chapterNumber: ${nextNumber}
title: "${title.replace(/"/g, '\\"')}"
publishedAt: "${publishedAt}"
updatedAt: "${now}"
draft: ${isDraft}
---

${body}
`;

  await fs.writeFile(outPath, frontmatter, 'utf8');

  if (!isDraft) {
    novelJson.updatedAt = now;
    await fs.writeFile(novelJsonPath, JSON.stringify(novelJson, null, 2) + '\n', 'utf8');
  }

  console.log(`Added chapter ${nextNumber} -> src/content/novels/${slug}/chapters/${padded}.md`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
