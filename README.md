# Novelhouse — Static Web Novel Publishing Platform

A minimalist, editorial-grade English-language web novel and classic literature publishing platform built with **Astro (static output)**, **TypeScript (strict mode)**, **Tailwind CSS**, **Astro Content Collections**, **Pagefind**, and **Sharp**.

The entire production site compiles into plain static files under `dist/` with **zero runtime server, serverless, edge, or database infrastructure**.

---

## Core Package Versions

| Package | Version Range | Role |
| --- | --- | --- |
| `astro` | `^7.4.13` | Static Site Generation & Content Collections |
| `tailwindcss` + `@tailwindcss/vite` | `^4.3.5` | Utility CSS + native CSS custom properties |
| `pagefind` | `^1.6.0` | Build-time static search index (lazy-loaded) |
| `sharp` | `^0.35.6` | Local build-time WebP cover optimization |
| `@astrojs/rss` | `^4.0.19` | Static RSS feed generation |
| `@astrojs/check` | `^0.9.12` | Astro template & type checking |
| `typescript` | `^5.9.3` | Strict TypeScript checking |

Requires **Node.js `>=22.23.4`** and **npm `>=10`**.

---

## Running Locally

```bash
# 1. Install dependencies (uses committed package-lock.json)
npm install

# 2. Validate content schemas, covers, dates, and safety rules
npm run validate

# 3. Type-check Astro & TypeScript
npm run check

# 4. Start local development server
npm run dev
```

### Production Build & Static Preview

```bash
# Runs: 1) content validation -> 2) astro build -> 3) pagefind -> 4) build report
npm run build

# Serve the generated dist/ directory locally (required to test Pagefind search)
npm run preview
```

After building, inspect `build-report.json` (and console output) for file counts, Cloudflare/Vercel quota utilization, JS bundle sizes, Pagefind index size, and per-page transfer budgets.

---

## Changing the Brand Globally

All site identity, navigation labels, contact emails, and visual tokens are centralized:

1. **`src/config/site.ts`** — Update `brandName`, `shortName`, `tagline`, `description`, `contactEmail`, `copyrightEmail`, and `siteUrl` fallback.
2. **`src/config/theme.ts`** and **`src/styles/global.css`** — Adjust light, dark, and sepia palette tokens or typography stacks.
3. **`public/favicon.svg`** — Replace the monogram SVG icon.
4. **`.env` / hosting environment variables** — Set `PUBLIC_SITE_URL` to your canonical domain (e.g., `https://yourdomain.com`).

---

## Content Publishing Workflows

All content lives under `src/content/novels/<slug>/`:

```text
src/content/novels/
  my-novel-slug/
    novel.json
    chapters/
      001.md
      002.md
```

### 1. Create a New Novel

```bash
npm run new:novel -- --title "The Harbor Bell" --slug the-harbor-bell --author "Jane Doe" --source original --genres "Fantasy,Mystery" --tags "Maritime,Slow Burn"
```

This creates:
- `src/content/novels/the-harbor-bell/novel.json` (defaulting to `draft: true` and `rightsVerificationStatus: "pending"`).
- `private/rights/the-harbor-bell.md` (gitignored private rights/editorial verification log excluded from `dist/`).

### 2. Optimize Book Covers

Place source artwork (`.png`, `.jpg`, `.webp`, or `.svg`) inside `assets/covers/<slug>.<ext>` and run:

```bash
npm run optimize:covers
```

Covers are resized to a consistent `2:3` book cover aspect ratio (`480×720`) and saved as WebP files in `public/covers/<slug>.webp` (budget warning triggers above `80 KB`).

### 3. Add a Chapter

```bash
npm run add:chapter -- --slug the-harbor-bell --title "Fog on the Breakwater" --file ./drafts/ch1.md
```

Optional flags:
- `--number 4` — explicit chapter number (otherwise auto-increments).
- `--draft` — marks chapter `draft: true` so it is excluded from builds.
- `--published-at 2026-12-15T12:00:00Z` — schedules chapter for future publication (excluded from builds until that timestamp).

### 4. Import Authorized Local Literature

Only import works that are original, verified public domain in your target territories (US/EU), or explicitly licensed for commercial web redistribution. The importer strictly refuses remote URLs and supports a dry-run preview:

```bash
# Preview chapter splitting without writing files
npm run import:novel -- --input ./local-books/classic.txt --slug my-classic --title "Classic Title" --author "Author Name" --source public-domain --dry-run

# Write draft novel and chapter files
npm run import:novel -- --input ./local-books/classic.txt --slug my-classic --title "Classic Title" --author "Author Name" --source public-domain
```

Use `--split-regex "<pattern>"` to customize chapter heading detection. Imported novels always start as `draft: true` and `rightsVerificationStatus: "pending"`.

### 5. Publishing Checklist

