import { Fragment, h } from "preact";
import { useEffect, useMemo, useState } from "preact/hooks";

import intelData from "@data/results_intel.json";
import forecastJson from "@data/results_forecast.json";

type GachaCard = {
  id: number;
  type: "character" | "support";
  name: string;
  jpName?: string;
  title: string;
  characterName: string;
  rarity: number;
  singleDrawRate?: number | null;
  image?: string | null;
};

type GachaPool = {
  id: number;
  name?: string;
  type: string;
  start: string;
  end: string;
  startTimestamp: number;
  endTimestamp: number;
  jpStart?: string;
  jpEnd?: string;
  jpStartTimestamp?: number;
  jpEndTimestamp?: number;
  secondaryRefLabel?: string;
  primaryTimePrefix?: string;
  onlyOnce?: boolean;
  selectableCount?: number;
  selectionLimit?: number | null;
  selectedRate?: number;
  paidDraw?: {
    limit: number;
    cost: number;
    drawCount: number;
    guaranteeRarity: number;
  };
  stageCount?: number;
  rangeStart?: string;
  rangeEnd?: string;
  cutoffCardId?: number;
  freeDraws?: Array<{
    drawType: number;
    label: string;
    start: string;
    end: string;
    startTimestamp: number;
    endTimestamp: number;
    jpStart?: string;
    jpEnd?: string;
    jpStartTimestamp?: number;
    jpEndTimestamp?: number;
  }>;
  bannerImage?: string | null;
  cards: GachaCard[];
};

type ForecastMeta = {
  anchorGachaId: number;
  anchorCnDate: string;
  anchorJpDate: string;
  paceRatio: number;
  speedupFactor: number;
  sampleCount: number;
};

type IntelData = {
  forecastMeta?: ForecastMeta | null;
  gachaPools: GachaPool[];
  events: ScheduleItem[];
  races?: ScheduleItem[];
  exchanges?: ScheduleItem[];
  generatedAt: string;
};

type IntelTab = "gacha" | "events" | "races" | "exchanges";
type ViewMode = "calendar" | "list";
type GachaKindFilter = "all" | "character" | "support" | "pickTwo" | "paid" | "free";
type ForecastTimeBasis = "estimated" | "jp";

type PinnedRef = {
  id: string;
  tab: IntelTab;
  categoryLabel: string;
  title: string;
};

type PinnedScheduleItem = PinnedRef & {
  start: string;
  end: string;
  startTimestamp: number;
  endTimestamp: number;
  jpStart?: string;
  jpEnd?: string;
  secondaryRefLabel?: string;
  primaryTimePrefix?: string;
  pool?: GachaPool;
  scheduleItem?: ScheduleItem;
};

type ScheduleItem = {
  id: number;
  name: string;
  type: string;
  start: string;
  end: string;
  startTimestamp: number;
  endTimestamp: number;
  jpStart?: string;
  jpEnd?: string;
  jpStartTimestamp?: number;
  jpEndTimestamp?: number;
  secondaryRefLabel?: string;
  primaryTimePrefix?: string;
  image?: string | null;
  drops?: Array<{
    image?: string | null;
    name?: string;
    source?: string;
    label?: string;
    rewardType?: number;
    rewardValue?: number;
    amount?: number;
    countOnly?: boolean;
    isPiece?: boolean;
  }>;
  exchangeDetails?: Array<{
    id: number;
    order: number;
    reward: ScheduleReward;
    pay: ScheduleReward;
    limit: number;
    totalRewardAmount: number;
    additionalPieceAmount?: number;
  }>;
  exchangeDetailPath?: string;
  exchangeDetailCount?: number;
  isVoucherExchange?: boolean;
  details?: Array<{
    label?: string;
    raceName?: string;
    jpRaceName?: string;
    track?: string;
    distance?: number;
    ground?: string;
    inout?: string;
    turn?: string;
    season?: string;
    weather?: string;
    condition?: string;
    seasonValue?: number;
    weatherValue?: number;
    conditionValue?: number;
    conditionRates?: {
      weather?: Array<{ label: string; rate: number }>;
      condition?: Array<{ label: string; rate: number }>;
      combos?: Array<{ weather: string; condition: string; rate: number }>;
    } | null;
    entryNum?: number;
  }>;
  milestones?: Array<{
    label: string;
    start: string;
    end: string;
    startTimestamp: number;
    endTimestamp: number;
    jpStart?: string;
    jpEnd?: string;
    jpStartTimestamp?: number;
    jpEndTimestamp?: number;
  }>;
};

type ScheduleReward = {
  image?: string | null;
  name?: string;
  rewardType?: number;
  rewardValue?: number;
  amount?: number;
  label?: string;
  countOnly?: boolean;
};

const data = intelData as IntelData;
const forecastData = forecastJson as IntelData;

function appBasePath() {
  if (typeof window === "undefined") return import.meta.env.BASE_URL;
  const basePath = new URL(import.meta.env.BASE_URL, window.location.href)
    .pathname;
  const currentPath = window.location.pathname.replace(/\/+$/, "");
  if (currentPath.endsWith("/intel")) {
    return `${basePath.replace(/intel\/?$/, "")}`;
  }
  if (currentPath.endsWith("/forecast")) {
    return `${basePath.replace(/forecast\/?$/, "")}`;
  }
  return basePath;
}

function assetUrl(path?: string | null) {
  if (!path) return "";
  if (/^https?:\/\//i.test(path)) return path;
  return `${appBasePath()}${path}`;
}

function hideBrokenImage(event: Event) {
  const target = event.currentTarget as HTMLImageElement | null;
  if (target) {
    target.style.display = "none";
    target.parentElement?.classList.add("imageLoadHidden");
  }
}

function scheduleImageClass(path?: string | null) {
  if (!path) return "";
  if (path.includes("/mission/")) return "missionImage";
  if (path.includes("/story/") || path.includes("/story_events/")) {
    return "storyImage";
  }
  if (path.includes("/legend/")) return "legendImage";
  if (path.includes("/factor_research/")) return "factorResearchImage";
  if (path.includes("/campaign/")) return "campaignImage";
  if (path.includes("/special/")) return "specialImage";
  if (path.includes("/piece/") || path.includes("Chr_icon_")) return "pieceImage";
  if (path.includes("/race/")) return "raceImage";
  return "itemImage";
}

function scheduleTypeClass(type: string) {
  if (type === "训练员技能考试") return "trainingChallengeEvent";
  if (type === "竞速嘉年华") return "challengeMatchEvent";
  return "";
}

function scheduleTypeLabel(type: string) {
  if (type === "传奇赛事时间") return "传奇赛事";
  if (type === "剧情活动时间") return "剧情活动";
  return type;
}

function shortDate(value: string) {
  return value.slice(5, 16);
}

function fullDate(value: string) {
  return value.slice(5, 16);
}

function yearDate(value: string) {
  return value.slice(0, 16);
}

function sameDay(a: string, b: string) {
  return a.slice(0, 10) === b.slice(0, 10);
}

function sameYear(a: string, b: string) {
  return a.slice(0, 4) === b.slice(0, 4);
}

function isPermanentEnd(value?: string) {
  return Boolean(value && value >= "2040-01-01");
}

function refRangeText(refStart?: string, refEnd?: string, label = "日服") {
  if (!refStart) return "";
  const startDay = refStart.slice(0, 10);
  if (!refEnd || isPermanentEnd(refEnd)) return `${label} ${startDay} 起`;
  const endDay = refEnd.slice(0, 10);
  return startDay === endDay
    ? `${label} ${startDay}`
    : `${label} ${startDay} ~ ${endDay}`;
}

function projectPoolForBasis(
  pool: GachaPool,
  basis: ForecastTimeBasis,
): GachaPool {
  if (basis === "jp" && pool.jpStart && pool.jpEnd) {
    return {
      ...pool,
      start: pool.jpStart,
      end: pool.jpEnd,
      startTimestamp: pool.jpStartTimestamp ?? pool.startTimestamp,
      endTimestamp: pool.jpEndTimestamp ?? pool.endTimestamp,
      primaryTimePrefix: "日服 ",
      secondaryRefLabel: refRangeText(pool.start, pool.end, "预计国服"),
      freeDraws: pool.freeDraws?.map((draw) => ({
        ...draw,
        start: draw.jpStart || draw.start,
        end: draw.jpEnd || draw.end,
        startTimestamp: draw.jpStartTimestamp ?? draw.startTimestamp,
        endTimestamp: draw.jpEndTimestamp ?? draw.endTimestamp,
      })),
    };
  }
  return {
    ...pool,
    primaryTimePrefix: "预计 ",
    secondaryRefLabel: refRangeText(pool.jpStart, pool.jpEnd, "日服"),
  };
}

function projectScheduleItemForBasis(
  item: ScheduleItem,
  basis: ForecastTimeBasis,
): ScheduleItem {
  if (basis === "jp" && item.jpStart && item.jpEnd) {
    return {
      ...item,
      start: item.jpStart,
      end: item.jpEnd,
      startTimestamp: item.jpStartTimestamp ?? item.startTimestamp,
      endTimestamp: item.jpEndTimestamp ?? item.endTimestamp,
      primaryTimePrefix: "日服 ",
      secondaryRefLabel: refRangeText(item.start, item.end, "预计国服"),
      details: item.details?.map((detail) => ({
        ...detail,
        raceName: detail.jpRaceName || detail.raceName,
      })),
      milestones: item.milestones?.map((milestone) => ({
        ...milestone,
        start: milestone.jpStart || milestone.start,
        end: milestone.jpEnd || milestone.end,
        startTimestamp: milestone.jpStartTimestamp ?? milestone.startTimestamp,
        endTimestamp: milestone.jpEndTimestamp ?? milestone.endTimestamp,
      })),
    };
  }
  return {
    ...item,
    primaryTimePrefix: "预计 ",
    secondaryRefLabel: refRangeText(item.jpStart, item.jpEnd, "日服"),
  };
}

function dateLabel(
  start: string,
  end: string,
  isForecast = false,
  customPrefix?: string,
) {
  const prefix = customPrefix ?? (isForecast ? "预计 " : "");
  if (isPermanentEnd(end)) {
    return `${prefix}${yearDate(start)} - 长期有效`;
  }
  const format = sameYear(start, end) ? fullDate : yearDate;
  const body = sameDay(start, end)
    ? `${format(start)} - ${end.slice(11, 16)}`
    : `${format(start)} - ${format(end)}`;
  return `${prefix}${body}`;
}

function dateLabelLines(start: string, end: string) {
  if (isPermanentEnd(end)) {
    return [yearDate(start), "长期有效"];
  }
  const format = sameYear(start, end) ? fullDate : yearDate;
  return [format(start), format(end)];
}

function PoolTimeRange({
  pool,
  className = "",
  isForecast = false,
}: {
  pool: GachaPool;
  className?: string;
  isForecast?: boolean;
}) {
  const prefix = isForecast ? (pool.primaryTimePrefix ?? "预计 ") : "";
  const refText = isForecast
    ? (pool.secondaryRefLabel ?? refRangeText(pool.jpStart, pool.jpEnd, "日服"))
    : "";
  return (
    <time class={`intelPoolTime ${className}`.trim()}>
      <span>
        {prefix}
        {pool.start}
      </span>
      <span>至 {isPermanentEnd(pool.end) ? "长期有效" : pool.end}</span>
      {refText && <small class="intelJpRefTime">{refText}</small>}
    </time>
  );
}

function scheduleDateLabel(item: ScheduleItem, isForecast = false) {
  return dateLabel(
    item.start,
    item.end,
    isForecast,
    isForecast ? item.primaryTimePrefix : undefined,
  );
}

function rangesOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number,
) {
  return aStart <= bEnd && aEnd >= bStart;
}

function readStoredPin(storageKey: string): PinnedRef | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PinnedRef;
    if (parsed && typeof parsed.id === "string" && parsed.tab) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeStoredPin(storageKey: string, value: PinnedRef | null) {
  if (typeof window === "undefined") return;
  try {
    if (value) {
      window.localStorage.setItem(storageKey, JSON.stringify(value));
    } else {
      window.localStorage.removeItem(storageKey);
    }
  } catch {
    // ignore storage errors
  }
}

function PinToggle({
  pinned,
  onToggle,
  compact = false,
}: {
  pinned: boolean;
  onToggle: () => void;
  compact?: boolean;
}) {
  const handleTrigger = (event: Event) => {
    event.stopPropagation();
    event.preventDefault();
    onToggle();
  };
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter" || event.key === " ") {
      handleTrigger(event);
    }
  };
  return (
    <span
      role="button"
      tabIndex={0}
      class={`intelPinBtn ${pinned ? "pinned" : ""} ${compact ? "compact" : ""}`}
      title={pinned ? "取消Pin" : "Pin此项以对比时间范围"}
      aria-pressed={pinned}
      onClick={handleTrigger}
      onKeyDown={handleKeyDown}
    >
      {pinned ? "📌 已Pin" : "📌"}
    </span>
  );
}

function PinnedHeaderBar({
  pinned,
  isForecast,
  onLocate,
  onClear,
}: {
  pinned: PinnedScheduleItem;
  isForecast: boolean;
  onLocate: () => void;
  onClear: () => void;
}) {
  const rangeText = dateLabel(
    pinned.start,
    pinned.end,
    isForecast,
    isForecast ? pinned.primaryTimePrefix : undefined,
  );
  const refText = isForecast
    ? (pinned.secondaryRefLabel ??
        refRangeText(pinned.jpStart, pinned.jpEnd, "日服"))
    : "";
  return (
    <section class="intelPinnedHeader" aria-label="已Pin日程">
      <div class="intelPinnedHeaderMain">
        <span class="intelPinnedBadge">📌 已Pin</span>
        <span class="intelPinnedCat">{pinned.categoryLabel}</span>
        <strong class="intelPinnedTitle" title={pinned.title}>
          {pinned.title}
        </strong>
        <time class="intelPinnedRange">
          <span>开始 {pinned.start.slice(0, 16)}</span>
          <span>结束 {isPermanentEnd(pinned.end) ? "长期有效" : pinned.end.slice(0, 16)}</span>
          {refText && <small class="intelJpRefTime">({refText})</small>}
        </time>
        <span class="intelPinnedRangeCompact">{rangeText}</span>
      </div>
      <div class="intelPinnedHeaderActions">
        <button
          type="button"
          class="intelPinnedActionBtn"
          onClick={onLocate}
          title="定位到当前页面中的Pin标记位置"
        >
          定位
        </button>
        <button
          type="button"
          class="intelPinnedClearBtn"
          onClick={onClear}
          title="取消Pin"
        >
          取消Pin ×
        </button>
      </div>
    </section>
  );
}

function PinTimeMarker({
  kind,
  pinned,
  isForecast = false,
}: {
  kind: "start" | "end";
  pinned: PinnedScheduleItem;
  isForecast?: boolean;
}) {
  const timeStr =
    kind === "start"
      ? pinned.start.slice(0, 16)
      : isPermanentEnd(pinned.end)
        ? "长期有效"
        : pinned.end.slice(0, 16);
  const jpTimeStr =
    isForecast && kind === "start" && pinned.jpStart
      ? pinned.jpStart.slice(0, 10)
      : isForecast && kind === "end" && pinned.jpEnd
        ? isPermanentEnd(pinned.jpEnd)
          ? "长期"
          : pinned.jpEnd.slice(0, 10)
        : "";
  return (
    <div
      class={`intelPinMarker ${kind}`}
      data-pin-marker={kind}
      role="status"
      aria-label={`Pin${kind === "start" ? "开始" : "结束"} ${timeStr}`}
    >
      <span class="intelPinMarkerTag">
        📌 Pin{kind === "start" ? "开始" : "结束"}
      </span>
      <time>{timeStr}</time>
      {jpTimeStr && <small class="intelJpRefTime">({jpTimeStr})</small>}
      <strong title={pinned.title}>{pinned.title}</strong>
    </div>
  );
}

function monthLabel(value: string) {
  return value.slice(0, 7);
}

function parseTime(value: string) {
  return new Date(value.replace(" ", "T")).getTime() / 1000;
}

function monthStart(month: string) {
  return parseTime(`${month}-01 00:00:00`);
}

