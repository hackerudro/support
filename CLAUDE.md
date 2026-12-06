# CLAUDE.md: Personal Support Website (permanent project instructions)

Read this fully before changing anything in this folder. It is the operating manual for every
Claude Code session that maintains this website.

## 1. Purpose

A personal page where people who appreciate MD Golam Morshed's work can voluntarily support it.
It is **not** a company site, charity, store, portfolio, CV or channel site.

- Website name: `Golam Morshed | Support My Work`
- Page title: `Support My Work | Golam Morshed`
- Headline: `Fuel My Curiosity.`
- Tagline: `A computer science nerd by passion. A healthcare professional by experience. A lifelong learner by choice.`
- Brand statement: `Think. Build. Explore.`

## 2. Hard rules (never break these)

1. **No em dashes (U+2014)** anywhere: copy, metadata, code comments, docs, commit messages.
   Use commas, periods, colons or parentheses. `npm run check:punctuation` enforces it, and CI fails on it.
2. **Never mention** the owner's employer, company, clients, YouTube channels, Facebook Pages or content brands.
3. **Never invent** achievements, qualifications, publications, supporter numbers or statistics.
4. **Never publish** secrets or private data: API keys, passwords, tokens, private keys, seed phrases,
   bank account or routing numbers, national ID, passport, home address, date of birth, or any phone
   number the owner has not explicitly approved for public display.
5. **Never fake payments.** No payment forms, no card fields, no "success" screens. Every payment happens on
   the provider's own site or app. Links open with `target="_blank" rel="noopener noreferrer"`.
6. **Never publish a placeholder** link, number or address. Disabled or incomplete methods stay hidden.
7. **Payoneer is never shown** as a public support option (it is for commercial payouts only).
8. **Bitcoin stays disabled** unless the owner confirms in writing that receiving crypto is legal for them and
   allowed by the provider. Then set both `enabled` and `legalReviewConfirmed` to `true`. Never store keys,
   seed phrases, exchange logins or Binance IDs.
9. **No tracking**: no analytics, ads, cookies or third-party scripts without the owner's approval.
10. **$0 hosting**: static site on GitHub Pages. No backend, database, auth, paid API or paid service.
11. Do not modify `C:\Users\morsh\Desktop\Content` (the owner's Content Studio) from this project.

## 3. Stack

- Astro 7 (static output), TypeScript, modern CSS. No UI framework.
- Fonts self-hosted from Fontsource (OFL): Space Grotesk (display), Inter (text), JetBrains Mono (captions, labels).
  Only the Latin variable woff2 files are shipped, from `src/assets/fonts/`.
- Icons: `lucide-static`, inlined at build time by `src/components/Icon.astro` (no icon JS in the browser).
- Hero figure: a Clifford attractor drawn on a canvas (`src/scripts/attractor-core.js`, `hero-figure.ts`).
  It develops progressively in small per-frame budgets, pauses off screen, and in reduced motion appears
  complete without animation. `images/attractor.png` is the no-JavaScript fallback.
- Content Security Policy: Astro `security.csp` (hashes for inline scripts and styles). Do not add inline
  `style="..."` attributes or inline event handlers; they would be blocked.
- Tests: Playwright using the installed Google Chrome (`channel: 'chrome'`), plus axe-core.

## 4. Files that matter

```
config/support.json              THE file to edit for links, prices, bKash, bio, photo, site URL
scripts/lib/support-config.mjs   validation rules + which methods render (shared by build and scripts)
scripts/validate-config.mjs      npm run validate
scripts/check-punctuation.mjs    npm run check:punctuation (add --fix to replace em dashes)
scripts/check-secrets.mjs        npm run check:secrets
scripts/check-links.mjs          npm run check:links (checks enabled payment links resolve)
scripts/generate-assets.mjs      npm run assets (OG image, favicons, fallback image, via headless Chrome)
scripts/process-logo.mjs         npm run logo (logo on white -> transparent, trimmed)
scripts/serve.mjs                local server that mimics GitHub Pages under /support/
scripts/build-fixture.mjs        builds dist-fixture/ from tests/fixtures/support.all-enabled.json
src/components/                  Header, Hero, About, Interests, WhySupport, Support,
                                 PaymentLink, BkashMethod, CryptoMethod, Closing, Footer, Icon
src/styles/global.css            design tokens and shared styles
tests/                           site.spec.ts, fixture.spec.ts, screens.spec.ts
.github/workflows/deploy.yml     CI: validate, secrets, punctuation, build, test, deploy
```

## 4b. Live status (2026-12-06)

Active: Patreon (https://www.patreon.com/17176175/join, from $3/month) and bKash (personal account, Send Money,
number approved by the owner for public display). Hidden: Gumroad Membership, Gumroad Coffee (needs 30 days
of Gumroad account history), Bitcoin (disabled). Portrait: `public/images/portrait.webp`.

## 5. Payment configuration (`config/support.json`)

Everything public lives in this file, so treat it as public. Rules enforced by `npm run validate`:

| Method | Key | Category on page | Renders when |
| --- | --- | --- | --- |
| Patreon | `support.patreon` | Monthly support | `enabled`, https URL on patreon.com, `startingPrice` > 0 |
| Gumroad Membership | `support.gumroadMembership` | Monthly support | `enabled`, https URL on gumroad.com. Optional `price`, `tiers[]` ({name, price, url?}) |
| Gumroad Coffee | `support.gumroadCoffee` | One-time support | `enabled`, https URL on gumroad.com (usually `https://<name>.gumroad.com/coffee`) |
| bKash | `support.bkash` | Support from Bangladesh | `enabled` AND `publicDisplayApproved: true` AND a valid BD number or an https bkash.com payment link |
| Bitcoin | `support.bitcoin` | One-time support | `enabled` AND `legalReviewConfirmed` AND valid public address. Default OFF |

- An **enabled** method that is incomplete or invalid **fails validation** (so the build and CI fail). A
  disabled method may be incomplete.
- Categories with no active methods are not rendered. With no active methods at all, the Support section
  shows a short "being set up" note.
- bKash `accountType`: `personal` (visitors use **Send Money**) or `merchant` (visitors use **Make Payment**).
  Instructions change automatically. Check with the owner which type they have before enabling, and that
  bKash's current terms for that account type allow receiving voluntary support from the public (personal
  accounts are intended for personal use; recurring or business-like receipts may need a merchant account).