Before removing the development sample catalog and publishing live content:
1. Remove sample entries (marked `demoContent: true`) from `src/content/novels/` and `public/covers/`.
2. Set `draft: false`, `demoContent: false`, and `rightsVerificationStatus: "verified"` only after confirming rights and completing editorial review.
3. Run `npm run validate && npm run build`.
4. Set `PUBLIC_ALLOW_INDEXING=true` in your production hosting environment (keep `false` on preview branches!).

---

## External AI Novel Engine Interface

This website never calls AI APIs at runtime or build time and has zero dependency on any writing engine. To connect an external local AI Novel Engine later, have that external tool write standard Markdown chapter files matching this contract:

**File path:** `src/content/novels/<novelSlug>/chapters/<NNN>.md` (e.g., `026.md`)

```markdown
---
novelSlug: "the-glass-cartographer"
chapterNumber: 26
title: "The Outer Reef"
publishedAt: "2026-12-02T14:00:00Z"
updatedAt: "2026-12-02T14:00:00Z"
draft: true
---

Chapter prose in standard Markdown. Do not embed raw `<script>`, `<iframe>`, or inline event handlers (blocked by `scripts/validate-content.mjs`).
```

Recommended workflow:
1. External engine generates drafts with `draft: true`.
2. Human editor reviews continuity and prose quality, then flips `draft: false` (or uses `npm run add:chapter`).
3. Run `npm run validate` and commit chapters in batches.

---

## Enabling Google AdSense (Optional)

Advertising is **disabled by default** and renders zero empty placeholders or external scripts until explicitly activated.

**Prerequisites before enabling:**
- Live production domain with real, non-demo, rights-verified, original or editorially enhanced content.
- Approved Google AdSense account (having this scaffold does not guarantee AdSense approval).
- Accurate `public/ads.txt` file containing your real publisher ID (never fabricate seller entries).
- For visitors in the **EEA, UK, and Switzerland**, integrate a **Google-certified Consent Management Platform (CMP)** supporting IAB TCF v2.2 (such as Google Funding Choices / AdSense Privacy & Messaging) and update `/privacy/` accordingly.

**Activation steps:**
1. Enter your real AdSense slot IDs in `src/config/ads.ts`.
2. Set environment variables in your production host:
   - `PUBLIC_ADS_ENABLED=true`
   - `PUBLIC_ADSENSE_PUBLISHER_ID=ca-pub-XXXXXXXXXXXXXXXX`
   - `PUBLIC_ADS_CONSENT_REQUIRED=true`
3. Deploy `public/ads.txt` with your verified seller record.
4. Rebuild and verify placements do not overlap navigation buttons or cause layout shift.

---

## Portable Static Deployment

Both **Vercel** and **Cloudflare Pages** deploy the exact same `dist/` static output without any framework adapter or server functions.

### Shared Build Settings

- **Build command:** `npm run build`
- **Output directory:** `dist`
- **Node.js version:** `22.x` or `24.x` (`>=22.23.4`)
- **Production environment variables:**
  - `PUBLIC_SITE_URL=https://yourdomain.com`
  - `PUBLIC_ALLOW_INDEXING=true` (production only; keep `false` on preview deployments!)
  - `PUBLIC_ADS_ENABLED=false` (until AdSense + CMP are ready)

### Deploying to Vercel

1. Import the Git repository in Vercel (Framework Preset: **Astro**).
2. Confirm Build Command is `npm run build` and Output Directory is `dist`.
3. `vercel.json` configures static HTTP cache headers (`/_astro/*` immutable; HTML revalidated) with zero API routes or serverless functions.
4. **Licensing notice:** Vercel's **Hobby** plan is restricted to personal, non-commercial use. Commercial publishing (including ad-monetized web novel sites) on Vercel requires an appropriate paid plan (e.g., Pro).

### Deploying to Cloudflare Pages

1. Connect the Git repository in Cloudflare Pages.
2. Set Build Command to `npm run build` and Build Output Directory to `dist`.
3. `public/_headers` automatically applies static cache headers and security headers on Cloudflare Pages.
4. Watch `build-report.json` for file-count utilization: Cloudflare Pages enforces a **20,000-file per-deployment limit** (configurable via `HOSTING_MAX_FILES_CF`).

### Migrating Between Vercel and Cloudflare Pages

No application code changes are required:
1. Connect the same repository to the target provider with identical build command (`npm run build`), output directory (`dist`), and environment variables.
2. Verify the preview deployment and `robots.txt` / canonical URLs.
3. Point DNS to the new provider and disable the old deployment.

### Controlling Hosting Usage & Build Quotas

- Static sites still consume provider **request, bandwidth, and build-minute quotas**; no architecture guarantees unlimited free hosting.
- **Batch chapter updates:** Group multiple chapter releases into a single Git commit and push (for example, once daily or per scheduled release batch) instead of triggering a full static rebuild for every individual chapter.
- Automatic route prefetching is disabled (`prefetch: false`), covers are optimized locally into WebP (`< 80 KB`), and Pagefind indexes only novel metadata pages (never full chapter prose) to keep build times and transfer sizes low as the catalog scales.
