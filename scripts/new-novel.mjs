#!/usr/bin/env node
/**
 * Scaffolds a new novel directory and a private (non-published) rights-verification log.
 *
 * Usage:
 *   node scripts/new-novel.mjs --slug "my-novel" --title "My Novel" --author "Author Name" --source original --genres "Fantasy,Adventure"
 */

import fs from 'node:fs/promises';
import path from 'node:path';

const args = process.argv.slice(2);
function getArg(flag, fallback = '') {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : fallback;
}

function slugify(str) {
  return str
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function main() {
  const title = getArg('--title');
  const slug = getArg('--slug') || (title ? slugify(title) : '');
  const author = getArg('--author', 'Editorial Author');
  const sourceType = getArg('--source', 'original');
  const genresRaw = getArg('--genres', 'Fantasy');
  const tagsRaw = getArg('--tags', '');

  if (!slug || !title) {
    console.error(
      'Usage: node scripts/new-novel.mjs --title "Title" [--slug slug] [--author "Name"] [--source original|ai-assisted-original|public-domain|licensed] [--genres "Fantasy,Mystery"] [--tags "Tag1,Tag2"]',
    );
    process.exit(1);
  }

  const novelDir = path.resolve('src/content/novels', slug);
  const chaptersDir = path.join(novelDir, 'chapters');
  const privateRightsDir = path.resolve('private/rights');

  try {
    await fs.access(novelDir);
    console.error(`Novel directory already exists: ${novelDir}`);
    process.exit(1);
  } catch {}

  await fs.mkdir(chaptersDir, { recursive: true });
  await fs.mkdir(privateRightsDir, { recursive: true });

  const now = new Date().toISOString();
  const genres = genresRaw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const tags = tagsRaw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const novelJson = {
    slug,
    title,
    author,
    description: 'Replace with a concise 2–4 sentence editorial synopsis for this edition.',
    cover: `/covers/${slug}.webp`,
    genres,
    tags,
    language: 'en',
    status: 'ongoing',
    sourceType,
    license: 'REPLACE WITH VERIFIED LICENSE OR PUBLIC-DOMAIN STATEMENT',
    attribution: `Original work by ${author}.`,
    rightsTerritories: ['US', 'EU'],
    rightsVerificationStatus: 'pending',
    aiAssisted: sourceType === 'ai-assisted-original',
    editorialDisclosure:
      sourceType === 'ai-assisted-original'
        ? 'AI-assisted original fiction reviewed by an editor prior to publication.'
        : 'Original editorial publication. Update disclosure before publishing.',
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

  // Private rights & editorial record kept outside public build (gitignored)
  const rightsDoc = `# Rights & Editorial Verification Record — ${title}

- **Slug:** \`${slug}\`
- **Source Type:** \`${sourceType}\`
- **Created:** ${now}
- **Status:** pending

## Verification Checklist
- [ ] Confirmed authorship, commercial redistribution license, or public-domain expiration in US & EU.
- [ ] Verified edition, translation, and cover artwork rights separately.
- [ ] Completed editorial prose & continuity review.
- [ ] Placed optimized cover at \`public/covers/${slug}.webp\` (<= 80 KB).
- [ ] Updated \`rightsVerificationStatus\` to \`"verified"\` and \`draft\` to \`false\` in \`src/content/novels/${slug}/novel.json\`.
`;

  await fs.writeFile(path.join(privateRightsDir, `${slug}.md`), rightsDoc, 'utf8');

  console.log(`Created novel scaffold at src/content/novels/${slug}/`);
  console.log(`Created private rights record at private/rights/${slug}.md`);
  console.log(`Next steps:`);
  console.log(`  1. Add source cover to assets/covers/${slug}.png (or .jpg/.svg) and run: npm run optimize:covers`);
  console.log(`  2. Add chapters with: npm run add:chapter -- --slug ${slug} --title "Chapter Title" --file path/to/chapter.md`);
  console.log(`  3. Complete rights verification and set draft: false & rightsVerificationStatus: "verified".`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
