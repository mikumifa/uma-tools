"""Build the planner's race rewards, mandatory goals, and character metadata.

Uses the JP master DB when present so JP-only characters are supported, while
overlaying CN simplified names, race names, and local portraits from the CN DB
and public assets. Characters missing from CN fall back to GameTora zh-tw
(Chinese only), then Bwiki Chinese names, then JP names; missing local
portraits fall back to GameTora character icons.
"""
from __future__ import annotations

import argparse
import hashlib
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
GAMETORA_CHARA_ICON_URL = 'https://gametora.com/images/umamusume/characters/icons/chr_icon_{chara_id}.png'
CJK_RE = re.compile(r'[\u4e00-\u9fff]')
YEAR_OFFSETS = {1: (0,), 2: (24,), 3: (24, 48), 4: (48,)}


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


def load_cn_localization(cn_master: Path | None) -> tuple[dict[int, str], dict[int, str], dict[int, str]]:
    if not cn_master or not cn_master.exists():
        return {}, {}, {}
    with sqlite3.connect(f"file:{cn_master}?mode=ro", uri=True) as db:
        chara_names = {
            int(idx): str(text)
            for idx, text in db.execute('SELECT "index", text FROM text_data WHERE category=6')
            if text
        }
        race_by_instance = {
            int(idx): str(text)
            for idx, text in db.execute('SELECT "index", text FROM text_data WHERE category=28')
            if text
        }
        race_by_program = {
            int(pid): str(text)
            for pid, text in db.execute('''
                SELECT p.id, t.text
                FROM single_mode_program p
                JOIN race_instance i ON i.id=p.race_instance_id
                JOIN text_data t ON t.category=28 AND t."index"=i.id
                WHERE t.text IS NOT NULL AND t.text <> ''
            ''')
        }
    return chara_names, race_by_instance, race_by_program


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


def compute_master_sha256(primary: Path, cn_master: Path | None) -> str:
    digest = hashlib.sha256(primary.read_bytes())
    if cn_master and cn_master.exists() and cn_master.resolve() != primary.resolve():
        digest.update(cn_master.read_bytes())
    return digest.hexdigest()


