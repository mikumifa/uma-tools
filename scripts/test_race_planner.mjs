// Run after a Vite build. Use the same local browser override as export_intel.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright-core";
import { resolve } from "node:path";
import { preview, runnerImport } from "vite";

const { buildPlanningCalendar, PLANNER_CATALOG } = (
  await runnerImport(resolve("umalator/src/app/racePlanner/racePlannerCatalog.ts"))
).module;
const chara = PLANNER_CATALOG.characters[0].id;
const uaf = buildPlanningCalendar(chara, 7);
assert.equal(uaf.scenario.id, 7);
assert.equal(uaf.scenario.endTurn, 72);
assert.deepEqual(uaf.fixedRaces, buildPlanningCalendar(chara, 1).fixedRaces);

// Goddess Cup (scenario 5): exactly 3 scenario races (WBC, SWBC, Grand Masters), excluding Junior GUR (turn 24).
const gm = buildPlanningCalendar(chara, 5);
assert.equal(gm.automaticRaces.length, 3);
assert.deepEqual(
  gm.automaticRaces.map((r) => [r.turn, r.fans]),
  [
    [48, 10000],
    [72, 20000],
    [73, 30000],
  ],
);

// Climax / Make a New Track (scenario 4): no character career goals beyond Debut (turn 12) + 3 finale races.
const climax = buildPlanningCalendar(chara, 4);
assert.equal(climax.scenario.id, 4);
assert.equal(climax.scenario.endTurn, 72);
assert.deepEqual(Object.keys(climax.fixedRaces), ["12"]);
assert.equal(climax.automaticRaces.length, 3);
assert.deepEqual(
  climax.automaticRaces.map((r) => r.fans),
  [7000, 10000, 30000],
);

// Variant lookup resolves base character's career route in buildPlanningCalendar.
assert.deepEqual(
  buildPlanningCalendar(100303, 5).fixedRaces,
  buildPlanningCalendar(1003, 5).fixedRaces,
);

const { dailyJewelRuns, expectedRunsToLimit } = (
  await runnerImport(resolve("umalator/src/app/racePlanner/dailyJewelRuns.ts"))
).module;
assert.equal(expectedRunsToLimit([], 0), 0);
assert.equal(expectedRunsToLimit([0, 0]), Infinity);
assert.equal(expectedRunsToLimit([0.5]), 40);
assert.equal(expectedRunsToLimit([1, 1, 1]), 7);
assert.equal(expectedRunsToLimit([1, 0.5], 2), 1.5);
// Same mean, different probabilities for 0, 1, and 2 drops.
assert.equal(expectedRunsToLimit([1], 2), 2);
assert.ok(Math.abs(expectedRunsToLimit([0.5, 0.5], 2) - 20 / 9) < 1e-12);
assert.equal(expectedRunsToLimit([0.04, 0.05, 0.01]), expectedRunsToLimit([0.01, 0.05, 0.04]));
assert.equal(
  dailyJewelRuns({ steps: [{ expectedDrops: 1 }], automaticRaces: [{ expectedDrops: 1 }] }),
  10,
);
assert.throws(() => expectedRunsToLimit([1.1]), RangeError);

// Verify succession_data.json JP sync + 10-aptitude variant splitting + baseName/epithet fields.
const succession = JSON.parse(await readFile("umalator/data/succession_data.json", "utf8"));
assert.ok(succession.umas.length >= 152, `Expected JP + 17 variants, got ${succession.umas.length}`);
const succById = new Map(succession.umas.map((u) => [u.id, u]));
assert.equal(succById.get(1003)?.charaId, 1003);
assert.equal(succById.get(100303)?.charaId, 1003);
assert.equal(succById.get(100303)?.baseName, "东海帝王");
assert.equal(succById.get(100303)?.epithet, "[紫云中的寻梦蝶]");
assert.equal(succById.get(1003)?.aptitudes.long, 6);
assert.equal(succById.get(100303)?.aptitudes.long, 7);
assert.equal(succById.get(1025)?.aptitudes.oikomi, 5);
assert.equal(succById.get(102502)?.aptitudes.oikomi, 7);
assert.deepEqual(succById.get(1003)?.relationTypes, succById.get(100303)?.relationTypes);
assert.ok(succById.has(1137), "Expected JP-only character 1137 in succession_data.json");

