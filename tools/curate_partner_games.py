#!/usr/bin/env python3
"""Curate raw partner game feeds into normalized, deduplicated catalog artifacts."""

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


def slugify(value: Any) -> str:
    value = re.sub(r"[^a-z0-9]+", "-", str(value).strip().lower())
    return value.strip("-")


def normalize_category_name(raw: str) -> str:
    return raw.strip().lower().replace("_", "-").replace(" ", "-")


def extract_hits_from_payload(payload: Any) -> list[dict[str, Any]]:
    if isinstance(payload, list):
        return [item for item in payload if isinstance(item, dict)]
    if not isinstance(payload, dict):
        return []
    hits: list[dict[str, Any]] = []
    for seg in payload.get("segments") or []:
        if isinstance(seg, dict) and isinstance(seg.get("hits"), list):
            hits.extend(item for item in seg["hits"] if isinstance(item, dict))
    if not hits and isinstance(payload.get("hits"), list):
        hits = [item for item in payload["hits"] if isinstance(item, dict)]
    return hits


def has_english_support(hit: dict[str, Any]) -> bool:
    keys = ("supportedLanguages", "languages", "langs")
    if not any(k in hit for k in keys):
        return True
    for key in keys:
        val = hit.get(key)
        if isinstance(val, list) and any(str(x).strip().lower().startswith("en") for x in val):
            return True
        if isinstance(val, str):
            parts = [p.strip().lower() for p in re.split(r"[,/|;\s]+", val) if p.strip()]
            if any(p.startswith("en") for p in parts):
                return True
    return False


def extract_thumb(hit: dict[str, Any]) -> str:
    for key in ("thumb", "thumbnail", "cover", "image"):
        val = hit.get(key)
        if isinstance(val, str) and val.startswith("https://"):
            return val
    images = hit.get("images")
    if isinstance(images, dict):
        for val in images.values():
            if isinstance(val, str) and val.startswith("https://"):
                return val
    elif isinstance(images, list):
        for val in images:
            if isinstance(val, str) and val.startswith("https://"):
                return val
    return ""


def extract_source_embed(hit: dict[str, Any]) -> str:
    for key in ("embed", "embedUrl", "embed_url", "gameURL", "url"):
        val = hit.get(key)
        if isinstance(val, str) and val.startswith("https://"):
            return val
    return ""


def extract_platforms(hit: dict[str, Any]) -> list[str]:
    raw = hit.get("platforms")
    platforms = (
        [str(p).strip().lower() for p in raw if str(p).strip()]
        if isinstance(raw, list)
        else [p.strip().lower() for p in re.split(r"[,/|]+", str(raw or "")) if p.strip()]
    )
    if hit.get("mobileReady") is True and "mobile" not in platforms:
        platforms.append("mobile")
    return sorted(set(platforms or ["desktop", "mobile"]))


def load_feeds(feeds_dir: Path) -> tuple[dict[str, list[tuple[int, dict[str, Any]]]], dict[str, int]]:
    category_hits: dict[str, list[tuple[int, dict[str, Any]]]] = {}
    popular_ranks: dict[str, int] = {}
    meta_flags_by_id: dict[str, set[str]] = {}

    for folder in sorted(feeds_dir.iterdir(), key=lambda p: p.name.lower()):
        if not folder.is_dir():
            continue
        bucket = normalize_category_name(folder.name)
        for file_path in sorted(folder.glob("*.json"), key=lambda p: p.name.lower()):
            try:
                payload = json.loads(file_path.read_text(encoding="utf-8"))
            except Exception as exc:
                print(f"WARN: Skipping {file_path}: {exc}", file=sys.stderr)
                continue
            for idx, hit in enumerate(extract_hits_from_payload(payload)):
                game_id = str(hit.get("id") or hit.get("slug") or "").strip()
                if not game_id:
                    continue
                if bucket == "popular":
                    popular_ranks[game_id] = min(popular_ranks.get(game_id, idx), idx)
                elif bucket in {"html5", "webgl"}:
                    meta_flags_by_id.setdefault(game_id, set()).add(bucket)
                else:
                    item = dict(hit)
                    item["_id"] = game_id
                    category_hits.setdefault(bucket, []).append((idx, item))

    for items in category_hits.values():
        for _, hit in items:
            flags = meta_flags_by_id.get(hit["_id"])
            if flags:
                hit["_meta_tags"] = sorted(flags)
    return category_hits, popular_ranks


def curate(feeds_dir: Path, cap: int) -> tuple[list[dict[str, Any]], dict[str, int]]:
    category_hits, popular_ranks = load_feeds(feeds_dir)
    seen_ids: set[str] = set()
    seen_keys: set[str] = set()
    curated: list[dict[str, Any]] = []
    counts: dict[str, int] = {}

    for category in sorted(category_hits):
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
            if selected >= cap:
                break
            game_id = hit["_id"]
            title = str(hit.get("title") or hit.get("name") or "").strip()
            thumb = extract_thumb(hit)
            source_embed = extract_source_embed(hit)
            if not title or not has_english_support(hit) or not thumb or not source_embed:
                continue
            slug = slugify(str(hit.get("slug") or title)) or slugify(game_id)
            dedupe_key = f"{slug}::{title.lower()}"
            if game_id in seen_ids or dedupe_key in seen_keys:
                continue
            seen_ids.add(game_id)
            seen_keys.add(dedupe_key)
            dedicated_url = f"{DEDICATED_URL_PREFIX}{game_id}"
            curated.append(
                {
                    "id": game_id,
                    "slug": slug,
                    "title": title,
                    "category": category,
                    "categories": [category],
                    "tags": hit.get("_meta_tags", []),
                    "languages": ["en"],
                    "platforms": extract_platforms(hit),
                    "thumb": thumb,
                    "embed": dedicated_url,
                    "pageUrl": dedicated_url,
                    "sourceEmbedUrl": source_embed,
                    "source": "playgama",
                }
            )
            selected += 1
        counts[category] = selected
    return curated, counts


def validate_curated(curated: list[dict[str, Any]], counts: dict[str, int], cap: int) -> None:
    if not curated:
        raise AssertionError("Curated catalog is empty.")
    ids = [g["id"] for g in curated]
    if len(ids) != len(set(ids)):
        raise AssertionError("Duplicate game IDs found.")
    for cat, count in counts.items():
        if cat in META_BUCKETS or count > cap:
            raise AssertionError(f"Invalid category count: {cat}={count}")
    for game in curated:
        expected = f"{DEDICATED_URL_PREFIX}{game['id']}"
        if game["embed"] != expected or game["pageUrl"] != expected or "en" not in game["languages"]:
            raise AssertionError(f"Schema check failed for {game['id']}.")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--feeds-dir", default="feeds-raw")
    parser.add_argument("--out-dir", default="data")
    parser.add_argument("--cap", type=int, default=DEFAULT_CAP_PER_CATEGORY)
    parser.add_argument("--shards", type=int, default=7)
    args = parser.parse_args()

    curated, counts = curate(Path(args.feeds_dir), args.cap)
    validate_curated(curated, counts, args.cap)

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "all.json").write_text(json.dumps(curated, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    shards_data: list[list[dict[str, Any]]] = [[] for _ in range(max(1, args.shards))]
    for idx, game in enumerate(curated):
        shards_data[idx % len(shards_data)].append(game)
    for i, items in enumerate(shards_data, start=1):
        (out_dir / f"all_{i}.json").write_text(json.dumps(items, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    print(json.dumps({"totalCurated": len(curated), "categories": counts}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())