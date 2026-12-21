// Run after a Vite build. Use the same local browser override as export_intel.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright-core";
import { resolve } from "node:path";
import { preview, runnerImport } from "vite";

const { dailyJewelRuns, expectedRunsToLimit } = (
  await runnerImport(resolve("umalator/src/app/racePlanner/dailyJewelRuns.ts"))
).module;
assert.equal(expectedRunsToLimit([], 0), 0);
assert.equal(expectedRunsToLimit([0, 0]), Infinity);
assert.equal(expectedRunsToLimit([0.5]), 40);
assert.equal(expectedRunsToLimit([1, 1, 1]), 7);
assert.equal(expectedRunsToLimit([1, 0.5], 2), 1.5);
assert.equal(dailyJewelRuns({ steps: [{ expectedDrops: 1 }], automaticRaces: [{ expectedDrops: 1 }] }), 10);
assert.throws(() => expectedRunsToLimit([1.1]), RangeError);

const { rankings } = JSON.parse(await readFile("umalator/data/race_planner_rankings.json", "utf8"));
const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
const base = server.resolvedUrls.local[0];
let browser;
try {
  browser = await chromium.launch(
    process.env.UMA_EXPORT_BROWSER
      ? { executablePath: process.env.UMA_EXPORT_BROWSER }
      : { channel: "chrome" },
  );
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.setDefaultTimeout(8000);
  await page.route("**/*", (route) =>
    route.request().url().startsWith(base) ? route.continue() : route.abort(),
  );
  await page.addInitScript(() => {
    navigator.clipboard.writeText = async (value) => {
      window.copiedPlan = value;
    };
  });
  const click = (name) => page.getByRole("button", { name, exact: true }).click();
  const bonus = page.getByLabel("粉丝加成百分比");
  const stats = page.locator(".raceStats dd");
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("uma-race-planner-v1")));

  await page.goto(base + "succession/");
  const tabs = await page.locator(".appNav button").allTextContents();
  assert.equal(tabs[tabs.indexOf("种马设计") + 1], "赛程规划");
  await click("赛程规划");
  await stats.first().waitFor();
  assert.equal(page.url(), base + "race-planner/");
  assert.equal(await stats.nth(4).textContent(), "平均 11.09 局");
  await page.locator(".raceDailyNote summary").click();
  assert.match(await page.locator(".raceDailyNote").innerText(), /1\.80 次掉落/);
  assert.equal(await bonus.inputValue(), "120");
  await bonus.fill("");
  await bonus.blur();
  assert.equal(await bonus.inputValue(), "120");
  await bonus.fill("0");
  await bonus.blur();
  await page.reload();
  assert.equal(await bonus.inputValue(), "0");
  await bonus.fill("40");
  await click("育成马娘");
  await page.getByLabel("搜索育成马娘").fill("no-match");
  await page.getByText("没有符合条件的马娘").waitFor();
  await page.getByLabel("搜索育成马娘").fill("1002");
  await click("选择无声铃鹿");
  assert.equal((await saved()).charaId, 1002);
  assert.equal(await bonus.inputValue(), "40");

  await click("挂钻");
  await click("排行榜");
  const winner = rankings.jewels[0];
  const search = page.getByLabel("搜索排行榜马娘");
  await search.fill(String(winner.charaId));
  assert.equal(
    await page.locator('[data-label="每日刷满平均局数"]').first().textContent(),
    `${winner.dailyRuns.toFixed(2)} 局`,
  );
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
  assert.equal(await page.locator("tbody tr").count(), winner.raceCount - 1);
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
  console.log("Race planner browser checks passed.");
} finally {
  await browser?.close();
  await server.close();
}
