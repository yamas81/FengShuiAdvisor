import type { Context } from "hono";
import type { Bindings } from "../types";
import { calculatePersonalDirections, GUA_STAR_NAME, GUA_TRIGRAM_DISPLAY } from "../lib/personalDirections";
import { calculateBaziChart } from "../lib/baziChart";
import { TWENTY_FOUR_MOUNTAINS, DIRECTION_META, NINE_STARS } from "../lib/eightMansionsReference";
import { calculateLuckCycles, checkYearBranch, yearBranchFor } from "../lib/luckCycles";
import { castFromNumbers, castFromPhoneNumber, castManual, castFromDatetime, type CastResult } from "../lib/liuyaoCasting";
import { calculateAnnualFlyingStars } from "../lib/annualFlyingStars";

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
    annualFlyingStars: calculateAnnualFlyingStars(new Date().getFullYear()),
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

interface LiuyaoRequestBody {
  method?: "now" | "numbers" | "phone" | "manual";
  n1?: number;
  n2?: number;
  n3?: number;
  phone?: string;
  upper?: string;
  lower?: string;
  moving_line?: number;
}

export async function handleLiuyaoCasting(c: Context<{ Bindings: Bindings }>) {
  const body = await c.req.json<LiuyaoRequestBody>();
  let cast: CastResult;

  try {
    switch (body.method) {
      case "now":
        cast = castFromDatetime(new Date());
        break;
      case "numbers":
        if (typeof body.n1 !== "number" || typeof body.n2 !== "number") {
          return c.json({ error: "n1 and n2 are required for method=numbers" }, 400);
        }
        cast = castFromNumbers(body.n1, body.n2, body.n3);
        break;
      case "phone":
        if (!body.phone) return c.json({ error: "phone is required for method=phone" }, 400);
        cast = castFromPhoneNumber(body.phone);
        break;
      case "manual":
        if (!body.upper || !body.lower || typeof body.moving_line !== "number") {
          return c.json({ error: "upper, lower, and moving_line are required for method=manual" }, 400);
        }
        cast = castManual(body.upper, body.lower, body.moving_line);
        break;
      default:
        return c.json({ error: "method must be one of: now, numbers, phone, manual" }, 400);
    }
  } catch (e) {
    return c.json({ error: e instanceof Error ? e.message : "casting failed" }, 400);
  }

  return c.json({ cast });
}

export async function handleAnnualFlyingStars(c: Context<{ Bindings: Bindings }>) {
  const body = await c.req.json<{ year?: number }>();
  const year = body.year ?? new Date().getFullYear();
  return c.json(calculateAnnualFlyingStars(year));
}
