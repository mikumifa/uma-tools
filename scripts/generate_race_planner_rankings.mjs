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
    baseName: character.baseName || character.name,
    ...(character.epithet ? { epithet: character.epithet } : {}),
    scenarioId,
    routeId: best.routeId,
    schedule: best.schedule,
    demands: best.demands,
    dailyRuns: best.dailyRuns,
  };
}

function rankBestPerCharacter(objective) {
  const rows = catalog.characters.map((character) => {
    const evaluated = PLANNER_SCENARIO_IDS.map((scenarioId) =>
      planBestRouteForScenario(character, objective, scenarioId),
    );
    evaluated.sort((a, b) => compareRankedPlans(a, b, objective));
    return evaluated[0];
  });
  return rows
    .sort((a, b) => compareRankedPlans(a, b, objective) || a.charaId - b.charaId)
    .map(
      ({
        charaId,
        baseCharaId,
        name,
        baseName,
        epithet,
        scenarioId,
        routeId,
        schedule,
        demands,
        dailyRuns,
      }) => ({
        charaId,
        baseCharaId,
        name,
        baseName,
        ...(epithet ? { epithet } : {}),
        scenarioId,
        routeId,
        expectedFans: schedule.expectedFans,
        expectedDrops: schedule.expectedDrops,
        dailyRuns,
        raceCount: schedule.raceCount + schedule.automaticRaces.length,
        demands,
      }),
    );
}

const fans = rankBestPerCharacter("fans");
const jewels = rankBestPerCharacter("jewels");

const data = {
  schemaVersion: 5,
  masterSha256: catalog.masterSha256,
  winRateModelVersion: REFERENCE_WIN_RATE_MODEL_VERSION,
  jewelModelVersion: JEWEL_MODEL_VERSION,
  fanModel: FAN_MODEL,
  scenarios: [...PLANNER_SCENARIO_IDS],
  fanBonus: 0,
  rankings: { fans, jewels },
};

await writeFile(
  new URL("../umalator/data/race_planner_rankings.json", import.meta.url),
  JSON.stringify(data) + "\n",
  "utf8",
);

const climaxFans = fans.filter((row) => row.scenarioId === 4).length;
const climaxJewels = jewels.filter((row) => row.scenarioId === 4).length;
console.log(
  `Ranked ${catalog.characters.length} characters (1 optimal row each; Climax wins: ${climaxFans} in fans, ${climaxJewels} in jewels).`,
);
