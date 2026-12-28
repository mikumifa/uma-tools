"""Shared character and aptitude-variant metadata builder for Uma Musume tools.

Uses the JP master DB when present so JP-only characters and outfits are
supported, while overlaying CN simplified character names, card epithets, and
local portraits from the CN master DB and public assets. Missing CN text falls
back to GameTora zh-tw, then Bwiki Chinese names, then JP text; missing local
portraits fall back to Bwiki card icons (for outfit variants) or GameTora
character icons.

Cards belonging to the same character (`chara_id`) are grouped by their
aptitude profile so only outfits whose aptitudes actually differ are split into
separate entries. The earliest-card group keeps `id = chara_id` for backwards
compatibility with saved settings, while each differing outfit group uses its
representative `card_id` as `id` and shares `charaId = chara_id`.
"""
from __future__ import annotations

import json
import re
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / 'umalator' / 'data'
PUBLIC_DIR = ROOT / 'umalator' / 'public'
GAMETORA_NAMES_CACHE = DATA_DIR / 'gametora_zh_names.json'
BWIKI_CACHE = DATA_DIR / 'bwiki_chara_icons.json'
ICON_PATHS_JSON = DATA_DIR / 'icon_paths.json'
GAMETORA_CHARA_ICON_URL = (
    'https://gametora.com/images/umamusume/characters/icons/chr_icon_{chara_id}.png'
)
CJK_RE = re.compile(r'[\u4e00-\u9fff]')

APTITUDE_COLUMN_MAP = (
    ('turf', 'proper_ground_turf'),
    ('dirt', 'proper_ground_dirt'),
    ('short', 'proper_distance_short'),
    ('mile', 'proper_distance_mile'),
    ('middle', 'proper_distance_middle'),
    ('long', 'proper_distance_long'),
    ('nige', 'proper_running_style_nige'),
    ('senko', 'proper_running_style_senko'),
    ('sashi', 'proper_running_style_sashi'),
    ('oikomi', 'proper_running_style_oikomi'),
)
ALL_APTITUDE_KEYS = tuple(key for key, _ in APTITUDE_COLUMN_MAP)
RACE_APTITUDE_KEYS = ('turf', 'dirt', 'short', 'mile', 'middle', 'long')


def has_cjk(text: str | None) -> bool:
    return bool(text and CJK_RE.search(text))


def load_optional_json(path: Path) -> dict:
    if not path.exists():
        return {}
    try:
        data = json.loads(path.read_text(encoding='utf-8'))
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def clean_epithet(text: str | None) -> str:
    if not text:
        return ''
    cleaned = text.strip()
    if (cleaned.startswith('[') and cleaned.endswith(']')) or (
        cleaned.startswith('［') and cleaned.endswith('］')
    ):
        cleaned = cleaned[1:-1].strip()
    return cleaned


def load_cn_chara_localization(
    cn_master: Path | None,
) -> tuple[dict[int, str], dict[int, str]]:
    if not cn_master or not cn_master.exists():
        return {}, {}
    with sqlite3.connect(f'file:{cn_master}?mode=ro', uri=True) as db:
        chara_names = {
            int(idx): str(text).strip()
            for idx, text in db.execute('SELECT "index", text FROM text_data WHERE category=6')
            if text and str(text).strip()
        }
        card_epithets = {
            int(idx): str(text).strip()
            for idx, text in db.execute('SELECT "index", text FROM text_data WHERE category=5')
            if text and str(text).strip()
        }
    return chara_names, card_epithets


def resolve_chara_icon(chara_id: int, icon_paths: dict[str, str]) -> str:
    mapped = icon_paths.get(str(chara_id))
    if isinstance(mapped, str) and mapped:
        rel = mapped.lstrip('/')
        if (PUBLIC_DIR / rel).exists():
            return rel
    local_rel = f'icons/chara/chr_icon_{chara_id}.png'
    if (PUBLIC_DIR / local_rel).exists():
        return local_rel
    return GAMETORA_CHARA_ICON_URL.format(chara_id=chara_id)


