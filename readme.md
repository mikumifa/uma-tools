Quick start

```
npm start
```

This runs `vite` (Preact preset) to serve the app on port 8000 with rebuilds.

- `npm run dev` / `npm start`: Vite dev server (port 8000).
- `npm run dev:debug`: Dev server with `CC_DEBUG=true`.
- `npm run update:data`: Refresh simulator data and `/intel/` data from `master.mdb`, then build.
- `npm run build`: Vite build to `dist/` (data lives in `umalator/data`).
- `npm run preview`: Preview the production build locally.

石活赛程 lives at `/race-planner/`, next to 种马设计. Its leaderboard shows each
character variant's optimal scenario: 巅峰杯 (no character career goals: Debut
plus 3 finale races) when it outperforms 荣耀女神杯 (character career goals plus
3 scenario races: WBC, SWBC, and Grand Masters, excluding Junior GUR), otherwise
UAF, using `jp-master.mdb` (with CN simplified names/races from `master.mdb`,
GameTora `zh-tw` / Chinese fallbacks, and Bwiki / GameTora icon fallbacks),
splitting outfit variants whose aptitudes differ, and stores preferences in the
current browser. To refresh just the race data and both rankings, run these
commands from the project root after installing the npm dependencies.

```
python scripts/generate_race_planner_data.py
node scripts/generate_race_planner_rankings.mjs
```

The jewel leaderboard orders recommended schedules by the expected number of
runs to reach 20 drops each day, lowest first. It weights each possible first
completion run by its probability, counting the final run in full. The fan
leaderboard still orders schedules by expected fans, highest first.

After building, run `node scripts/test_race_planner.mjs` to check navigation,
saved settings, rankings, and exports in headless Chrome. Set `UMA_EXPORT_BROWSER`
to use another Chromium executable.

Data updates

After replacing `master.mdb`, run:

```
npm run update:data
```

This refreshes frontend skill data, simulator skill effects, skill names, uma/icon metadata, track names, the `/intel/` summary JSON, and then runs the Vite build. Game images are copied only when `UMA_TEXTURE2D_DIR` is configured, for example in `.env.local`:

```
UMA_TEXTURE2D_DIR=D:\Apps\umas\export\Texture2D
```

To update from a database outside the repo, run:

```
python scripts/update_data.py D:\path\to\master.mdb --build
```

Race course geometry needs the extracted `courseeventparam` directory. If you have it, configure `UMA_COURSE_EVENT_PARAM_DIR` or pass `--course-events D:\path\to\courseeventparam`; otherwise the script keeps the existing simulator course geometry and syncs that copy to the frontend.

Project layout

- `umalator/src/app`: app shell, simulation views, worker entry, telemetry.
- `umalator/src/components`: reusable UI components shared by app screens.
- `umalator/src/shared`: small frontend-only shared helpers/data adapters.
- `umalator/data`: generated frontend JSON data consumed through `@data/*`.
- `uma-skill-tools`: simulation/domain library consumed through `@sim/*`.
- `umalator/public`: static assets copied by Vite; `umalator/public/icons` is the only tracked icon asset source.
- `dist/umalator-cn/index.html`: generated compatibility redirect for old `/umalator-cn/` links.
- `var/need-unpack`: ignored data-update scratch directory for icon dat files.

The frontend build is Vite-only. Legacy esbuild entrypoints were removed; use `npm run build` or `scripts/update_data.py --build` after regenerating data.
