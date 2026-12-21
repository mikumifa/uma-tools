import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";

// Run the same TypeScript modules as the browser.
async function load(name) {
  const file = new URL(`../umalator/src/app/racePlanner/${name}.ts`, import.meta.url);
  return (await runnerImport(fileURLToPath(file))).module;
}

const { planRaces } = await load("plan");
const { dailyJewelRuns } = await load("dailyJewelRuns");
const { PLANNER_CATALOG: catalog } = await load("racePlannerCatalog");
const { compareScheduleScores, FAN_MODEL } = await load("raceScheduleOptimizer");
const { JEWEL_MODEL_VERSION } = await load("raceJewelModel");
const { REFERENCE_WIN_RATE_MODEL_VERSION } = await load("raceWinRateModel");

function rank(objective) {
  const compare = (a, b) => {
    if (objective === "jewels" && a.dailyRuns !== b.dailyRuns) {
      return a.dailyRuns - b.dailyRuns;
    }
    return compareScheduleScores(b.schedule, a.schedule, objective);
  };
  const rows = catalog.characters.map((character) => {
    const routes = catalog.routes.filter(
      (route) => route.charaId === character.id && route.scenarioId === 0,
    );
    const [best] = routes
      .map(({ id }) => ({ routeId: id, ...planRaces(character, id, objective, 0) }))
      .filter((plan) => !plan.error)
      .map((plan) => ({ ...plan, dailyRuns: dailyJewelRuns(plan.schedule) }))
      .sort((a, b) => compare(a, b) || a.routeId - b.routeId);
    if (!best) throw new Error(`No ${objective} schedule for ${character.name}`);
    if (!Number.isFinite(best.dailyRuns)) throw new Error(`Cannot reach drop limit for ${character.name}`);
    return { charaId: character.id, name: character.name, ...best };
  });
  return rows
    .sort((a, b) => compare(a, b) || a.charaId - b.charaId)
    .map(({ charaId, name, routeId, schedule, demands, dailyRuns }) => ({
      charaId,
      name,
      routeId,
      expectedFans: schedule.expectedFans,
      expectedDrops: schedule.expectedDrops,
      dailyRuns,
      raceCount: schedule.raceCount + schedule.automaticRaces.length,
      demands,
    }));
}

const data = {
  masterSha256: catalog.masterSha256,
  winRateModelVersion: REFERENCE_WIN_RATE_MODEL_VERSION,
  jewelModelVersion: JEWEL_MODEL_VERSION,
  fanModel: FAN_MODEL,
  scenarioId: 5,
  fanBonus: 0,
  rankings: { fans: rank("fans"), jewels: rank("jewels") },
};
await writeFile(
  new URL("../umalator/data/race_planner_rankings.json", import.meta.url),
  JSON.stringify(data) + "\n",
  "utf8",
);
console.log(`Ranked ${catalog.characters.length} characters for both objectives.`);