- bKash QR: put the official QR image in `public/images/` and set `qrImage` to e.g. `images/bkash-qr.png`.
- Coffee suggested amounts are shown as text only. Gumroad sets the real amount on its own page.

## 6. How to do common updates

Always: edit, `npm run validate`, `npm run build`, `npm run build:fixture`, `npm test`,
`npm run test:screens` and look at the screenshots for visual changes, then commit and push to `main`.
CI deploys automatically. Then verify the live site (section 8).

- **"Add my Gumroad Coffee link"**: set `support.gumroadCoffee.url`, set `enabled: true`. Run
  `npm run check:links`. Confirm the card says "One-time" and the note says nothing recurs.
- **Update Patreon / change the starting price**: edit `support.patreon.url` / `startingPrice`.
- **Add Gumroad Membership**: set `url`, `price` (optional), `tiers` (optional), `enabled: true`.
- **Update bKash**: only with details the owner gave and approved for public display in this conversation.
  Set `number` (or `paymentLink`), `accountType`, `publicDisplayApproved: true`, `enabled: true`.
- **Add a photo**: save it as `public/images/portrait.jpg` (square, at least 400x400, under 200 KB), set
  `creator.photo: "images/portrait.jpg"` and a real `creator.photoAlt`. Never generate a fake photo.
- **Update the biography**: `creator.biography` (structured data and meta) plus the copy in
  `src/components/Hero.astro` and `About.astro`.
- **Design changes**: tokens are at the top of `src/styles/global.css`. Keep the hairline editorial structure,
  no generic rounded card grids, no neon. Logo: the owner's GM logo. Original artwork in `brand/logo-original.webp`; `npm run logo` removes the
  white background (keeps the internal white highlights) and writes `brand/logo-transparent.png` and
  `public/images/logo.webp` (header and closing signature). Then `npm run assets` rebuilds the favicons and
  social image from it. Never show the logo on a white box. After changing the hero figure run `npm run assets`.
- **Never** create a new repository for an update, and never redesign the page just to add a method.

## 7. Testing requirements

- `npm test` runs `site` (real config) and `fixture` (every method enabled) projects: console errors,
  missing assets, metadata, structured data, CSP, rendered methods match config, safe external links,
  no em dashes, axe WCAG 2.1 AA, keyboard focus, reduced motion, fonts, no-JS, 404/robots/sitemap,
  clipboard copy, QR dialog keyboard behavior.
- `npm run test:screens` captures screenshots at 1920x1080, 1440x900, 1366x768, 768x1024, 430x932,
  390x844, 360x800 into `tests/screenshots/`. Look at them.
- Lighthouse: `npx lighthouse http://localhost:4321/support/` while `npm run serve` runs. Report only
  measured numbers.

## 8. Deployment

- Repository: https://github.com/hackerudro/support (public, branch `main`). GitHub account: `hackerudro`.
- Public URL: https://hackerudro.github.io/support/, stored in `site.url`.
- Commits use the GitHub no-reply email (set in this repo's local git config), not a personal address. Its path sets Astro's
  `base`, so assets and links work under `/support/`.
- GitHub Pages source: **GitHub Actions** (`.github/workflows/deploy.yml`). Pushing to `main` deploys.
- After a push: `gh run watch` (or `gh run list --limit 1`), then open the live URL, check the changed
  section, and run `npm run check:links`.
- `gh` is installed with winget. Authentication is done by the owner with `gh auth login`. Never ask for
  passwords or tokens in chat.

## 9. External reviewers

Codex CLI can review code (`codex exec --sandbox read-only --skip-git-repo-check -` with the prompt on
stdin, run from this folder). Share only this project's files. Never share payment credentials or personal
identification data. Gemini CLI is currently blocked for individual OAuth accounts.
