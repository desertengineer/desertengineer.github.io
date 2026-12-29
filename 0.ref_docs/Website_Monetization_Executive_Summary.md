# Website Monetization — Executive Summary & Reference Guide

> **Site:** bekeiratsoftwares.com (static site, GitHub Pages + Cloudflare, repo: `desertengineer/desertengineer.github.io`)
> **Prepared:** December 2026 · **Status:** Integrations healthy at code level · blocked at **account-approval level**
> **Audience:** Any engineer or AI agent taking over the monetization work

---

## 1. Current Monetization Stack

| Network | Role | Code status | Account status | Serving? |
|---|---|---|---|---|
| **Google AdSense** (`pub-2658659289706339`) | Primary display (future) | ✅ Loader + verification meta on all pages | ❌ Rejected — "Low value content"; ads.txt now fixed | No |
| **Wortise** (asset `9e41f1c5-2c86-4e03-a850-1a946e84fea4`) | Web display + app inventory | ✅ SDK healthy; temp `wortise:test-banner` on homepage | ⏳ Asset "Pending"; production banner units "Generating" | No |
| **InMobi WebX** (publisher `aa246c5c4ccf40128ffe9929344209e7`, website key `10000251624`) | Display banners | ✅ Containers on landing (`LandingBanner1 10000868449`) + games hub (`GamesBanner1 10000869341`) | ⏳ Inventory "Pending Review"; WebX activation requires CSM | No (403 on ad request) |
| **basekolprad.com** (token `798a0405…`, banner size fixed to `728x90`) | Banner | ✅ Tag + `data-banner-id` divs intact | ❓ Never verified | Unknown |
| **mbidadm.com** (`data-admpid=475171` index / `475173` games) | Unknown — added by publisher outside this workstream | ⚠️ Present, unverified ownership | ❓ Under publisher review | Unknown |
| **GameMonetize / Playgama** iframes | In-player game ads (their revenue share) | ✅ Working as designed | Active | Yes (inside iframes) |
| ~~Ezoic~~ · ~~Adcash~~ · ~~Ad Maven~~ · ~~unidentified Cloudflare popunder~~ · ~~clckd~~ | — | 🗑️ Removed (broken/fake/unowned) | — | — |

**Archived InMobi placement IDs (must never return):** `10000913029`, `10000869344`, `10000869343`, `10000869342`, `10000869340`.

---

## 2. Changes Already Completed (chronological)

| PR | What it did |
|---|---|
| **#9** | Fixed all network integrations: real EzoicAds scripts (later removed), removed fake `ad-maven-sw.js` (was a copy of the PWA service worker), fixed InMobi container IDs, unified Wortise asset key, fixed basekolprad `size={BANNER_SIZE_EX_728x90}` token, reduced ads.txt from 1,027 lines / 25 foreign pub-IDs to owned relationships, removed inert copy-pasted AdSense block |
| **#10** | Removed unidentified `dcbbwymp1bhlf.cloudfront.net` popunder tag from all 9 pages |
| **#36** | InMobi WebX finalization: LandingBanner1 bound to landing view only, GamesBanner1 to games hub only, WebX removed from gameplay view, orphan containers deleted, `.inmobi-banner-slot` CLS guard added |
| **#37** | ads.txt stray unauthorized pub line removed; app-ads.txt header corrected (Wortise app records); repo clutter deleted |
| **#39** | Temporary `wortise:test-banner` added to homepage for integration verification |
| Publisher-side | Ezoic removed entirely; Adcash removed; ads.txt manager/redirect setup changed; partner-game feed tooling + workflows added |

**Key file locations:** ad tags live in each page `<head>` ("3rd parties DATA/Ads" comments), InMobi containers in `index.html` / `pages/games.html`, CLS guard in `css/index.css`, `ads.txt` + `app-ads.txt` at root.

---

## 3. Verification Commands (for any agent)

```bash
# No archived InMobi IDs anywhere
grep -ril "10000913029\|10000869344\|10000869343\|10000869342\|10000869340\|GameNative\|LandingNative1\|BS_Game_Video" . --exclude-dir=.git
# expect: no matches

# Only owned pub IDs in ads.txt
grep "google.com" ads.txt
# expect: pub-2658659289706339 only

# InMobi binding: exactly 1 container + 1 SDK tag per designated page
grep -c '<div id="inmobi-ad-container"' index.html pages/games.html
# expect: 1 / 1
grep -c "web-sdk?publisherId" index.html pages/games.html
# expect: 1 / 1

# No removed networks resurfacing
grep -rn "dcbbwymp1bhlf\|ad-maven\|ezojs\|gatekeeper\|acscdn" --include='*.html' .
# expect: none
```

**Runtime checks:**

- Wortise console chain: `SDK Loader → SDK loaded → GPT/ADEX injected`; homepage test banner should render a creative.
- InMobi ad request in Network tab (currently 403 = pending review / WebX not activated).
- ads.txt served directly by GitHub Pages — no Cloudflare redirect rules exist anymore.

---

## 4. Current Status — The Honest Picture

**All ad locations are empty. This is expected and correct.** The code layer is verified healthy (tags load, SDKs initialize, containers exist, ads.txt is live). Every network is blocked at the **account/approval** layer, not the code layer:

- **AdSense**: rejected (content quality) → nothing serves until re-approval.
- **InMobi**: inventory pending + WebX not CSM-activated.
- **Wortise**: asset pending + production units generating.
- **No CMP installed** → EU/UK traffic gets zero fill even after approvals.
- Console noise (`adspector.io` frame refusal, `fv2.2.js` bluetooth violation) originates from the unverified `mbidadm` tag, not from our integrations.

---

## 5. Remaining Work

### Code-side (agent-executable)

1. **Install a CMP** — recommended: Google *Privacy & messaging* (Funding Choices) from the AdSense account; enable **InMobi Vendor 333**, Purposes 1, 2, 7 (+3, 4 personalized); paste the loader snippet into all pages. *Blocked until publisher generates the snippet.*
2. **Swap `wortise:test-banner`** → production banner unit IDs (with real min-width/min-height) when units are generated.
3. **mbidadm verdict** — publisher to identify `admpid 475171/475173`; remove via PR if unowned.
4. Minor: remove duplicate `allowfullscreen` on game iframes; optional compiled-Tailwind migration.

### Account-side (publisher only)

5. **Cloudflare/ads.txt**: no redirect rules exist now — confirm live `ads.txt` serves the repo file; AdSense "Not found" status should flip within days.
6. **Wortise**: asset approval + banner unit IDs.
7. **InMobi**: wait for inventory approval → request **WebX activation** for key `10000251624` from InMobi support/CSM → verify placements' allowed sizes.
8. **AdSense**: deepen content (⚠️ the partner-game feed must be heavily curated — aggregated content is exactly what triggered "Low value content") → request re-review.
9. **basekolprad / mbidadm**: confirm registrations and check dashboards for impressions.

### Recommended sequence to first revenue

CMP → Wortise approval + IDs → InMobi approval + WebX → AdSense re-review → evaluate/trim networks (basekolprad, mbidadm) by actual eCPM.

---

## 6. Lessons / Pitfalls (for future agents)

- Never trust pasted "rendered" ad markup from DevTools (the inert AdSense snapshot incident).
- A file named like a network's script may be anything — the "Ad Maven" file was a byte-copy of the PWA service worker.
- ads.txt is only as good as its *serving path* (redirect rules, managers) — always verify what crawlers actually receive.
- Every network gates on account approval first; code can only be made *ready*, never *serving*.
- Unidentified third-party tags accumulate silently — every tag in the repo should map to a registered account.
