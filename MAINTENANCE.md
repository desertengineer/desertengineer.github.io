# MAINTENANCE.md — Site Maintenance & In-House Games Reference

Reference for maintaining **bekeiratsoftwares.com** (`desertengineer/desertengineer.github.io`).
Last full audit: 2026-12-27. Keep this file updated whenever architecture or conventions change.

---

## 1. Project overview

- **Hosting**: GitHub Pages, custom domain `bekeiratsoftwares.com` (CNAME file present).
- **Stack**: pure static HTML + Tailwind CSS (CDN) + Font Awesome + vanilla JS. No build system.
- **Two game sources**:
  - **Third-party catalogs**: `data/all.json` + day files `data/all_1..7.json` (GameMonetize / Playgama / GamePix / Y8 schemas), plus `data/game_index.json` (game id → day file number, used by `pages/game.html`).
  - **In-house games**: dedicated system described below.

---

## 2. In-house games system

### 2.1 Data source

**`data/BS_Games.json`** — schema documented in **`data/BS_Games.schema.md`**.

- Top level: `schemaVersion`, `publisher`, `lastUpdated`, `games[]`.
- Per game: `id` (BS###), `slug`, `title`, `shortDescription`, `description[]`, `genre`, `category`,
  `tags[]`, `version`, `releaseDate`, `rating`, `languages[]`, `featured`, `playOnline`,
  `orientation`, `folder`, `detailPage`, `privacyPolicy`, `icon`, `thumbnail`, `banner`,
  `play {available, url}`, `screenshots[]`, `trailers[]`, `features[]`, `stores[]`.
- ⚠️ **All paths are site-root-relative** (e.g. `Apps/EnBlocks2026/play/index.html`), never page-relative.
- Current games:
  - **BS001** Magic Block Blitz 2026 — `Apps/EnBlocks2026` (APK, MS Store, itch.io, APKPure)
  - **BS002** Tile Master 2048 — `Apps/EnTiles2048` (APK, MS Store)
  - **BS003** Geography Quiz: World Trivia — `Apps/GeoTrivia`
- To add a game: follow the workflow at the end of `data/BS_Games.schema.md`, then verify with the checklist in §5.

### 2.2 Shared module — `js/bs-games.js`

One module powers all three surfaces, detected by DOM id on DOMContentLoaded:

| DOM id | Page | Renderer |
|---|---|---|
| `#hero-slides` | `index.html` (homepage spotlight slider: slides, dots, prev/next arrows) | `renderHomepageSpotlight()` |
| `#bs-games-grid` | `pages/original-games.html` (search + category chips + grid) | `renderCollectionGrid()` |
| `#bs-game-detail` | `pages/bs-game.html?id=BS###` (dynamic detail template) | `renderDetailPage()` |

Key mechanisms:

- `siteRoot()` resolves `../` vs `./` based on `/pages/` in `location.pathname`.
- localStorage cache `bekeiratBsGames`, TTL 6h; `load()` dedupes concurrent requests.
- **Play popup** (`bindPlayPopup()` on all pages): live play opens **inside the site** in an iframe
  modal (`#bs-play-popup` / `#bs-play-frame`); maximize via Fullscreen API on `#bs-play-stage`;
  Escape closes; iframe reset to `about:blank` on close; page scroll locked while open.
- Download buttons auto-generated from `stores[]` (`DOWNLOAD_META` matches by platform key or URL host);
  `.apk` URLs render as direct downloads.
- Detail page: description, screenshots with lightbox, Dropbox trailers, features grid, store links.

### 2.3 Game folder convention

```
Apps/<GameName>/
├── index.html        # landing/detail page
├── play/index.html   # online-play build (loaded in the popup iframe)
├── privacy/          # privacy policy
└── assets/           # icons, screenshots, trailers
```

### 2.4 Critical integration points in `index.html`

When hand-editing `index.html`, do not disturb:

- `<script defer src="./js/bs-games.js"></script>` (bottom, after `index.js`)
- Popup markup before `</body>`: `#bs-play-popup`, `#bs-play-stage`, `#bs-play-title`,
  `#bs-play-maximize`, `#bs-play-close`, `#bs-play-frame`
- Hero slider ids: `#hero-slider`, `#hero-slides`, `#hero-dots`, `#hero-prev`, `#hero-next`
  (styled by `.hero-*` rules in `css/index.css`)

---

## 3. Deployment conventions

- **Bump `sw.js` `VERSION` on every release** (repo deploy checklist rule), e.g. `v8-20261227`,
  or returning visitors keep stale caches. Current precache lists:
  `PRECACHE_PAGES`, `PRECACHE_STATIC`, `PRECACHE_DATA` (`/data/game_index.json`), `PRECACHE_THIRD_PARTY`.
- GitHub Pages rebuilds within ~1–3 minutes of a merge; **CDN edge caches can serve stale copies
  for up to ~10 minutes** — verify deploys with a cache-busting query string or an independent fetcher.
- Branch convention: work on `dev-testing` (or a feature branch) → pull request → owner reviews and merges to `main`.

---

## 4. ⚠️ Lessons from past incidents (read before deleting/renaming anything)

1. **Never delete a file without a repo-wide reference check.** Two incidents:
   - Commit `243dca4 "asw"` deleted `js/bs-games.js` → homepage slider stuck on fallback,
     collection page stuck at "Loading our games…" (fixed in PR #2).
   - Cleanup deleted `Apps/game.css` while `Apps/EnTiles2048/index.html` still loaded it →
     unstyled game page (fixed in PR #26).
2. **Renaming images breaks CSS / JSON / sw.js references** — always `grep` the old filename first.
3. **Deleting a page requires checking nav links, `sitemap.xml`, and `sw.js` precache lists**
   (`contact us.html` → `contacts.html` migration, PR #26).
4. The HTML verification scan in §5 catches duplicate IDs and broken refs — run it before merging
   any hand edit (several past commits were hand-edits that broke integration points).

---

## 5. Pre-release verification checklist

Run all of these before merging; they are cheap and have caught every incident so far:

1. `node --check js/*.js` — JS syntax.
2. Validate every `data/*.json` (e.g. `python3 -c "import json; json.load(open('data/BS_Games.json'))"`).
3. **HTML scan** — duplicate IDs + local `src`/`href`/`poster` resolution across all pages
   (skip `http:`, `https:`, `#`, `mailto:`, `tel:`, `javascript:`, `data:`, `about:` prefixes;
   strip `#`/`?` before resolving; `href="/"` is valid → `index.html`).
4. **BS_Games.json asset paths vs disk** — `icon`, `thumbnail`, `banner`, `folder`, `detailPage`,
   `screenshots[].src`, and non-HTTP `play.url` for every game.
5. **`sw.js` precache lists vs disk** — every entry must exist.
6. Guide/collection "Play" link ids vs `data/game_index.json` keys.
7. `sitemap.xml` vs actual pages.
8. Post-merge production spot checks (respect the ~10 min CDN window, see §3).

---

## 6. History — maintenance PRs (for context)

| PR | Content |
|---|---|
| #1 | Built the in-house games system (data + module + 3 surfaces + play popup) |
| #2 | Restored `js/bs-games.js` accidentally deleted by commit `243dca4`; fixed 5 site-wide errors (duplicate `hamburger-btn` id, hero image filename, og:image tags, EnTiles2048 screenshot filenames, empty anchor href) |
| #26 | Restored `Apps/game.css` deleted during cleanup (EnTiles2048 page was unstyled); removed orphaned `pages/contact us.html` |
| #27 | Hero background 296 KB PNG → 24 KB WebP (PNG kept as fallback); sw.js precache updated; deleted leftovers (`EnBlocks2026/my game template.html`, `css/games.css,old`, `assets/favicon.co`, `3006378.txt`) |
| #28 | Removed orphaned `css/bundle.min.css` (stale, zero references, pointed at a non-existent hero image) |

---

## 7. Optional future improvements

1. **Replace the Tailwind CDN runtime compiler** with precompiled CSS — removes ~300 KB of JS and
   runtime compilation; biggest remaining performance item.
2. **Delay ad scripts** (banner networks, MyBid, AdSense, Cloudflare beacon) until idle/first
   interaction to protect LCP/INP.
3. **SW precache gap**: `pages/original-games.html`, `pages/bs-game.html`, and `/js/bs-games.js`
   are not precached (offline misses only).
4. GeoTrivia screenshots in `BS_Games.json` (currently banner/icon only, no `screenshots[]`).
5. If a precompiled CSS bundle is ever wanted, **regenerate it fresh** from current sources — do not
   recreate the deleted stale `bundle.min.css`.

---

## 8. Search indexing and AdSense (updated 2027-01-01)

- Partner player pages (`pages/game.html?id=`) use `noindex, follow`. Do not block them in `robots.txt`, or Google cannot see the tag.
- Guides in `games/` and in-house game pages stay indexable.
- Search Console export of 2027-01-01: 477 addresses crawled but not indexed (476 were player pages); 16 not found (mostly old, malformed share links).
- AdSense review: rejected for "Low value content". Expand the guides and own-game pages before requesting a new review.
- Open: confirm Google reports player pages as excluded by `noindex`.
- Open: add in-house detail pages (`pages/bs-game.html?id=BS###`) to `sitemap.xml`.
- Open: `js/index.js` encodes `current_game_data` twice, so the player ignores it.
- Open: `js/index.js` shows made-up games if the catalog fails to load.
