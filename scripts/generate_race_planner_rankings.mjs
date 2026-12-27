import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";

// Run the same TypeScript modules as the browser.
async function load(name) {
  const file = new URL(`../umalator/src/app/racePlanner/${name}.ts`, import.meta.url);
  return (await runnerImport(fileURLToPath(file))).module;
}

const { planRaces, compareRankedPlans } = await load("plan");
const { PLANNER_CATALOG: catalog, PLANNER_SCENARIO_IDS } = await load("racePlannerCatalog");
const { FAN_MODEL } = await load("raceScheduleOptimizer");
const { JEWEL_MODEL_VERSION } = await load("raceJewelModel");
const { REFERENCE_WIN_RATE_MODEL_VERSION } = await load("raceWinRateModel");

function planBestRouteForScenario(character, objective, scenarioId) {
  const routes = catalog.routes.filter(
    (route) => route.charaId === character.charaId && route.scenarioId === 0,
  );
  const candidateRoutes = scenarioId === 4 ? routes.slice(0, 1) : routes;
  const [best] = candidateRoutes
    .map(({ id }) => ({ routeId: id, ...planRaces(character, id, objective, 0, scenarioId) }))
    .filter((plan) => !plan.error)
    .sort((a, b) => compareRankedPlans(a, b, objective) || a.routeId - b.routeId);
  if (!best) throw new Error(`No ${objective} schedule (scenario ${scenarioId}) for ${character.name}`);
  if (!Number.isFinite(best.dailyRuns)) {
    throw new Error(`Cannot reach drop limit (scenario ${scenarioId}) for ${character.name}`);
  }
  return {
    charaId: character.id,
    baseCharaId: character.charaId,
    name: character.name,
    scenarioId,
    routeId: best.routeId,
    schedule: best.schedule,
    demands: best.demands,
    dailyRuns: best.dailyRuns,
  };
}

function rankUnified(objective) {
  const rows = [];
  for (const character of catalog.characters) {
    for (const scenarioId of PLANNER_SCENARIO_IDS) {
      rows.push(planBestRouteForScenario(character, objective, scenarioId));
    }
  }
  return rows
    .sort(
      (a, b) =>
        compareRankedPlans(a, b, objective) ||
        a.charaId - b.charaId ||
        b.scenarioId - a.scenarioId,
    )
    .map(({ charaId, baseCharaId, name, scenarioId, routeId, schedule, demands, dailyRuns }) => ({
      charaId,
      baseCharaId,
      name,
      scenarioId,
      routeId,
      expectedFans: schedule.expectedFans,
      expectedDrops: schedule.expectedDrops,
      dailyRuns,
      raceCount: schedule.raceCount + schedule.automaticRaces.length,
      demands,
    }));
}

const data = {
  schemaVersion: 4,
  masterSha256: catalog.masterSha256,
  winRateModelVersion: REFERENCE_WIN_RATE_MODEL_VERSION,
  jewelModelVersion: JEWEL_MODEL_VERSION,
  fanModel: FAN_MODEL,
  scenarios: [...PLANNER_SCENARIO_IDS],
  fanBonus: 0,
  rankings: {
    fans: rankUnified("fans"),
    jewels: rankUnified("jewels"),
  },
};

await writeFile(
  new URL("../umalator/data/race_planner_rankings.json", import.meta.url),
  JSON.stringify(data) + "\n",
  "utf8",
);

console.log(
  `Ranked ${data.rankings.fans.length} unified (character x scenario) rows for both objectives.`,
);