const catalog = JSON.parse(await readFile("umalator/data/race_planner_data.json", "utf8"));
const rankingsFile = JSON.parse(await readFile("umalator/data/race_planner_rankings.json", "utf8"));
const { rankings } = rankingsFile;
assert.equal(rankingsFile.schemaVersion, 5);
assert.ok(
  catalog.characters.length >= 146,
  `Expected JP + 11 ground/distance variants, got ${catalog.characters.length}`,
);
// Leaderboard shows 1 optimal row per character variant (Climax if better than Goddess Cup, else UAF).
assert.equal(rankings.jewels.length, catalog.characters.length);
assert.equal(rankings.fans.length, catalog.characters.length);
assert.ok(rankings.fans.some((row) => row.scenarioId === 4));
assert.ok(rankings.jewels.some((row) => row.scenarioId === 4));

const charById = new Map(catalog.characters.map((c) => [c.id, c]));
assert.equal(charById.get(1001)?.name, "特别周");
assert.equal(charById.get(1001)?.icon, "icons/chara/chr_icon_1001.png");
assert.equal(charById.get(100303)?.charaId, 1003);
assert.equal(charById.get(100303)?.baseName, "东海帝王");
assert.equal(charById.get(100303)?.epithet, "[紫云中的寻梦蝶]");
assert.equal(charById.get(100303)?.aptitudes.long, 7);
assert.equal(charById.get(102902)?.aptitudes.dirt, 7);
assert.equal(charById.get(105202)?.aptitudes.mile, 7);
assert.equal(charById.get(1094)?.name, "森林宝袋");
assert.equal(charById.get(1133)?.name, "時代創世");
assert.equal(charById.get(1133)?.icon, "icons/chara/chr_icon_1133.png");
assert.equal(charById.get(1135)?.name, "黃金旅程");
assert.equal(
  charById.get(1135)?.icon,
  "https://gametora.com/images/umamusume/characters/icons/chr_icon_1135.png",
);
assert.equal(charById.get(1136)?.name, "赤紅渴望");
assert.equal(charById.get(1137)?.name, "神业");
assert.equal(
  charById.get(1137)?.icon,
  "https://gametora.com/images/umamusume/characters/icons/chr_icon_1137.png",
);
assert.equal(charById.get(1143)?.name, "比萨胜驹");

// Vodka base (1008) chooses Climax (4) in jewels, while Vodka alt (100802) chooses UAF/GM (5).
const vodkaBase = rankings.jewels.find((r) => r.charaId === 1008);
const vodkaAlt = rankings.jewels.find((r) => r.charaId === 100802);
assert.equal(vodkaBase?.scenarioId, 4);
assert.equal(vodkaAlt?.scenarioId, 5);
assert.ok(vodkaAlt.dailyRuns < vodkaBase.dailyRuns);

for (const [i, entry] of rankings.jewels.entries()) {
  assert.ok(Number.isFinite(entry.dailyRuns));
  if (i) assert.ok(entry.dailyRuns >= rankings.jewels[i - 1].dailyRuns - 1e-12);
}
for (const [i, entry] of rankings.fans.entries()) {
  if (i) assert.ok(entry.expectedFans <= rankings.fans[i - 1].expectedFans + 1e-9);
}

