import type { Context } from "hono";
import type { Bindings } from "../types";
import { calculatePersonalDirections, GUA_STAR_NAME, GUA_TRIGRAM_DISPLAY } from "../lib/personalDirections";
import { calculateBaziChart } from "../lib/baziChart";
import { TWENTY_FOUR_MOUNTAINS, DIRECTION_META, NINE_STARS } from "../lib/eightMansionsReference";
import { calculateLuckCycles, checkYearBranch, yearBranchFor } from "../lib/luckCycles";

export async function handlePersonalDirections(c: Context<{ Bindings: Bindings }>) {
  const body = await c.req.json<{ birth_datetime?: string; is_male?: boolean }>();
  if (!body.birth_datetime || typeof body.is_male !== "boolean") {
    return c.json({ error: "birth_datetime (ISO string) and is_male (boolean) are required" }, 400);
  }

  const birthDt = new Date(body.birth_datetime);
  if (Number.isNaN(birthDt.getTime())) {
    return c.json({ error: "birth_datetime is not a valid date" }, 400);
  }

  const personalDirections = calculatePersonalDirections(birthDt, body.is_male);
  const baziChart = calculateBaziChart(birthDt);

  return c.json({
    baziChart,
    personalDirections: {
      ...personalDirections,
      guaStarName: GUA_STAR_NAME[personalDirections.gua],
      guaTrigram: GUA_TRIGRAM_DISPLAY[personalDirections.gua],
    },
    twentyFourMountains: TWENTY_FOUR_MOUNTAINS,
    directionMeta: DIRECTION_META,
    nineStars: NINE_STARS,
  });
}

export async function handleLuckCycles(c: Context<{ Bindings: Bindings }>) {
  const body = await c.req.json<{ birth_datetime?: string; is_male?: boolean; check_years?: number[] }>();
  if (!body.birth_datetime || typeof body.is_male !== "boolean") {
    return c.json({ error: "birth_datetime (ISO string) and is_male (boolean) are required" }, 400);
  }

  const birthDt = new Date(body.birth_datetime);
  if (Number.isNaN(birthDt.getTime())) {
    return c.json({ error: "birth_datetime is not a valid date" }, 400);
  }

  const luckCycles = calculateLuckCycles(birthDt, body.is_male);
  const personYearBranch = yearBranchFor(birthDt.getFullYear());

  const currentYear = new Date().getFullYear();
  const years = body.check_years?.length
    ? body.check_years
    : Array.from({ length: 8 }, (_, i) => currentYear + i);

  const taiSuiByYear = years.map((year) => ({
    year,
    yearBranch: yearBranchFor(year),
    labels: checkYearBranch(personYearBranch, yearBranchFor(year)),
  }));

  return c.json({ luckCycles, personYearBranch, taiSuiByYear });
}
