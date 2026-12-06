# Independent review: Codex CLI, 2026-12-06

Reviewer: Codex CLI (ChatGPT login, read-only). Input: the project source files (configs, scripts,
components, tests, workflow). The bKash number was not yet in the config when it was shared.
Result: **no P0 findings**. P1 and P2 findings and what was done:

| Finding | Severity | Action |
| --- | --- | --- |
| Config values were coerced: `"enabled": "false"` could switch a method on; string prices, null tiers and unknown bKash account types were not rejected | P1 | Fixed. Strict boolean, price, currency and enum checks; rendering requires `enabled === true`. 24 unit tests in `tests/config.spec.ts` |
| URLs only checked https and domain suffix (credentials, ports, home pages, tier links) | P1 | Fixed. Credentials and ports rejected, home pages rejected, tier links validated with the same rules |
| JSON-LD did not escape `<` | P1 | Fixed. Serialized with `<` as `<` |
| No `frame-src` in CSP | P1 | Fixed. `frame-src 'none'` added. `frame-ancestors` cannot be set from a meta tag on GitHub Pages (documented limitation) |
| Build output not scanned before upload | P1 | Fixed. `check-secrets.mjs --dist` scans `dist/` and rejects symbolic links in CI |
| Base path could silently mismatch the real Pages URL | P1 | Fixed. CI fails if `site.url` is not `https://<owner>.github.io/<repo>/`; deploy job verifies the live page, favicon and social image |
| Fixture Bitcoin (genesis) address could be copied into production | P1 | Fixed. Rejected outside the fixture. Bitcoin stays disabled |
| Private assets in `public/` would be published even if unused | P1 | Process rule in CLAUDE.md: only approved files go in `public/`. Portrait re-encoded with FFmpeg (no metadata) |
| Figure observed the whole figure (caption kept it "visible"); resize ignored pixel ratio | P2 | Fixed. Observes the plate; redraws only when the backing size changes |
| No-JS fallback image sat below the blank canvas | P2 | Fixed. Fallback positioned over the canvas |
| Clipboard fallback lost focus; overlapping timers | P2 | Fixed |
| Equations used `aria-label` on a paragraph | P2 | Fixed. Spoken version in visually hidden text, visual notation `aria-hidden` |
| bKash link-only config told visitors to use a number "shown here" | P2 | Fixed. Separate steps for payment links |
| QR dialog initial focus | P2 | Fixed. Close button gets focus |
| Local server could crash on malformed URLs, listened on all interfaces | P2 | Fixed. Bound to 127.0.0.1, real-path containment, 400/500 handling |
| Header crowding below 340 px | P2 | Fixed. Tighter padding; brand text hidden below 340 px (logo keeps its label) |

Not changed: HTTP security headers (`frame-ancestors`, HSTS) need hosting that can send headers;
GitHub Pages cannot. Automatic recipient verification for bKash is not possible from a static site;
the owner confirms details before enabling.