def resolve_card_icon(
    card_id: int,
    chara_id: int,
    race_dress_id: int | None,
    icon_paths: dict[str, str],
    bwiki_icons: dict[str, str],
) -> str:
    mapped = icon_paths.get(str(card_id))
    if isinstance(mapped, str) and mapped:
        rel = mapped.lstrip('/')
        if (PUBLIC_DIR / rel).exists():
            return rel
    if race_dress_id:
        for rel in (
            f'icons/chara/trained_chr_icon_{chara_id}_{int(race_dress_id):06d}_02.png',
            f'intel/chara/chr_icon_{chara_id}_{int(race_dress_id):06d}_02.png',
        ):
            if (PUBLIC_DIR / rel).exists():
                return rel
    bwiki_url = bwiki_icons.get(str(card_id))
    if isinstance(bwiki_url, str) and bwiki_url:
        return bwiki_url
    return resolve_chara_icon(chara_id, icon_paths)


def resolve_chara_name(
    chara_id: int,
    jp_name: str,
    cn_names: dict[int, str],
    gametora_names: dict[str, str],
    bwiki_names: dict[str, str],
) -> tuple[str, list[str]]:
    cn_name = (cn_names.get(chara_id) or '').strip()
    tw_raw = (gametora_names.get(str(chara_id)) or '').strip()
    tw_name = tw_raw if has_cjk(tw_raw) else ''
    bw_raw = (bwiki_names.get(str(chara_id)) or '').strip()
    bw_name = bw_raw if has_cjk(bw_raw) else ''
    jp_clean = (jp_name or '').strip()

    chosen = cn_name or tw_name or bw_name or jp_clean or str(chara_id)
    aliases: list[str] = []
    for candidate in (cn_name, tw_name, bw_name, jp_clean):
        if candidate and candidate != chosen and candidate not in aliases:
            aliases.append(candidate)
    return chosen, aliases


def resolve_card_epithet(
    card_id: int,
    jp_epithet: str | None,
    cn_epithets: dict[int, str],
    gametora_cards: dict[str, dict],
) -> tuple[str, list[str]]:
    cn_ep = clean_epithet(cn_epithets.get(card_id))
    gt_entry = gametora_cards.get(str(card_id))
    gt_ep = clean_epithet(gt_entry.get('title') if isinstance(gt_entry, dict) else '')
    jp_ep = clean_epithet(jp_epithet)

    chosen = cn_ep or gt_ep or jp_ep or str(card_id)
    extras: list[str] = []
    for candidate in (cn_ep, gt_ep, jp_ep):
        if candidate and candidate != chosen and candidate not in extras:
            extras.append(candidate)
    return chosen, extras


