import type { PlannerScenarioId } from "./racePlannerCatalog";

export const RACE_PLANNER_STORAGE_KEY = "uma-race-planner-v1";
export const RACE_PLANNER_SETTINGS_VERSION = 4;
export const DEFAULT_PLANNER_FAN_BONUS = 120;

export function plannerFanBonus(saved?: { fanBonus?: number; version?: number } | null) {
  const bonus = saved?.fanBonus;
  const version = Number(saved?.version) || 0;
  return typeof bonus === "number" &&
    Number.isFinite(bonus) &&
    bonus >= 0 &&
    (version >= 2 || bonus !== 0)
    ? bonus
    : DEFAULT_PLANNER_FAN_BONUS;
}

export function plannerScenarioId(saved?: {
  scenarioId?: unknown;
  scenario?: unknown;
} | null): 0 | PlannerScenarioId {
  const raw = saved?.scenarioId ?? saved?.scenario;
  return raw === 4 || raw === 5 ? raw : 0;
}
