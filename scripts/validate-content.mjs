#!/usr/bin/env node
/**
 * Strict build-time content validator for Novelhouse.
 * Verifies novel metadata, chapters, dates, cover files, licensing fields,
 * duplicate slugs/chapter numbers, and unsafe HTML injection.
 */

import fs from 'node:fs/promises';
import path from 'node:path';

const NOVELS_DIR = path.resolve('src/content/novels');
const PUBLIC_DIR = path.resolve('public');

const VALID_STATUSES = new Set(['ongoing', 'completed', 'hiatus']);
const VALID_SOURCE_TYPES = new Set([
  'original',
  'ai-assisted-original',
  'public-domain',
  'licensed',
]);
const VALID_RIGHTS_STATUSES = new Set(['verified', 'pending', 'needs-review']);
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const UNSAFE_HTML_PATTERNS = [
  { name: '<script> tag', re: /<\s*script\b/i },
  { name: '<iframe> tag', re: /<\s*iframe\b/i },
  { name: '<object> tag', re: /<\s*object\b/i },
  { name: '<embed> tag', re: /<\s*embed\b/i },
  { name: 'javascript: URI', re: /javascript\s*:/i },
  { name: 'inline event handler', re: /\son[a-z]+\s*=\s*["']/i },
];

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return null;
  const fmBlock = match[1];
  const body = match[2];
  const data = {};

  for (const line of fmBlock.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const colonIdx = trimmed.indexOf(':');
    if (colonIdx === -1) continue;
    const key = trimmed.slice(0, colonIdx).trim();
    let val = trimmed.slice(colonIdx + 1).trim();

    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1).replace(/\\"/g, '"');
    } else if (val === 'true') {
      val = true;
    } else if (val === 'false') {
      val = false;
    } else if (/^\d+$/.test(val)) {
      val = Number.parseInt(val, 10);
    }
    data[key] = val;
  }

  return { data, body };
}

function isValidDate(val) {
  if (typeof val !== 'string' || !val.trim()) return false;
  const ms = Date.parse(val);
  return Number.isFinite(ms);
}

