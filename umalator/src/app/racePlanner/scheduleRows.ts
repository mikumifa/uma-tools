import { planningDate } from "./racePlannerCatalog";
import type { ScheduleResult } from "./raceScheduleOptimizer";

const grades: Record<number, string> = {
  100: "GI",
  200: "GII",
  300: "GIII",
  400: "OP",
  700: "PRE-OP",
  800: "未胜利",
  900: "出道",
  1000: "EX",
};

export function scheduleRows(result: ScheduleResult) {
  const lastStepTurn = result.steps[result.steps.length - 1]?.turn ?? 72;
  const toAutomaticRow = (race: ScheduleResult["automaticRaces"][number], isFinal: boolean) => ({
    ...race,
    automatic: true,
    isFinal,
    grade: "剧本重赏",
    baseFans: race.fans,
    race: null,
    fixed: true,
    streak: 0,
    winProbability: 1,
    lossPlace: null,
    lossFans: 0,
  });
  return [
    ...result.steps.flatMap((step) => [
      {
        ...step,
        name: step.race?.name || "训练",
        grade: step.race ? grades[step.race.grade] || "其他" : "",
        baseFans: step.race?.fans || 0,
        automatic: false,
        isFinal: false,
      },
      ...result.automaticRaces
        .filter((race) => race.turn === step.turn && !race.summaryOnly)
        .map((race) => toAutomaticRow(race, false)),
    ]),
    ...result.automaticRaces
      .filter((race) => race.turn > lastStepTurn && !race.summaryOnly)
      .map((race) => toAutomaticRow(race, true)),
  ];
}

export type Row = ReturnType<typeof scheduleRows>[number];

export function extraRacePlan(result: ScheduleResult) {
  const extra = result.steps.filter((step) => step.race && !step.fixed);
  return JSON.stringify(
    {
      extra_race_list: extra.map((step) => step.race!.id),
      offline_race_array: extra.map((step) => ({
        year: Math.ceil(step.turn / 24),
        program_id: step.race!.programId,
      })),
    },
    null,
    2,
  );
}

export function exportCsv(rows: Row[], character: string, scenario: string) {
  const csv = [
    [
      "马娘",
      "剧本",
      "日期",
      "回合",
      "比赛",
      "比赛ID",
      "级别",
      "固定",
      "连续出赛",
      "胜率",
      "基础粉丝",
      "期望粉丝",
      "累计期望粉丝",
      "期望掉落次数",
      "未夺冠时预计名次",
      "未夺冠时基础粉丝",
    ],
    ...rows.map((row) => [
      character,
      scenario,
      row.isFinal
        ? "决赛"
        : planningDate(row.turn) + (row.automatic ? "结束后" : ""),
      row.turn,
      row.name,
      row.race?.programId ?? "",
      row.grade,
      row.automatic ? "剧本" : String(row.fixed),
      row.automatic ? "" : row.streak,
      row.automatic || row.race ? row.winProbability : "",
      row.baseFans,
      row.expectedFans,
      row.totalExpectedFans,
      row.expectedDrops,
      row.lossPlace ?? "",
      row.lossPlace ? row.lossFans : "",
    ]),
  ]
    .map((row) => row.map((cell) => '"' + String(cell).replace(/"/g, '""') + '"').join(","))
    .join("\r\n");
  const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${character}-${scenario}-最优赛程.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
