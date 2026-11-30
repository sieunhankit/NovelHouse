#!/usr/bin/env node
/**
 * Imports an authorized local Markdown or plain-text book file, splitting it into
 * numbered chapter files using a configurable heading regex.
 *
 * Supports `--dry-run` to preview detected chapters without writing files.
 * Never fetches remote URLs or scrapes third-party sites.
 *
 * Usage:
 *   node scripts/import-novel.mjs --input ./book.txt --slug my-classic --title "Book Title" --author "Author" [--source public-domain] [--split-regex "^(?:CHAPTER|PART)\\s+[IVXLCDM0-9]+.*$"] [--dry-run]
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

function normalizePlainTextToMarkdown(text) {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function splitChapters(rawText, headingRegex) {
  const lines = rawText.replace(/\r\n/g, '\n').split('\n');
  const chapters = [];
  let currentTitle = null;
  let currentLines = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (headingRegex.test(trimmed)) {
      if (currentTitle && currentLines.join('\n').trim().length > 0) {
        chapters.push({
          title: currentTitle.replace(/^#+\s*/, '').trim(),
          body: normalizePlainTextToMarkdown(currentLines.join('\n')),
        });
      }
      currentTitle = trimmed;
      currentLines = [];
    } else if (currentTitle !== null) {
      currentLines.push(line);
    }
  }

  if (currentTitle && currentLines.join('\n').trim().length > 0) {
    chapters.push({
      title: currentTitle.replace(/^#+\s*/, '').trim(),
      body: normalizePlainTextToMarkdown(currentLines.join('\n')),
    });
  }

  // Fallback: treat entire file as Chapter 1 if no heading matched
  if (chapters.length === 0 && rawText.trim().length > 0) {
    chapters.push({
      title: 'Chapter 1',
      body: normalizePlainTextToMarkdown(rawText),
    });
  }

  return chapters;
}

async function main() {
  const inputFile = getArg('--input');
  const slug = getArg('--slug');
  const title = getArg('--title');
  const author = getArg('--author', 'Unknown Author');
  const sourceType = getArg('--source', 'public-domain');
  const genresRaw = getArg('--genres', 'Classic Literature');
  const splitPattern = getArg(
    '--split-regex',
    '^(?:#{1,2}\\s+.+|(?:CHAPTER|PART|BOOK)\\s+[IVXLCDM0-9]+(?:[.:\\s-].*)?)$',
  );
  const dryRun = hasFlag('--dry-run');

  if (!inputFile || !slug || !title) {
    console.error(
      'Usage: node scripts/import-novel.mjs --input <file.txt|file.md> --slug <slug> --title "<Title>" [--author "<Author>"] [--source public-domain|licensed|original] [--genres "Classic Literature"] [--split-regex "<regex>"] [--dry-run]',
    );
    process.exit(1);
  }

  if (/^https?:\/\//i.test(inputFile)) {
    console.error('Refused: import-novel.mjs only accepts authorized local files, never remote URLs.');
    process.exit(1);
  }

  const rawText = await fs.readFile(path.resolve(inputFile), 'utf8');
  const regex = new RegExp(splitPattern, 'i');
  const chapters = splitChapters(rawText, regex);

  console.log(`Parsed "${inputFile}" -> detected ${chapters.length} chapter(s):`);
  chapters.forEach((ch, idx) => {
    const words = ch.body.split(/\s+/).filter(Boolean).length;
    console.log(`  ${String(idx + 1).padStart(3, '0')}. ${ch.title} (${words} words)`);
  });

  if (dryRun) {
    console.log('\nDry run complete — no files were written.');
    return;
  }

  const novelDir = path.resolve('src/content/novels', slug);
  const chaptersDir = path.join(novelDir, 'chapters');
  await fs.mkdir(chaptersDir, { recursive: true });

  const now = new Date().toISOString();
  const genres = genresRaw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const novelJson = {
    slug,
    title,
    author,
    description: `Imported local edition of ${title} by ${author}. Add a curated synopsis and editorial notes before publishing.`,
    cover: `/covers/${slug}.webp`,
    genres,
    tags: [],
    language: 'en',
    status: 'completed',
    sourceType,
    license: 'PENDING VERIFICATION — confirm edition, translation, and territories before publishing.',
    attribution: `Original work by ${author}.`,
    rightsTerritories: ['US', 'EU'],
    rightsVerificationStatus: 'pending',
    aiAssisted: false,
    editorialDisclosure:
      'Imported from an authorized local source file. Held in draft pending rights and proofreading review.',
    contentWarnings: [],
    featured: false,
    draft: true,
    demoContent: false,
    publishedAt: now,
    updatedAt: now,
  };

  await fs.writeFile(
    path.join(novelDir, 'novel.json'),
    JSON.stringify(novelJson, null, 2) + '\n',
    'utf8',
  );

  for (let i = 0; i < chapters.length; i++) {
    const ch = chapters[i];
    const num = i + 1;
    const padded = String(num).padStart(3, '0');
    const md = `---
novelSlug: "${slug}"
chapterNumber: ${num}
title: "${ch.title.replace(/"/g, '\\"')}"
publishedAt: "${now}"
updatedAt: "${now}"
draft: false
---

${ch.body}
`;
    await fs.writeFile(path.join(chaptersDir, `${padded}.md`), md, 'utf8');
  }

  console.log(`\nImported ${chapters.length} chapter(s) into src/content/novels/${slug}/`);
  console.log('Note: novel.json is marked draft: true and rightsVerificationStatus: "pending".');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