function nextMonth(month: string) {
  const [year, monthIndex] = month.split("-").map(Number);
  const date = new Date(year, monthIndex, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function addMonths(month: string, delta: number) {
  const [year, monthIndex] = month.split("-").map(Number);
  const date = new Date(year, monthIndex - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function monthEnd(month: string) {
  return monthStart(nextMonth(month));
}

function daysInMonth(month: string) {
  const [year, monthIndex] = month.split("-").map(Number);
  return new Date(year, monthIndex, 0).getDate();
}

function dayStart(month: string, day: number) {
  return parseTime(`${month}-${String(day).padStart(2, "0")} 00:00:00`);
}

function dayEnd(month: string, day: number) {
  return dayStart(month, day) + 24 * 60 * 60;
}

function dayLabel(month: string, day: number) {
  return `${month}-${String(day).padStart(2, "0")}`;
}

function weekdayOffset(month: string) {
  const [year, monthIndex] = month.split("-").map(Number);
  return (new Date(year, monthIndex - 1, 1).getDay() + 6) % 7;
}

function monthsBetween(start: string, end: string) {
  const months = [];
  let cursor = monthLabel(start);
  const cappedEnd = isPermanentEnd(end) ? start : end;
  const finalMonth = monthLabel(cappedEnd);
  while (cursor <= finalMonth) {
    months.push(cursor);
    cursor = nextMonth(cursor);
  }
  return months;
}

function scheduleMonths(items: Array<{ start: string; end: string }>) {
  if (!items.length) return [];
  const startMonth = items[0].start;
  let maxEnd = items[0].start;
  items.forEach((item) => {
    const candidate = isPermanentEnd(item.end) ? item.start : item.end;
    if (candidate > maxEnd) maxEnd = candidate;
  });
  return monthsBetween(startMonth, maxEnd);
}

function timestampMonth(ts: number) {
  const date = new Date(ts * 1000);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function currentTimestamp() {
  return Math.floor(Date.now() / 1000);
}

function CardImage({ card }: { card: GachaCard }) {
  if (!card.image) {
    return (
      <div class="intelCardFallback">{card.characterName.slice(0, 2)}</div>
    );
  }
  return (
    <img
      src={assetUrl(card.image)}
      alt={card.name}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={hideBrokenImage}
      class={card.type === "support" ? "supportImage" : "characterImage"}
    />
  );
}

function supportSelection(pool: GachaPool) {
  return poolKind(pool) === "support" && !pool.stageCount && pool.selectableCount && pool.selectionLimit
    ? `${pool.selectableCount}选${pool.selectionLimit}`
    : "";
}

function paidDrawLabel(offer: NonNullable<GachaPool["paidDraw"]>) {
  const draws = offer.drawCount === 10 ? "十连" : `${offer.drawCount}连`;
  return `付费${draws}限${offer.limit}次`;
}

function poolSummary(pool: GachaPool, max = 5) {
  const selection = supportSelection(pool);
  if (selection) return `支援卡 ${selection}`;
  if (pool.selectableCount) {
    const unit = pool.type.includes("角色") ? "位" : "张";
    const selection = pool.selectionLimit
      ? `自选${pool.selectionLimit}${unit}`
      : "自选卡池";
    const stages = pool.stageCount ? ` · ${pool.stageCount}阶段` : "";
    return `${pool.selectableCount}${unit}可选 · ${selection}${stages}`;
  }
  const cutoffCard = pool.cards.find((card) => card.id === pool.cutoffCardId);
  if (cutoffCard) return `截至到 ${cutoffCard.characterName}`;
  const names = Array.from(
    new Set(pool.cards.map((card) => card.characterName)),
  );
  const visible = names.slice(0, max).join(" / ");
  return names.length > max ? `${visible} +${names.length - max}` : visible;
}

function poolPreviewCards(pool: GachaPool) {
  const cutoffCard = pool.cards.find((card) => card.id === pool.cutoffCardId);
  return cutoffCard ? [cutoffCard] : pool.cards;
}

function singleDrawRateText(card: GachaCard) {
  if (card.singleDrawRate == null) return "";
  return `${card.singleDrawRate.toFixed(4).replace(/\.?0+$/, "")}%`;
}

function poolKey(pool: GachaPool) {
  return `${pool.id}-${pool.type}`;
}

function freeDrawText(pool: GachaPool) {
  return (pool.freeDraws || []).map((draw) => draw.label).join(" / ");
}

function freeDrawGameDayKey(value: string) {
  const [datePart, timePart = "00:00:00"] = value.split(" ");
  const [year, month, day] = datePart.split("-").map(Number);
  const [hour, minute, second] = timePart.split(":").map(Number);
  // Treat the source value as a wall-clock time so the result is independent
  // of the browser timezone, then shift the game's day boundary to 05:00.
  return Math.floor(
    Date.UTC(year, month - 1, day, hour - 5, minute, second) / 86400000,
  );
}

function freeDrawDayCount(draw: NonNullable<GachaPool["freeDraws"]>[number]) {
  const startKey = freeDrawGameDayKey(draw.start);
  const endKey = freeDrawGameDayKey(draw.end);
  return Math.max(1, endKey - startKey + 1);
}

function freeDrawTotal(draw: NonNullable<GachaPool["freeDraws"]>[number]) {
  return freeDrawDayCount(draw) * draw.drawType;
}

function freeDrawEndText(draw: NonNullable<GachaPool["freeDraws"]>[number]) {
  const endsBeforeRefresh = draw.end.slice(11, 19) < "05:00:00";
  return `${fullDate(draw.end)} 结束${endsBeforeRefresh ? "，结束当天不计入" : ""}`;
}

function DrawBadges({ pool, inline = false }: { pool: GachaPool; inline?: boolean }) {
  const freeDraws = pool.freeDraws || [];
  const selection = !inline && supportSelection(pool);
  if (!selection && !pool.paidDraw && !pool.onlyOnce && !freeDraws.length) return null;
  return (
    <div class={`intelFreeDraws ${inline ? "inline" : ""}`}>
      {selection && <span class="selection">{selection}</span>}
      {pool.paidDraw ? (
        <span class="paid">{paidDrawLabel(pool.paidDraw)}</span>
      ) : pool.onlyOnce && <span class="paid">付费</span>}
      {freeDraws.map((draw) => (
        <span
          title={dateLabel(draw.start, draw.end)}
          key={`${draw.start}-${draw.end}-${draw.drawType}`}
        >
          {draw.label} ×{freeDrawDayCount(draw)}
        </span>
      ))}
    </div>
  );
}

function SupportSelectionRules({ pool }: { pool: GachaPool }) {
  if (!supportSelection(pool)) return null;
  const offer = pool.paidDraw;
  return (
    <section class="intelSelectionRules">
      <p>
        从 {pool.selectableCount} 张 SSR 支援卡中选择 {pool.selectionLimit} 张提升概率。
        {pool.selectedRate != null && `选中后，每张普通单抽概率为 ${pool.selectedRate}%。`}
      </p>
      {offer && (
        <p>
          <strong>{paidDrawLabel(offer)}</strong>
          每次消耗 {offer.cost} 付费钻，抽取 {offer.drawCount} 张
          {offer.guaranteeRarity === 3 && "，必得 SSR"}。普通招募仍可使用。
        </p>
      )}
    </section>
  );
}

function FreeDrawSchedule({ pool }: { pool: GachaPool }) {
  if (!pool.freeDraws?.length) return null;
  return (
    <section class="intelGachaFreeSchedule">
      <h3>免费抽安排</h3>
      <div>
        {pool.freeDraws.map((draw) => (
          <article
            class="intelGachaFreeItem"
            key={`${draw.start}-${draw.end}-${draw.drawType}`}
          >
            <strong>{draw.label} ×{freeDrawDayCount(draw)}</strong>
            <p>
              从 {fullDate(draw.start)} 到 {fullDate(draw.end)}，共{
                freeDrawDayCount(draw)
              }天，合计 {freeDrawTotal(draw)} 抽。
            </p>
            <small>按每日 05:00 刷新计算；{freeDrawEndText(draw)}</small>
          </article>
        ))}
      </div>
    </section>
  );
}

function cardRarityLabel(card: GachaCard) {
  if (card.type === "support") {
    if (card.rarity >= 3) return "SSR";
    if (card.rarity === 2) return "SR";
    return "R";
  }
  return `★${card.rarity || 3}`;
}

function poolCover(pool: GachaPool, hideMissingImages = false) {
  if (hideMissingImages) {
    return pool.bannerImage || null;
  }
  return (
    pool.bannerImage || pool.cards.find((card) => card.image)?.image || null
  );
}

function poolTypeClass(pool: GachaPool) {
  return pool.type.includes("角色") ? "characterPool" : "supportPool";
}

function poolKind(pool: GachaPool): "character" | "support" {
  return pool.type.includes("角色") ? "character" : "support";
}

function matchesGachaKind(pool: GachaPool, filter: GachaKindFilter) {
  if (filter === "all") return true;
  if (filter === "pickTwo") return supportSelection(pool) === "10选2";
  if (filter === "paid") return Boolean(pool.onlyOnce || pool.paidDraw);
  if (filter === "free") return Boolean(pool.freeDraws?.length);
  return poolKind(pool) === filter;
}

function normalizedSearch(value: string) {
  return value.trim().toLocaleLowerCase();
}

function poolSearchText(pool: GachaPool) {
  return [
    pool.name || "",
    pool.type,
    supportSelection(pool),
    pool.paidDraw ? `${paidDrawLabel(pool.paidDraw)} ${pool.paidDraw.cost}付费钻` : "",
    freeDrawText(pool),
    ...pool.cards.flatMap((card) => [
      card.name,
      card.jpName || "",
      card.title,
      card.characterName,
    ]),
  ]
    .join(" ")
    .toLocaleLowerCase();
}

function eventSearchText(event: ScheduleItem) {
  return [
    event.name,
    event.type,
    scheduleTypeLabel(event.type),
    ...(event.drops || []).flatMap((drop) => [drop.name || "", drop.label || ""]),
  ]
    .join(" ")
    .toLocaleLowerCase();
}

function weatherIcon(value?: number) {
  if (!value || value < 1 || value > 4) return null;
  return `icons/utx_ico_weather_${String(value - 1).padStart(2, "0")}.png`;
}

function seasonIcon(value?: number) {
  if (!value || value < 1 || value > 4) return null;
  return `icons/utx_txt_season_${String(value - 1).padStart(2, "0")}.png`;
}

function rateText(items?: Array<{ label: string; rate: number }>) {
  if (!items?.length) return "";
  return items.map((item) => `${item.label}${item.rate}%`).join(" / ");
}

function hideRewardAmount(drop: NonNullable<ScheduleItem["drops"]>[number]) {
  return (
    drop.rewardValue === 59 ||
    drop.rewardValue === 98 ||
    drop.rewardValue === 110 ||
    drop.rewardValue === 45 ||
    drop.rewardValue === 58 ||
    drop.rewardValue === 156 ||
    drop.rewardValue === 159
  );
}

function rewardAmountLabel(drop: NonNullable<ScheduleItem["drops"]>[number]) {
  if (hideRewardAmount(drop)) return "";
  const amount = Number(drop.amount || 0);
  if (!amount) return "";
  return amount >= 10000 ? `x${Math.floor(amount / 10000)}w` : `x${amount}`;
}

function rewardInlineAmountLabel(reward?: ScheduleReward | null) {
  if (!reward || reward.countOnly) return "";
  return rewardAmountLabel(reward as NonNullable<ScheduleItem["drops"]>[number]);
}

function detailAmountLabel(reward?: ScheduleReward | null) {
  const amount = Number(reward?.amount || 0);
  if (!amount) return "";
  return amount >= 10000 ? `x${Math.floor(amount / 10000)}w` : `x${amount}`;
}

function scheduleDetailKey(item: ScheduleItem) {
  return `${item.type}-${item.id}-${item.startTimestamp}`;
}

function scheduleKeyHandler(onSelect: () => void) {
  return (event: KeyboardEvent) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelect();
    }
  };
}

function rewardSourceGroups(drops?: ScheduleItem["drops"]) {
  return (drops || []).reduce<
    Array<{ source: string; drops: NonNullable<ScheduleItem["drops"]> }>
  >((groups, drop) => {
    const source = drop.source || "奖励";
    let group = groups.find((item) => item.source === source);
    if (!group) {
      group = { source, drops: [] };
      groups.push(group);
    }
    group.drops.push(drop);
    return groups;
  }, []);
}

function mergedRewardDrops(drops?: ScheduleItem["drops"]) {
  const merged = new Map<string, NonNullable<ScheduleItem["drops"]>[number]>();
  (drops || []).forEach((drop) => {
    const key = `${drop.rewardType || 0}-${drop.rewardValue || 0}-${drop.image || drop.name || drop.label || ""}`;
    const existing = merged.get(key);
    if (!existing) {
      merged.set(key, {
        ...drop,
        source: "合计",
        label: drop.name || drop.label || "奖励",
      });
      return;
    }
    existing.amount = Number(existing.amount || 0) + Number(drop.amount || 0);
  });
  return Array.from(merged.values()).map((drop) => ({
    ...drop,
    label: drop.name || drop.label || "奖励",
  }));
}

async function loadExchangeDetails(path: string) {
  const response = await fetch(assetUrl(path));
  if (!response.ok) throw new Error(`Failed to load ${path}`);
  return (await response.json()) as Pick<ScheduleItem, "exchangeDetails">;
}

const EXPORT_WIDTH = 1600;
const EXPORT_PADDING = 36;
const EXPORT_RIGHT = EXPORT_WIDTH - EXPORT_PADDING;
const EXPORT_CONTENT_WIDTH = EXPORT_WIDTH - EXPORT_PADDING * 2;
const EXPORT_GACHA_ROW_HEIGHT = 112;
const EXPORT_EVENT_ROW_HEIGHT = 104;
const EXPORT_GACHA_COLUMNS = 3;
const EXPORT_GACHA_GAP = 16;
const EXPORT_GACHA_TILE_WIDTH = Math.floor(
  (EXPORT_CONTENT_WIDTH - EXPORT_GACHA_GAP * (EXPORT_GACHA_COLUMNS - 1)) /
    EXPORT_GACHA_COLUMNS,
);
const EXPORT_GACHA_ICON_SIZE = 70;
const EXPORT_GACHA_ICON_GAP = 8;
const EXPORT_GACHA_TILE_PADDING = 16;
const EXPORT_GACHA_ICON_COLUMNS = Math.floor(
  (EXPORT_GACHA_TILE_WIDTH - EXPORT_GACHA_TILE_PADDING * 2 +
    EXPORT_GACHA_ICON_GAP) /
    (EXPORT_GACHA_ICON_SIZE + EXPORT_GACHA_ICON_GAP),
);

type ExportImageSource = {
  pools: GachaPool[];
  events: ScheduleItem[];
  races: ScheduleItem[];
  now: number;
  generatedAt: string;
};

type ExportImageSection = "gacha" | "events" | "races";

type LoadedImages = Map<string, HTMLImageElement>;

function scheduleExportImage(item: ScheduleItem) {
  if (item.name === "指定赛事奖励追加碎片") {
    const pieceDrop = item.drops?.find(
      (drop) => drop.isPiece || drop.image?.includes("/piece/"),
    );
    if (pieceDrop?.image) return pieceDrop.image;
  }
  return item.image;
}

function collectExportImages(
  source: ExportImageSource,
  section: ExportImageSection,
) {
  const paths = new Set<string>();
  if (section === "gacha") {
    source.pools.forEach((pool) => {
      const cover = poolCover(pool);
      if (cover) paths.add(cover);
      exportPoolCards(pool).forEach(
        (card) => card.image && paths.add(card.image),
      );
    });
  }
  const schedules =
    section === "events" ? source.events : section === "races" ? source.races : [];
  schedules.forEach((item) => {
    const image = scheduleExportImage(item);
    if (image) paths.add(image);
    item.details?.forEach((detail) => {
      const weather = weatherIcon(detail.weatherValue);
      const season = seasonIcon(detail.seasonValue);
      if (weather) paths.add(weather);
      if (season) paths.add(season);
    });
  });
  return Array.from(paths);
}

function loadExportImage(path: string) {
  return new Promise<[string, HTMLImageElement | null]>((resolve) => {
    const image = new Image();
    image.onload = () => resolve([path, image]);
    image.onerror = () => resolve([path, null]);
    image.src = assetUrl(path);
  });
}

async function loadExportImages(paths: string[]) {
  const entries = await Promise.all(paths.map(loadExportImage));
  const images: LoadedImages = new Map();
  entries.forEach(([path, image]) => {
    if (image) images.set(path, image);
  });
  return images;
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius = 8,
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function fillRounded(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  fill: string,
  stroke?: string,
) {
  roundedRect(ctx, x, y, width, height, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function exportFont(size: number, weight = 500) {
  return `${weight} ${size}px "Segoe UI", "Microsoft YaHei UI", "Microsoft YaHei", sans-serif`;
}

function drawTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 2,
) {
  const chars = Array.from(text || "");
  const lines: string[] = [];
  let line = "";
  chars.forEach((char) => {
    const next = line + char;
    if (ctx.measureText(next).width <= maxWidth || !line) {
      line = next;
      return;
    }
    lines.push(line);
    line = char;
  });
  if (line) lines.push(line);
  const clipped = lines.slice(0, maxLines);
  if (lines.length > maxLines && clipped.length) {
    let last = clipped[clipped.length - 1];
    while (last && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    clipped[clipped.length - 1] = `${last}…`;
  }
  clipped.forEach((lineText, index) => {
    ctx.fillText(lineText, x, y + index * lineHeight);
  });
  return clipped.length * lineHeight;
}

function clippedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
) {
  if (!text || maxWidth <= 0) return "";
  if (ctx.measureText(text).width <= maxWidth) return text;
  const chars = Array.from(text);
  while (chars.length && ctx.measureText(`${chars.join("")}…`).width > maxWidth) {
    chars.pop();
  }
  return chars.length ? `${chars.join("")}…` : "";
}

function drawClippedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
) {
  const visibleText = clippedText(ctx, text, maxWidth);
  if (visibleText) ctx.fillText(visibleText, x, y);
  return visibleText;
}

function exportTimestampParts(value: string) {
  return {
    date: value.slice(5, 10).replace("-", "/"),
    time: value.slice(11, 16),
  };
}

function drawExportTimestamp(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  dateSize: number,
  timeSize: number,
  prefix = "",
) {
  const { date, time } = exportTimestampParts(value);
  let cursorX = x;
  ctx.save();
  if (prefix) {
    ctx.font = exportFont(timeSize, 800);
    ctx.fillText(prefix, cursorX, y);
    cursorX += ctx.measureText(prefix).width + 5;
  }
  ctx.font = exportFont(dateSize, 900);
  ctx.fillText(date, cursorX, y);
  cursorX += ctx.measureText(date).width + 8;
  ctx.font = exportFont(timeSize, 800);
  ctx.fillText(time, cursorX, y);
  cursorX += ctx.measureText(time).width;
  ctx.restore();
  return cursorX - x;
}

function drawExportTimeRange(
  ctx: CanvasRenderingContext2D,
  start: string,
  end: string,
  x: number,
  y: number,
  dateSize: number,
  timeSize: number,
) {
  let cursorX = x + drawExportTimestamp(ctx, start, x, y, dateSize, timeSize);
  ctx.save();
  ctx.font = exportFont(timeSize, 800);
  const separator = "  –  ";
  ctx.fillText(separator, cursorX, y);
  cursorX += ctx.measureText(separator).width;
  ctx.restore();
  if (sameDay(start, end)) {
    ctx.save();
    ctx.font = exportFont(timeSize, 800);
    const endTime = exportTimestampParts(end).time;
    ctx.fillText(endTime, cursorX, y);
    cursorX += ctx.measureText(endTime).width;
    ctx.restore();
  } else {
    cursorX += drawExportTimestamp(ctx, end, cursorX, y, dateSize, timeSize);
  }
  return cursorX - x;
}

function drawImageFit(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement | undefined,
  x: number,
  y: number,
  width: number,
  height: number,
  fit: "contain" | "cover" = "contain",
) {
  if (!image) {
    fillRounded(ctx, x, y, width, height, 6, "#eef2f7", "#d7dce5");
    return;
  }
  const scale =
    fit === "cover"
      ? Math.max(width / image.naturalWidth, height / image.naturalHeight)
      : Math.min(width / image.naturalWidth, height / image.naturalHeight);
  const drawWidth = image.naturalWidth * scale;
  const drawHeight = image.naturalHeight * scale;
  const dx = x + (width - drawWidth) / 2;
  const dy = y + (height - drawHeight) / 2;
  ctx.drawImage(image, dx, dy, drawWidth, drawHeight);
}

function drawBadge(
  ctx: CanvasRenderingContext2D,
  label: string,
  x: number,
  y: number,
  fill = "#e8f0ff",
  text = "#1f66d1",
  maxWidth = Number.POSITIVE_INFINITY,
) {
  if (maxWidth < 32) return 0;
  ctx.font = exportFont(18, 700);
  const visibleLabel = clippedText(ctx, label, maxWidth - 24);
  if (!visibleLabel) return 0;
  const width = Math.min(
    maxWidth,
    Math.ceil(ctx.measureText(visibleLabel).width) + 24,
  );
  fillRounded(ctx, x, y, width, 30, 15, fill);
  ctx.fillStyle = text;
  ctx.fillText(visibleLabel, x + 12, y + 21);
  return width;
}

function raceDetailExportHeight(
  detail: NonNullable<ScheduleItem["details"]>[number],
) {
  return detail.conditionRates ? 78 : 54;
}

function raceExportHeight(race: ScheduleItem) {
  const detailHeight = (race.details || []).reduce(
    (height, detail) => height + raceDetailExportHeight(detail),
    0,
  );
  const milestones = race.milestones || [];
  const milestoneHeight = milestones.length
    ? 34 + Math.ceil(milestones.length / 2) * 46
    : 0;
  return 94 + detailHeight + milestoneHeight + 16;
}

function estimateExportHeight(source: ExportImageSource) {
  const raceHeight = source.races.reduce(
    (height, race) => height + raceExportHeight(race) + 14,
    0,
  );
  return (
    140 +
    54 +
    Math.max(1, source.pools.length) * (EXPORT_GACHA_ROW_HEIGHT + 14) +
    54 +
    Math.max(1, source.events.length) * (EXPORT_EVENT_ROW_HEIGHT + 12) +
    54 +
    Math.max(1, raceHeight) +
    44
  );
}

function drawGachaRow(
  ctx: CanvasRenderingContext2D,
  images: LoadedImages,
  pool: GachaPool,
  y: number,
  now: number,
) {
  const active = pool.startTimestamp <= now && pool.endTimestamp >= now;
  const accent = poolKind(pool) === "character" ? "#db2777" : "#2563eb";
  fillRounded(
    ctx,
    EXPORT_PADDING,
    y,
    EXPORT_CONTENT_WIDTH,
    EXPORT_GACHA_ROW_HEIGHT,
    8,
    "#ffffff",
    "#d7dce5",
  );
  ctx.save();
  ctx.beginPath();
  ctx.rect(EXPORT_PADDING, y, EXPORT_CONTENT_WIDTH, EXPORT_GACHA_ROW_HEIGHT);
  ctx.clip();
  ctx.fillStyle = accent;
  ctx.fillRect(EXPORT_PADDING, y, 6, EXPORT_GACHA_ROW_HEIGHT);
  const cover = poolCover(pool);
  drawImageFit(
    ctx,
    cover ? images.get(cover) : undefined,
    EXPORT_PADDING + 20,
    y + 14,
    244,
    84,
    "contain",
  );

  const textX = EXPORT_PADDING + 286;
  const startX = EXPORT_RIGHT - 508;
  ctx.font = exportFont(19, 800);
  ctx.fillStyle = "#18202b";
  const visibleType = drawClippedText(ctx, pool.type, textX, y + 33, 110);
  let badgeX = textX + Math.ceil(ctx.measureText(visibleType).width) + 12;
  if (active) {
    badgeX +=
      drawBadge(
        ctx,
        "进行中",
        badgeX,
        y + 11,
        "#fee2e2",
        "#b42318",
        startX - badgeX - 10,
      ) + 8;
  }
  if (pool.freeDraws?.length) {
    drawBadge(
      ctx,
      freeDrawText(pool),
      badgeX,
      y + 11,
      "#fef3c7",
      "#92400e",
      startX - badgeX - 10,
    );
  }
  ctx.font = exportFont(24, 800);
  ctx.fillStyle = "#18202b";
  drawTextLines(
    ctx,
    exportPoolSummary(pool),
    textX,
    y + 65,
    startX - textX - 18,
    28,
    1,
  );
  ctx.font = exportFont(16, 700);
  ctx.fillStyle = "#5f6b7a";
  ctx.fillText(pool.start, textX, y + 86);
  ctx.fillText(`至 ${pool.end}`, textX, y + 106);

  const previewCards = poolPreviewCards(pool);
  previewCards.slice(0, 6).forEach((card, index) => {
    const x = startX + index * 78;
    drawImageFit(
      ctx,
      card.image ? images.get(card.image) : undefined,
      x,
      y + 22,
      68,
      68,
      "contain",
    );
  });
  if (!pool.cutoffCardId && pool.cards.length > 6) {
    ctx.font = exportFont(24, 800);
    ctx.fillStyle = "#5f6b7a";
    ctx.textAlign = "right";
    ctx.fillText(`+${pool.cards.length - 6}`, EXPORT_RIGHT - 4, y + 64);
    ctx.textAlign = "left";
  }
  ctx.restore();
}

function drawEventRow(
  ctx: CanvasRenderingContext2D,
  images: LoadedImages,
  event: ScheduleItem,
  y: number,
  now: number,
) {
  const active = event.startTimestamp <= now && event.endTimestamp >= now;
  const eventImage = scheduleExportImage(event);
  fillRounded(
    ctx,
    EXPORT_PADDING,
    y,
    EXPORT_CONTENT_WIDTH,
    EXPORT_EVENT_ROW_HEIGHT,
    8,
    "#ffffff",
    "#d7dce5",
  );
  ctx.save();
  ctx.beginPath();
  ctx.rect(EXPORT_PADDING, y, EXPORT_CONTENT_WIDTH, EXPORT_EVENT_ROW_HEIGHT);
  ctx.clip();
  drawImageFit(
    ctx,
    eventImage ? images.get(eventImage) : undefined,
    EXPORT_PADDING + 18,
    y + 10,
    74,
    66,
    "contain",
  );
  const textX = EXPORT_PADDING + 112;
  const infoX = EXPORT_RIGHT - 360;
  const badgeWidth = drawBadge(
    ctx,
    scheduleTypeLabel(event.type),
    textX,
    y + 11,
    "#eef2f7",
    "#18202b",
    infoX - textX - 12,
  );
  if (active)
    drawBadge(
      ctx,
      "进行中",
      textX + badgeWidth + 10,
      y + 11,
      "#fee2e2",
      "#b42318",
      infoX - (textX + badgeWidth + 10) - 12,
    );
  ctx.font = exportFont(24, 800);
  ctx.fillStyle = "#18202b";
  drawTextLines(ctx, event.name, textX, y + 65, infoX - textX - 20, 28, 1);
  ctx.fillStyle = "#5f6b7a";
  drawExportTimestamp(ctx, event.start, infoX, y + 37, 23, 17);
  drawExportTimestamp(ctx, event.end, infoX, y + 68, 23, 17, "至");
  ctx.restore();
}

function raceDetailText(detail: NonNullable<ScheduleItem["details"]>[number]) {
  const main = [
    detail.track,
    detail.distance ? `${detail.distance}m` : "",
    detail.ground,
  ]
    .filter(Boolean)
    .join(" ");
  const meta = [detail.turn, detail.inout, detail.weather, detail.condition]
    .filter(Boolean)
    .join(" / ");
  const weatherRates = rateText(detail.conditionRates?.weather);
  const conditionRates = rateText(detail.conditionRates?.condition);
  const rates = [
    weatherRates && `天气 ${weatherRates}`,
    conditionRates && `场地 ${conditionRates}`,
  ]
    .filter(Boolean)
    .join("；");
  return [main, meta, rates].filter(Boolean).join("  ");
}

function drawRaceRow(
  ctx: CanvasRenderingContext2D,
  images: LoadedImages,
  race: ScheduleItem,
  y: number,
  now: number,
) {
  const details = race.details || [];
  const milestones = race.milestones || [];
  const height = raceExportHeight(race);
  const active = race.startTimestamp <= now && race.endTimestamp >= now;
  fillRounded(
    ctx,
    EXPORT_PADDING,
    y,
    EXPORT_CONTENT_WIDTH,
    height,
    8,
    "#ffffff",
    "#d7dce5",
  );
  ctx.save();
  ctx.beginPath();
  ctx.rect(EXPORT_PADDING, y, EXPORT_CONTENT_WIDTH, height);
  ctx.clip();
  drawImageFit(
    ctx,
    race.image ? images.get(race.image) : undefined,
    EXPORT_PADDING + 18,
    y + 18,
    88,
    66,
    "contain",
  );
  const textX = EXPORT_PADDING + 126;
  ctx.font = exportFont(25, 800);
  ctx.fillStyle = "#18202b";
  const visibleRaceName = drawClippedText(
    ctx,
    race.name,
    textX,
    y + 34,
    520,
  );
  if (active) {
    const badgeX = textX + ctx.measureText(visibleRaceName).width + 14;
    drawBadge(
      ctx,
      "进行中",
      badgeX,
      y + 11,
      "#fee2e2",
      "#b42318",
      EXPORT_RIGHT - badgeX,
    );
  }
  ctx.fillStyle = "#5f6b7a";
  drawExportTimeRange(ctx, race.start, race.end, textX, y + 66, 22, 16);

  let cursorY = y + 86;
  details.forEach((detail) => {
    const detailHeight = raceDetailExportHeight(detail);
    fillRounded(
      ctx,
      textX - 8,
      cursorY,
      EXPORT_RIGHT - textX,
      detailHeight - 6,
      6,
      "#f8fafc",
      "#e5e9ef",
    );
    const season = seasonIcon(detail.seasonValue);
    const weather = weatherIcon(detail.weatherValue);
    if (season)
      drawImageFit(
        ctx,
        images.get(season),
        textX,
        cursorY + 10,
        48,
        24,
        "contain",
      );
    if (weather)
      drawImageFit(
        ctx,
        images.get(weather),
        textX + 54,
        cursorY + 8,
        34,
        28,
        "contain",
      );
    ctx.font = exportFont(18, 700);
    ctx.fillStyle = "#18202b";
    drawTextLines(
      ctx,
      raceDetailText(detail),
      textX + 102,
      cursorY + 22,
      EXPORT_RIGHT - textX - 118,
      21,
      detail.conditionRates ? 3 : 2,
    );
    cursorY += detailHeight;
  });

  if (milestones.length) {
    ctx.font = exportFont(18, 800);
    ctx.fillStyle = "#18202b";
    ctx.fillText("时间节点", textX, cursorY + 22);
    cursorY += 34;
    const columnGap = 14;
    const columnWidth = (EXPORT_RIGHT - textX - columnGap) / 2;
    milestones.forEach((milestone, index) => {
      const column = index % 2;
      const row = Math.floor(index / 2);
      const x = textX + column * (columnWidth + columnGap);
      const milestoneY = cursorY + row * 46;
      fillRounded(
        ctx,
        x,
        milestoneY,
        columnWidth,
        38,
        6,
        "#f8fafc",
        "#e5e9ef",
      );
      ctx.font = exportFont(16, 800);
      ctx.fillStyle = "#18202b";
      const labelWidth = Math.min(
        116,
        Math.ceil(ctx.measureText(milestone.label).width) + 18,
      );
      drawClippedText(
        ctx,
        milestone.label,
        x + 10,
        milestoneY + 25,
        labelWidth - 10,
      );
      ctx.fillStyle = "#5f6b7a";
      drawExportTimeRange(
        ctx,
        milestone.start,
        milestone.end,
        x + labelWidth,
        milestoneY + 25,
        15,
        11,
      );
    });
  }
  ctx.restore();
  return height;
}

function drawEmptyExportRow(
  ctx: CanvasRenderingContext2D,
  y: number,
  text: string,
) {
  fillRounded(
    ctx,
    EXPORT_PADDING,
    y,
    EXPORT_WIDTH - EXPORT_PADDING * 2,
    74,
    8,
    "#ffffff",
    "#d7dce5",
  );
  ctx.font = exportFont(22, 700);
  ctx.fillStyle = "#8a94a3";
  ctx.fillText(text, EXPORT_PADDING + 24, y + 46);
}

function exportPoolSummary(pool: GachaPool) {
  const summary = poolSummary(pool, 8);
  return pool.paidDraw
    ? `${summary} · ${pool.paidDraw.cost}钻${paidDrawLabel(pool.paidDraw)}`
    : summary;
}

function exportPoolCards(pool: GachaPool) {
  return pool.cards.slice(0, pool.cards.length <= 50 ? pool.cards.length : 50);
}

function exportFreeDrawText(pool: GachaPool) {
  return (pool.freeDraws || [])
    .map((draw) => `${draw.label} ×${freeDrawDayCount(draw)}`)
    .join(" / ");
}

function gachaTileHeight(pool: GachaPool) {
  const visibleCards = exportPoolCards(pool);
  const rows = Math.ceil(visibleCards.length / EXPORT_GACHA_ICON_COLUMNS);
  const iconsHeight = rows
    ? rows * (EXPORT_GACHA_ICON_SIZE + EXPORT_GACHA_ICON_GAP) -
      EXPORT_GACHA_ICON_GAP
    : 0;
  const remainderHeight = pool.cards.length > visibleCards.length ? 28 : 0;
  return 343 + iconsHeight + remainderHeight;
}

function gachaExportGroups(pools: GachaPool[]) {
  const groups = new Map<string, GachaPool[]>();
  pools.forEach((pool) => {
    const month = pool.start.slice(0, 7);
    const group = groups.get(month) || [];
    group.push(pool);
    groups.set(month, group);
  });
  return Array.from(groups, ([month, items]) => ({ month, items }));
}

function scheduleExportGroups(items: ScheduleItem[]) {
  const groups = new Map<string, ScheduleItem[]>();
  items.forEach((item) => {
    const month = item.start.slice(0, 7);
    const group = groups.get(month) || [];
    group.push(item);
    groups.set(month, group);
  });
  return Array.from(groups, ([month, groupedItems]) => ({
    month,
    items: groupedItems,
  }));
}

function exportMonthLabel(month: string) {
  const monthNumber = month.split("-")[1];
  return `${Number(monthNumber)}月`;
}

function drawExportMonthHeader(
  ctx: CanvasRenderingContext2D,
  month: string,
  y: number,
) {
  ctx.font = exportFont(27, 900);
  ctx.fillStyle = "#18202b";
  ctx.fillText(exportMonthLabel(month), EXPORT_PADDING, y + 29);
  ctx.strokeStyle = "#d7dce5";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(EXPORT_PADDING, y + 43);
  ctx.lineTo(EXPORT_RIGHT, y + 43);
  ctx.stroke();
}

function gachaGridHeight(pools: GachaPool[]) {
  let height = 0;
  const groups = gachaExportGroups(pools);
  groups.forEach((group, groupIndex) => {
    height += 48;
    for (
      let index = 0;
      index < group.items.length;
      index += EXPORT_GACHA_COLUMNS
    ) {
      const row = group.items.slice(index, index + EXPORT_GACHA_COLUMNS);
      height += Math.max(...row.map(gachaTileHeight)) + EXPORT_GACHA_GAP;
    }
    height -= EXPORT_GACHA_GAP;
    if (groupIndex < groups.length - 1) height += 24;
  });
  return Math.max(86, height);
}

function eventGridHeight(events: ScheduleItem[]) {
  let height = 0;
  const groups = scheduleExportGroups(events);
  groups.forEach((group, groupIndex) => {
    height += 48;
    height += group.items.length * (EXPORT_EVENT_ROW_HEIGHT + 12) - 12;
    if (groupIndex < groups.length - 1) height += 24;
  });
  return Math.max(86, height);
}

function raceGridHeight(races: ScheduleItem[]) {
  let height = 0;
  const groups = scheduleExportGroups(races);
  groups.forEach((group, groupIndex) => {
    height += 48;
    height += group.items.reduce(
      (groupHeight, race) => groupHeight + raceExportHeight(race) + 14,
      0,
    );
    height -= 14;
    if (groupIndex < groups.length - 1) height += 24;
  });
  return Math.max(86, height);
}

function drawGachaTile(
  ctx: CanvasRenderingContext2D,
  images: LoadedImages,
  pool: GachaPool,
  x: number,
  y: number,
  now: number,
  alignedHeight?: number,
) {
  const height = alignedHeight || gachaTileHeight(pool);
  const active = pool.startTimestamp <= now && pool.endTimestamp >= now;
  const accent = poolKind(pool) === "character" ? "#db2777" : "#2563eb";
  fillRounded(
    ctx,
    x,
    y,
    EXPORT_GACHA_TILE_WIDTH,
    height,
    10,
    "#ffffff",
    "#d7dce5",
  );
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, EXPORT_GACHA_TILE_WIDTH, height);
  ctx.clip();
  ctx.fillStyle = accent;
  ctx.fillRect(x, y, 6, height);

  const innerX = x + EXPORT_GACHA_TILE_PADDING;
  const innerRight = x + EXPORT_GACHA_TILE_WIDTH - EXPORT_GACHA_TILE_PADDING;
  const cover = poolCover(pool);
  drawImageFit(
    ctx,
    cover ? images.get(cover) : undefined,
    innerX,
    y + 14,
    innerRight - innerX,
    152,
    "contain",
  );

  let badgeX = innerX;
  if (active) {
    badgeX +=
      drawBadge(
      ctx,
      "进行中",
      badgeX,
      y + 176,
      "#fee2e2",
      "#b42318",
      innerRight - badgeX,
    ) + 8;
  }
  const freeDraw = exportFreeDrawText(pool);
  if (freeDraw) {
    drawBadge(
      ctx,
      freeDraw,
      badgeX,
      y + 176,
      "#fef3c7",
      "#92400e",
      innerRight - badgeX,
    );
  }

  ctx.font = exportFont(22, 800);
  ctx.fillStyle = "#18202b";
  drawClippedText(
    ctx,
    pool.name || poolSummary(pool, 8),
    innerX,
    y + 230,
    innerRight - innerX,
  );
  ctx.font = exportFont(17, 700);
  ctx.fillStyle = "#475569";
  drawClippedText(
    ctx,
    exportPoolSummary(pool),
    innerX,
    y + 260,
    innerRight - innerX,
  );
  ctx.fillStyle = "#5f6b7a";
  drawExportTimestamp(ctx, pool.start, innerX, y + 289, 18, 14);
  drawExportTimestamp(ctx, pool.end, innerX, y + 315, 18, 14, "至");

  const visibleCards = exportPoolCards(pool);
  const gridY = y + 331;
  visibleCards.forEach((card, index) => {
    const column = index % EXPORT_GACHA_ICON_COLUMNS;
    const row = Math.floor(index / EXPORT_GACHA_ICON_COLUMNS);
    const cardX =
      innerX + column * (EXPORT_GACHA_ICON_SIZE + EXPORT_GACHA_ICON_GAP);
    const cardY =
      gridY + row * (EXPORT_GACHA_ICON_SIZE + EXPORT_GACHA_ICON_GAP);
    drawImageFit(
      ctx,
      card.image ? images.get(card.image) : undefined,
      cardX,
      cardY,
      EXPORT_GACHA_ICON_SIZE,
      EXPORT_GACHA_ICON_SIZE,
      "contain",
    );
  });
  if (pool.cards.length > visibleCards.length) {
    const rows = Math.ceil(visibleCards.length / EXPORT_GACHA_ICON_COLUMNS);
    const footerY =
      gridY + rows * (EXPORT_GACHA_ICON_SIZE + EXPORT_GACHA_ICON_GAP) + 10;
    ctx.font = exportFont(16, 800);
    ctx.fillStyle = "#5f6b7a";
    ctx.fillText(
      `另有 ${pool.cards.length - visibleCards.length} 项未展示`,
      innerX,
      footerY,
    );
  }
  ctx.restore();
  return height;
}

function drawExportHeader(
  ctx: CanvasRenderingContext2D,
  title: string,
  generatedAt: string,
) {
  ctx.fillStyle = "#18202b";
  ctx.font = exportFont(34, 900);
  ctx.fillText(`闪耀优俊少女 ${title}一图流`, EXPORT_PADDING, 58);
  ctx.font = exportFont(19, 700);
  ctx.fillStyle = "#5f6b7a";
  ctx.fillText(
    `生成 ${generatedAt || new Date().toLocaleString()}`,
    EXPORT_PADDING,
    91,
  );
  ctx.textAlign = "right";
  ctx.fillText("当前 / 未来", EXPORT_RIGHT, 91);
  ctx.textAlign = "left";
}

function exportSectionHeight(
  source: ExportImageSource,
  section: ExportImageSection,
) {
  if (section === "gacha") return 190 + gachaGridHeight(source.pools) + 40;
  if (section === "events") return 190 + eventGridHeight(source.events) + 40;
  return 190 + raceGridHeight(source.races) + 40;
}

async function exportIntelImage(
  source: ExportImageSource,
  section: ExportImageSection,
) {
  const images = await loadExportImages(collectExportImages(source, section));
  const canvas = document.createElement("canvas");
  canvas.width = EXPORT_WIDTH;
  canvas.height = exportSectionHeight(source, section);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");

  ctx.fillStyle = "#f5f6f8";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const title = section === "gacha" ? "卡池" : section === "events" ? "活动" : "大赛";
  drawExportHeader(ctx, title, source.generatedAt);
  let y = 174;
  if (section === "gacha") {
    if (source.pools.length) {
      const groups = gachaExportGroups(source.pools);
      groups.forEach((group, groupIndex) => {
        drawExportMonthHeader(ctx, group.month, y);
        y += 48;

        for (
          let index = 0;
          index < group.items.length;
          index += EXPORT_GACHA_COLUMNS
        ) {
          const row = group.items.slice(index, index + EXPORT_GACHA_COLUMNS);
          const rowHeight = Math.max(...row.map(gachaTileHeight));
          row.forEach((pool, column) => {
            const x =
              EXPORT_PADDING +
              column * (EXPORT_GACHA_TILE_WIDTH + EXPORT_GACHA_GAP);
            drawGachaTile(ctx, images, pool, x, y, source.now, rowHeight);
          });
          y += rowHeight + EXPORT_GACHA_GAP;
        }
        y -= EXPORT_GACHA_GAP;
        if (groupIndex < groups.length - 1) y += 24;
      });
    } else {
      drawEmptyExportRow(ctx, y, "没有符合筛选的卡池");
    }
  } else if (section === "events") {
    if (source.events.length) {
      const groups = scheduleExportGroups(source.events);
      groups.forEach((group, groupIndex) => {
        drawExportMonthHeader(ctx, group.month, y);
        y += 48;
        group.items.forEach((event) => {
          drawEventRow(ctx, images, event, y, source.now);
          y += EXPORT_EVENT_ROW_HEIGHT + 12;
        });
        y -= 12;
        if (groupIndex < groups.length - 1) y += 24;
      });
    } else {
      drawEmptyExportRow(ctx, y, "没有符合筛选的活动");
    }
  } else if (source.races.length) {
    const groups = scheduleExportGroups(source.races);
    groups.forEach((group, groupIndex) => {
      drawExportMonthHeader(ctx, group.month, y);
      y += 48;
      group.items.forEach((race) => {
        y += drawRaceRow(ctx, images, race, y, source.now) + 14;
      });
      y -= 14;
      if (groupIndex < groups.length - 1) y += 24;
    });
  } else {
    drawEmptyExportRow(ctx, y, "暂无当前 / 未来大赛");
  }

  return new Promise<void>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("导出图片失败"));
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `uma-intel-${section}-${new Date().toISOString().slice(0, 10)}.png`;
      link.click();
      URL.revokeObjectURL(url);
      resolve();
    }, "image/png");
  });
}

