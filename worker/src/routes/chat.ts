import type { Context } from "hono";
import type { Bindings } from "../types";

const EMBEDDING_MODEL = "@cf/baai/bge-m3"; // same model as pipeline/embedder.py's FlagEmbedding —
// vectors from both are comparable, since it's the same underlying weights.

const TOP_K = 6;

const SYSTEM_PROMPT = `You are a knowledgeable assistant answering questions about 风水 (fengshui),
八字 (bazi), 奇门 (qimen), and 易经 (yijing), grounded strictly in the retrieved course excerpts
provided below. Answer in the same language as the question (usually Chinese). Cite which excerpt
you drew from using its [n] marker. If the excerpts don't contain a real answer, say so plainly
instead of guessing. This is for personal reference only, not licensed professional advice —
add a brief note to that effect when the question involves personal life decisions.`;

interface RetrievedChunk {
  id: string;
  content: string;
  course: string;
  program: string | null;
  locator: string | null;
  content_kind: string;
  score: number;
}

async function embedQuery(ai: Ai, question: string): Promise<number[]> {
  const result = (await ai.run(EMBEDDING_MODEL, { text: [question] })) as { data: number[][] };
  return result.data[0];
}

async function retrieve(c: Context<{ Bindings: Bindings }>, question: string, course?: string): Promise<RetrievedChunk[]> {
  const vector = await embedQuery(c.env.AI, question);

  const matches = await c.env.VECTORIZE.query(vector, {
    topK: TOP_K,
    filter: course ? { course } : undefined,
  });

  if (matches.matches.length === 0) return [];

  const ids = matches.matches.map((m) => m.id);
  const placeholders = ids.map(() => "?").join(",");
  const { results } = await c.env.DB.prepare(
    `SELECT id, content, course, program, locator, content_kind FROM chunks WHERE id IN (${placeholders})`
  )
    .bind(...ids)
    .all<Omit<RetrievedChunk, "score">>();

  const scoreById = new Map(matches.matches.map((m) => [m.id, m.score]));
  return results
    .map((r) => ({ ...r, score: scoreById.get(r.id) ?? 0 }))
    .sort((a, b) => b.score - a.score);
}

function buildPrompt(question: string, chunks: RetrievedChunk[]): string {
  const excerpts = chunks
    .map((c, i) => `[${i + 1}] (${c.course}${c.program ? " / " + c.program : ""}, ${c.locator ?? "n/a"})\n${c.content}`)
    .join("\n\n");
  return `Question: ${question}\n\nRetrieved excerpts:\n${excerpts}`;
}

export async function handleChat(c: Context<{ Bindings: Bindings }>) {
  const body = await c.req.json<{ question?: string; course?: string }>();
  const question = body.question?.trim();
  if (!question) {
    return c.json({ error: "question is required" }, 400);
  }

  const chunks = await retrieve(c, question, body.course);
  if (chunks.length === 0) {
    return c.json({
      answer: "抱歉，我在现有的课程资料中找不到相关内容来回答这个问题。",
      citations: [],
    });
  }

  if (!c.env.ANTHROPIC_API_KEY) {
    // Retrieval works even without the secret configured — return the raw excerpts
    // so the pipeline can still be tested end-to-end before the key is set.
    return c.json({
      answer: null,
      note: "ANTHROPIC_API_KEY not configured — returning raw retrieved excerpts instead of a generated answer.",
      citations: chunks,
    });
  }

  const claudeRes = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": c.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-sonnet-5",
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: buildPrompt(question, chunks) }],
    }),
  });

  if (!claudeRes.ok) {
    return c.json({ error: `Claude API error: ${claudeRes.status}` }, 502);
  }

  const claudeJson = await claudeRes.json<{ content: { type: string; text: string }[] }>();
  const answer = claudeJson.content.find((b) => b.type === "text")?.text ?? "";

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