def generate(master: Path, cn_master: Path | None = None, refresh_remote: bool = False) -> dict:
    if refresh_remote or not GAMETORA_NAMES_CACHE.exists():
        try:
            from generate_jp_forecast import load_or_fetch_gametora_names, load_or_scrape_bwiki_chara_cache
            load_or_fetch_gametora_names(refresh=refresh_remote)
            if refresh_remote or not BWIKI_CACHE.exists():
                load_or_scrape_bwiki_chara_cache(refresh=refresh_remote)
        except Exception as exc:
            print(f"Warning: remote name cache refresh skipped ({exc})")

    cn_chara_names, cn_race_by_instance, cn_race_by_program = load_cn_localization(cn_master)
    gametora_chara = load_optional_json(GAMETORA_NAMES_CACHE).get('chara', {})
    bwiki_names = load_optional_json(BWIKI_CACHE).get('names', {})
    icon_paths = load_optional_json(ICON_PATHS_JSON)

    with sqlite3.connect(f"file:{master}?mode=ro", uri=True) as db:
        db.row_factory = sqlite3.Row
        jp_to_cn_race: dict[str, str] = {}
        if cn_race_by_instance:
            for row in db.execute('SELECT "index", text FROM text_data WHERE category=28'):
                cn_text = cn_race_by_instance.get(int(row['index']))
                if cn_text and row['text']:
                    jp_to_cn_race.setdefault(str(row['text']), cn_text)

        programs = {}
        fan_sets = {}
        for row in db.execute('SELECT * FROM single_mode_fan_count ORDER BY fan_set_id, "order"'):
            rewards = fan_sets.setdefault(row['fan_set_id'], [])
            if row['order'] != len(rewards) + 1:
                raise ValueError(f"Unexpected placing in fan set {row['fan_set_id']}")
            rewards.append(row['fan_count'])
        saddle_groups = {}
        g1_by_instance = {}
        for saddle in db.execute('SELECT * FROM single_mode_wins_saddle ORDER BY id'):
            saddle_groups[saddle['id']] = saddle['group_id']
            if saddle['win_saddle_type'] == 3:
                for index in range(1, 9):
                    instance = saddle[f'race_instance_id_{index}']
                    if instance:
                        g1_by_instance[instance] = saddle['id']
        for row in db.execute('''
            SELECT p.*, COALESCE(t.text, CAST(p.id AS TEXT)) name,
                   r.grade, r.thumbnail_id, r.entry_num, c.ground, c.distance
            FROM single_mode_program p
            JOIN race_instance i ON i.id=p.race_instance_id
            JOIN race r ON r.id=i.race_id
            JOIN race_course_set c ON c.id=r.course_set
            LEFT JOIN text_data t ON t.category=28 AND t."index"=i.id
            ORDER BY p.id
        '''):
            distance = row['distance']
            localized_name = (
                cn_race_by_instance.get(row['race_instance_id'])
                or cn_race_by_program.get(row['id'])
                or (cn_race_by_program.get(row['base_program_id']) if row['base_program_id'] else None)
                or jp_to_cn_race.get(row['name'])
                or row['name']
            )
            programs[row['id']] = {
                'programId': row['id'], 'name': localized_name, 'grade': row['grade'],
                'ground': 'dirt' if row['ground'] == 2 else 'turf',
                'distanceType': 'short' if distance <= 1400 else 'mile' if distance <= 1800 else 'middle' if distance <= 2400 else 'long',
                'distance': distance, 'fans': fan_sets[row['fan_set_id']][0],
                'fanSetId': row['fan_set_id'], 'entryCount': row['entry_num'],
                'requiredFans': row['need_fan_count'], 'thumbnailId': row['thumbnail_id'],
                'permission': row['race_permission'], 'month': row['month'], 'half': row['half'],
                'baseId': row['base_program_id'], 'programGroup': row['program_group'],
                **({'saddleId': g1_by_instance[row['race_instance_id']]}
                   if row['race_instance_id'] in g1_by_instance else {}),
            }
        groups = {}
        for row in db.execute('SELECT * FROM single_mode_race_group ORDER BY id'):
            groups.setdefault(row['race_group_id'], []).append(row['race_program_id'])
        scenario_events = [
            {'scenarioId': 5, 'turn': row['turn_num'],
             'programIds': groups.get(row['race_group_id'], [])}
            for row in db.execute('SELECT * FROM single_mode_venus_sprace_data ORDER BY turn_num')
        ]
        route_race_cols = {
            row['name'] for row in db.execute('PRAGMA table_info(single_mode_route_race)')
        }
        route_race_filter = (
            'AND determine_race_for_generate<>99'
            if 'determine_race_for_generate' in route_race_cols
            else ''
        )
        routes = []
        for route in db.execute('SELECT * FROM single_mode_route WHERE scenario_id IN (0, 6) ORDER BY id'):
            goals = []
            # 99 marks a conditional replacement goal. Combining these with
            # the default route creates impossible simultaneous obligations.
            for row in db.execute(
                f'SELECT * FROM single_mode_route_race WHERE race_set_id=? AND target_type=1 {route_race_filter} ORDER BY sort_id',
                (route['race_set_id'],),
            ):
                ids = []
                if row['condition_type'] == 1:
                    condition = row['condition_id']
                    ids = [condition] if condition in programs else groups.get(condition, [])
                goals.append({
                    'id': row['id'], 'turn': row['turn'], 'programIds': ids,
                    'conditionType': row['condition_type'], 'conditionId': row['condition_id'],
                    'value': row['condition_value_1'], 'value2': row['condition_value_2'],
                })
            routes.append({'id': route['id'], 'charaId': route['chara_id'], 'scenarioId': route['scenario_id'], 'goals': goals})
        charas = []
        for row in db.execute('''SELECT c.chara_id, r.*, t.text name FROM card_data c
            JOIN card_rarity_data r ON r.card_id=c.id AND r.rarity=c.default_rarity
            JOIN text_data t ON t.category=6 AND t."index"=c.chara_id
            WHERE c.id=(SELECT MIN(other.id) FROM card_data other WHERE other.chara_id=c.chara_id)
            ORDER BY c.chara_id'''):
            keys = {'turf': 'ground_turf', 'dirt': 'ground_dirt', 'short': 'distance_short',
                    'mile': 'distance_mile', 'middle': 'distance_middle', 'long': 'distance_long',
                    'nige': 'running_style_nige', 'senko': 'running_style_senko',
                    'sashi': 'running_style_sashi', 'oikomi': 'running_style_oikomi'}
            chara_id = int(row['chara_id'])
            name, aliases = resolve_chara_name(
                chara_id, row['name'], cn_chara_names, gametora_chara, bwiki_names
            )
            icon = resolve_chara_icon(chara_id, icon_paths)
            charas.append({
                'id': chara_id,
                'name': name,
                'icon': icon,
                **({'aliases': aliases} if aliases else {}),
                'aptitudes': {key: row['proper_' + value] for key, value in keys.items()},
            })
    return {
        'schemaVersion': 2, 'masterSha256': compute_master_sha256(master, cn_master),
        'fanSets': fan_sets,
        'programs': programs, 'characters': charas, 'routes': routes,
        'scenarioEvents': scenario_events,
        'saddleGroups': saddle_groups,
    }


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--master', type=Path, default=ROOT / 'master.mdb',
                        help='CN master DB (used for simplified names/races, or as primary if --jp-master is missing)')
    parser.add_argument('--jp-master', type=Path, default=ROOT / 'jp-master.mdb',
                        help='JP master DB (primary source when present)')
    parser.add_argument('--output', type=Path, default=ROOT / 'umalator/data/race_planner_data.json')
    parser.add_argument('--refresh-remote', action='store_true',
                        help='Re-fetch GameTora zh-tw and Bwiki name caches')
    args = parser.parse_args()
    cn_path = args.master.resolve() if args.master and args.master.exists() else None
    jp_path = args.jp_master.resolve() if args.jp_master and args.jp_master.exists() else None
    primary = jp_path or cn_path
    if not primary:
        raise FileNotFoundError(f"Neither {args.jp_master} nor {args.master} exists")
    data = generate(primary, cn_master=cn_path, refresh_remote=args.refresh_remote)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(f"Wrote {len(data['programs'])} programs, {len(data['characters'])} characters, and {len(data['routes'])} goal routes to {args.output}")