async function main() {
  const errors = [];
  const warnings = [];
  const seenSlugs = new Set();

  let novelDirs;
  try {
    novelDirs = (await fs.readdir(NOVELS_DIR, { withFileTypes: true })).filter((d) =>
      d.isDirectory(),
    );
  } catch (err) {
    console.error(`Content directory not found at ${NOVELS_DIR}`);
    process.exit(1);
  }

  let totalNovels = 0;
  let publishedNovels = 0;
  let totalChapters = 0;
  let publishedChapters = 0;
  const nowMs = Date.now();

  for (const dir of novelDirs) {
    totalNovels++;
    const dirName = dir.name;
    const novelJsonPath = path.join(NOVELS_DIR, dirName, 'novel.json');

    let novel;
    try {
      const raw = await fs.readFile(novelJsonPath, 'utf8');
      novel = JSON.parse(raw);
    } catch (err) {
      errors.push(`[${dirName}] Missing or invalid novel.json: ${err.message}`);
      continue;
    }

    // Slug & folder integrity
    if (typeof novel.slug !== 'string' || !SLUG_RE.test(novel.slug)) {
      errors.push(`[${dirName}] Invalid slug "${novel.slug}" (must be lowercase kebab-case).`);
    } else {
      if (novel.slug !== dirName) {
        errors.push(`[${dirName}] Folder name does not match novel.slug "${novel.slug}".`);
      }
      if (seenSlugs.has(novel.slug)) {
        errors.push(`[${dirName}] Duplicate novel slug "${novel.slug}".`);
      }
      seenSlugs.add(novel.slug);
    }

    // Required text fields
    for (const field of ['title', 'author', 'description', 'license', 'attribution', 'editorialDisclosure']) {
      if (typeof novel[field] !== 'string' || novel[field].trim().length < 2) {
        errors.push(`[${dirName}] Missing or empty required field "${field}".`);
      }
    }

    // Enums
    if (!VALID_STATUSES.has(novel.status)) {
      errors.push(`[${dirName}] Invalid status "${novel.status}".`);
    }
    if (!VALID_SOURCE_TYPES.has(novel.sourceType)) {
      errors.push(`[${dirName}] Invalid sourceType "${novel.sourceType}".`);
    }
    if (!VALID_RIGHTS_STATUSES.has(novel.rightsVerificationStatus)) {
      errors.push(`[${dirName}] Invalid rightsVerificationStatus "${novel.rightsVerificationStatus}".`);
    }

    // Arrays
    if (!Array.isArray(novel.genres) || novel.genres.length === 0) {
      errors.push(`[${dirName}] At least one genre is required.`);
    }
    if (!Array.isArray(novel.rightsTerritories) || novel.rightsTerritories.length === 0) {
      errors.push(`[${dirName}] rightsTerritories must list at least one territory (e.g., ["US", "EU"]).`);
    }
    if (typeof novel.aiAssisted !== 'boolean') {
      errors.push(`[${dirName}] aiAssisted must be a boolean.`);
    }
    if (novel.sourceType === 'ai-assisted-original' && !novel.aiAssisted) {
      errors.push(`[${dirName}] sourceType is "ai-assisted-original" so aiAssisted must be true.`);
    }

    // Dates
    if (!isValidDate(novel.publishedAt)) {
      errors.push(`[${dirName}] Invalid publishedAt date "${novel.publishedAt}".`);
    }
    if (!isValidDate(novel.updatedAt)) {
      errors.push(`[${dirName}] Invalid updatedAt date "${novel.updatedAt}".`);
    }

    // Cover file existence & size budget
    if (typeof novel.cover !== 'string' || !novel.cover.startsWith('/covers/')) {
      errors.push(`[${dirName}] cover must start with "/covers/" (got "${novel.cover}").`);
    } else {
      const coverDiskPath = path.join(PUBLIC_DIR, novel.cover.replace(/^\/+/, ''));
      try {
        const stat = await fs.stat(coverDiskPath);
        if (stat.size > 80 * 1024) {
          warnings.push(
            `[${dirName}] Cover ${novel.cover} is ${(stat.size / 1024).toFixed(1)} KB (recommended <= 80 KB).`,
          );
        }
      } catch {
        errors.push(`[${dirName}] Missing cover file on disk: public${novel.cover}`);
      }
    }

    // Public-domain / licensed additional checks
    if (novel.sourceType === 'public-domain' && !novel.originalPublicationYear) {
      warnings.push(`[${dirName}] Public-domain work should specify originalPublicationYear.`);
    }
    if (!novel.draft && novel.rightsVerificationStatus !== 'verified') {
      warnings.push(
        `[${dirName}] Non-draft novel has rightsVerificationStatus="${novel.rightsVerificationStatus}" and will be excluded from production output until verified.`,
      );
    }

    const isNovelPublished =
      !novel.draft &&
      novel.rightsVerificationStatus === 'verified' &&
      isValidDate(novel.publishedAt) &&
      Date.parse(novel.publishedAt) <= nowMs;
    if (isNovelPublished) publishedNovels++;

    // Validate chapters
    const chaptersDir = path.join(NOVELS_DIR, dirName, 'chapters');
    let chapterFiles = [];
    try {
      chapterFiles = (await fs.readdir(chaptersDir))
        .filter((f) => f.endsWith('.md'))
        .sort();
    } catch {
      errors.push(`[${dirName}] Missing chapters/ directory.`);
      continue;
    }

    const seenChapterNumbers = new Set();

    for (const fileName of chapterFiles) {
      totalChapters++;
      const chPath = path.join(chaptersDir, fileName);
      const raw = await fs.readFile(chPath, 'utf8');
      const parsed = parseFrontmatter(raw);
      if (!parsed) {
        errors.push(`[${dirName}/${fileName}] Missing valid YAML frontmatter block.`);
        continue;
      }

      const { data: fm, body } = parsed;

      if (fm.novelSlug !== novel.slug) {
        errors.push(
          `[${dirName}/${fileName}] Broken novelSlug reference "${fm.novelSlug}" (expected "${novel.slug}").`,
        );
      }

      if (typeof fm.chapterNumber !== 'number' || !Number.isInteger(fm.chapterNumber) || fm.chapterNumber <= 0) {
        errors.push(`[${dirName}/${fileName}] Invalid chapterNumber "${fm.chapterNumber}".`);
      } else {
        if (seenChapterNumbers.has(fm.chapterNumber)) {
          errors.push(`[${dirName}/${fileName}] Duplicate chapterNumber ${fm.chapterNumber}.`);
        }
        seenChapterNumbers.add(fm.chapterNumber);
      }

      if (typeof fm.title !== 'string' || fm.title.trim().length === 0) {
        errors.push(`[${dirName}/${fileName}] Missing chapter title.`);
      }

      if (!isValidDate(fm.publishedAt)) {
        errors.push(`[${dirName}/${fileName}] Invalid publishedAt "${fm.publishedAt}".`);
      }
      if (!isValidDate(fm.updatedAt)) {
        errors.push(`[${dirName}/${fileName}] Invalid updatedAt "${fm.updatedAt}".`);
      }

      if (body.trim().length === 0) {
        errors.push(`[${dirName}/${fileName}] Chapter body is empty.`);
      }

      // Check unsafe raw HTML injection
      for (const rule of UNSAFE_HTML_PATTERNS) {
        if (rule.re.test(body)) {
          errors.push(`[${dirName}/${fileName}] Unsafe HTML detected (${rule.name}).`);
        }
      }

      if (
        isNovelPublished &&
        fm.draft !== true &&
        isValidDate(fm.publishedAt) &&
        Date.parse(fm.publishedAt) <= nowMs
      ) {
        publishedChapters++;
      }
    }
  }

  console.log(
    `Content validation summary: ${totalNovels} novel(s) (${publishedNovels} published), ${totalChapters} chapter file(s) (${publishedChapters} published).`,
  );

  if (warnings.length > 0) {
    console.warn(`\nWarnings (${warnings.length}):`);
    for (const w of warnings) console.warn(`  ! ${w}`);
  }

  if (errors.length > 0) {
    console.error(`\nValidation FAILED with ${errors.length} error(s):`);
    for (const e of errors) console.error(`  x ${e}`);
    process.exit(1);
  }

  console.log('Content validation passed.');
}

main().catch((err) => {
  console.error('Validator crashed:', err);
  process.exit(1);
});
