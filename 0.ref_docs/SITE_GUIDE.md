# Bekeirat Software website: handover guide

Last updated: 27 December 2026. For maintainers and AI agents.
This repo and site are public: never add passwords, private keys or account details here.

## 1. Basics
- Site: https://bekeiratsoftwares.com
- Repo: https://github.com/desertengineer/desertengineer.github.io
- Hosting: GitHub Pages from `main`; DNS and security: Cloudflare
- Stack: static HTML, CSS, JavaScript, Tailwind (browser script) and JSON data
- Work branch: `dev-testing`; publish by pull request into `main`

## 2. Where things are
| Path | Purpose |
|---|---|
| `index.html`, `js/index.js`, `css/index.css` | Home page |
| `pages/games.html`, `js/games.js` | Partner games collection |
| `pages/game.html?id=` | Partner game player |
| `pages/original-games.html`, `pages/bs-game.html`, `js/bs-games.js` | In-house games |
| `pages/about.html`, `pages/contacts.html` | About, contact form (Web3Forms) |
| `pages/contact us.html` | Redirect to `contacts.html`; keep it |
| `games/` | Guide index and 10 game guides |
| `Apps/EnBlocks2026/` | Magic Block Blitz 2026 (`play/` is the game) |
| `Apps/EnTiles2048/` | Tile Master 2048 (`play/` is the game) |
| `Apps/GeoTrivia/` | Geography Quiz; see `App_Reference.md` |
| `data/` | Catalogs (below) |
| `tools/` | Python maintenance scripts |
| `.github/workflows/` | GitHub automation |
| `privacy/index.html` | Privacy policy |
| `sw.js`, `offline.html` | Offline support |
| `sitemap.xml`, `robots.txt`, `404.html` | Search and errors |
| `ads.txt`, `app-ads.txt` | Authorised ad sellers (web, apps) |

The repo also has folders not reviewed in this audit, such as `docs/` and `game_images/`.

## 3. How game data works
- `data/all.json`: full partner catalog (3,556 games after cleanup in the audited copy).
- `data/all_1.json` to `all_7.json`: daily rotation, Monday = 1, Sunday = 7.
- `data/game_index.json`: game ID to day file, so any shared link works on any day.
- `data/BS_Games.json`: in-house games.
- Daily files are generated on the owner's computer, then uploaded. The generator is not in the audited files.

After new data files:
```bash
git switch dev-testing
git pull --ff-only
git merge origin/main
# add the new data files now
python tools/clean_catalog.py            # preview: removed_games.csv
python tools/clean_catalog.py --apply    # delete and rebuild the index
git add data
git commit -m "Update game data"
git push
```
`clean_catalog.py` deletes untitled games, brand-name titles and repeated titles. Put exceptions in `KEEP` in the script.

The `build-game-index` workflow may commit to `dev-testing` after a push, so pull before editing again. Check which script the installed workflow runs. Resolve a `game_index.json` conflict by running `python tools/build_game_index.py`.

## 4. Ads, consent and analytics
| Service | Use |
|---|---|
| AdSense `ca-pub-2658659289706339` | Site script; H5 Games Ads in own games |
| MyBid | Home banners `2032972`, `2032973` (code `475171`); Games page `2032974`, `2032975` (`475173`); rewarded video `2032962` |
| GTaro (`basekolprad.com`) | 728x90 banner |
| InMobi | Web SDK container |
| Wortise | SDK loaded; banner units not yet placed |
| Google consent message | Published in AdSense, Privacy & messaging |
| Google Analytics `G-XCGXELT421` | Visit tracking |

- Rewarded video code: `js/rewarded-video.js`. Reward only after a completed video.
- Block Blitz: video adds a shuffle or rescues a game. 2048: video allows undo.
- Ezoic and Adcash were removed. Do not add them back without the owner's decision.
- Never click your own ads or ask others to.

## 5. Test and publish
1. Work on `dev-testing`.
2. Run `python -m http.server` and open http://localhost:8000. Many ad networks do not serve on localhost.
3. If you change cached files, raise the version in `sw.js` (and `Apps/GeoTrivia/sw.js`).
4. Merge `dev-testing` into `main`, wait for Actions, then check the live site in a private window.

In Git Bash, use single quotes around paths containing `!`.

## 6. Done in the December 2026 audit
- Fixed game links, canonical addresses, contact form and offline loop.
- Cleaned ad code, updated the privacy policy, added ads and rewarded video.
- Renamed the contact page; added sitemap, robots and 404 pages.
- Removed untitled, brand-name and repeated games.
- Added "How to Play" text and 10 game guides.
- Verified Google Search Console and submitted the sitemap (20 pages discovered).

## 7. Open items
- [ ] AdSense rejected the site for "Low value content". Expand the guides and own-game pages, add payment info, then request review.
- [ ] Play-test the 10 guides: they were written from supplier instructions, not from play.
- [ ] Confirm `analytics.patch` is applied (tracking on Games and player pages).
- [ ] Confirm a real contact form message arrives.
- [ ] Wortise: place banner units; add `ads.txt` lines from Wortise and MyBid.
- [ ] Ask MyBid to approve rewarded traffic; check that all networks respect consent.
- [ ] Check partner games still run with the player's iframe `sandbox`.
- [ ] Check timed modes pause during rewarded video.
- [ ] Games page has two slots for banner `2032974`.
- [ ] Speed: build Tailwind CSS, shrink images; reorder the home page.
- [ ] Arabic pages, a Geography Quiz description page, YouTube cross-links.
- [ ] Plan a host that permits commercial use (large APK may need separate storage).

## 8. Notes for AI agents
- Get a fresh copy of `main` before editing; this guide may be out of date.
- Keep existing Windows (CRLF) line endings.
- Test changes, deliver them for `dev-testing`, and let the owner merge.
- Explain steps simply, one at a time.