// Check the full first-hit distribution independently, including zero-drop runs.
function firstHitMean(probabilities) {
  const left = new Float64Array(20);
  left[0] = 1;
  let mean = 0;
  for (let run = 1; run <= 100; run++) {
    for (const p of probabilities) {
      mean += run * left[19] * p;
      for (let i = 19; i > 0; i--) left[i] = left[i] * (1 - p) + left[i - 1] * p;
      left[0] *= 1 - p;
    }
  }
  assert.ok(left.reduce((a, b) => a + b, 0) < 1e-14);
  return mean;
}
const { planRaces } = (
  await runnerImport(resolve("umalator/src/app/racePlanner/plan.ts"))
).module;
const spwPlan = planRaces(charById.get(1001), 0, "jewels", 0, 5);
const spwProbs = [
  ...spwPlan.schedule.steps.map((s) => s.expectedDrops),
  ...spwPlan.schedule.automaticRaces.map((r) => r.expectedDrops),
].filter((p) => p > 0);
const spwRanked = rankings.jewels.find((row) => row.charaId === 1001);
assert.ok(Math.abs(spwRanked.dailyRuns - firstHitMean(spwProbs)) < 1e-10);

const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
const base = server.resolvedUrls.local[0];
let browser;
try {
  browser = await chromium.launch(
    process.env.UMA_EXPORT_BROWSER
      ? { executablePath: process.env.UMA_EXPORT_BROWSER }
      : { channel: "chrome" },
  );
  const page = await browser.newPage({ viewport: { width: 1280, height: 844 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.setDefaultTimeout(8000);
  const externalUrls = [];
  await page.route("**/*", (route) => {
    const url = route.request().url();
    if (url.startsWith(base)) return route.continue();
    externalUrls.push(url);
    return route.abort();
  });
  await page.addInitScript(() => {
    navigator.clipboard.writeText = async (value) => {
      window.copiedPlan = value;
    };
  });
  const click = (name) => page.getByRole("button", { name, exact: true }).click();
  const bonus = page.getByLabel("粉丝加成百分比");
  const stats = page.locator(".raceStats dd");
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("uma-race-planner-v1")));

  // 1. Check SuccessionPlanner variant selection, same-character exclusion, wrapped epithet, and avatar style.
  await page.goto(base + "succession/");
  await page.getByRole("button", { name: "养成马娘", exact: true }).click();
  await page.getByLabel("搜索养成马娘").fill("紫云");
  await page.getByRole("button", { name: /选择东海帝王 \[紫云中的寻梦蝶\]/ }).click();
  assert.equal(
    await page.locator(".successionSelectedUma .umaNameBlock .umaEpithet").textContent(),
    "[紫云中的寻梦蝶]",
  );
  // Avatar image must use object-fit: contain without circular border-radius clipping ears/frame.
  const avatarStyle = await page
    .locator(".successionUmaTrigger img.successionPortrait")
    .evaluate((img) => {
      const style = getComputedStyle(img);
      return {
        borderRadius: style.borderRadius,
        objectFit: style.objectFit,
        backgroundColor: style.backgroundColor,
      };
    });
  assert.equal(avatarStyle.borderRadius, "0px");
  assert.equal(avatarStyle.objectFit, "contain");
  assert.equal(avatarStyle.backgroundColor, "rgba(0, 0, 0, 0)");

  await page
    .locator('[data-lineage-slot="father"]')
    .getByRole("button", { name: "设置计划马娘" })
    .click();
  await page.getByLabel("搜索父亲 A").fill("东海帝王");
  const baseTeioBtn = page.getByRole("button", { name: /东海帝王，已在其他位置选择/ });
  assert.equal(await baseTeioBtn.first().isDisabled(), true);
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "养成马娘", exact: true }).click();
  await page.getByLabel("搜索养成马娘").fill("1001");
  await page.getByRole("button", { name: "选择特别周", exact: true }).click();
  await page
    .locator('[data-lineage-slot="father"]')
    .getByRole("button", { name: "设置计划马娘" })
    .click();
  await page.getByLabel("搜索父亲 A").fill("东海帝王");
  await page.getByRole("button", { name: "选择东海帝王", exact: true }).click();
  const fatherCompatBase = await page
    .locator('[data-lineage-slot="father"] .successionUmaCompatibility strong')
    .textContent();
  assert.ok(Number(fatherCompatBase) > 0);
  await page
    .locator('[data-lineage-slot="mother"]')
    .getByRole("button", { name: "设置计划马娘" })
    .click();
  await page.getByLabel("搜索母亲 B").fill("紫云");
  assert.equal(
    await page
      .getByRole("button", { name: /东海帝王 \[紫云中的寻梦蝶\]，已在其他位置选择/ })
      .isDisabled(),
    true,
  );
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "清除父亲 A", exact: true }).click();
  await page
    .locator('[data-lineage-slot="father"]')
    .getByRole("button", { name: "设置计划马娘" })
    .click();
  await page.getByLabel("搜索父亲 A").fill("紫云");
  await page.getByRole("button", { name: /选择东海帝王 \[紫云中的寻梦蝶\]/ }).click();
  const fatherCompatVariant = await page
    .locator('[data-lineage-slot="father"] .successionUmaCompatibility strong')
    .textContent();
  assert.equal(fatherCompatVariant, fatherCompatBase);

  // 2. Navigate to 石活赛程.
  const tabs = await page.locator(".appNav button").allTextContents();
  assert.equal(tabs[tabs.indexOf("种马设计") + 1], "石活赛程");
  await click("石活赛程");
  await stats.first().waitFor();
  assert.equal(page.url(), base + "race-planner/");
  // Heading must be strictly "石活赛程" (no "荣耀女神杯" subtitle).
  assert.equal((await page.locator(".raceBar h2").first().innerText()).trim(), "石活赛程");
  assert.equal(await page.locator(".raceScenarioChip").count(), 3);
  assert.equal(await bonus.inputValue(), "120");
  await bonus.fill("");
  await bonus.blur();
  assert.equal(await bonus.inputValue(), "120");
  await bonus.fill("0");
  await bonus.blur();
  await page.reload();
  assert.equal(await bonus.inputValue(), "0");
  await bonus.fill("40");

  // Select outfit variant (雪之美人 [茶点雪女]) -> wrapped epithet + Climax optimal in fans mode.
  await click("育成马娘");
  await page.getByLabel("搜索育成马娘").fill("茶点雪女");
  await page.getByRole("button", { name: /选择雪之美人 \[茶点雪女\]/ }).click();
  assert.equal((await saved()).charaId, 102902);
  assert.equal(
    await page.locator(".raceSetup .umaNameBlock .umaEpithet").textContent(),
    "[茶点雪女]",
  );
  assert.equal(await page.locator(".raceScenarioBadge").first().textContent(), "巅峰杯");
  assert.equal(await page.locator(".raceYears .goal").count(), 1);
  assert.match(await page.locator(".raceScenarioStrip").innerText(), /闪耀之星巅峰杯 第1战/);

  // Select JP-only character with GameTora icon fallback.
  await click("育成马娘");
  await page.getByLabel("搜索育成马娘").fill("no-match");
  await page.getByText("没有符合条件的马娘").waitFor();
  await page.getByLabel("搜索育成马娘").fill("キセキ");
  await click("选择神业");
  assert.equal((await saved()).charaId, 1137);
  await page.waitForFunction(() => !!document.querySelector(".raceSetup .successionPortrait.fallback"));
  assert.ok(
    externalUrls.includes(
      "https://gametora.com/images/umamusume/characters/icons/chr_icon_1137.png",
    ),
  );
  await click("育成马娘");
  await page.getByLabel("搜索育成马娘").fill("1002");
  await click("选择无声铃鹿");
  assert.equal((await saved()).charaId, 1002);
  assert.equal(await bonus.inputValue(), "40");

  // Check leaderboard: 146 optimal rows (UAF / 巅峰杯), wrapped variant names, ZERO horizontal overflow at desktop width.
  await click("挂钻");
  await click("排行榜");
  const winner = rankings.jewels[0];
  const board = page.getByRole("dialog");
  const dailyCells = board.locator('[data-label="每日刷满平均局数"]');
  assert.match(await board.locator('th[aria-sort="ascending"]').innerText(), /刷满 20 次/);
  assert.equal(await dailyCells.count(), catalog.characters.length);
  assert.deepEqual(
    await dailyCells.allTextContents(),
    rankings.jewels.map((row) => `${row.dailyRuns.toFixed(4)} 局`),
  );
  // Verify scenario badges are strictly "UAF" or "巅峰杯" (never "无").
  const badgeTexts = new Set(await board.locator(".raceScenarioBadge").allTextContents());
  assert.deepEqual(badgeTexts, new Set(["UAF", "巅峰杯"]));
  // Verify desktop leaderboard dialog does NOT overflow horizontally (no clipped "使用方案" button).
  const boardOverflow = await board.locator(".raceScroll").evaluate((el) => ({
    scrollWidth: el.scrollWidth,
    clientWidth: el.clientWidth,
  }));
  assert.ok(
    boardOverflow.scrollWidth <= boardOverflow.clientWidth,
    `Leaderboard overflowed horizontally: ${boardOverflow.scrollWidth} > ${boardOverflow.clientWidth}`,
  );
  // Verify Fuji Kiseki variant epithet is on a separate line inside .umaNameBlock.
  const search = page.getByLabel("搜索排行榜马娘");
  await search.fill("富士奇石");
  assert.equal(await board.locator("tbody tr").count(), 2);
  assert.equal(
    await board.locator(".umaNameBlock .umaEpithet").first().textContent(),
    "[ブランシュ・エトワール]",
  );

  // Switch to fans & back to jewels, pick #1 overall winner.
  await search.fill("");
  await board.getByRole("button", { name: "期望粉丝" }).click();
  assert.match(await board.locator('th[aria-sort="descending"]').innerText(), /期望粉丝/);
  await board.getByRole("button", { name: "挂钻局数" }).click();
  await search.fill(String(winner.charaId));
  await click(`使用${winner.name}的排名方案`);
  await page.locator("dialog").waitFor({ state: "detached" });
  assert.equal((await saved()).routeId, winner.routeId);
  assert.equal(await stats.nth(2).textContent(), winner.expectedDrops.toFixed(2));
  assert.equal(await stats.nth(4).textContent(), `平均 ${winner.dailyRuns.toFixed(2)} 局`);
  assert.equal(
    await stats.first().textContent(),
    Math.round(winner.expectedFans * 1.4).toLocaleString("zh-CN"),
  );
  assert.equal(await stats.nth(1).textContent(), String(winner.raceCount));
  await page.locator(".raceYears .goal").first().click();
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  const count = await page.locator(".raceYears .race").count();
  await click("列表");
  assert.equal(await page.locator("tbody tr").count(), winner.raceCount);
  assert.equal(await page.getByText("剧本", { exact: true }).count(), 3);

  await click("复制参赛计划");
  await page.waitForFunction(() => !!window.copiedPlan);
  const extra = await page.evaluate(() => JSON.parse(window.copiedPlan));
  assert.equal(extra.extra_race_list.length, count);
  assert.deepEqual(
    extra.extra_race_list,
    extra.offline_race_array.map(({ year, program_id }) => year * 100000 + program_id),
  );
  const downloading = page.waitForEvent("download");
  await click("导出 CSV");
  const download = await downloading;
  const csv = await readFile(await download.path(), "utf8");
  assert.ok(csv.includes(winner.name) && csv.includes("训练"));
  assert.equal(csv.split("\r\n").length, 1 + 61 + 3);

  await click("重置规划");
  await click("赛程日历");
  assert.equal(await bonus.inputValue(), "120");
  assert.equal((await saved()).objective, "fans");
  await page.goBack();
  assert.equal(page.url(), base + "succession/");
  await page.goForward();
  await stats.first().waitFor();
  await page.waitForFunction(() =>
    [...document.querySelectorAll(".raceSetup img")].every((image) => image.naturalWidth),
  );
  for (const width of [320, 390, 768, 1024]) {
    await page.setViewportSize({ width, height: 844 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  }
  assert.deepEqual(errors, []);
  console.log("All RacePlanner (UAF/Climax 146-row optimal, wrapped epithets, clean avatars) & SuccessionPlanner checks passed.");
} finally {
  await browser?.close();
  await server.close();
}
