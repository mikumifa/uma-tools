import { h, Fragment, type ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import succession from "@data/succession_data.json";
import rankings from "@data/race_planner_rankings.json";
import {
  APTITUDE_LABELS,
  FactorIcon,
  RankIcon,
  UmaName,
  UmaPortrait,
  UmaSelect,
} from "../SuccessionPlanner";
import {
  PLANNER_CATALOG,
  planningDate,
  type PlannerScenarioId,
} from "./racePlannerCatalog";
import { JEWEL_MODEL_VERSION } from "./raceJewelModel";
import { REFERENCE_WIN_RATE_MODEL_VERSION } from "./raceWinRateModel";
import { planBestScenario, type Objective } from "./plan";
import { dailyJewelRuns, DAILY_DROP_LIMIT } from "./dailyJewelRuns";
import type { RaceInheritanceDemand } from "./raceInheritanceRecommendation";
import {
  RACE_PLANNER_STORAGE_KEY,
  RACE_PLANNER_SETTINGS_VERSION,
  DEFAULT_PLANNER_FAN_BONUS,
  plannerFanBonus,
  plannerScenarioId,
} from "./racePlannerPreferences";
import { exportCsv, extraRacePlan, scheduleRows, type Row } from "./scheduleRows";

const GAMETORA_CHARA_ICON_BASE =
  "https://gametora.com/images/umamusume/characters/icons/chr_icon_";

const characters = PLANNER_CATALOG.characters.map((character) => ({
  ...character,
  icon:
    character.icon ||
    succession.umas.find((uma) => uma.id === character.id)?.icon ||
    `${GAMETORA_CHARA_ICON_BASE}${character.charaId}.png`,
}));
const byId = new Map(characters.map((character) => [character.id, character]));
const objectives = ["fans", "jewels"] as const;
const SCENARIO_CONDITION_LABELS: Record<number, string> = {
  5: "UAF",
  4: "巅峰杯",
};
const rankingsCurrent =
  rankings.schemaVersion === 5 &&
  rankings.masterSha256 === PLANNER_CATALOG.masterSha256 &&
  rankings.winRateModelVersion === REFERENCE_WIN_RATE_MODEL_VERSION &&
  rankings.jewelModelVersion === JEWEL_MODEL_VERSION;
const aptitudes = ["turf", "dirt", "short", "mile", "middle", "long"] as const;
type Settings = {
  charaId: number;
  routeId: number;
  objective: Objective;
  fanBonus: number;
  scenarioId: 0 | PlannerScenarioId;
};
const defaults: Settings = {
  charaId: 1001,
  routeId: 0,
  objective: "fans",
  fanBonus: DEFAULT_PLANNER_FAN_BONUS,
  scenarioId: 0,
};

function loadSettings(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(RACE_PLANNER_STORAGE_KEY) || "null");
    if (!byId.has(saved?.charaId)) return defaults;
    return {
      charaId: saved.charaId,
      routeId: Number(saved.routeId) || 0,
      objective: saved.objective === "jewels" ? "jewels" : "fans",
      fanBonus: Math.min(1000, plannerFanBonus(saved)),
      scenarioId: plannerScenarioId(saved),
    };
  } catch {
    return defaults;
  }
}

function fans(value: number) {
  return Math.round(value).toLocaleString("zh-CN");
}

function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ComponentChildren;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      dialog.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      class="raceDialog successionPickerDialog"
      aria-label={title}
      onCancel={close}
      onClick={(event) => {
        if (event.target === ref.current) close();
      }}
    >
      <header class="successionPickerHeader">
        <h3>{title}</h3>
        <button class="successionPickerClose" onClick={close} aria-label="关闭">
          ×
        </button>
      </header>
      {children}
    </dialog>
  );
}

function Factors({ demands }: { demands: RaceInheritanceDemand[] }) {
  return (
    <div class="raceFactors">
      {demands.length
        ? demands.map(({ type, stars, slots }) => (
            <span key={type} title={`${APTITUDE_LABELS[type]}至少 ${stars} 星，占 ${slots} 个槽位`}>
              <FactorIcon type={type} compact />
              {stars}★
            </span>
          ))
        : "无需额外红因子"}
    </div>
  );
}

