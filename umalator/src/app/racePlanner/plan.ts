import { buildPlanningCalendar, PLANNER_CATALOG } from "./racePlannerCatalog";
import {
  recommendRaceInheritance,
  type RaceInheritanceDemand,
} from "./raceInheritanceRecommendation";
import { optimizeRaceSchedule, type ScheduleInput } from "./raceScheduleOptimizer";
import { REFERENCE_WIN_RATES } from "./raceWinRateModel";

export type Objective = "fans" | "jewels";
export type Character = (typeof PLANNER_CATALOG.characters)[number];

export function planRaces(
  character: Character,
  routeId: number,
  objective: Objective,
  fanBonusPercent: number,
  preset?: RaceInheritanceDemand[],
) {
  const calendar = buildPlanningCalendar(character.id, 5, routeId);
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
    return { calendar, aptitudes, demands: preset, schedule, error: schedule.error };
  }
  const recommendation = recommendRaceInheritance(input);
  return {
    calendar,
    ...recommendation,
    error: calendar.errors[0] || recommendation.schedule.error,
  };
}