def build_character_variants(
    db: sqlite3.Connection,
    cn_master: Path | None = None,
    group_keys: tuple[str, ...] = ALL_APTITUDE_KEYS,
    refresh_remote: bool = False,
) -> list[dict]:
    """Return character entries, splitting only outfits with distinct aptitudes."""
    if refresh_remote or not GAMETORA_NAMES_CACHE.exists():
        try:
            from generate_jp_forecast import (
                load_or_fetch_gametora_names,
                load_or_scrape_bwiki_chara_cache,
            )

            load_or_fetch_gametora_names(refresh=refresh_remote)
            if refresh_remote or not BWIKI_CACHE.exists():
                load_or_scrape_bwiki_chara_cache(refresh=refresh_remote)
        except Exception as exc:
            print(f'Warning: remote name cache refresh skipped ({exc})')

    cn_chara_names, cn_epithets = load_cn_chara_localization(cn_master)
    gametora = load_optional_json(GAMETORA_NAMES_CACHE)
    gametora_chara = gametora.get('chara', {})
    gametora_cards = gametora.get('chara_cards', {})
    bwiki = load_optional_json(BWIKI_CACHE)
    bwiki_names = bwiki.get('names', {})
    bwiki_icons = bwiki.get('icons', {})
    icon_paths = load_optional_json(ICON_PATHS_JSON)

    select_cols = ', '.join(f'r.{col}' for _, col in APTITUDE_COLUMN_MAP)
    rows = db.execute(
        f'''
        SELECT c.id AS card_id, c.chara_id, r.race_dress_id,
               t5.text AS jp_epithet, t6.text AS jp_name,
               {select_cols}
        FROM card_data c
        JOIN card_rarity_data r ON r.card_id = c.id AND r.rarity = c.default_rarity
        JOIN text_data t6 ON t6.category = 6 AND t6."index" = c.chara_id
        LEFT JOIN text_data t5 ON t5.category = 5 AND t5."index" = c.id
        WHERE c.id < 9000000
        ORDER BY c.chara_id, c.id
        '''
    ).fetchall()

    cards_by_chara: dict[int, list[dict]] = {}
    for row in rows:
        card_id = int(row['card_id'])
        chara_id = int(row['chara_id'])
        aptitudes = {key: int(row[col] or 0) for key, col in APTITUDE_COLUMN_MAP}
        cards_by_chara.setdefault(chara_id, []).append(
            {
                'card_id': card_id,
                'chara_id': chara_id,
                'race_dress_id': int(row['race_dress_id'] or 0),
                'jp_epithet': row['jp_epithet'] or '',
                'jp_name': row['jp_name'] or '',
                'aptitudes': aptitudes,
            }
        )

    entries: list[dict] = []
    for chara_id in sorted(cards_by_chara):
        cards = cards_by_chara[chara_id]
        base_name, base_aliases = resolve_chara_name(
            chara_id,
            cards[0]['jp_name'],
            cn_chara_names,
            gametora_chara,
            bwiki_names,
        )
        groups: dict[tuple[int, ...], list[dict]] = {}
        for card in cards:
            sig = tuple(card['aptitudes'][key] for key in group_keys)
            groups.setdefault(sig, []).append(card)

        group_list = list(groups.values())
        has_variants = len(group_list) > 1
        for group_index, group_cards in enumerate(group_list):
            lead = group_cards[0]
            lead_card_id = lead['card_id']
            aliases: list[str] = list(base_aliases)

            def add_alias(value: str) -> None:
                if value and value != display_name and value not in aliases:
                    aliases.append(value)

            if group_index == 0:
                entry_id = chara_id
                display_name = base_name
                epithet_tag = ''
                icon = resolve_chara_icon(chara_id, icon_paths)
                if has_variants:
                    for card in group_cards:
                        ep, extra_eps = resolve_card_epithet(
                            card['card_id'],
                            card['jp_epithet'],
                            cn_epithets,
                            gametora_cards,
                        )
                        add_alias(ep)
                        for extra in extra_eps:
                            add_alias(extra)
                        add_alias(str(card['card_id']))
            else:
                entry_id = lead_card_id
                epithets: list[str] = []
                extra_epithets: list[str] = []
                for card in group_cards:
                    ep, extra_eps = resolve_card_epithet(
                        card['card_id'],
                        card['jp_epithet'],
                        cn_epithets,
                        gametora_cards,
                    )
                    if ep and ep not in epithets:
                        epithets.append(ep)
                    for extra in extra_eps:
                        if extra not in extra_epithets:
                            extra_epithets.append(extra)
                epithet_label = ' / '.join(epithets)
                epithet_tag = f'[{epithet_label}]'
                display_name = f'{base_name} {epithet_tag}'
                icon = resolve_card_icon(
                    lead_card_id,
                    chara_id,
                    lead['race_dress_id'],
                    icon_paths,
                    bwiki_icons,
                )
                add_alias(base_name)
                add_alias(str(chara_id))
                for ep in epithets:
                    add_alias(f'[{ep}]{base_name}')
                for extra in extra_epithets:
                    add_alias(extra)
                    add_alias(f'{base_name} [{extra}]')
                for card in group_cards:
                    add_alias(str(card['card_id']))

            entries.append(
                {
                    'id': entry_id,
                    'charaId': chara_id,
                    'cardId': lead_card_id,
                    'name': display_name,
                    'baseName': base_name,
                    **({'epithet': epithet_tag} if epithet_tag else {}),
                    'icon': icon,
                    **({'aliases': aliases} if aliases else {}),
                    'aptitudes': lead['aptitudes'],
                }
            )
    return entries