const MOBILE_EXPORT_WIDTH = 1080;
const MOBILE_EXPORT_MIN_HEIGHT = 1440;
const MOBILE_EXPORT_MAX_HEIGHT = 1920;
const MOBILE_EXPORT_CANVAS_HEIGHT = 2400;
const MOBILE_EXPORT_PADDING = 48;
const MOBILE_EXPORT_RIGHT = MOBILE_EXPORT_WIDTH - MOBILE_EXPORT_PADDING;
const MOBILE_EXPORT_CONTENT_WIDTH =
  MOBILE_EXPORT_WIDTH - MOBILE_EXPORT_PADDING * 2;
const MOBILE_EXPORT_START_Y = 24;
const MOBILE_EXPORT_BOTTOM = MOBILE_EXPORT_MAX_HEIGHT - 48;
const MOBILE_GACHA_COLUMNS = 2;
const MOBILE_GACHA_GAP = 16;
const MOBILE_GACHA_TILE_WIDTH = Math.floor(
  (MOBILE_EXPORT_CONTENT_WIDTH -
    MOBILE_GACHA_GAP * (MOBILE_GACHA_COLUMNS - 1)) /
    MOBILE_GACHA_COLUMNS,
);
const MOBILE_GACHA_ICON_SIZE = 62;
const MOBILE_GACHA_ICON_GAP = 8;
const MOBILE_GACHA_ICON_COLUMNS = 6;
const MOBILE_EVENT_HEIGHT = 154;