function Leaderboard({
  settings,
  patch,
  close,
}: {
  settings: Settings;
  patch: (value: Partial<Settings>) => void;
  close: () => void;
}) {
  const [query, setQuery] = useState("");
  const { objective, fanBonus } = settings;
  const scale = (100 + fanBonus) / (100 + rankings.fanBonus);
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const entries = rankings.rankings[objective]
    .map((entry, index) => ({ ...entry, rank: index + 1 }))
    .filter((entry) => {
      if (!normalizedQuery) return true;
      const chara = byId.get(entry.charaId);
      const conditionLabel = SCENARIO_CONDITION_LABELS[entry.scenarioId] || "";
      return (
        entry.name.toLocaleLowerCase().includes(normalizedQuery) ||
        conditionLabel.toLocaleLowerCase().includes(normalizedQuery) ||
        Boolean(
          chara?.aliases?.some((alias) =>
            alias.toLocaleLowerCase().includes(normalizedQuery),
          ),
        ) ||
        String(entry.charaId).includes(normalizedQuery) ||
        String(entry.baseCharaId).includes(normalizedQuery) ||
        Boolean(chara?.cardId && String(chara.cardId).includes(normalizedQuery))
      );
    });
  return (
    <Dialog title="石活赛程排行榜" close={close}>
      <div class="successionPickerToolbar">
        <label class="successionPickerSearch">
          <input
            type="text"
            autoFocus
            value={query}
            aria-label="搜索排行榜马娘"
            placeholder="输入马娘名称、换皮、剧本或 ID"
            onInput={(event) => setQuery(event.currentTarget.value)}
          />
        </label>
        <div class="intelTabs" role="group" aria-label="排行榜优化目标">
          {objectives.map((value) => (
            <button
              key={value}
              class={objective === value ? "selected" : ""}
              aria-pressed={objective === value}
              onClick={() => patch({ objective: value })}
            >
              {value === "fans" ? "期望粉丝" : "挂钻局数"}
            </button>
          ))}
        </div>
      </div>
      <div class="raceScroll" key={objective + query}>
        <table aria-label="马娘赛程排名">
          <thead>
            <tr>
              <th>排名</th>
              <th>马娘</th>
              <th>剧本</th>
              <th aria-sort={objective === "jewels" ? "ascending" : undefined}>
                刷满 {DAILY_DROP_LIMIT} 次平均局数{objective === "jewels" && " ↑"}
              </th>
              {objective === "jewels" && <th>单局期望掉钻</th>}
              <th aria-sort={objective === "fans" ? "descending" : undefined}>
                期望粉丝{objective === "fans" && " ↓"}
              </th>
              <th>推荐红因子</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => {
              const conditionLabel = SCENARIO_CONDITION_LABELS[entry.scenarioId] || "UAF";
              return (
                <tr key={entry.charaId}>
                  <td class="racePlace">{entry.rank}</td>
                  <td>
                    <div class="raceName">
                      <UmaPortrait uma={byId.get(entry.charaId)} />
                      <UmaName uma={entry} />
                    </div>
                  </td>
                  <td data-label="剧本">
                    <span
                      class={`raceScenarioBadge scenario-${entry.scenarioId}`}
                      title={
                        entry.scenarioId === 4
                          ? "巅峰杯（无生涯赛程，仅出道赛与3场决赛）"
                          : "UAF / 常规剧本（含生涯赛程与3场剧本赛）"
                      }
                    >
                      {conditionLabel}
                    </span>
                  </td>
                  <td data-label="每日刷满平均局数">
                    {entry.dailyRuns.toFixed(objective === "jewels" ? 4 : 2)} 局
                  </td>
                  {objective === "jewels" && (
                    <td data-label="单局期望掉钻">{entry.expectedDrops.toFixed(2)}</td>
                  )}
                  <td data-label="期望粉丝">{fans(entry.expectedFans * scale)}</td>
                  <td>
                    <Factors demands={entry.demands as RaceInheritanceDemand[]} />
                  </td>
                  <td>
                    <button
                      aria-label={`使用${entry.name}的排名方案`}
                      onClick={() => {
                        patch({
                          charaId: entry.charaId,
                          routeId: entry.routeId,
                          scenarioId: 0,
                        });
                        close();
                      }}
                    >
                      使用方案
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!entries.length && <p class="successionPickerEmpty">没有符合条件的马娘</p>}
      </div>
      <footer class="successionPickerFooter">
        按最优剧本（UAF / 巅峰杯）统计 ·{" "}
        {objective === "jewels"
          ? `按刷满 ${DAILY_DROP_LIMIT} 次的平均局数从少到多排序`
          : `粉丝加成 ${fanBonus}% · 已含 1.10 修正`}{" "}
        · {entries.length} 位
      </footer>
    </Dialog>
  );
}

function raceInfo(row: Row) {
  if (!row.race) return row.automatic ? "剧本" : "训练";
  return [row.grade, APTITUDE_LABELS[row.race.ground], row.race.distance + "m"].join(" · ");
}

function RaceList({ rows }: { rows: Row[] }) {
  return (
    <div class="raceScroll">
      <table aria-label="最优赛程">
        <thead>
          <tr>
            <th>日期</th>
            <th>比赛</th>
            <th>连续出赛</th>
            <th>胜率</th>
            <th>基础粉丝</th>
            <th>期望粉丝</th>
            <th>期望掉落次数</th>
          </tr>
        </thead>
        <tbody>
          {rows
            .filter((row) => row.race || row.automatic)
            .map((row) => (
              <tr key={row.turn + row.name}>
                <td>
                  {row.isFinal ? "决赛" : planningDate(row.turn)}
                  {row.automatic && !row.isFinal && <small>回合结束后</small>}
                </td>
                <td>
                  <strong>{row.name}</strong>
                  <small>
                    {raceInfo(row)}
                    {row.race && row.fixed && " · 生涯目标"}
                  </small>
                </td>
                <td>{row.streak || "—"}</td>
                <td>{(row.winProbability * 100).toFixed(1)}%</td>
                <td>
                  {fans(row.baseFans)}
                  {row.lossPlace && (
                    <small>
                      未夺冠预计第 {row.lossPlace} 名 · {fans(row.lossFans)} 粉丝
                    </small>
                  )}
                </td>
                <td>{fans(row.expectedFans)}</td>
                <td>{row.expectedDrops.toFixed(3)}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}

function Calendar({ rows }: { rows: Row[] }) {
  const [selectedTurn, setSelectedTurn] = useState<number>();
  const byTurn = new Map(rows.filter((row) => !row.automatic).map((row) => [row.turn, row]));
  const scenarioRows = rows.filter((row) => row.automatic);
  const selected = rows.filter((row) => row.turn === selectedTurn);
  const dialogTitle =
    selectedTurn === undefined
      ? ""
      : selectedTurn > 72
        ? "决赛 · 剧本赛"
        : planningDate(selectedTurn);
  return (
    <Fragment>
      <div class="raceYears" aria-label="最优赛程日历">
        {["初级年", "经典年", "高级年"].map((year, index) => (
          <section key={year}>
            <header>
              <strong>{year}</strong>
              <span>上半月</span>
              <span>下半月</span>
            </header>
            {Array.from({ length: 12 }, (_, month) => (
              <div key={month} class={index * 24 + month * 2 + 2 < rows[0].turn ? "beforeDebut" : ""}>
                <b>{month + 1}月</b>
                {[1, 2].map((half) => {
                  const date = index * 24 + month * 2 + half;
                  const row = byTurn.get(date);
                  if (!row)
                    return (
                      <span class="raceOutside" key={half}>
                        —
                      </span>
                    );
                  return (
                    <button
                      key={half}
                      class={row.fixed ? "goal" : row.race ? "race" : "training"}
                      aria-label={
                        planningDate(date) + "，" + (row.fixed ? "生涯目标，" : "") + row.name
                      }
                      onClick={() => setSelectedTurn(date)}
                    >
                      <strong>{row.name}</strong>
                      {row.race && <small>{raceInfo(row)}</small>}
                    </button>
                  );
                })}
              </div>
            ))}
          </section>
        ))}
        {selectedTurn !== undefined && (
          <Dialog title={dialogTitle} close={() => setSelectedTurn(undefined)}>
            <div class="raceDetails">
              {selected.map((row) => (
                <section key={row.turn + row.name}>
                  <small>
                    {row.automatic
                      ? row.isFinal
                        ? "决赛 · 剧本赛"
                        : "回合结束后 · 剧本赛"
                      : row.fixed
                        ? "生涯目标"
                        : `第 ${row.turn} 回合`}
                  </small>
                  <h3>{row.name}</h3>
                  {(row.race || row.automatic) && (
                    <Fragment>
                      <p>
                        {raceInfo(row)} · 胜率 {(row.winProbability * 100).toFixed(1)}%
                        {row.streak > 0 && ` · 连续出赛 ${row.streak} 场`}
                      </p>
                      <p>
                        期望粉丝 {fans(row.expectedFans)} · 期望掉落 {row.expectedDrops.toFixed(3)} 次
                      </p>
                    </Fragment>
                  )}
                </section>
              ))}
            </div>
          </Dialog>
        )}
      </div>
      {scenarioRows.length > 0 && (
        <div class="raceScenarioStrip" aria-label="剧本赛程">
          <strong>剧本赛（{scenarioRows.length} 场）</strong>
          <div>
            {scenarioRows.map((row) => (
              <button
                key={row.turn + row.name}
                type="button"
                class="raceScenarioChip"
                onClick={() => setSelectedTurn(row.turn)}
              >
                <small>{row.isFinal ? "决赛" : `${planningDate(row.turn)} 结束后`}</small>
                <strong>{row.name}</strong>
              </button>
            ))}
          </div>
        </div>
      )}
    </Fragment>
  );
}

function FanBonus({ value, change }: { value: number; change: (value: number) => void }) {
  const [draft, setDraft] = useState<string>();
  return (
    <label>
      粉丝加成（%）
      <input
        type="number"
        inputMode="decimal"
        min={0}
        max={1000}
        step="any"
        aria-label="粉丝加成百分比"
        value={draft ?? value}
        onInput={({ currentTarget: input }) => {
          setDraft(input.value);
          if (input.value && input.validity.valid) change(input.valueAsNumber);
        }}
        onBlur={({ currentTarget: input }) => {
          setDraft(undefined);
          if (input.value) change(Math.max(0, Math.min(1000, input.valueAsNumber)));
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
      />
    </label>
  );
}

export default function RacePlanner() {
  const [settings, setSettings] = useState(loadSettings);
  const [storageError, setStorageError] = useState(false);
  const [showRanking, setShowRanking] = useState(false);
  const [list, setList] = useState(false);
  const [status, setStatus] = useState("");
  const patch = (changes: Partial<Settings>) =>
    setSettings((current) => ({ ...current, ...changes }));
  useLayoutEffect(() => {
    setStatus("");
    try {
      localStorage.setItem(
        RACE_PLANNER_STORAGE_KEY,
        JSON.stringify({ ...settings, version: RACE_PLANNER_SETTINGS_VERSION }),
      );
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [settings]);

  const { charaId, routeId, objective, fanBonus, scenarioId } = settings;
  const character = byId.get(charaId) || characters[0];
  const {
    scenarioId: activeScenarioId,
    calendar,
    demands,
    aptitudes: planned,
    schedule,
    error,
  } = useMemo(() => {
    const baseRoute =
      routeId ||
      PLANNER_CATALOG.routes.find(
        (item) => item.charaId === character.charaId && item.scenarioId === 0,
      )?.id;
    const ranked = rankingsCurrent
      ? rankings.rankings[objective].find((item) => item.charaId === character.id)
      : undefined;
    if (
      ranked &&
      !scenarioId &&
      (ranked.scenarioId === 4 || ranked.routeId === baseRoute)
    ) {
      const sid = ranked.scenarioId as PlannerScenarioId;
      return planBestScenario(character, routeId, objective, fanBonus, sid, {
        [sid]: ranked.demands as RaceInheritanceDemand[],
      });
    }
    return planBestScenario(character, routeId, objective, fanBonus, scenarioId);
  }, [character, routeId, objective, fanBonus, scenarioId]);
  const rows = useMemo(() => scheduleRows(schedule), [schedule]);
  const dailyRuns = useMemo(() => dailyJewelRuns(schedule), [schedule]);
  const warnings = schedule.steps.filter(
    (step) => step.race && step.race.requiredFans > step.totalExpectedFans - step.expectedFans,
  );
  async function copyPlan() {
    try {
      await navigator.clipboard.writeText(extraRacePlan(schedule));
      setStatus("已复制参赛计划，包含在线比赛 ID 和离线赛程。");
    } catch {
      setStatus("无法访问剪贴板，请检查浏览器的复制权限。");
    }
  }

  return (
    <main class="successionPlanner racePlanner">
      <section class="successionPanel">
        <header class="raceBar">
          <h2>石活赛程</h2>
          <div>
            <button onClick={() => setSettings(defaults)}>重置规划</button>
            <button
              disabled={!rankingsCurrent}
              title={rankingsCurrent ? undefined : "排行榜数据待更新"}
              onClick={() => setShowRanking(true)}
            >
              排行榜
            </button>
          </div>
        </header>
        <div class="raceSetup">
          <UmaSelect
            label="育成马娘"
            choices={characters}
            required
            allowClear={false}
            value={character.id}
            onChange={(id) => {
              if (id !== character.id) patch({ charaId: id, routeId: 0, scenarioId: 0 });
            }}
          />
          <div>
            <div class="raceControls">
              <div>
                优化目标
                <div class="intelTabs" role="group" aria-label="优化目标">
                  {objectives.map((value) => (
                    <button
                      key={value}
                      class={objective === value ? "selected" : ""}
                      aria-pressed={objective === value}
                      onClick={() => patch({ objective: value })}
                    >
                      {value === "fans" ? "刷粉丝" : "挂钻"}
                    </button>
                  ))}
                </div>
              </div>
              <FanBonus value={fanBonus} change={(value) => patch({ fanBonus: value })} />
              {calendar.scenario.characterGoals && calendar.routes.length > 1 && (
                <label>
                  生涯目标路线
                  <select
                    value={routeId || calendar.routes[0].id}
                    onChange={(event) => patch({ routeId: Number(event.currentTarget.value) })}
                  >
                    {calendar.routes.map((route) => (
                      <option key={route.id} value={route.id}>
                        路线 {route.id}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            {!error && (
              <div class="raceInheritance">
                <strong>推荐红因子</strong>
                <Factors demands={demands} />
                <div class="raceRanks">
                  {aptitudes.map((key) => (
                    <span key={key}>
                      {APTITUDE_LABELS[key]} <RankIcon value={character.aptitudes[key]} compact />
                      {planned[key] !== character.aptitudes[key] && (
                        <Fragment>
                          → <RankIcon value={planned[key]} compact />
                        </Fragment>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
        {storageError && <p role="status">当前浏览器无法保存规划设置，关闭页面后设置会丢失。</p>}
      </section>

      {showRanking && (
        <Leaderboard settings={settings} patch={patch} close={() => setShowRanking(false)} />
      )}
      {error ? (
        <p role="alert">{error}</p>
      ) : (
        <section class="successionPanel">
          <header class="raceBar">
            <h2>
              {objective === "fans" ? "期望粉丝最优赛程" : "期望掉钻最优赛程"}{" "}
              <small>
                <span class={`raceScenarioBadge scenario-${activeScenarioId}`}>
                  {SCENARIO_CONDITION_LABELS[activeScenarioId]}
                </span>
              </small>
            </h2>
            <div>
              <button onClick={copyPlan}>复制参赛计划</button>
              <button
                onClick={() =>
                  exportCsv(rows, character.name, SCENARIO_CONDITION_LABELS[activeScenarioId])
                }
              >
                导出 CSV
              </button>
            </div>
          </header>
          {status && <p role="status">{status}</p>}
          <dl class="raceStats">
            {[
              ["期望粉丝", fans(schedule.expectedFans)],
              ["参赛次数", schedule.raceCount + schedule.automaticRaces.length],
              ["单局期望掉落", schedule.expectedDrops.toFixed(2)],
              ["训练回合", schedule.steps.length - schedule.raceCount],
              [
                `每日刷满 ${DAILY_DROP_LIMIT} 次`,
                Number.isFinite(dailyRuns) ? `平均 ${dailyRuns.toFixed(2)} 局` : "无法刷满",
              ],
            ].map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <details class="raceDailyNote">
            <summary>每日平均局数怎么算？</summary>
            按各场比赛独立掉落计算单局掉落次数的分布。每天重复这套赛程，达到 {DAILY_DROP_LIMIT} 次就停，
            最后一局计一整局。把每个局数乘以恰好在该局首次刷满的概率，再相加得到平均局数。
            {Number.isFinite(dailyRuns) &&
              `按天刷满后，平均每局计入 ${(DAILY_DROP_LIMIT / dailyRuns).toFixed(2)} 次掉落。`}
          </details>
          {warnings.length > 0 && (
            <p class="raceWarning">
              {warnings.length} 场比赛的报名门槛高于此前的期望粉丝数，请在游戏中确认。
            </p>
          )}
          <div class="raceBar">
            <div class="intelTabs" role="group" aria-label="赛程显示方式">
              <button
                aria-pressed={!list}
                class={!list ? "selected" : ""}
                onClick={() => setList(false)}
              >
                赛程日历
              </button>
              <button
                aria-pressed={list}
                class={list ? "selected" : ""}
                onClick={() => setList(true)}
              >
                列表
              </button>
            </div>
            <div class="raceLegend">
              {!list && (
                <Fragment>
                  <span>生涯目标</span>
                  <span>参赛</span>
                  <span>训练</span>
                </Fragment>
              )}
              <small>含剧本赛 {schedule.automaticRaces.length} 场</small>
            </div>
          </div>
          {list ? <RaceList rows={rows} /> : <Calendar rows={rows} />}
        </section>
      )}
    </main>
  );
}
