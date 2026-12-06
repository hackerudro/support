# Golam Morshed | Support My Work

A personal support page for MD Golam Morshed: a computer science nerd by passion, a healthcare
professional by experience and a lifelong learner by choice. Visitors can voluntarily support his
independent research, learning, software and creative work through official provider pages.

Static site built with [Astro](https://astro.build), hosted free on GitHub Pages.

- Live site: https://hackerudro.github.io/support/
- Repository: https://github.com/hackerudro/support
- Hosting cost: $0. No backend, database, analytics, cookies or trackers.

## Quick start

```bash
npm ci               # install exact dependency versions
npm run dev          # local dev server (http://localhost:4321/support/)
npm run build        # validate config, build to dist/, check for em dashes
npm run serve        # serve dist/ the way GitHub Pages does
```

Requires Node.js 22.23.4 or newer, and Google Chrome for tests and asset generation.

## Changing support links (the common task)

Everything is in **`config/support.json`**. Each method has an `enabled` switch.

1. Edit the URL, price or details and set `"enabled": true`.
2. `npm run validate` (fails if an enabled method is incomplete, off-domain or a placeholder).
3. `npm run check:links` (confirms the link resolves).
4. `npm run build && npm run build:fixture && npm test`.
5. Commit and push to `main`. GitHub Actions validates, tests and deploys.

| Method | Default | Notes |
| --- | --- | --- |
| Patreon | off until the URL is added | Monthly. Shows "From $X/month" from `startingPrice`. |
| Gumroad Membership | off | Monthly. Optional `price` and `tiers`. |
| Gumroad Coffee | off | One-time. Gumroad requires 30 days of account history first. |
| bKash | off | Needs `publicDisplayApproved: true` and an approved number or official payment link. |
| Bitcoin | off | Needs `legalReviewConfirmed: true`. Keep it off unless receiving crypto is confirmed legal. |

Payoneer is deliberately not offered as a public option.

Everything in `config/support.json` is public once deployed. Never put secrets, bank details or
unapproved phone numbers in it.

### Adding a photo

Save a square photo as `public/images/portrait.jpg` (at least 400x400, under 200 KB), then set
`creator.photo` to `images/portrait.jpg` and write a real `creator.photoAlt`.

### Design changes

Design tokens (colours, fonts, spacing) are at the top of `src/styles/global.css`. Sections are
components in `src/components/`. To replace the logo, save the new artwork (on a white background) as `brand/logo-original.webp`,
run `npm run logo`, then `npm run assets` to regenerate the favicons and social image.
After changing the hero figure, run `npm run assets` too.

## Checks and tests

| Command | What it does |
| --- | --- |
| `npm run validate` | Validates `config/support.json` and lists what will be shown or hidden |
| `npm run check:secrets` | Scans committed files for keys, tokens and private financial data |
| `npm run check:punctuation` | Fails on any em dash (U+2014). `--fix` replaces them |
| `npm test` | Playwright + axe tests on the real build and on an all-methods test fixture |
| `npm run test:screens` | Screenshots at 7 viewports into `tests/screenshots/` |

The test fixture (`tests/fixtures/support.all-enabled.json`) contains obviously fake values. It is
built into `dist-fixture/`, which is git-ignored and never deployed.

## Deployment

`.github/workflows/deploy.yml` runs on every push to `main`:
install, validate config, secret scan, punctuation check, build, browser tests, then deploy to
GitHub Pages with the official `actions/upload-pages-artifact` and `actions/deploy-pages`
(pinned to commit SHAs, minimum permissions). Pull requests run the same checks without deploying.

One-time setup (already done for this repository): Settings, Pages, Source: **GitHub Actions**.

To redeploy without changes: Actions tab, "Deploy to GitHub Pages", **Run workflow**.

## Privacy

The site sets no cookies and loads nothing from third parties. Fonts are self-hosted. Payments
happen only on Patreon, Gumroad or bKash. Contributions are voluntary personal support for an
individual and are not tax-deductible charitable donations.

## Licences

Code: all rights reserved by MD Golam Morshed unless stated otherwise. Fonts: SIL Open Font
License 1.1 (licence files in `src/assets/fonts/`). Icons: Lucide, ISC licence.