type MobileExportPage = {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  contentBottom: number;
};

function createMobileExportPage(
  _section: ExportImageSection,
  _generatedAt: string,
) {
  const canvas = document.createElement("canvas");
  canvas.width = MOBILE_EXPORT_WIDTH;
  canvas.height = MOBILE_EXPORT_CANVAS_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");
  ctx.fillStyle = "#f5f6f8";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return { canvas, ctx, contentBottom: 0 };
}

function drawMobileMonthHeader(
  ctx: CanvasRenderingContext2D,
  month: string,
  y: number,
) {
  ctx.font = exportFont(30, 900);
  ctx.fillStyle = "#18202b";
  ctx.fillText(exportMonthLabel(month), MOBILE_EXPORT_PADDING, y + 34);
  ctx.strokeStyle = "#cfd5df";
  ctx.beginPath();
  ctx.moveTo(MOBILE_EXPORT_PADDING, y + 50);
  ctx.lineTo(MOBILE_EXPORT_RIGHT, y + 50);
  ctx.stroke();
  return 62;
}

function denseMobileGachaLayout(cardCount: number) {
  const normalRows = Math.ceil(cardCount / MOBILE_GACHA_ICON_COLUMNS);
  const lastCount = cardCount % MOBILE_GACHA_ICON_COLUMNS || MOBILE_GACHA_ICON_COLUMNS;
  if (lastCount <= MOBILE_GACHA_ICON_COLUMNS - 2) {
    return {
      rows: normalRows,
      lastRow: normalRows - 1,
      lastRowStart: cardCount - lastCount,
    };
  }
  const movedCount = lastCount - (MOBILE_GACHA_ICON_COLUMNS - 2);
  return {
    rows: normalRows + 1,
    lastRow: normalRows,
    lastRowStart: cardCount - movedCount,
  };
}

function mobileGachaTitle(pool: GachaPool) {
  return pool.name || poolSummary(pool, 10);
}

function mobileGachaTitleLineCount(pool: GachaPool) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return 1;
  ctx.font = exportFont(26, 900);
  const maxWidth = MOBILE_GACHA_TILE_WIDTH - 32;
  let line = "";
  let lines = 0;
  Array.from(mobileGachaTitle(pool)).forEach((char) => {
    const next = line + char;
    if (ctx.measureText(next).width <= maxWidth || !line) {
      line = next;
    } else {
      lines += 1;
      line = char;
    }
  });
  if (line) lines += 1;
  return Math.max(1, lines);
}

function mobileGachaHeight(pool: GachaPool) {
  const visibleCards = exportPoolCards(pool);
  const compact = pool.cards.length <= 12;
  const rows = compact
    ? 1 + Math.ceil(Math.max(0, visibleCards.length - 4) / 6)
    : denseMobileGachaLayout(visibleCards.length).rows;
  const iconHeight = rows
    ? rows * (MOBILE_GACHA_ICON_SIZE + MOBILE_GACHA_ICON_GAP) -
      MOBILE_GACHA_ICON_GAP
    : 0;
  const titleExtra = (mobileGachaTitleLineCount(pool) - 1) * 30;
  return 241 + titleExtra + Math.max(62, iconHeight);
}

function drawMobileGacha(
  ctx: CanvasRenderingContext2D,
  images: LoadedImages,
  pool: GachaPool,
  x: number,
  y: number,
  now: number,
  alignedHeight?: number,
) {
  const width = MOBILE_GACHA_TILE_WIDTH;
  const height = alignedHeight || mobileGachaHeight(pool);
  const innerX = x + 16;
  const innerRight = x + width - 16;
  const active = pool.startTimestamp <= now && pool.endTimestamp >= now;
  const accent = poolKind(pool) === "character" ? "#db2777" : "#2563eb";
  const compact = pool.cards.length <= 12;
  fillRounded(ctx, x, y, width, height, 12, "#ffffff", "#d7dce5");
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  ctx.fillStyle = accent;
  ctx.fillRect(x, y, 8, height);
  const cover = poolCover(pool);
  const freeDraw = exportFreeDrawText(pool);
  drawImageFit(
    ctx,
    cover ? images.get(cover) : undefined,
    innerX,
    y + 14,
    innerRight - innerX,
    128,
    "contain",
  );
  let badgeX = innerX;
  if (active) {
    badgeX +=
      drawBadge(
        ctx,
        "进行中",
        badgeX,
        y + 112,
        "#fee2e2",
        "#b42318",
        innerRight - badgeX,
      ) + 10;
  }
  if (freeDraw) {
    drawBadge(
      ctx,
      freeDraw,
      badgeX,
      y + 112,
      "#fef3c7",
      "#92400e",
      innerRight - badgeX,
    );
  }
  const titleLineCount = mobileGachaTitleLineCount(pool);
  const titleExtra = (titleLineCount - 1) * 30;
  ctx.font = exportFont(26, 900);
  ctx.fillStyle = "#18202b";
  drawTextLines(
    ctx,
    mobileGachaTitle(pool),
    innerX,
    y + 176,
    innerRight - innerX,
    30,
    99,
  );
  ctx.font = exportFont(17, 700);
  ctx.fillStyle = "#475569";
  drawClippedText(
    ctx,
    exportPoolSummary(pool),
    innerX,
    y + 205 + titleExtra,
    innerRight - innerX,
  );
  const gridX = innerX;
  const gridY = y + 225 + titleExtra;
  const gridColumns = MOBILE_GACHA_ICON_COLUMNS;

  const visibleCards = exportPoolCards(pool);
  const denseLayout = compact
    ? null
    : denseMobileGachaLayout(visibleCards.length);
  visibleCards.forEach((card, index) => {
    const compactFirstRow = compact && index < 4;
    const compactLaterRow = compact && index >= 4;
    const inReservedLastRow = Boolean(denseLayout && index >= denseLayout.lastRowStart);
    const column = compactFirstRow
      ? index + 2
      : compactLaterRow
        ? (index - 4) % gridColumns
        : inReservedLastRow
          ? index - (denseLayout?.lastRowStart || 0) + 2
          : index % gridColumns;
    const row = compactFirstRow
      ? 0
      : compactLaterRow
        ? 1 + Math.floor((index - 4) / gridColumns)
        : inReservedLastRow
          ? denseLayout?.lastRow || 0
          : Math.floor(index / gridColumns);
    drawImageFit(
      ctx,
      card.image ? images.get(card.image) : undefined,
      gridX + column * (MOBILE_GACHA_ICON_SIZE + MOBILE_GACHA_ICON_GAP),
      gridY + row * (MOBILE_GACHA_ICON_SIZE + MOBILE_GACHA_ICON_GAP),
      MOBILE_GACHA_ICON_SIZE,
      MOBILE_GACHA_ICON_SIZE,
      "contain",
    );
  });
  if (compact && pool.cards.length > visibleCards.length) {
    const rows = Math.ceil(visibleCards.length / gridColumns);
    ctx.font = exportFont(15, 800);
    ctx.fillStyle = "#5f6b7a";
    ctx.fillText(
      `另有 ${pool.cards.length - visibleCards.length} 项未展示`,
      gridX,
      gridY + rows * (MOBILE_GACHA_ICON_SIZE + MOBILE_GACHA_ICON_GAP) + 19,
    );
  }
  ctx.fillStyle = "#5f6b7a";
  if (compact) {
    drawExportTimestamp(ctx, pool.start, innerX, gridY + 24, 22, 16);
    drawExportTimestamp(ctx, pool.end, innerX, gridY + 52, 22, 16, "至");
  } else {
    const lastRowY =
      gridY +
      Math.max(0, denseLayout?.lastRow || 0) *
        (MOBILE_GACHA_ICON_SIZE + MOBILE_GACHA_ICON_GAP);
    drawExportTimestamp(ctx, pool.start, innerX, lastRowY + 24, 22, 16);
    drawExportTimestamp(ctx, pool.end, innerX, lastRowY + 52, 22, 16, "至");
    if (pool.cards.length > visibleCards.length) {
      ctx.font = exportFont(14, 800);
      ctx.fillStyle = "#5f6b7a";
      drawClippedText(
        ctx,
        `另有 ${pool.cards.length - visibleCards.length} 项未展示`,
        innerX + 4 * (MOBILE_GACHA_ICON_SIZE + MOBILE_GACHA_ICON_GAP),
        lastRowY + 38,
        2 * MOBILE_GACHA_ICON_SIZE + MOBILE_GACHA_ICON_GAP,
      );
    }
  }
  ctx.restore();
  return height;
}

function drawMobileEvent(
  ctx: CanvasRenderingContext2D,
  images: LoadedImages,
  event: ScheduleItem,
  y: number,
  now: number,
) {
  const x = MOBILE_EXPORT_PADDING;
  const width = MOBILE_EXPORT_CONTENT_WIDTH;
  const active = event.startTimestamp <= now && event.endTimestamp >= now;
  const eventImage = scheduleExportImage(event);
  fillRounded(ctx, x, y, width, MOBILE_EVENT_HEIGHT, 10, "#ffffff", "#d7dce5");
  const textX = x + 22;
  const imageX = x + width - 182;
  if (eventImage) {
    drawImageFit(
      ctx,
      images.get(eventImage),
      imageX,
      y + 16,
      160,
      122,
      "contain",
    );
  }
  const textRight = imageX - 18;
  const badgeWidth = drawBadge(
    ctx,
    scheduleTypeLabel(event.type),
    textX,
    y + 12,
    "#eef2f7",
    "#18202b",
    textRight - textX,
  );
  if (active) {
    drawBadge(
      ctx,
      "进行中",
      textX + badgeWidth + 10,
      y + 12,
      "#fee2e2",
      "#b42318",
      textRight - textX - badgeWidth - 10,
    );
  }
  ctx.font = exportFont(25, 800);
  ctx.fillStyle = "#18202b";
  drawClippedText(ctx, event.name, textX, y + 70, textRight - textX);
  ctx.fillStyle = "#5f6b7a";
  drawExportTimestamp(ctx, event.start, textX, y + 106, 24, 18);
  drawExportTimestamp(ctx, event.end, textX, y + 138, 24, 18, "至");
  return MOBILE_EVENT_HEIGHT;
}

function mobileRaceHeight(race: ScheduleItem) {
  const detailHeight = (race.details || []).reduce(
    (height, detail) => height + (detail.conditionRates ? 90 : 66),
    0,
  );
  const milestones = race.milestones || [];
  const milestoneHeight = milestones.length
    ? 38 + Math.ceil(milestones.length / 2) * 48
    : 0;
  return 122 + detailHeight + milestoneHeight;
}

function drawMobileRace(
  ctx: CanvasRenderingContext2D,
  images: LoadedImages,
  race: ScheduleItem,
  y: number,
  now: number,
) {
  const x = MOBILE_EXPORT_PADDING;
  const width = MOBILE_EXPORT_CONTENT_WIDTH;
  const height = mobileRaceHeight(race);
  const active = race.startTimestamp <= now && race.endTimestamp >= now;
  fillRounded(ctx, x, y, width, height, 10, "#ffffff", "#d7dce5");
  drawImageFit(
    ctx,
    race.image ? images.get(race.image) : undefined,
    x + 20,
    y + 18,
    90,
    72,
    "contain",
  );
  const textX = x + 130;
  ctx.font = exportFont(27, 900);
  ctx.fillStyle = "#18202b";
  const visibleName = drawClippedText(
    ctx,
    race.name,
    textX,
    y + 42,
    MOBILE_EXPORT_RIGHT - textX - 18,
  );
  if (active) {
    const badgeX = textX + ctx.measureText(visibleName).width + 14;
    drawBadge(
      ctx,
      "进行中",
      badgeX,
      y + 16,
      "#fee2e2",
      "#b42318",
      MOBILE_EXPORT_RIGHT - badgeX - 18,
    );
  }
  ctx.fillStyle = "#5f6b7a";
  drawExportTimeRange(ctx, race.start, race.end, textX, y + 78, 24, 18);
  let cursorY = y + 104;
  (race.details || []).forEach((detail) => {
    const detailHeight = detail.conditionRates ? 90 : 66;
    fillRounded(
      ctx,
      x + 18,
      cursorY,
      width - 36,
      detailHeight - 8,
      7,
      "#f8fafc",
      "#e5e9ef",
    );
    const season = seasonIcon(detail.seasonValue);
    const weather = weatherIcon(detail.weatherValue);
    if (season) drawImageFit(ctx, images.get(season), x + 30, cursorY + 15, 48, 24);
    if (weather) drawImageFit(ctx, images.get(weather), x + 82, cursorY + 12, 34, 28);
    ctx.font = exportFont(18, 700);
    ctx.fillStyle = "#18202b";
    drawTextLines(
      ctx,
      raceDetailText(detail),
      x + 132,
      cursorY + 25,
      width - 166,
      22,
      detail.conditionRates ? 3 : 2,
    );
    cursorY += detailHeight;
  });
  const milestones = race.milestones || [];
  if (milestones.length) {
    ctx.font = exportFont(19, 900);
    ctx.fillStyle = "#18202b";
    ctx.fillText("时间节点", x + 20, cursorY + 26);
    cursorY += 38;
    const columnGap = 12;
    const columnWidth = (width - 36 - columnGap) / 2;
    milestones.forEach((milestone, index) => {
      const column = index % 2;
      const row = Math.floor(index / 2);
      const milestoneX = x + 18 + column * (columnWidth + columnGap);
      const milestoneY = cursorY + row * 48;
      fillRounded(ctx, milestoneX, milestoneY, columnWidth, 40, 7, "#f8fafc", "#e5e9ef");
      ctx.font = exportFont(16, 800);
      ctx.fillStyle = "#18202b";
      const labelWidth = Math.min(126, ctx.measureText(milestone.label).width + 20);
      drawClippedText(
        ctx,
        milestone.label,
        milestoneX + 10,
        milestoneY + 26,
        labelWidth - 10,
      );
      ctx.fillStyle = "#5f6b7a";
      drawExportTimeRange(
        ctx,
        milestone.start,
        milestone.end,
        milestoneX + labelWidth,
        milestoneY + 27,
        16,
        12,
      );
    });
  }
  return height;
}

type MobilePageEntry<T> = {
  month: string;
  item: T;
  height: number;
};

