#!/usr/bin/env python3
"""Normalize partner game feeds from feeds-raw/ into data/all.json.

Supports:
- GameDistribution
- GameMonetize
- GamePix
- Playgama
- Y8
- Gameflare

Preferences applied:
- Dedicated page URL format: https://bekeiratsoftwares.com/pages/game.html?id=<id>
- Meta buckets (HTML5, Popular, WebGL) are excluded from 40-game quotas:
  - Popular acts as a rank/tie-breaker boost for primary genres.
  - HTML5 and WebGL are preserved as tags/flags.
- Up to 40 games per primary category.
- English language required; all platforms allowed.
- Global deduplication by canonical game ID (with slug/title fallback).
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any

DEDICATED_URL_PREFIX = "https://bekeiratsoftwares.com/pages/game.html?id="
META_BUCKETS = {"html5", "popular", "webgl"}
DEFAULT_CAP_PER_CATEGORY = 40

PARTNER_ALIASES: dict[str, str] = {
    "gamedistribution": "gamedistribution",
    "gd": "gamedistribution",
    "gamemonetize": "gamemonetize",
    "gm": "gamemonetize",
    "gamepix": "gamepix",
    "gp": "gamepix",
    "playgama": "playgama",
    "pg": "playgama",
    "y8": "y8",
    "gameflare": "gameflare",
    "gf": "gameflare",
}


def slugify(value: str) -> str:
    value = re.sub(r"[^a-z0-9]+", "-", value.strip().lower())
    return value.strip("-")


def normalize_category_name(raw: str) -> str:
    return raw.strip().lower().replace("_", "-").replace(" ", "-")


def detect_partner(path: Path) -> str:
    stem = path.stem.lower()
    for token, canonical in PARTNER_ALIASES.items():
        if stem.startswith(f"{token}_") or stem.startswith(f"{token}-") or stem == token:
            return canonical
    parent_partner = path.parent.parent.name.lower() if path.parent.parent else ""
    if parent_partner in PARTNER_ALIASES:
        return PARTNER_ALIASES[parent_partner]
    return stem.split("_")[0].split("-")[0] or "partner"


def extract_records(payload: Any, partner: str) -> list[dict[str, Any]]:
    if isinstance(payload, list):
        return [item for item in payload if isinstance(item, dict)]
    if not isinstance(payload, dict):
        return []

    records: list[dict[str, Any]] = []

    # Playgama segmented feeds: {"segments": [{"hits": [...]}]}
    segments = payload.get("segments")
    if isinstance(segments, list):
        for seg in segments:
            if isinstance(seg, dict) and isinstance(seg.get("hits"), list):
                records.extend(item for item in seg["hits"] if isinstance(item, dict))

    # Common partner wrappers: hits, games, items, data, feed
    for key in ("hits", "games", "items", "data", "feed"):
        if records:
            break
        val = payload.get(key)
        if isinstance(val, list):
            records = [item for item in val if isinstance(item, dict)]
        elif isinstance(val, dict):
            for nested_key in ("games", "items", "hits"):
                nested = val.get(nested_key)
                if isinstance(nested, list):
                    records = [item for item in nested if isinstance(item, dict)]
                    break

    if partner == "gamepix" and not records and isinstance(payload.get("catalog"), list):
        records = [item for item in payload["catalog"] if isinstance(item, dict)]

    return records


def extract_id(hit: dict[str, Any], partner: str) -> str:
    for key in ("id", "game_id", "gameId", "md5", "code", "slug"):
        val = hit.get(key)
        if val is not None and str(val).strip():
            return f"{partner}:{str(val).strip()}"
    return ""


def extract_title(hit: dict[str, Any]) -> str:
    for key in ("title", "name", "game_title", "gameName"):
        val = hit.get(key)
        if isinstance(val, str) and val.strip():
            return val.strip()
    return ""


def has_english_support(hit: dict[str, Any]) -> bool:
    lang_keys = ("supportedLanguages", "languages", "langs", "language", "lang")
    if not any(k in hit for k in lang_keys):
        return True

    for key in lang_keys:
        val = hit.get(key)
        if isinstance(val, list):
            if any(str(x).strip().lower().startswith("en") for x in val):
                return True
        elif isinstance(val, dict):
            if any(str(k).strip().lower().startswith("en") and v for k, v in val.items()):
                return True
        elif isinstance(val, str):
            parts = [p.strip().lower() for p in re.split(r"[,/|;\s]+", val) if p.strip()]
            if any(p == "en" or p.startswith("en-") or p == "english" for p in parts):
                return True
    return False


def extract_thumb(hit: dict[str, Any]) -> str:
    for key in ("thumb", "thumbnail", "cover", "image", "image_url", "box_art", "icon"):
        val = hit.get(key)
        if isinstance(val, str) and val.startswith(("https://", "http://")):
            return "https://" + val.split("://", 1)[1]

    images = hit.get("images")
    if isinstance(images, dict):
        for key in ("banner", "thumb", "square", "default", "512x512", "256x256"):
            val = images.get(key)
            if isinstance(val, str) and val.startswith(("https://", "http://")):
                return "https://" + val.split("://", 1)[1]
        for val in images.values():
            if isinstance(val, str) and val.startswith(("https://", "http://")):
                return "https://" + val.split("://", 1)[1]
    elif isinstance(images, list):
        for val in images:
            if isinstance(val, str) and val.startswith(("https://", "http://")):
                return "https://" + val.split("://", 1)[1]
    return ""


def extract_source_embed(hit: dict[str, Any]) -> str:
    for key in (
        "embed",
        "embedUrl",
        "embed_url",
        "iframe_url",
        "game_url",
        "gameURL",
        "url",
    ):
        val = hit.get(key)
        if isinstance(val, str) and val.startswith(("https://", "http://")):
            return "https://" + val.split("://", 1)[1]
    return ""


def extract_platforms(hit: dict[str, Any]) -> list[str]:
    platforms: list[str] = []
    raw = hit.get("platforms")
    if isinstance(raw, list):
        platforms = [str(p).strip().lower() for p in raw if str(p).strip()]
    elif isinstance(raw, str) and raw.strip():
        platforms = [p.strip().lower() for p in re.split(r"[,/|]+", raw) if p.strip()]

    if hit.get("mobileReady") is True or hit.get("is_mobile") is True:
        platforms.append("mobile")
    if hit.get("desktopReady") is True or hit.get("is_desktop") is True:
        platforms.append("desktop")

    return sorted(set(platforms or ["desktop", "mobile"]))


def discover_feed_files(feeds_dir: Path) -> list[tuple[str, str, Path]]:
    """Return list of (partner, bucket, json_path).

    Supports both:
    - feeds-raw/<Category>/<Partner>_<Category>.json
    - feeds-raw/<Partner>/<Category>/*.json
    """
    discovered: list[tuple[str, str, Path]] = []
    if not feeds_dir.exists():
        return discovered

    for top in sorted(feeds_dir.iterdir(), key=lambda p: p.name.lower()):
        if not top.is_dir():
            continue
        top_lower = top.name.lower()

        # Case 1: feeds-raw/<Category>/*.json
        direct_jsons = sorted(top.glob("*.json"), key=lambda p: p.name.lower())
        for path in direct_jsons:
            discovered.append((detect_partner(path), normalize_category_name(top.name), path))

        # Case 2: feeds-raw/<Partner>/<Category>/*.json
        if top_lower in PARTNER_ALIASES:
            for sub in sorted(top.iterdir(), key=lambda p: p.name.lower()):
                if not sub.is_dir():
                    continue
                for path in sorted(sub.glob("*.json"), key=lambda p: p.name.lower()):
                    discovered.append((PARTNER_ALIASES[top_lower], normalize_category_name(sub.name), path))

    return discovered


def load_feeds(feeds_dir: Path) -> tuple[dict[str, list[tuple[int, dict[str, Any]]]], dict[str, int]]:
    category_hits: dict[str, list[tuple[int, dict[str, Any]]]] = {}
    popular_ranks: dict[str, int] = {}
    meta_flags_by_id: dict[str, set[str]] = {}

    for partner, bucket, file_path in discover_feed_files(feeds_dir):
        try:
            payload = json.loads(file_path.read_text(encoding="utf-8"))
        except Exception as exc:
            print(f"WARN: Skipping unreadable JSON {file_path}: {exc}", file=sys.stderr)
            continue

        records = extract_records(payload, partner)
        for idx, hit in enumerate(records):
            canonical_id = extract_id(hit, partner)
            if not canonical_id:
                continue

            if bucket == "popular":
                popular_ranks[canonical_id] = min(popular_ranks.get(canonical_id, idx), idx)
                continue

            if bucket in {"html5", "webgl"}:
                meta_flags_by_id.setdefault(canonical_id, set()).add(bucket)
                continue

            item = dict(hit)
            item["_id"] = canonical_id
            item["_partner"] = partner
            item["_bucket"] = bucket
            category_hits.setdefault(bucket, []).append((idx, item))

    for items in category_hits.values():
        for _, hit in items:
            flags = meta_flags_by_id.get(hit["_id"])
            if flags:
                hit["_meta_tags"] = sorted(flags)

    return category_hits, popular_ranks


def normalize_catalog(feeds_dir: Path, cap_per_category: int) -> tuple[list[dict[str, Any]], dict[str, int]]:
    category_hits, popular_ranks = load_feeds(feeds_dir)

    seen_ids: set[str] = set()
    seen_dedupe_keys: set[str] = set()
    normalized: list[dict[str, Any]] = []
    counts: dict[str, int] = {}

    for category in sorted(category_hits.keys()):
        candidates = sorted(
            category_hits[category],
            key=lambda pair: (
                0 if pair[1]["_id"] in popular_ranks else 1,
                popular_ranks.get(pair[1]["_id"], 10**9),
                pair[0],
                pair[1]["_id"],
            ),
        )

        selected = 0
        for _, hit in candidates:
            if selected >= cap_per_category:
                break

            game_id = hit["_id"]
            partner = hit["_partner"]
            title = extract_title(hit)
            thumb = extract_thumb(hit)
            source_embed = extract_source_embed(hit)

            if not title or not has_english_support(hit) or not thumb or not source_embed:
                continue

            raw_slug = str(hit.get("slug") or title)
            slug = slugify(raw_slug) or slugify(game_id)
            dedupe_key = f"{slug}::{title.lower()}"

            if game_id in seen_ids or dedupe_key in seen_dedupe_keys:
                continue

            seen_ids.add(game_id)
            seen_dedupe_keys.add(dedupe_key)

            dedicated_url = f"{DEDICATED_URL_PREFIX}{game_id}"
            tags = sorted(set(hit.get("_meta_tags") or []))

            normalized.append(
                {
                    "id": game_id,
                    "slug": slug,
                    "title": title,
                    "category": category,
                    "categories": [category],
                    "tags": tags,
                    "languages": ["en"],
                    "platforms": extract_platforms(hit),
                    "thumb": thumb,
                    "embed": dedicated_url,
                    "pageUrl": dedicated_url,
                    "sourceEmbedUrl": source_embed,
                    "source": partner,
                }
            )
            selected += 1

        counts[category] = selected

    return normalized, counts


def validate_catalog(catalog: list[dict[str, Any]], counts: dict[str, int], cap: int) -> None:
    if not catalog:
        raise AssertionError("Validation failed: normalized catalog is empty.")

    ids = [g["id"] for g in catalog]
    if len(ids) != len(set(ids)):
        raise AssertionError("Validation failed: duplicate game IDs found.")

    for cat, count in counts.items():
        if cat in META_BUCKETS:
            raise AssertionError(f"Validation failed: meta bucket leaked into categories: {cat}")
        if count > cap:
            raise AssertionError(f"Validation failed: category {cat} exceeded cap ({count} > {cap}).")

    for game in catalog:
        expected_url = f"{DEDICATED_URL_PREFIX}{game['id']}"
        if game["embed"] != expected_url or game["pageUrl"] != expected_url:
            raise AssertionError(f"Validation failed: invalid dedicated URL for {game['id']}.")
        if "en" not in game.get("languages", []):
            raise AssertionError(f"Validation failed: non-English game {game['id']}.")


def main() -> int:
    parser = argparse.ArgumentParser(description="Normalize partner feeds into data/all.json.")
    parser.add_argument("--feeds-dir", default="feeds-raw", help="Input directory of partner feeds.")
    parser.add_argument("--output", default="data/all.json", help="Output JSON path.")
    parser.add_argument("--cap", type=int, default=DEFAULT_CAP_PER_CATEGORY, help="Max games per category.")
    args = parser.parse_args()

    feeds_dir = Path(args.feeds_dir)
    output_path = Path(args.output)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    catalog, counts = normalize_catalog(feeds_dir, args.cap)
    validate_catalog(catalog, counts, args.cap)

    output_path.write_text(json.dumps(catalog, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    print(
        json.dumps(
            {
                "output": str(output_path),
                "totalGames": len(catalog),
                "capPerCategory": args.cap,
                "excludedMetaBuckets": sorted(META_BUCKETS),
                "categories": counts,
            },
            indent=2,
        )
    )
    return 0

if __name__ == "__main__":
    raise SystemExit(main())