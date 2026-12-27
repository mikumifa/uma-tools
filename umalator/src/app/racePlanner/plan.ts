import {
  buildPlanningCalendar,
  PLANNER_CATALOG,
  PLANNER_SCENARIO_IDS,
  type PlannerScenarioId,
} from "./racePlannerCatalog";
import { dailyJewelRuns } from "./dailyJewelRuns";
import {
  recommendRaceInheritance,
  type RaceInheritanceDemand,
} from "./raceInheritanceRecommendation";
import {
  compareScheduleScores,
  optimizeRaceSchedule,
  type ScheduleInput,
  type ScheduleResult,
} from "./raceScheduleOptimizer";
import { REFERENCE_WIN_RATES } from "./raceWinRateModel";

export type Objective = "fans" | "jewels";
export type Character = (typeof PLANNER_CATALOG.characters)[number];
export type PlannedRaces = ReturnType<typeof planRaces>;

/** Returns < 0 when `a` ranks ahead of `b` for the given objective. */
export function compareRankedPlans(
  a: {
    scenarioId?: number;
    dailyRuns: number;
    schedule: Pick<
      ScheduleResult,
      "expectedFans" | "expectedWins" | "expectedDrops" | "expectedGradeWins"
    >;
  },
  b: {
    scenarioId?: number;
    dailyRuns: number;
    schedule: Pick<
      ScheduleResult,
      "expectedFans" | "expectedWins" | "expectedDrops" | "expectedGradeWins"
    >;
  },
  objective: Objective,
) {
  if (objective === "jewels" && Math.abs(a.dailyRuns - b.dailyRuns) > 1e-12) {
    return a.dailyRuns - b.dailyRuns;
  }
  const score = compareScheduleScores(b.schedule, a.schedule, objective);
  if (Math.abs(score) > 1e-9) return score;
  // Break exact ties in favor of Goddess Cup (5) over Climax (4).
  if (a.scenarioId !== b.scenarioId) {
    if (a.scenarioId === 5) return -1;
    if (b.scenarioId === 5) return 1;
  }
  return 0;
}

export function planRaces(
  character: Character,
  routeId: number,
  objective: Objective,
  fanBonusPercent: number,
  scenarioId: PlannerScenarioId = 5,
  preset?: RaceInheritanceDemand[],
) {
  const calendar = buildPlanningCalendar(character.charaId ?? character.id, scenarioId, routeId);
  const input: ScheduleInput = {
    races: calendar.races,
    automaticRaces: calendar.automaticRaces,
    startTurn: calendar.startTurn,
    endTurn: calendar.scenario.endTurn,
    aptitudes: character.aptitudes,
    winRates: REFERENCE_WIN_RATES,
    objective,
    gradeThreshold: 100,
    fanBonusPercent,
    fixedRaces: calendar.fixedRaces,
    blockedTurns: calendar.blockedTurns,
    restTurns: [],
  };
  // A uniform fan bonus leaves the best inheritance unchanged. Reuse the
  // ranked route's factors instead of re-enumerating six slots on each edit.
  if (preset && !calendar.errors.length) {
    const aptitudes = { ...character.aptitudes };
    for (const demand of preset) aptitudes[demand.type] = demand.target;
    const schedule = optimizeRaceSchedule({ ...input, aptitudes });
    return {
      scenarioId,
      calendar,
      aptitudes,
      demands: preset,
      schedule,
      dailyRuns: dailyJewelRuns(schedule),
      error: schedule.error,
    };
  }
  const recommendation = recommendRaceInheritance(input);
  return {
    scenarioId,
    calendar,
    ...recommendation,
    dailyRuns: dailyJewelRuns(recommendation.schedule),
    error: calendar.errors[0] || recommendation.schedule.error,
  };
}

export function planBestScenario(
  character: Character,
  routeId: number,
  objective: Objective,
  fanBonusPercent: number,
  scenarioId: 0 | PlannerScenarioId,
  presets?: Partial<Record<PlannerScenarioId, RaceInheritanceDemand[]>>,
): PlannedRaces {
  if (scenarioId === 4 || scenarioId === 5) {
    return planRaces(
      character,
      routeId,
      objective,
      fanBonusPercent,
      scenarioId,
      presets?.[scenarioId],
    );
  }
  const evaluated = PLANNER_SCENARIO_IDS.map((sid) =>
    planRaces(character, routeId, objective, fanBonusPercent, sid, presets?.[sid]),
  );
  const valid = evaluated.filter((item) => !item.error);
  if (!valid.length) return evaluated[0];
  valid.sort((a, b) => compareRankedPlans(a, b, objective));
  return valid[0];
}