function balanceMobilePages<T>(entries: MobilePageEntry<T>[], gap: number) {
  const count = entries.length;
  if (!count) return [];
  const capacity = MOBILE_EXPORT_BOTTOM - MOBILE_EXPORT_START_Y;
  const costs = Array.from({ length: count }, () =>
    Array<number>(count).fill(Number.POSITIVE_INFINITY),
  );
  for (let start = 0; start < count; start += 1) {
    let cost = 0;
    let previousMonth = "";
    for (let end = start; end < count; end += 1) {
      const entry = entries[end];
      if (end === start || entry.month !== previousMonth) cost += 62;
      cost += entry.height + gap;
      costs[start][end] = cost - gap;
      previousMonth = entry.month;
      if (costs[start][end] > capacity) break;
    }
  }

  const minimumPages = Array<number>(count + 1).fill(Number.POSITIVE_INFINITY);
  minimumPages[count] = 0;
  for (let start = count - 1; start >= 0; start -= 1) {
    for (let end = start; end < count; end += 1) {
      if (costs[start][end] > capacity) break;
      minimumPages[start] = Math.min(
        minimumPages[start],
        1 + minimumPages[end + 1],
      );
    }
  }
  const pageCount = minimumPages[0];
  const scores = Array.from({ length: pageCount + 1 }, () =>
    Array<number>(count + 1).fill(Number.POSITIVE_INFINITY),
  );
  const choices = Array.from({ length: pageCount + 1 }, () =>
    Array<number>(count + 1).fill(-1),
  );
  scores[0][count] = 0;
  for (let remainingPages = 1; remainingPages <= pageCount; remainingPages += 1) {
    for (let start = count - 1; start >= 0; start -= 1) {
      for (let end = start; end < count; end += 1) {
        const cost = costs[start][end];
        if (cost > capacity) break;
        const tailScore = scores[remainingPages - 1][end + 1];
        if (!Number.isFinite(tailScore)) continue;
        const unused = capacity - cost;
        const score = unused * unused + tailScore;
        if (score < scores[remainingPages][start]) {
          scores[remainingPages][start] = score;
          choices[remainingPages][start] = end;
        }
      }
    }
  }

  const pages: MobilePageEntry<T>[][] = [];
  let start = 0;
  let remainingPages = pageCount;
  while (start < count && remainingPages > 0) {
    const end = choices[remainingPages][start];
    if (end < start) break;
    pages.push(entries.slice(start, end + 1));
    start = end + 1;
    remainingPages -= 1;
  }
  return pages;
}

async function exportIntelMobileImages(
  source: ExportImageSource,
  section: ExportImageSection,
) {
  const images = await loadExportImages(collectExportImages(source, section));
  const pages: MobileExportPage[] = [];
  let page = createMobileExportPage(section, source.generatedAt);
  pages.push(page);
  let y = MOBILE_EXPORT_START_Y;
  const newPage = () => {
    page = createMobileExportPage(section, source.generatedAt);
    pages.push(page);
    y = MOBILE_EXPORT_START_Y;
  };
  const startMonth = (month: string, minimumItemHeight: number) => {
    if (y + 62 + minimumItemHeight > MOBILE_EXPORT_BOTTOM && y > MOBILE_EXPORT_START_Y) {
      newPage();
    }
    y += drawMobileMonthHeader(page.ctx, month, y);
    page.contentBottom = Math.max(page.contentBottom, y);
  };
  const continueMonth = (month: string) => {
    newPage();
    y += drawMobileMonthHeader(page.ctx, month, y);
    page.contentBottom = Math.max(page.contentBottom, y);
  };

  if (section === "gacha") {
    gachaExportGroups(source.pools).forEach((group) => {
      const firstHeight = group.items[0] ? mobileGachaHeight(group.items[0]) : 0;
      startMonth(group.month, firstHeight);
      let columnY = [y, y];
      group.items.forEach((pool) => {
        const height = mobileGachaHeight(pool);
        let column = columnY[0] <= columnY[1] ? 0 : 1;
        if (columnY[column] + height > MOBILE_EXPORT_BOTTOM) {
          const otherColumn = column === 0 ? 1 : 0;
          if (columnY[otherColumn] + height <= MOBILE_EXPORT_BOTTOM) {
            column = otherColumn;
          } else {
            continueMonth(group.month);
            columnY = [y, y];
            column = 0;
          }
        }
        const x =
          MOBILE_EXPORT_PADDING +
          column * (MOBILE_GACHA_TILE_WIDTH + MOBILE_GACHA_GAP);
        drawMobileGacha(page.ctx, images, pool, x, columnY[column], source.now);
        columnY[column] += height + 16;
        page.contentBottom = Math.max(page.contentBottom, columnY[column] - 16);
      });
      y = Math.max(...columnY) + 18;
    });
  } else if (section === "events") {
    const balancedPages = balanceMobilePages(
      source.events.map((event) => ({
        month: event.start.slice(0, 7),
        item: event,
        height: MOBILE_EVENT_HEIGHT,
      })),
      12,
    );
    balancedPages.forEach((entries, pageIndex) => {
      if (pageIndex > 0) newPage();
      let visibleMonth = "";
      entries.forEach((entry) => {
        if (entry.month !== visibleMonth) {
          y += drawMobileMonthHeader(page.ctx, entry.month, y);
          page.contentBottom = Math.max(page.contentBottom, y);
          visibleMonth = entry.month;
        }
        y += drawMobileEvent(page.ctx, images, entry.item, y, source.now) + 12;
        page.contentBottom = Math.max(page.contentBottom, y - 12);
      });
    });
  } else {
    const raceEntries = source.races.map((race) => ({
        month: race.start.slice(0, 7),
        item: race,
        height: mobileRaceHeight(race),
      }));
    const racePages =
      raceEntries.length > 3
        ? [raceEntries.slice(0, 3), raceEntries.slice(3)]
        : [raceEntries];
    racePages.forEach((entries, pageIndex) => {
      if (pageIndex > 0) newPage();
      let visibleMonth = "";
      entries.forEach((entry) => {
        if (entry.month !== visibleMonth) {
          y += drawMobileMonthHeader(page.ctx, entry.month, y);
          page.contentBottom = Math.max(page.contentBottom, y);
          visibleMonth = entry.month;
        }
        y += drawMobileRace(page.ctx, images, entry.item, y, source.now) + 16;
        page.contentBottom = Math.max(page.contentBottom, y - 16);
      });
    });
  }

  const prefix = section === "gacha" ? "01-gacha" : section === "events" ? "02-events" : "03-races";
  return pages.map(({ canvas, contentBottom }, index) => {
    const outputHeight = Math.max(
      MOBILE_EXPORT_MIN_HEIGHT,
      Math.min(
        section === "races"
          ? MOBILE_EXPORT_CANVAS_HEIGHT
          : MOBILE_EXPORT_MAX_HEIGHT,
        Math.ceil(contentBottom + 48),
      ),
    );
    const outputCanvas = document.createElement("canvas");
    outputCanvas.width = MOBILE_EXPORT_WIDTH;
    outputCanvas.height = outputHeight;
    const outputCtx = outputCanvas.getContext("2d");
    if (!outputCtx) throw new Error("Canvas is not available");
    outputCtx.drawImage(
      canvas,
      0,
      0,
      MOBILE_EXPORT_WIDTH,
      outputHeight,
      0,
      0,
      MOBILE_EXPORT_WIDTH,
      outputHeight,
    );
    return {
      filename: `${prefix}-${String(index + 1).padStart(2, "0")}.png`,
      dataUrl: outputCanvas.toDataURL("image/png"),
    };
  });
}

function UpPreview({
  pool,
  hideMissingImages = false,
}: {
  pool: GachaPool;
  hideMissingImages?: boolean;
}) {
  const cards = poolPreviewCards(pool);
  const visibleCount = 7;
  if (hideMissingImages) {
    if (pool.cutoffCardId && !cards[0]?.image) {
      return null;
    }
    const hasAnyImage = cards.slice(0, visibleCount).some((card) => Boolean(card.image));
    return (
      <div class={`intelUpPreview ${!hasAnyImage ? "textOnly" : "mixedMode"}`}>
        {cards.slice(0, visibleCount).map((card) =>
          card.image ? (
            <div
              class="intelUpMini"
              title={card.jpName ? `${card.name} (${card.jpName})` : card.name}
              key={card.id}
            >
              <CardImage card={card} />
            </div>
          ) : (
            <span
              class={`intelUpTextPill ${card.type === "support" ? "support" : "character"}`}
              title={card.jpName ? `${card.name} (${card.jpName})` : card.name}
              key={card.id}
            >
              <b>{cardRarityLabel(card)}</b>
              <span>{card.name}</span>
            </span>
          ),
        )}
        {!pool.cutoffCardId && cards.length > visibleCount && (
          <em class="intelUpMoreText">+{cards.length - visibleCount}</em>
        )}
      </div>
    );
  }
  return (
    <div class="intelUpPreview">
      {cards.slice(0, visibleCount).map((card) => (
        <div class="intelUpMini" title={card.name} key={card.id}>
          <CardImage card={card} />
        </div>
      ))}
      {!pool.cutoffCardId && cards.length > visibleCount && (
        <em>+{cards.length - visibleCount}</em>
      )}
    </div>
  );
}

type CalendarDay = {
  date: string;
  day: number;
  inMonth: boolean;
  start: number;
  end: number;
};

function calendarDay(
  month: string,
  day: number,
  inMonth: boolean,
): CalendarDay {
  return {
    date: dayLabel(month, day),
    day,
    inMonth,
    start: dayStart(month, day),
    end: dayEnd(month, day),
  };
}

function weekRows(month: string): CalendarDay[][] {
  const offset = weekdayOffset(month);
  const dayCount = daysInMonth(month);
  const prevMonth = addMonths(month, -1);
  const nextMonthValue = addMonths(month, 1);
  const prevDayCount = daysInMonth(prevMonth);
  const cells: CalendarDay[] = [];
  for (let day = prevDayCount - offset + 1; day <= prevDayCount; day += 1) {
    cells.push(calendarDay(prevMonth, day, false));
  }
  for (let day = 1; day <= dayCount; day += 1) {
    cells.push(calendarDay(month, day, true));
  }
  const trailing = (7 - (cells.length % 7)) % 7;
  for (let day = 1; day <= trailing; day += 1) {
    cells.push(calendarDay(nextMonthValue, day, false));
  }

  const rows = [];
  for (let index = 0; index < cells.length; index += 7) {
    rows.push(cells.slice(index, index + 7));
  }
  return rows;
}

function poolsForWeek(days: CalendarDay[], pools: GachaPool[]) {
  const weekStart = days[0].start;
  const weekEnd = days[days.length - 1].end;
  return pools.filter(
    (pool) => pool.startTimestamp < weekEnd && pool.endTimestamp >= weekStart,
  );
}

type WeekPoolSegment = {
  pool: GachaPool;
  columnStart: number;
  columnEnd: number;
  startInset: number;
  endInset: number;
};

function clamp01(value: number) {
  return Math.max(0, Math.min(1, value));
}

function weekPoolSegment(
  days: CalendarDay[],
  pool: GachaPool,
): WeekPoolSegment | null {
  const visibleStart = Math.max(pool.startTimestamp, days[0].start);
  const visibleEnd = Math.min(pool.endTimestamp, days[days.length - 1].end);
  const startIndex = days.findIndex(
    (day) => visibleStart < day.end && visibleEnd >= day.start,
  );
  let endIndex = -1;
  for (let index = days.length - 1; index >= 0; index -= 1) {
    const day = days[index];
    if (visibleStart < day.end && visibleEnd >= day.start) {
      endIndex = index;
      break;
    }
  }
  if (startIndex < 0 || endIndex < 0) return null;
  const spanDays = endIndex - startIndex + 1;
  return {
    pool,
    columnStart: startIndex + 1,
    columnEnd: endIndex + 2,
    startInset:
      (clamp01((visibleStart - days[startIndex].start) / 86400) /
        spanDays) *
      100,
    endInset:
      (clamp01((days[endIndex].end - visibleEnd) / 86400) / spanDays) *
      100,
  };
}

function packWeekTracks(days: CalendarDay[], pools: GachaPool[]) {
  const segments = pools
    .map((pool) => weekPoolSegment(days, pool))
    .filter((segment): segment is WeekPoolSegment => segment != null)
    .sort(
      (a, b) =>
        a.columnStart - b.columnStart ||
        a.columnEnd - b.columnEnd ||
        a.pool.startTimestamp - b.pool.startTimestamp,
    );
  const tracks: WeekPoolSegment[][] = [];
  const trackEnds: number[] = [];
  segments.forEach((segment) => {
    const trackIndex = trackEnds.findIndex((end) => end <= segment.columnStart);
    if (trackIndex === -1) {
      tracks.push([segment]);
      trackEnds.push(segment.columnEnd);
    } else {
      tracks[trackIndex].push(segment);
      trackEnds[trackIndex] = segment.columnEnd;
    }
  });
  return tracks;
}

function WeekPoolCard({
  segment,
  selected,
  now,
  onSelect,
  hideMissingImages = false,
  isForecast = false,
  pinnedId,
  pinnedItem,
  onTogglePin,
}: {
  segment: WeekPoolSegment;
  selected: boolean;
  now: number;
  onSelect: (pool: GachaPool) => void;
  hideMissingImages?: boolean;
  isForecast?: boolean;
  pinnedId?: string;
  pinnedItem?: PinnedScheduleItem | null;
  onTogglePin?: (pool: GachaPool) => void;
}) {
  const pool = segment.pool;
  const active = pool.startTimestamp <= now && pool.endTimestamp >= now;
  const upcoming = pool.startTimestamp > now;
  const cover = poolCover(pool, hideMissingImages);
  const compact = segment.columnEnd - segment.columnStart <= 2;
  const hasPreviewImages = poolPreviewCards(pool)
    .slice(0, 7)
    .some((card) => Boolean(card.image));
  const isPinned = pinnedId === `gacha:${poolKey(pool)}`;
  const overlapsPin = Boolean(
    pinnedItem &&
      !isPinned &&
      rangesOverlap(
        pool.startTimestamp,
        pool.endTimestamp,
        pinnedItem.startTimestamp,
        pinnedItem.endTimestamp,
      ),
  );

  return (
    <button
      type="button"
      class={`intelWeekPool ${poolTypeClass(pool)} ${!cover ? "noCover" : ""} ${compact ? "compact" : ""} ${selected ? "selected" : ""} ${active ? "active" : ""} ${upcoming ? "upcoming" : ""} ${isPinned ? "pinned" : ""} ${overlapsPin ? "overlapsPin" : ""}`}
      onClick={() => onSelect(pool)}
      style={{
        gridColumn: `${segment.columnStart} / ${segment.columnEnd}`,
        "--segment-start-inset": `${segment.startInset}%`,
        "--segment-end-inset": `${segment.endInset}%`,
      }}
    >
      {cover ? (
        <div class="intelCoverBlock">
          <img
            class="intelPoolCover"
            src={assetUrl(cover)}
            alt={`${pool.type}封面`}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={hideBrokenImage}
          />
          <PoolTimeRange pool={pool} isForecast={isForecast} />
        </div>
      ) : (
        <div class="intelCoverBlock noCoverText">
          <strong>{pool.name || pool.type}</strong>
          <span>{poolSummary(pool, compact ? 2 : 5)}</span>
          <PoolTimeRange pool={pool} isForecast={isForecast} />
        </div>
      )}
      {onTogglePin && (
        <PinToggle
          pinned={isPinned}
          compact
          onToggle={() => onTogglePin(pool)}
        />
      )}
      {active && <span class="intelPoolStatus">进行中</span>}
      <DrawBadges pool={pool} />
      {!compact && (!hideMissingImages || hasPreviewImages) && (
        <div class="intelPoolBody">
          <UpPreview pool={pool} hideMissingImages={hideMissingImages} />
        </div>
      )}
    </button>
  );
}

