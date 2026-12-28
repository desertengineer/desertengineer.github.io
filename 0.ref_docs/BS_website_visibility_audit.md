# Bekeirat Software: Website Visibility Audit

Site: https://bekeiratsoftwares.com
Sources: uploaded `index.html` (audit copy), `SITE_GUIDE.md` (27 Dec 2026)
Last updated: 27 Dec 2026 (update 1)

Legend: [x] done · [~] prepared, waiting for owner action · [ ] open

## Summary
The foundation is in place (sitemap, robots, 404, canonicals, Search Console verified, 10 game guides). The main blockers are thin original content (AdSense rejected the site for "Low value content"), only about 20 indexable pages, and page speed (Tailwind browser script plus several ad networks). Work is delivered as patches for `dev-testing`; the owner merges into `main`.

Caution: the audited `index.html` appears older than the guide (it still links `contact us.html`). Check every patch against a fresh copy of `main` before merging.

## Priority 1: Content, indexing and AdSense
- [~] Intro text block on the home page (about 170 words, with links to Original Games, Games, guides, About, Contacts). In the patched `index.html`.
- [ ] Expand Magic Block Blitz 2026 and Tile Master 2048 pages to 300+ words, with screenshots, controls, tips and FAQ
- [ ] Play-test the 10 guides and rewrite them from real play
- [ ] Clean URLs for original games (for example `/games/magic-block-blitz-2026/`) instead of `bs-game.html?id=BS001`
- [ ] Decide indexing for the 3,556 partner games (`noindex` the player pages, or index a curated set only)
- [ ] Add payment info in AdSense, then request review (only after the items above)

## Priority 2: Speed and technical SEO
- [~] Duplicate InMobi script removed (the one in the page body; the one after the hero is kept)
- [~] Saved browser residue removed from the end of the page (an unfilled `adsbygoogle` block, an InMobi runtime iframe and an SDK container, all injected at runtime and saved by mistake)
- [ ] Compile Tailwind to a static CSS file (replace `cdn.tailwindcss.com`)
- [ ] Review the ad scripts: Wortise SDK loads but has no banner units; decide whether to place units or remove the SDK (owner decision)
- [ ] Check that the service worker is registered only once (the page has an inline registration and `js/register-sw.js`); read `register-sw.js` first
- [ ] Shrink images; check that the home page is not mostly third-party thumbnails
- [ ] Re-run PageSpeed Insights (target 90+ mobile, LCP under 2.5s)
- [ ] Raise the `sw.js` version in every release that changes cached files

## Priority 3: Metadata and structured data
- [~] `og:image` and `twitter:image` now use the percent-encoded filename (`Social_Preview_1200%C3%97630.png`), which works without renaming. Optional later: rename the file to ASCII (`social-preview-1200x630.png`) and update both tags.
- [~] Added `og:image:width`, `og:image:height`, `og:image:alt`, `og:site_name`, `og:locale`, `twitter:image:alt`
- [~] Added `theme-color`
- [~] JSON-LD: logo now points to the 120x120 image; added organization email, contact point (English, Arabic), founding location (Tripoli, Libya), `inLanguage`, and a free `offers` entry on the app
- [~] Navigation links now point to `contacts.html` (the old `contact us.html` stays as a redirect)
- [ ] Add icon set: `apple-touch-icon` (180), 192 and 512 PNG, favicon `.ico`, and `manifest` (needs image files from the owner)
- [ ] Add `BreadcrumbList` to inner pages and `VideoGame` / `SoftwareApplication` per game with store links (only real ratings)
- [ ] Run Rich Results Test and Schema Markup Validator on the home page and one game page

## Priority 4: Search engines and tracking
- [ ] Bing Webmaster Tools (import from Search Console) and IndexNow
- [ ] Confirm `analytics.patch` is applied (Games and player pages)
- [ ] Weekly Search Console check: indexed pages (target well above 20), crawl errors, Core Web Vitals
- [ ] Track clicks to store listings (web-to-app funnel)

## Priority 5: Audience growth
- [ ] Cross-link every store listing and YouTube description to the matching site page, and link back
- [ ] YouTube trailers embedded on game pages
- [ ] Geography Quiz description page, added to the sitemap
- [ ] Arabic pages (RTL; add `hreflang` only once they exist)
- [ ] Submit original titles to itch.io, Newgrounds and similar portals that allow a backlink
- [ ] Blogger posts that link into the site

## Risks
1. Do not re-apply to AdSense with the same thin content.
2. Many ad networks on a light page hurt speed and quality signals; cut networks before content.
3. Verify consent handling for every ad network (GDPR, family audience).
4. A host move needs a 301 map, canonicals and a Search Console Change of Address.
5. Keep secrets out of the public repo.

## Progress log
**27 Dec 2026, update 1**
- Audited `index.html` and `SITE_GUIDE.md`; built this checklist.
- Patched a copy of `index.html` (CRLF line endings kept, JSON-LD validated). Changes listed under Priority 2 and 3, plus the intro text under Priority 1. A diff is in `index.diff`.
- Not done, and why: Tailwind build and image work need the repo and build tools; icons and manifest need image files; per-game pages and guide rewrites need the repo and real play-testing.

## Owner steps for update 1
1. Pull a fresh `main`, switch to `dev-testing`.
2. Apply the changes from `index.diff` to the current `index.html` (or compare the patched copy with it, since the audited copy may be older).
3. Run `python -m http.server`, check the home page, the intro block, the Contacts links and that ads still show.
4. Share a page preview in a social debugger to check the preview image.
5. Merge into `main`, wait for Actions, check the live site in a private window.
