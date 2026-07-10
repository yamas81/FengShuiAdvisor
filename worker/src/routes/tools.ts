import type { Context } from "hono";
import type { Bindings } from "../types";
import { calculatePersonalDirections } from "../lib/personalDirections";

export async function handlePersonalDirections(c: Context<{ Bindings: Bindings }>) {
  const body = await c.req.json<{ birth_datetime?: string; is_male?: boolean }>();
  if (!body.birth_datetime || typeof body.is_male !== "boolean") {
    return c.json({ error: "birth_datetime (ISO string) and is_male (boolean) are required" }, 400);
  }

  const birthDt = new Date(body.birth_datetime);
  if (Number.isNaN(birthDt.getTime())) {
    return c.json({ error: "birth_datetime is not a valid date" }, 400);
  }

  const result = calculatePersonalDirections(birthDt, body.is_male);
  return c.json(result);
}