function MonthCalendar({
  month,
  pools,
  selectedPool,
  now,
  onSelect,
  hideMissingImages = false,
  isForecast = false,
  pinnedItem,
  onTogglePin,
}: {
  month: string;
  pools: GachaPool[];
  selectedPool?: GachaPool;
  now: number;
  onSelect: (pool: GachaPool) => void;
  hideMissingImages?: boolean;
  isForecast?: boolean;
  pinnedItem?: PinnedScheduleItem | null;
  onTogglePin?: (pool: GachaPool) => void;
}) {
  const rows = weekRows(month);
  const weekdays = ["一", "二", "三", "四", "五", "六", "日"];

  return (
    <div class="intelMonthCalendar">
      <div class="intelWeekHeader" aria-hidden="true">
        {weekdays.map((weekday) => (
          <span key={weekday}>{weekday}</span>
        ))}
      </div>
      <div class="intelCalendarWeeks">
        {rows.map((days, rowIndex) => {
          const weekPools = poolsForWeek(days, pools);
          const tracks = packWeekTracks(days, weekPools);
          const weekStart = days[0].start;
          const weekEnd = days[days.length - 1].end;
          let pinSpan: {
            columnStart: number;
            columnEnd: number;
            startInset: number;
            endInset: number;
          } | null = null;
          if (
            pinnedItem &&
            pinnedItem.startTimestamp < weekEnd &&
            pinnedItem.endTimestamp >= weekStart
          ) {
            const visibleStart = Math.max(pinnedItem.startTimestamp, weekStart);
            const visibleEnd = Math.min(pinnedItem.endTimestamp, weekEnd);
            const startIndex = days.findIndex(
              (day) => visibleStart < day.end && visibleEnd >= day.start,
            );
            let endIndex = -1;
            for (let i = days.length - 1; i >= 0; i -= 1) {
              if (visibleStart < days[i].end && visibleEnd >= days[i].start) {
                endIndex = i;
                break;
              }
            }
            if (startIndex >= 0 && endIndex >= 0) {
              const spanDays = endIndex - startIndex + 1;
              pinSpan = {
                columnStart: startIndex + 1,
                columnEnd: endIndex + 2,
                startInset:
                  (clamp01((visibleStart - days[startIndex].start) / 86400) /
                    spanDays) *
                  100,
                endInset:
                  (clamp01((days[endIndex].end - visibleEnd) / 86400) /
                    spanDays) *
                  100,
              };
            }
          }
          return (
            <div class="intelCalendarWeek" key={`${month}-${rowIndex}`}>
              <div class="intelWeekDays">
                {days.map((day, index) => {
                  const today = day.start <= now && now < day.end;
                  const inPin = Boolean(
                    pinnedItem &&
                      day.start <= pinnedItem.endTimestamp &&
                      day.end > pinnedItem.startTimestamp,
                  );
                  return (
                    <div
                      class={`intelDayCell ${!day.inMonth ? "outside" : ""} ${today ? "today" : ""} ${inPin ? "pinRange" : ""}`}
                      key={`${month}-${rowIndex}-${index}`}
                    >
                      <span>{day.day}</span>
                    </div>
                  );
                })}
              </div>
              <div class="intelWeekPools">
                {pinSpan && pinnedItem && (
                  <div class="intelWeekTrack">
                    <div
                      class="intelPinnedWeekBar"
                      style={{
                        gridColumn: `${pinSpan.columnStart} / ${pinSpan.columnEnd}`,
                        "--segment-start-inset": `${pinSpan.startInset}%`,
                        "--segment-end-inset": `${pinSpan.endInset}%`,
                      }}
                      title={`${pinnedItem.title} (${pinnedItem.start.slice(5, 16)} ~ ${isPermanentEnd(pinnedItem.end) ? "长期有效" : pinnedItem.end.slice(5, 16)})`}
                    >
                      <span>
                        📌 {pinnedItem.title} · {pinnedItem.start.slice(5, 16)} ~{" "}
                        {isPermanentEnd(pinnedItem.end)
                          ? "长期"
                          : pinnedItem.end.slice(5, 16)}
                      </span>
                    </div>
                  </div>
                )}
                {tracks.map((track, trackIndex) => (
                  <div
                    class="intelWeekTrack"
                    key={`${month}-${rowIndex}-${trackIndex}`}
                  >
                    {track.map((segment) => (
                      <WeekPoolCard
                        segment={segment}
                        selected={
                          selectedPool != null &&
                          poolKey(selectedPool) === poolKey(segment.pool)
                        }
                        now={now}
                        onSelect={onSelect}
                        hideMissingImages={hideMissingImages}
                        isForecast={isForecast}
                        pinnedId={pinnedItem?.id}
                        pinnedItem={pinnedItem}
                        onTogglePin={onTogglePin}
                        key={`${month}-${rowIndex}-${trackIndex}-${poolKey(segment.pool)}`}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DetailCard({
  card,
  fixedPickup = false,
  hideMissingImages = false,
}: {
  card: GachaCard;
  fixedPickup?: boolean;
  hideMissingImages?: boolean;
}) {
  const showImage = Boolean(card.image) || !hideMissingImages;
  return (
    <div class={`intelDetailCard ${!showImage ? "noImage" : ""}`}>
      {showImage && (
        <div class="intelDetailImage">
          <CardImage card={card} />
        </div>
      )}
      <div>
        <strong>{card.characterName}</strong>
        {card.title && <span>{card.title}</span>}
        {card.jpName && card.jpName !== card.name && (
          <small class="intelJpCardName">{card.jpName}</small>
        )}
        <small>
          {cardRarityLabel(card)} · {card.type === "support" ? "支援卡" : "角色"}
          {fixedPickup && " · 固定 UP"}
        </small>
        {card.singleDrawRate != null && (
          <small class="intelDetailRate">
            普通单抽概率 {singleDrawRateText(card)}
          </small>
        )}
      </div>
    </div>
  );
}

function GachaDetail({
  pool,
  onClose,
  hideMissingImages = false,
  isForecast = false,
  isPinned = false,
  onTogglePin,
}: {
  pool: GachaPool;
  onClose: () => void;
  hideMissingImages?: boolean;
  isForecast?: boolean;
  isPinned?: boolean;
  onTogglePin?: () => void;
}) {
  return (
    <div
      class="intelModalOverlay"
      role="dialog"
      aria-modal="true"
      aria-label="卡池详情"
      onClick={onClose}
    >
      <section
        class="intelDetailPanel"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          class="intelModalClose"
          onClick={onClose}
          title="关闭"
        >
          ×
        </button>
        <div class="intelDetailHeader">
          <div>
            <span>{pool.name || pool.type}</span>
            <h2>{poolSummary(pool, 6)}</h2>
            <PoolTimeRange pool={pool} isForecast={isForecast} />
          </div>
          {onTogglePin && (
            <PinToggle pinned={isPinned} onToggle={onTogglePin} />
          )}
        </div>
        <SupportSelectionRules pool={pool} />
        <FreeDrawSchedule pool={pool} />
        {pool.bannerImage && (
          <img
            src={assetUrl(pool.bannerImage)}
            alt={`${pool.type}封面`}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={hideBrokenImage}
            class="intelDetailBanner"
          />
        )}
        <div class="intelDetailGrid">
          {pool.cards.map((card) => (
            <DetailCard
              card={card}
              fixedPickup={Boolean(supportSelection(pool) && card.singleDrawRate != null)}
              hideMissingImages={hideMissingImages}
              key={`${pool.id}-${card.id}`}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

function DetailRewardIcon({
  reward,
  label,
  showAmount = true,
  hideMissingImages = false,
}: {
  reward?: ScheduleReward | null;
  label?: string;
  showAmount?: boolean;
  hideMissingImages?: boolean;
}) {
  if (!reward) return null;
  const title = label || reward.name || "奖励";
  if (reward.countOnly) {
    return (
      <span class="intelDetailRewardMore" title={title}>
        {reward.label || title}
      </span>
    );
  }
  if (hideMissingImages && !reward.image) {
    return null;
  }
  return (
    <span class="intelDetailRewardIcon" title={title}>
      {reward.image ? (
        <img
          src={assetUrl(reward.image)}
          alt={title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={hideBrokenImage}
        />
      ) : (
        <span>{(reward.name || title).slice(0, 2)}</span>
      )}
      {showAmount && detailAmountLabel(reward) && (
        <em>{detailAmountLabel(reward)}</em>
      )}
    </span>
  );
}

function DetailRewardToken({
  reward,
  hideMissingImages = false,
}: {
  reward: ScheduleReward;
  hideMissingImages?: boolean;
}) {
  const amount = rewardInlineAmountLabel(reward);
  if (reward.countOnly) {
    return (
      <DetailRewardIcon
        reward={reward}
        showAmount={false}
        hideMissingImages={hideMissingImages}
      />
    );
  }
  const noIcon = hideMissingImages && !reward.image;
  return (
    <span
      class={`intelDetailRewardToken ${noIcon ? "noIcon" : ""}`}
      title={reward.name || reward.label || "奖励"}
    >
      <DetailRewardIcon
        reward={reward}
        label={reward.name || reward.label}
        showAmount={false}
        hideMissingImages={hideMissingImages}
      />
      <span>
        <strong>{reward.name || reward.label || "奖励"}</strong>
        {amount && <small>{amount}</small>}
      </span>
    </span>
  );
}

function ScheduleDetail({
  item,
  title,
  exchangeDetails,
  exchangeLoading,
  exchangeError,
  onClose,
  hideMissingImages = false,
  isForecast = false,
  isPinned = false,
  onTogglePin,
}: {
  item: ScheduleItem;
  title: string;
  exchangeDetails?: ScheduleItem["exchangeDetails"];
  exchangeLoading?: boolean;
  exchangeError?: string;
  onClose: () => void;
  hideMissingImages?: boolean;
  isForecast?: boolean;
  isPinned?: boolean;
  onTogglePin?: () => void;
}) {
  const details = exchangeDetails || item.exchangeDetails || [];
  const hasExchangeDetails = Boolean(details.length);
  const detailRewardDrops = details.map((detail) => ({
    ...detail.reward,
    source: "可兑换",
    label: detail.reward.name || "兑换奖励",
  }));
  const sourceDrops = item.drops?.length ? item.drops : detailRewardDrops;
  const sourceGroups = rewardSourceGroups(sourceDrops);
  const uniqueSourceNames = new Set(sourceGroups.map((group) => group.source));
  const uniqueRewardKeys = new Set(
    sourceDrops.map(
      (drop) => `${drop.rewardType || 0}-${drop.rewardValue || 0}-${drop.image || drop.name || drop.label || ""}`,
    ),
  );
  const showMergedGroup =
    uniqueSourceNames.size > 1 &&
    uniqueRewardKeys.size > 1 &&
    sourceGroups.some((group) => group.source !== "合计");
  const shouldShowRewardGroups = !(
    item.exchangeDetailPath || item.exchangeDetails?.length
  );
  const rewardGroups = shouldShowRewardGroups && sourceDrops.length
    ? [
        ...(showMergedGroup
          ? [{ source: "合计", drops: mergedRewardDrops(sourceDrops) }]
          : []),
        ...sourceGroups,
      ]
    : [];
  const milestones = item.milestones || [];
  const jpRef = isForecast
    ? (item.secondaryRefLabel ?? refRangeText(item.jpStart, item.jpEnd, "日服"))
    : "";
  return (
    <div
      class="intelModalOverlay"
      role="dialog"
      aria-modal="true"
      aria-label={`${title}详情`}
      onClick={onClose}
    >
      <section
        class="intelDetailPanel intelScheduleDetailPanel"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          class="intelModalClose"
          onClick={onClose}
          title="关闭"
        >
          ×
        </button>
        <div class="intelDetailHeader">
          <div>
            <span>{scheduleTypeLabel(item.type)}</span>
            <h2>{item.name}</h2>
            <p>{scheduleDateLabel(item, isForecast)}</p>
            {jpRef && <p class="intelJpRefTime">{jpRef}</p>}
          </div>
          {onTogglePin && (
            <PinToggle pinned={isPinned} onToggle={onTogglePin} />
          )}
        </div>
        {item.image && (
          <img
            src={assetUrl(item.image)}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={hideBrokenImage}
            class={`intelDetailBanner ${scheduleImageClass(item.image)}`}
          />
        )}
        {rewardGroups.length ? (
          <section class="intelScheduleDetailSection">
            <h3>奖励组成</h3>
            <div class="intelScheduleRewardGroups">
              {rewardGroups.map((group) => (
                <div
                  class={`intelScheduleRewardGroup ${group.source === "合计" ? "merged" : ""}`}
                  key={group.source}
                >
                  <strong>{group.source}</strong>
                  <div>
                    {group.drops.map((drop, index) => (
                      <DetailRewardToken
                        reward={drop}
                        hideMissingImages={hideMissingImages}
                        key={`${drop.image}-${drop.label}-${index}`}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}
        {milestones.length ? (
          <section class="intelScheduleDetailSection">
            <h3>{item.type === "剧情活动时间" ? "活动流程" : "大赛流程"}</h3>
            <div class="intelRaceMilestones">
              {milestones.map((milestone, index) => (
                <div class="intelRaceMilestone" key={`${milestone.label}-${index}`}>
                  <strong>{milestone.label}</strong>
                  <time>{dateLabel(milestone.start, milestone.end)}</time>
                </div>
              ))}
            </div>
          </section>
        ) : null}
        {title === "大赛" && item.details?.length ? (
          <section class="intelScheduleDetailSection">
            <h3>赛事条件</h3>
            <RaceDetails details={item.details} />
          </section>
        ) : null}
        {(item.exchangeDetailPath || item.exchangeDetails?.length) && (
          <section class="intelScheduleDetailSection">
            <h3>兑换明细</h3>
            {exchangeLoading && (
              <div class="intelDetailNotice">正在加载兑换明细</div>
            )}
            {exchangeError && (
              <div class="intelDetailNotice">兑换明细加载失败</div>
            )}
            {hasExchangeDetails && (
              <div class="intelExchangeDetailList">
                {details.map((detail) => (
                  <div class="intelExchangeDetailItem" key={detail.id}>
                    <div class="intelExchangeRewardSide">
                      <DetailRewardIcon
                        reward={detail.reward}
                        showAmount={false}
                        hideMissingImages={hideMissingImages}
                      />
                      <div>
                        <strong>{detail.reward.name || "兑换奖励"}</strong>
                        <span>{detailAmountLabel(detail.reward)}</span>
                      </div>
                    </div>
                    <div class="intelExchangePaySide">
                      <span>消耗</span>
                      <DetailRewardIcon
                        reward={detail.pay}
                        showAmount={false}
                        hideMissingImages={hideMissingImages}
                      />
                      {hideMissingImages && !detail.pay.image && detail.pay.name && (
                        <span class="intelExchangePayName">{detail.pay.name}</span>
                      )}
                      <strong>{detailAmountLabel(detail.pay)}</strong>
                    </div>
                    <div class="intelExchangeLimitSide">
                      <span>限购</span>
                      <strong>
                        {detail.limit ? `${detail.limit} 次` : "不限"}
                      </strong>
                      {detail.totalRewardAmount ? (
                        <small>合计 {detail.totalRewardAmount}</small>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </section>
    </div>
  );
}

function ViewToggle({
  value,
  onChange,
}: {
  value: ViewMode;
  onChange: (value: ViewMode) => void;
}) {
  return (
    <div class="intelViewToggle" role="group" aria-label="视图切换">
      <button
        type="button"
        class={value === "list" ? "selected" : ""}
        onClick={() => onChange("list")}
      >
        列表
      </button>
      <button
        type="button"
        class={value === "calendar" ? "selected" : ""}
        onClick={() => onChange("calendar")}
      >
        日历
      </button>
    </div>
  );
}

function GachaFilters({
  kind,
  query,
  onKindChange,
  onQueryChange,
}: {
  kind: GachaKindFilter;
  query: string;
  onKindChange: (value: GachaKindFilter) => void;
  onQueryChange: (value: string) => void;
}) {
  return (
    <div class="intelFilterBar">
      <select
        value={kind}
        onChange={(event) =>
          onKindChange(event.currentTarget.value as GachaKindFilter)
        }
        aria-label="卡池类型"
      >
        <option value="all">全部卡池</option>
        <option value="character">角色</option>
        <option value="support">支援卡</option>
        <option value="pickTwo">支援卡 10选2</option>
        <option value="paid">付费</option>
        <option value="free">送抽</option>
      </select>
      <input
        value={query}
        onInput={(event) => onQueryChange(event.currentTarget.value)}
        type="search"
        placeholder="搜索卡池 / UP"
        aria-label="搜索卡池"
      />
    </div>
  );
}

function EventFilters({
  type,
  query,
  types,
  onTypeChange,
  onQueryChange,
}: {
  type: string;
  query: string;
  types: string[];
  onTypeChange: (value: string) => void;
  onQueryChange: (value: string) => void;
}) {
  return (
    <div class="intelFilterBar">
      <select
        value={type}
        onChange={(event) => onTypeChange(event.currentTarget.value)}
        aria-label="活动类型"
      >
        <option value="all">全部活动</option>
        {types.map((type) => (
          <option value={type} key={type}>
            {scheduleTypeLabel(type)}
          </option>
        ))}
      </select>
      <input
        value={query}
        onInput={(event) => onQueryChange(event.currentTarget.value)}
        type="search"
        placeholder="搜索活动"
        aria-label="搜索活动"
      />
    </div>
  );
}

function ScheduleSearch({
  query,
  placeholder,
  label,
  onQueryChange,
}: {
  query: string;
  placeholder: string;
  label: string;
  onQueryChange: (value: string) => void;
}) {
  return (
    <div class="intelFilterBar">
      <input
        value={query}
        onInput={(event) => onQueryChange(event.currentTarget.value)}
        type="search"
        placeholder={placeholder}
        aria-label={label}
      />
    </div>
  );
}

function GachaList({
  pools,
  now,
  onSelect,
  hideMissingImages = false,
  isForecast = false,
  pinnedId,
  pinnedItem,
  onTogglePin,
}: {
  pools: GachaPool[];
  now: number;
  onSelect: (pool: GachaPool) => void;
  hideMissingImages?: boolean;
  isForecast?: boolean;
  pinnedId?: string;
  pinnedItem?: PinnedScheduleItem | null;
  onTogglePin?: (pool: GachaPool) => void;
}) {
  const showEndMarker = Boolean(
    pinnedItem && !isPermanentEnd(pinnedItem.end),
  );
  let startInserted = false;
  let endInserted = false;

  return (
    <div class="intelGachaList">
      {pools.map((pool) => {
        const markers: Array<"start" | "end"> = [];
        if (pinnedItem) {
          if (!startInserted && pool.startTimestamp >= pinnedItem.startTimestamp) {
            markers.push("start");
            startInserted = true;
          }
          if (
            showEndMarker &&
            !endInserted &&
            pool.startTimestamp > pinnedItem.endTimestamp
          ) {
            markers.push("end");
            endInserted = true;
          }
        }
        const active = pool.startTimestamp <= now && pool.endTimestamp >= now;
        const upcoming = pool.startTimestamp > now;
        const cover = poolCover(pool, hideMissingImages);
        const isPinned = pinnedId === `gacha:${poolKey(pool)}`;
        const overlapsPin = Boolean(
          pinnedItem &&
            !isPinned &&
            rangesOverlap(
              pool.startTimestamp,
              pool.endTimestamp,
              pinnedItem.startTimestamp,
              pinnedItem.endTimestamp,
            ),
        );
        return (
          <Fragment key={poolKey(pool)}>
            {markers.map((kind) => (
              <PinTimeMarker
                kind={kind}
                pinned={pinnedItem!}
                isForecast={isForecast}
                key={`pin-${kind}`}
              />
            ))}
            <button
              type="button"
              class={`intelGachaListItem ${poolTypeClass(pool)} ${!cover ? "noCover" : ""} ${active ? "active" : ""} ${upcoming ? "upcoming" : ""} ${isPinned ? "pinned" : ""} ${overlapsPin ? "overlapsPin" : ""}`}
              aria-label={`${pool.start} 至 ${pool.end} ${poolSummary(pool, 8)}`}
              onClick={() => onSelect(pool)}
            >
              {cover && (
                <img
                  src={assetUrl(cover)}
                  alt={`${pool.type}封面`}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={hideBrokenImage}
                />
              )}
              <div class="intelGachaListMeta">
                <strong>{pool.name || pool.type}</strong>
                <span>{poolSummary(pool, 12)}</span>
                <PoolTimeRange pool={pool} isForecast={isForecast} />
                <DrawBadges pool={pool} inline />
              </div>
              <UpPreview pool={pool} hideMissingImages={hideMissingImages} />
              {onTogglePin && (
                <PinToggle
                  pinned={isPinned}
                  onToggle={() => onTogglePin(pool)}
                />
              )}
              {active && <span class="intelPoolStatus">进行中</span>}
            </button>
          </Fragment>
        );
      })}
      {pinnedItem && !startInserted && (
        <PinTimeMarker
          kind="start"
          pinned={pinnedItem}
          isForecast={isForecast}
        />
      )}
      {pinnedItem && showEndMarker && !endInserted && (
        <PinTimeMarker
          kind="end"
          pinned={pinnedItem}
          isForecast={isForecast}
        />
      )}
    </div>
  );
}

function eventMonthGroups(events: ScheduleItem[]) {
  return events.reduce<Record<string, ScheduleItem[]>>((groups, event) => {
    const month = monthLabel(event.start);
    groups[month] = groups[month] || [];
    groups[month].push(event);
    return groups;
  }, {});
}

function DropIcons({ drops }: { drops?: ScheduleItem["drops"] }) {
  const mergedDrops = mergedRewardDrops(drops);
  if (!mergedDrops.length) return null;
  return (
    <div class="intelDropIcons">
      {mergedDrops.map((drop, index) =>
        drop.image ? (
          <span
            class="intelDropIcon"
            title={drop.label || "掉落"}
            key={`${drop.image}-${index}`}
          >
            <img
              src={assetUrl(drop.image)}
              alt={drop.label || "掉落"}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={hideBrokenImage}
            />
            {rewardAmountLabel(drop) && <em>{rewardAmountLabel(drop)}</em>}
          </span>
        ) : (
          <span
            class="intelDropCount"
            title={drop.label || "奖励"}
            key={`${drop.label}-${index}`}
          >
            {drop.label || "奖励"}
            {!drop.countOnly && rewardAmountLabel(drop)
              ? ` ${rewardAmountLabel(drop)}`
              : ""}
          </span>
        ),
      )}
    </div>
  );
}

function EventsSchedule({
  events,
  now,
  onSelect,
  isForecast = false,
  pinPrefix = "events",
  pinnedId,
  pinnedItem,
  onTogglePin,
}: {
  events: ScheduleItem[];
  now: number;
  onSelect?: (event: ScheduleItem) => void;
  isForecast?: boolean;
  pinPrefix?: "events" | "exchanges";
  pinnedId?: string;
  pinnedItem?: PinnedScheduleItem | null;
  onTogglePin?: (item: ScheduleItem) => void;
}) {
  const groups = eventMonthGroups(events);
  const startMonth = pinnedItem ? monthLabel(pinnedItem.start) : "";
  const endMonth =
    pinnedItem && !isPermanentEnd(pinnedItem.end)
      ? monthLabel(pinnedItem.end)
      : "";
  const monthSet = new Set(Object.keys(groups));
  if (startMonth) monthSet.add(startMonth);
  if (endMonth) monthSet.add(endMonth);
  const months = Array.from(monthSet).sort();

  return (
    <div class="intelEventMonths">
      {months.map((month) => {
        const monthEvents = groups[month] || [];
        const hasStart = Boolean(pinnedItem && startMonth === month);
        const hasEnd = Boolean(pinnedItem && endMonth === month);
        let startInserted = false;
        let endInserted = false;
        return (
          <section class="intelEventMonth" key={month}>
            <h3>{month}</h3>
            <div class="intelEventList">
              {monthEvents.map((event) => {
                const markers: Array<"start" | "end"> = [];
                if (hasStart && pinnedItem && !startInserted && event.startTimestamp >= pinnedItem.startTimestamp) {
                  markers.push("start");
                  startInserted = true;
                }
                if (hasEnd && pinnedItem && !endInserted && event.startTimestamp > pinnedItem.endTimestamp) {
                  markers.push("end");
                  endInserted = true;
                }
                const active =
                  event.startTimestamp <= now && event.endTimestamp >= now;
                const jpRef = isForecast
                  ? (event.secondaryRefLabel ??
                      refRangeText(event.jpStart, event.jpEnd, "日服"))
                  : "";
                const isPinned =
                  pinnedId === `${pinPrefix}:${scheduleDetailKey(event)}`;
                const overlapsPin = Boolean(
                  pinnedItem &&
                    !isPinned &&
                    rangesOverlap(
                      event.startTimestamp,
                      event.endTimestamp,
                      pinnedItem.startTimestamp,
                      pinnedItem.endTimestamp,
                    ),
                );
                return (
                  <Fragment key={event.id}>
                    {markers.map((kind) => (
                      <PinTimeMarker
                        kind={kind}
                        pinned={pinnedItem!}
                        isForecast={isForecast}
                        key={`pin-${month}-${kind}`}
                      />
                    ))}
                    <article
                      class={`intelEventItem ${event.image ? "hasImage" : ""} ${scheduleImageClass(event.image)} ${scheduleTypeClass(event.type)} ${active ? "active" : ""} ${isPinned ? "pinned" : ""} ${overlapsPin ? "overlapsPin" : ""}`}
                      role={onSelect ? "button" : undefined}
                      tabIndex={onSelect ? 0 : undefined}
                      onClick={() => onSelect?.(event)}
                      onKeyDown={
                        onSelect
                          ? scheduleKeyHandler(() => onSelect(event))
                          : undefined
                      }
                    >
                      {event.image && (
                        <img
                          class={scheduleImageClass(event.image)}
                          src={assetUrl(event.image)}
                          alt=""
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          onError={hideBrokenImage}
                        />
                      )}
                      <strong>{event.name}</strong>
                      <time>
                        {scheduleDateLabel(event, isForecast)}
                        {jpRef && <small class="intelJpRefTime"> · {jpRef}</small>}
                      </time>
                      <DropIcons drops={event.drops} />
                      {onTogglePin && (
                        <PinToggle
                          pinned={isPinned}
                          onToggle={() => onTogglePin(event)}
                        />
                      )}
                      {active && <span>进行中</span>}
                    </article>
                  </Fragment>
                );
              })}
              {hasStart && pinnedItem && !startInserted && (
                <PinTimeMarker
                  kind="start"
                  pinned={pinnedItem}
                  isForecast={isForecast}
                />
              )}
              {hasEnd && pinnedItem && !endInserted && (
                <PinTimeMarker
                  kind="end"
                  pinned={pinnedItem}
                  isForecast={isForecast}
                />
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function EventCalendar({
  events,
  now,
  month,
  onSelect,
  pinPrefix = "events",
  pinnedItem,
  onTogglePin,
}: {
  events: ScheduleItem[];
  now: number;
  month?: string;
  onSelect?: (event: ScheduleItem) => void;
  pinPrefix?: "events" | "exchanges";
  pinnedItem?: PinnedScheduleItem | null;
  onTogglePin?: (item: ScheduleItem) => void;
}) {
  const months = month
    ? [month]
    : events.length
      ? monthsBetween(events[0].start, events[events.length - 1].end)
      : [];
  return (
    <div class="intelEventCalendarMonths">
      {months.map((month) => {
        const days = daysInMonth(month);
        const monthStartTime = monthStart(month);
        const monthEndTime = monthEnd(month);
        const monthEvents = events.filter(
          (event) =>
            event.startTimestamp < monthEndTime &&
            event.endTimestamp >= monthStartTime,
        );
        const tickStep = days > 30 ? 5 : 4;
        const pinInMonth = Boolean(
          pinnedItem &&
            pinnedItem.startTimestamp < monthEndTime &&
            pinnedItem.endTimestamp >= monthStartTime,
        );
        const pinStartDay =
          pinInMonth && pinnedItem
            ? Math.max(
                1,
                Math.floor(
                  (Math.max(pinnedItem.startTimestamp, monthStartTime) -
                    monthStartTime) /
                    86400,
                ) + 1,
              )
            : 1;
        const pinEndDay =
          pinInMonth && pinnedItem
            ? Math.min(
                days,
                Math.ceil(
                  (Math.min(pinnedItem.endTimestamp, monthEndTime) -
                    monthStartTime) /
                    86400,
                ),
              )
            : 1;

        return (
          <section class="intelEventTimelineMonth" key={month}>
            <div class="intelEventTimelineHeader">
              <h3>{month}</h3>
              <div
                class="intelEventTicks"
                style={{
                  gridTemplateColumns: `repeat(${days}, minmax(14px, 1fr))`,
                }}
              >
                {Array.from({ length: days }, (_, index) => index + 1).map(
                  (day) => (
                    <span
                      class={day === 1 || day % tickStep === 0 ? "marked" : ""}
                      key={day}
                    >
                      {day === 1 || day % tickStep === 0 ? day : ""}
                    </span>
                  ),
                )}
              </div>
            </div>
            <div class="intelEventTimelineRows">
              {pinInMonth && pinnedItem && (
                <div class="intelEventTimelineItem pinnedTimelineRef">
                  <div class="intelEventTimelineLabel">
                    <span>📌 已Pin参考</span>
                    <strong>{pinnedItem.title}</strong>
                  </div>
                  <div
                    class="intelEventTimelineGrid"
                    style={{
                      gridTemplateColumns: `repeat(${days}, minmax(14px, 1fr))`,
                      "--intel-days": days,
                    }}
                  >
                    <div
                      class="intelEventTimelineBar pinnedRefBar"
                      style={{
                        gridColumn: `${pinStartDay} / ${pinEndDay + 1}`,
                      }}
                    >
                      <time>
                        {dateLabelLines(pinnedItem.start, pinnedItem.end).map(
                          (line) => (
                            <span key={line}>{line}</span>
                          ),
                        )}
                      </time>
                    </div>
                  </div>
                </div>
              )}
              {monthEvents.map((event) => {
                const active =
                  event.startTimestamp <= now && event.endTimestamp >= now;
                const isPinned =
                  pinnedItem?.id === `${pinPrefix}:${scheduleDetailKey(event)}`;
                const overlapsPin = Boolean(
                  pinnedItem &&
                    !isPinned &&
                    rangesOverlap(
                      event.startTimestamp,
                      event.endTimestamp,
                      pinnedItem.startTimestamp,
                      pinnedItem.endTimestamp,
                    ),
                );
                const startDay = Math.max(
                  1,
                  Math.floor(
                    (Math.max(event.startTimestamp, monthStartTime) -
                      monthStartTime) /
                      86400,
                  ) + 1,
                );
                const endDay = Math.min(
                  days,
                  Math.ceil(
                    (Math.min(event.endTimestamp, monthEndTime) -
                      monthStartTime) /
                      86400,
                  ),
                );
                return (
                  <article
                    class={`intelEventTimelineItem ${event.image ? "hasImage" : ""} ${scheduleImageClass(event.image)} ${scheduleTypeClass(event.type)} ${active ? "active" : ""} ${isPinned ? "pinned" : ""} ${overlapsPin ? "overlapsPin" : ""}`}
                    role={onSelect ? "button" : undefined}
                    tabIndex={onSelect ? 0 : undefined}
                    onClick={() => onSelect?.(event)}
                    onKeyDown={
                      onSelect
                        ? scheduleKeyHandler(() => onSelect(event))
                        : undefined
                    }
                    key={`${month}-${event.id}`}
                  >
                    <div class="intelEventTimelineLabel">
                      {event.image && (
                        <img
                          class={scheduleImageClass(event.image)}
                          src={assetUrl(event.image)}
                          alt=""
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          onError={hideBrokenImage}
                        />
                      )}
                      <span>{scheduleTypeLabel(event.type)}</span>
                      <strong>{event.name}</strong>
                      {onTogglePin && (
                        <PinToggle
                          pinned={isPinned}
                          compact
                          onToggle={() => onTogglePin(event)}
                        />
                      )}
                    </div>
                    <div
                      class="intelEventTimelineGrid"
                      style={{
                        gridTemplateColumns: `repeat(${days}, minmax(14px, 1fr))`,
                        "--intel-days": days,
                      }}
                    >
                      <div
                        class="intelEventTimelineBar"
                        style={{ gridColumn: `${startDay} / ${endDay + 1}` }}
                      >
                        <time>
                          {dateLabelLines(event.start, event.end).map(
                            (line) => (
                              <span key={line}>{line}</span>
                            ),
                          )}
                        </time>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function RaceDetails({ details }: { details?: ScheduleItem["details"] }) {
  if (!details?.length) return null;
  return (
    <div class="intelRaceDetails">
      {details.map((detail, index) => {
        const weather = weatherIcon(detail.weatherValue);
        const season = seasonIcon(detail.seasonValue);
        const weatherRates = rateText(detail.conditionRates?.weather);
        const conditionRates = rateText(detail.conditionRates?.condition);
        return (
          <div class="intelRaceDetail" key={`${detail.label}-${index}`}>
            {detail.label && <span>{detail.label}</span>}
            <strong>
              {[
                detail.track,
                detail.distance ? `${detail.distance}m` : "",
                detail.ground,
              ]
                .filter(Boolean)
                .join(" ")}
            </strong>
            <div class="intelRaceMetaLine">
              {season && (
                <img
                  src={assetUrl(season)}
                  alt={detail.season || "季节"}
                  title={detail.season}
                />
              )}
              {weather && (
                <img
                  src={assetUrl(weather)}
                  alt={detail.weather || "天气"}
                  title={detail.weather}
                />
              )}
              <small>
                {[detail.turn, detail.inout, detail.weather, detail.condition]
                  .filter(Boolean)
                  .join(" / ")}
              </small>
            </div>
            {(weatherRates || conditionRates) && (
              <em>
                {[
                  weatherRates && `天气 ${weatherRates}`,
                  conditionRates && `场地 ${conditionRates}`,
                ]
                  .filter(Boolean)
                  .join("；")}
              </em>
            )}
          </div>
        );
      })}
    </div>
  );
}

function RaceSchedule({
  races,
  now,
  onSelect,
  isForecast = false,
  pinnedId,
  pinnedItem,
  onTogglePin,
}: {
  races: ScheduleItem[];
  now: number;
  onSelect: (race: ScheduleItem) => void;
  isForecast?: boolean;
  pinnedId?: string;
  pinnedItem?: PinnedScheduleItem | null;
  onTogglePin?: (race: ScheduleItem) => void;
}) {
  const showEndMarker = Boolean(
    pinnedItem && !isPermanentEnd(pinnedItem.end),
  );
  let startInserted = false;
  let endInserted = false;

  return (
    <div class="intelRaceList">
      {races.map((race) => {
        const markers: Array<"start" | "end"> = [];
        if (pinnedItem) {
          if (!startInserted && race.startTimestamp >= pinnedItem.startTimestamp) {
            markers.push("start");
            startInserted = true;
          }
          if (
            showEndMarker &&
            !endInserted &&
            race.startTimestamp > pinnedItem.endTimestamp
          ) {
            markers.push("end");
            endInserted = true;
          }
        }
        const active = race.startTimestamp <= now && race.endTimestamp >= now;
        const jpRef = isForecast
          ? (race.secondaryRefLabel ??
              refRangeText(race.jpStart, race.jpEnd, "日服"))
          : "";
        const isPinned = pinnedId === `races:${scheduleDetailKey(race)}`;
        const overlapsPin = Boolean(
          pinnedItem &&
            !isPinned &&
            rangesOverlap(
              race.startTimestamp,
              race.endTimestamp,
              pinnedItem.startTimestamp,
              pinnedItem.endTimestamp,
            ),
        );
        return (
          <Fragment key={race.id}>
            {markers.map((kind) => (
              <PinTimeMarker
                kind={kind}
                pinned={pinnedItem!}
                isForecast={isForecast}
                key={`pin-${kind}`}
              />
            ))}
            <article
              class={`intelRaceItem ${!race.image ? "noImage" : ""} ${active ? "active" : ""} ${isPinned ? "pinned" : ""} ${overlapsPin ? "overlapsPin" : ""}`}
              onClick={() => onSelect(race)}
            >
              {race.image && (
                <img
                  src={assetUrl(race.image)}
                  alt=""
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={hideBrokenImage}
                />
              )}
              <div>
                <strong>{race.name}</strong>
                <time>
                  {scheduleDateLabel(race, isForecast)}
                  {jpRef && <small class="intelJpRefTime"> · {jpRef}</small>}
                </time>
                <RaceDetails details={race.details} />
              </div>
              {onTogglePin && (
                <PinToggle
                  pinned={isPinned}
                  onToggle={() => onTogglePin(race)}
                />
              )}
              {active && <span>进行中</span>}
            </article>
          </Fragment>
        );
      })}
      {pinnedItem && !startInserted && (
        <PinTimeMarker
          kind="start"
          pinned={pinnedItem}
          isForecast={isForecast}
        />
      )}
      {pinnedItem && showEndMarker && !endInserted && (
        <PinTimeMarker
          kind="end"
          pinned={pinnedItem}
          isForecast={isForecast}
        />
      )}
    </div>
  );
}

function ScheduleDashboardView({
  sourceData,
  mode = "intel",
}: {
  sourceData: IntelData;
  mode?: "intel" | "forecast";
}) {
  const isForecast = mode === "forecast";
  const hideMissingImages = isForecast;
  const wallNow = currentTimestamp();
  const timeBasis: ForecastTimeBasis = "jp";
  const now = isForecast ? 0 : wallNow;
  const [activeTab, setActiveTab] = useState<IntelTab>("gacha");
  const [gachaView, setGachaView] = useState<ViewMode>("list");
  const [eventView, setEventView] = useState<ViewMode>("list");
  const [exchangeView, setExchangeView] = useState<ViewMode>("list");
  const [gachaKindFilter, setGachaKindFilter] =
    useState<GachaKindFilter>("all");
  const [gachaQuery, setGachaQuery] = useState("");
  const [eventTypeFilter, setEventTypeFilter] = useState("all");
  const [eventQuery, setEventQuery] = useState("");
  const [exchangeQuery, setExchangeQuery] = useState("");
  const pinStorageKey = `uma-intel-pin:${mode}`;
  const [pinnedRef, setPinnedRef] = useState<PinnedRef | null>(() =>
    readStoredPin(pinStorageKey),
  );
  const pools = useMemo(
    () =>
      sourceData.gachaPools
        .filter((pool) => pool.endTimestamp >= wallNow)
        .map((pool) =>
          isForecast ? projectPoolForBasis(pool, timeBasis) : pool,
        )
        .sort((a, b) => a.startTimestamp - b.startTimestamp || a.id - b.id),
    [sourceData.gachaPools, isForecast, timeBasis, wallNow],
  );
  const events = useMemo(
    () =>
      (sourceData.events || [])
        .filter((event) => event.endTimestamp >= wallNow)
        .map((event) =>
          isForecast ? projectScheduleItemForBasis(event, timeBasis) : event,
        )
        .sort(
          (a, b) =>
            a.startTimestamp - b.startTimestamp ||
            a.endTimestamp - b.endTimestamp,
        ),
    [sourceData.events, isForecast, timeBasis, wallNow],
  );
  const races = useMemo(
    () =>
      (sourceData.races || [])
        .filter((race) => race.endTimestamp >= wallNow)
        .map((race) =>
          isForecast ? projectScheduleItemForBasis(race, timeBasis) : race,
        )
        .sort(
          (a, b) =>
            a.startTimestamp - b.startTimestamp ||
            a.endTimestamp - b.endTimestamp,
        ),
    [sourceData.races, isForecast, timeBasis, wallNow],
  );
  const exchanges = useMemo(
    () =>
      (sourceData.exchanges || [])
        .filter((exchange) =>
          isForecast
            ? exchange.endTimestamp >= wallNow
            : exchange.isVoucherExchange
              ? exchange.endTimestamp >= wallNow
              : exchange.startTimestamp >= wallNow,
        )
        .map((exchange) =>
          isForecast
            ? projectScheduleItemForBasis(exchange, timeBasis)
            : exchange,
        )
        .sort(
          (a, b) =>
            (isForecast
              ? 0
              : Number(Boolean(b.isVoucherExchange)) -
                Number(Boolean(a.isVoucherExchange))) ||
            a.startTimestamp - b.startTimestamp ||
            a.endTimestamp - b.endTimestamp ||
            a.name.localeCompare(b.name),
        ),
    [sourceData.exchanges, isForecast, timeBasis, wallNow],
  );
  const pinnedItem = useMemo<PinnedScheduleItem | null>(() => {
    if (!pinnedRef) return null;
    if (pinnedRef.tab === "gacha") {
      const found = pools.find((p) => `gacha:${poolKey(p)}` === pinnedRef.id);
      if (!found) return null;
      return {
        ...pinnedRef,
        title: `${found.name || found.type} · ${poolSummary(found, 4)}`,
        start: found.start,
        end: found.end,
        startTimestamp: found.startTimestamp,
        endTimestamp: found.endTimestamp,
        jpStart: found.jpStart,
        jpEnd: found.jpEnd,
        secondaryRefLabel: found.secondaryRefLabel,
        primaryTimePrefix: found.primaryTimePrefix,
        pool: found,
      };
    }
    const list =
      pinnedRef.tab === "events"
        ? events
        : pinnedRef.tab === "races"
          ? races
          : exchanges;
    const found = list.find(
      (item) => `${pinnedRef.tab}:${scheduleDetailKey(item)}` === pinnedRef.id,
    );
    if (!found) return null;
    return {
      ...pinnedRef,
      title: found.name,
      start: found.start,
      end: found.end,
      startTimestamp: found.startTimestamp,
      endTimestamp: found.endTimestamp,
      jpStart: found.jpStart,
      jpEnd: found.jpEnd,
      secondaryRefLabel: found.secondaryRefLabel,
      primaryTimePrefix: found.primaryTimePrefix,
      scheduleItem: found,
    };
  }, [pinnedRef, pools, events, races, exchanges]);

  const updatePin = (next: PinnedRef | null) => {
    setPinnedRef(next);
    writeStoredPin(pinStorageKey, next);
  };
  const togglePinPool = (pool: GachaPool) => {
    const id = `gacha:${poolKey(pool)}`;
    if (pinnedRef?.id === id) {
      updatePin(null);
      return;
    }
    updatePin({
      id,
      tab: "gacha",
      categoryLabel: pool.type,
      title: `${pool.name || pool.type} · ${poolSummary(pool, 4)}`,
    });
  };
  const togglePinSchedule = (
    tab: "events" | "races" | "exchanges",
    item: ScheduleItem,
  ) => {
    const id = `${tab}:${scheduleDetailKey(item)}`;
    if (pinnedRef?.id === id) {
      updatePin(null);
      return;
    }
    updatePin({
      id,
      tab,
      categoryLabel: scheduleTypeLabel(item.type),
      title: item.name,
    });
  };

  const filteredPools = useMemo(() => {
    const query = normalizedSearch(gachaQuery);
    return pools.filter((pool) => {
      if (!matchesGachaKind(pool, gachaKindFilter)) return false;
      if (query && !poolSearchText(pool).includes(query)) return false;
      return true;
    });
  }, [pools, gachaKindFilter, gachaQuery]);
  const eventTypes = useMemo(
    () => Array.from(new Set(events.map((event) => event.type))).sort(),
    [events],
  );
  const filteredEvents = useMemo(() => {
    const query = normalizedSearch(eventQuery);
    return events.filter((event) => {
      if (eventTypeFilter !== "all" && event.type !== eventTypeFilter) {
        return false;
      }
      if (query && !eventSearchText(event).includes(query)) return false;
      return true;
    });
  }, [events, eventTypeFilter, eventQuery]);
  const filteredRaces = races;
  const filteredExchanges = useMemo(() => {
    const query = normalizedSearch(exchangeQuery);
    return exchanges.filter((exchange) => {
      if (query && !eventSearchText(exchange).includes(query)) return false;
      return true;
    });
  }, [exchanges, exchangeQuery]);
  const [selectedKey, setSelectedKey] = useState(() =>
    filteredPools[0] ? poolKey(filteredPools[0]) : "",
  );
  const [detailKey, setDetailKey] = useState("");
  const [eventDetailKey, setEventDetailKey] = useState("");
  const [raceDetailKey, setRaceDetailKey] = useState("");
  const [exchangeDetailKey, setExchangeDetailKey] = useState("");
  const [exchangeDetailCache, setExchangeDetailCache] = useState<
    Record<string, ScheduleItem["exchangeDetails"]>
  >({});
  const [exchangeDetailLoading, setExchangeDetailLoading] = useState(false);
  const [exchangeDetailError, setExchangeDetailError] = useState("");
  const selectedPool =
    filteredPools.find((pool) => poolKey(pool) === selectedKey) ??
    filteredPools[0];
  const detailPool = pools.find((pool) => poolKey(pool) === detailKey);
  const detailEvent = events.find(
    (event) => scheduleDetailKey(event) === eventDetailKey,
  );
  const detailRace = races.find(
    (race) => scheduleDetailKey(race) === raceDetailKey,
  );
  const detailExchange = exchanges.find(
    (exchange) => scheduleDetailKey(exchange) === exchangeDetailKey,
  );
  const detailExchangePath = detailExchange?.exchangeDetailPath || "";
  const cachedExchangeDetails = detailExchangePath
    ? exchangeDetailCache[detailExchangePath]
    : undefined;
  useEffect(() => {
    if (!detailExchangePath) {
      setExchangeDetailLoading(false);
      setExchangeDetailError("");
      return;
    }
    if (cachedExchangeDetails) {
      setExchangeDetailLoading(false);
      setExchangeDetailError("");
      return;
    }
    let cancelled = false;
    setExchangeDetailLoading(true);
    setExchangeDetailError("");
    loadExchangeDetails(detailExchangePath)
      .then((payload) => {
        if (cancelled) return;
        setExchangeDetailCache((cache) => ({
          ...cache,
          [detailExchangePath]: payload.exchangeDetails || [],
        }));
      })
      .catch((error) => {
        if (cancelled) return;
        console.error(error);
        setExchangeDetailError("failed");
      })
      .finally(() => {
        if (!cancelled) setExchangeDetailLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [detailExchangePath, cachedExchangeDetails]);
  const months = useMemo(() => scheduleMonths(filteredPools), [filteredPools]);
  const eventMonths = useMemo(
    () => scheduleMonths(filteredEvents),
    [filteredEvents],
  );
  const exchangeMonths = useMemo(
    () => scheduleMonths(filteredExchanges),
    [filteredExchanges],
  );
  const currentMonth = timestampMonth(now);
  const [selectedMonth, setSelectedMonth] = useState(() => {
    if (months.includes(currentMonth)) return currentMonth;
    return months[0] ?? currentMonth;
  });
  const [selectedEventMonth, setSelectedEventMonth] = useState(() => {
    if (eventMonths.includes(currentMonth)) return currentMonth;
    return eventMonths[0] ?? currentMonth;
  });
  const [selectedExchangeMonth, setSelectedExchangeMonth] = useState(() => {
    if (exchangeMonths.includes(currentMonth)) return currentMonth;
    return exchangeMonths[0] ?? currentMonth;
  });
  const visibleMonth = months.includes(selectedMonth)
    ? selectedMonth
    : months[0];
  const visibleEventMonth = eventMonths.includes(selectedEventMonth)
    ? selectedEventMonth
    : eventMonths[0];
  const visibleExchangeMonth = exchangeMonths.includes(selectedExchangeMonth)
    ? selectedExchangeMonth
    : exchangeMonths[0];
  const openPoolDetail = (nextPool: GachaPool) => {
    const nextKey = poolKey(nextPool);
    setSelectedKey(nextKey);
    setDetailKey(nextKey);
  };
  const locatePinnedItem = () => {
    if (!pinnedItem) return;
    const startMonth = monthLabel(pinnedItem.start);
    const endMonth = monthLabel(pinnedItem.end);
    const pickTargetMonth = (available: string[]) => {
      if (!available.length) return startMonth;
      if (available.includes(startMonth)) return startMonth;
      if (available.includes(endMonth)) return endMonth;
      return startMonth < available[0]
        ? available[0]
        : available[available.length - 1];
    };
    if (activeTab === "gacha" && gachaView === "calendar") {
      setSelectedMonth(pickTargetMonth(months));
    } else if (activeTab === "events" && eventView === "calendar") {
      setSelectedEventMonth(pickTargetMonth(eventMonths));
    } else if (activeTab === "exchanges" && exchangeView === "calendar") {
      setSelectedExchangeMonth(pickTargetMonth(exchangeMonths));
    }
    window.setTimeout(() => {
      const target = document.querySelector<HTMLElement>(
        '[data-pin-marker="start"], .intelPinnedWeekBar, .intelEventTimelineItem.pinnedTimelineRef, .intelDayCell.pinRange, [data-pin-marker="end"]',
      );
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 40);
  };
  const exportSource: ExportImageSource = {
    pools: filteredPools.filter((pool) => pool.startTimestamp > now),
    events: filteredEvents.filter((event) => event.startTimestamp > now),
    races: races.filter((race) => race.startTimestamp > now),
    now,
    generatedAt: sourceData.generatedAt,
  };
  const exportForAutomation = (section: ExportImageSection) =>
    exportIntelImage(exportSource, section);
  useEffect(() => {
    if (isForecast) return;
    const mobileWindow = window as typeof window & {
      __exportIntelMobile?: (
        section: ExportImageSection,
      ) => Promise<Array<{ filename: string; dataUrl: string }>>;
    };
    const exporter = (section: ExportImageSection) =>
      exportIntelMobileImages(exportSource, section);
    mobileWindow.__exportIntelMobile = exporter;
    return () => {
      if (mobileWindow.__exportIntelMobile === exporter) {
        delete mobileWindow.__exportIntelMobile;
      }
    };
  }, [isForecast, filteredPools, filteredEvents, races, now, sourceData.generatedAt]);
  return (
    <main class={`intelPage ${isForecast ? "forecastPage" : ""}`}>
      {!isForecast && (
        <>
          <button
            id="intelExportGachaTrigger"
            type="button"
            hidden
            aria-hidden="true"
            onClick={() => exportForAutomation("gacha")}
          />
          <button
            id="intelExportEventsTrigger"
            type="button"
            hidden
            aria-hidden="true"
            onClick={() => exportForAutomation("events")}
          />
          <button
            id="intelExportRacesTrigger"
            type="button"
            hidden
            aria-hidden="true"
            onClick={() => exportForAutomation("races")}
          />
        </>
      )}
      <div class="intelTopBar">
        <nav class="intelTabs" aria-label={isForecast ? "前瞻分类" : "情报分类"}>
          <button
            type="button"
            class={activeTab === "gacha" ? "selected" : ""}
            onClick={() => setActiveTab("gacha")}
          >
            卡池
          </button>
          <button
            type="button"
            class={activeTab === "events" ? "selected" : ""}
            onClick={() => {
              setActiveTab("events");
              setEventView("list");
            }}
          >
            活动
          </button>
          <button
            type="button"
            class={activeTab === "races" ? "selected" : ""}
            onClick={() => setActiveTab("races")}
          >
            大赛
          </button>
          <button
            type="button"
            class={activeTab === "exchanges" ? "selected" : ""}
            onClick={() => {
              setActiveTab("exchanges");
              setExchangeView("list");
            }}
          >
            兑换
          </button>
        </nav>
      </div>

      {pinnedItem && (
        <PinnedHeaderBar
          pinned={pinnedItem}
          isForecast={isForecast}
          onLocate={locatePinnedItem}
          onClear={() => updatePin(null)}
        />
      )}

      {activeTab === "gacha" && (
        <section class="intelCalendarPanel">
          <div class="intelSectionTitle">
            <div class="intelSectionActions">
              <GachaFilters
                kind={gachaKindFilter}
                query={gachaQuery}
                onKindChange={setGachaKindFilter}
                onQueryChange={setGachaQuery}
              />
              <ViewToggle value={gachaView} onChange={setGachaView} />
              {gachaView === "calendar" && visibleMonth && (
                <div class="intelMonthSelect">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedMonth(addMonths(visibleMonth, -1))
                    }
                    disabled={!months.includes(addMonths(visibleMonth, -1))}
                    title="上个月"
                  >
                    ‹
                  </button>
                  <select
                    value={visibleMonth}
                    onChange={(event) =>
                      setSelectedMonth(event.currentTarget.value)
                    }
                  >
                    {months.map((month) => (
                      <option value={month} key={month}>
                        {month}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setSelectedMonth(addMonths(visibleMonth, 1))}
                    disabled={!months.includes(addMonths(visibleMonth, 1))}
                    title="下个月"
                  >
                    ›
                  </button>
                </div>
              )}
            </div>
          </div>
          {gachaView === "calendar" ? (
            <div class="intelCalendarMonths">
              {visibleMonth ? (
                <MonthCalendar
                  month={visibleMonth}
                  pools={filteredPools}
                  selectedPool={selectedPool}
                  now={now}
                  onSelect={openPoolDetail}
                  hideMissingImages={hideMissingImages}
                  isForecast={isForecast}
                  pinnedItem={pinnedItem}
                  onTogglePin={togglePinPool}
                  key={visibleMonth}
                />
              ) : (
                <div class="intelEmptyTab">没有符合筛选的卡池</div>
              )}
            </div>
          ) : (
            <GachaList
              pools={filteredPools}
              now={now}
              onSelect={openPoolDetail}
              hideMissingImages={hideMissingImages}
              isForecast={isForecast}
              pinnedId={pinnedItem?.id}
              pinnedItem={pinnedItem}
              onTogglePin={togglePinPool}
            />
          )}
        </section>
      )}

      {activeTab === "events" && (
        <section class="intelCalendarPanel">
          <div class="intelSectionTitle">
            <div class="intelSectionActions">
              <EventFilters
                type={eventTypeFilter}
                query={eventQuery}
                types={eventTypes}
                onTypeChange={setEventTypeFilter}
                onQueryChange={setEventQuery}
              />
              <ViewToggle value={eventView} onChange={setEventView} />
              {eventView === "calendar" && visibleEventMonth && (
                <div class="intelMonthSelect">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedEventMonth(addMonths(visibleEventMonth, -1))
                    }
                    disabled={
                      !eventMonths.includes(addMonths(visibleEventMonth, -1))
                    }
                    title="上个月"
                  >
                    ‹
                  </button>
                  <select
                    value={visibleEventMonth}
                    onChange={(event) =>
                      setSelectedEventMonth(event.currentTarget.value)
                    }
                  >
                    {eventMonths.map((month) => (
                      <option value={month} key={month}>
                        {month}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedEventMonth(addMonths(visibleEventMonth, 1))
                    }
                    disabled={
                      !eventMonths.includes(addMonths(visibleEventMonth, 1))
                    }
                    title="下个月"
                  >
                    ›
                  </button>
                </div>
              )}
            </div>
          </div>
          {eventView === "list" ? (
            filteredEvents.length ? (
              <EventsSchedule
                events={filteredEvents}
                now={now}
                isForecast={isForecast}
                pinPrefix="events"
                pinnedId={pinnedItem?.id}
                pinnedItem={pinnedItem}
                onTogglePin={(event) => togglePinSchedule("events", event)}
                onSelect={(event) =>
                  setEventDetailKey(scheduleDetailKey(event))
                }
              />
            ) : (
              <div class="intelEmptyTab">没有符合筛选的活动</div>
            )
          ) : visibleEventMonth ? (
            <EventCalendar
              events={filteredEvents}
              now={now}
              month={visibleEventMonth}
              pinPrefix="events"
              pinnedItem={pinnedItem}
              onTogglePin={(event) => togglePinSchedule("events", event)}
              onSelect={(event) => setEventDetailKey(scheduleDetailKey(event))}
            />
          ) : (
            <div class="intelEmptyTab">没有符合筛选的活动</div>
          )}
        </section>
      )}

      {activeTab === "races" && (
        <section class="intelCalendarPanel">
          {filteredRaces.length ? (
            <RaceSchedule
              races={filteredRaces}
              now={now}
              isForecast={isForecast}
              pinnedId={pinnedItem?.id}
              pinnedItem={pinnedItem}
              onTogglePin={(race) => togglePinSchedule("races", race)}
              onSelect={(race) => setRaceDetailKey(scheduleDetailKey(race))}
            />
          ) : (
            <div class="intelEmptyTab">待添加</div>
          )}
        </section>
      )}

      {activeTab === "exchanges" && (
        <section class="intelCalendarPanel">
          <div class="intelSectionTitle">
            <div class="intelSectionActions">
              <ScheduleSearch
                query={exchangeQuery}
                placeholder="搜索兑换 / 奖励"
                label="搜索兑换"
                onQueryChange={setExchangeQuery}
              />
              <ViewToggle value={exchangeView} onChange={setExchangeView} />
              {exchangeView === "calendar" && visibleExchangeMonth && (
                <div class="intelMonthSelect">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedExchangeMonth(
                        addMonths(visibleExchangeMonth, -1),
                      )
                    }
                    disabled={
                      !exchangeMonths.includes(
                        addMonths(visibleExchangeMonth, -1),
                      )
                    }
                    title="上个月"
                  >
                    ‹
                  </button>
                  <select
                    value={visibleExchangeMonth}
                    onChange={(event) =>
                      setSelectedExchangeMonth(event.currentTarget.value)
                    }
                  >
                    {exchangeMonths.map((month) => (
                      <option value={month} key={month}>
                        {month}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedExchangeMonth(
                        addMonths(visibleExchangeMonth, 1),
                      )
                    }
                    disabled={
                      !exchangeMonths.includes(
                        addMonths(visibleExchangeMonth, 1),
                      )
                    }
                    title="下个月"
                  >
                    ›
                  </button>
                </div>
              )}
            </div>
          </div>
          {exchangeView === "list" ? (
            filteredExchanges.length ? (
              <EventsSchedule
                events={filteredExchanges}
                now={now}
                isForecast={isForecast}
                pinPrefix="exchanges"
                pinnedId={pinnedItem?.id}
                pinnedItem={pinnedItem}
                onTogglePin={(exchange) =>
                  togglePinSchedule("exchanges", exchange)
                }
                onSelect={(exchange) =>
                  setExchangeDetailKey(scheduleDetailKey(exchange))
                }
              />
            ) : (
              <div class="intelEmptyTab">没有符合筛选的兑换</div>
            )
          ) : visibleExchangeMonth ? (
            <EventCalendar
              events={filteredExchanges}
              now={now}
              month={visibleExchangeMonth}
              pinPrefix="exchanges"
              pinnedItem={pinnedItem}
              onTogglePin={(exchange) =>
                togglePinSchedule("exchanges", exchange)
              }
              onSelect={(exchange) =>
                setExchangeDetailKey(scheduleDetailKey(exchange))
              }
            />
          ) : (
            <div class="intelEmptyTab">没有符合筛选的兑换</div>
          )}
        </section>
      )}

      {detailPool && (
        <GachaDetail
          pool={detailPool}
          hideMissingImages={hideMissingImages}
          isForecast={isForecast}
          isPinned={pinnedItem?.id === `gacha:${poolKey(detailPool)}`}
          onTogglePin={() => togglePinPool(detailPool)}
          onClose={() => setDetailKey("")}
        />
      )}
      {detailEvent && (
        <ScheduleDetail
          item={detailEvent}
          title="活动"
          hideMissingImages={hideMissingImages}
          isForecast={isForecast}
          isPinned={pinnedItem?.id === `events:${scheduleDetailKey(detailEvent)}`}
          onTogglePin={() => togglePinSchedule("events", detailEvent)}
          onClose={() => setEventDetailKey("")}
        />
      )}
      {detailRace && (
        <ScheduleDetail
          item={detailRace}
          title="大赛"
          hideMissingImages={hideMissingImages}
          isForecast={isForecast}
          isPinned={pinnedItem?.id === `races:${scheduleDetailKey(detailRace)}`}
          onTogglePin={() => togglePinSchedule("races", detailRace)}
          onClose={() => setRaceDetailKey("")}
        />
      )}
      {detailExchange && (
        <ScheduleDetail
          item={detailExchange}
          title="兑换"
          hideMissingImages={hideMissingImages}
          isForecast={isForecast}
          isPinned={
            pinnedItem?.id === `exchanges:${scheduleDetailKey(detailExchange)}`
          }
          onTogglePin={() => togglePinSchedule("exchanges", detailExchange)}
          exchangeDetails={
            detailExchangePath
              ? cachedExchangeDetails
              : detailExchange.exchangeDetails
          }
          exchangeLoading={exchangeDetailLoading}
          exchangeError={exchangeDetailError}
          onClose={() => setExchangeDetailKey("")}
        />
      )}
    </main>
  );
}

export function IntelDashboard() {
  return <ScheduleDashboardView sourceData={data} mode="intel" />;
}

export function ForecastDashboard() {
  return <ScheduleDashboardView sourceData={forecastData} mode="forecast" />;
}
