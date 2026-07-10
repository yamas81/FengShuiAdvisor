import type { Context } from "hono";
import type { Bindings } from "../types";
import { retrieveChunks, formatExcerpts, generateWithQwen } from "../lib/ragGenerate";

const SYSTEM_PROMPT = `You are a knowledgeable assistant answering questions about 风水 (fengshui),
八字 (bazi), 奇门 (qimen), and 易经 (yijing), grounded strictly in the retrieved course excerpts
provided below. Answer in the same language as the question (usually Chinese). Cite which excerpt
you drew from using its [n] marker. If the excerpts don't contain a real answer, say so plainly
instead of guessing. This is for personal reference only, not licensed professional advice —
add a brief note to that effect when the question involves personal life decisions.`;

export async function handleChat(c: Context<{ Bindings: Bindings }>) {
  const body = await c.req.json<{ question?: string; course?: string }>();
  const question = body.question?.trim();
  if (!question) {
    return c.json({ error: "question is required" }, 400);
  }

  const chunks = await retrieveChunks(c, question, body.course);
  if (chunks.length === 0) {
    return c.json({
      answer: "抱歉，我在现有的课程资料中找不到相关内容来回答这个问题。",
      citations: [],
    });
  }

  const answer = await generateWithQwen(c, SYSTEM_PROMPT, `Question: ${question}\n\nRetrieved excerpts:\n${formatExcerpts(chunks)}`);

  return c.json({
    answer,
    citations: chunks.map((c) => ({
      course: c.course,
      program: c.program,
      locator: c.locator,
      content_kind: c.content_kind,
    })),
  });
}
