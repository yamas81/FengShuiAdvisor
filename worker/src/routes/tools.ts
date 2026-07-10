import type { Context } from "hono";
import type { Bindings } from "../types";
import { calculatePersonalDirections, GUA_STAR_NAME, GUA_TRIGRAM_DISPLAY } from "../lib/personalDirections";
import { calculateBaziChart } from "../lib/baziChart";
import { TWENTY_FOUR_MOUNTAINS, DIRECTION_META, NINE_STARS } from "../lib/eightMansionsReference";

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
