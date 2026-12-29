import type { Context } from "hono";
import type { Bindings } from "../types";

const EMBEDDING_MODEL = "@cf/baai/bge-m3"; // same model as pipeline/embedder.py's FlagEmbedding —
// vectors from both are comparable, since it's the same underlying weights.

// Chosen over Llama-family Workers AI models for its stronger Chinese-language
// ability — a better fit for 风水/八字 terminology. Free (Workers AI included
// quota), decided 2026-07-10 over paying for the Claude API.
// 2026-12-02: the original @cf/qwen/qwen3-30b-a3b-fp8 was deprecated by Cloudflare on
// 2026-11-20, which broke chat and the 八字全解 tab (yearly-fortune 500). Swapped to its
// Qwen successor. It's a reasoning model (default effort xhigh) — pinned to "low" so the
// reasoning tokens don't eat max_tokens and leave the answer empty.
export const CHAT_MODEL = "@cf/qwen/qwen3.8-27b";
const CHAT_REASONING_EFFORT = "low";

const TOP_K = 6;

export interface RetrievedChunk {
  id: string;
  content: string;
  course: string;
  program: string | null;
  locator: string | null;
  content_kind: string;
  score: number;
}

async function embedQuery(ai: Ai, text: string): Promise<number[]> {
  const result = (await ai.run(EMBEDDING_MODEL, { text: [text] })) as { data: number[][] };
  return result.data[0];
}

export async function retrieveChunks(
  c: Context<{ Bindings: Bindings }>,
  query: string,
  course?: string
): Promise<RetrievedChunk[]> {
  const vector = await embedQuery(c.env.AI, query);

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

export function formatExcerpts(chunks: RetrievedChunk[]): string {
  return chunks
    .map((c, i) => `[${i + 1}] (${c.course}${c.program ? " / " + c.program : ""}, ${c.locator ?? "n/a"})\n${c.content}`)
    .join("\n\n");
}

export async function generateWithQwen(
  c: Context<{ Bindings: Bindings }>,
  systemPrompt: string,
  userPrompt: string,
  maxTokens = 1024
): Promise<string> {
  // The model's reasoning counts against max_tokens. With a long prompt (问答 with a person's fact sheet) a tight
  // budget left the answer empty or cut after a heading (owner report 2026-12-29). So: an empty answer is retried
  // once with double the budget, and an answer cut at the limit says so instead of stopping silently.
  let budget = maxTokens;
  for (let attempt = 0; attempt < 2; attempt++) {
    const aiRes = (await c.env.AI.run(CHAT_MODEL, {
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      max_tokens: budget,
      reasoning_effort: CHAT_REASONING_EFFORT,
    } as any)) as { choices?: { message?: { content?: string | null }; finish_reason?: string }[] };
    const choice = aiRes.choices?.[0];
    const text = (choice?.message?.content ?? "").replace(/<think>[\s\S]*?<\/think>/g, "").trim();
    if (text) return choice?.finish_reason === "length" ? `${text}\n\n（回答太长，到这里被截断了。）` : text;
    console.error("generateWithQwen: empty answer", choice?.finish_reason, budget);
    budget *= 2;
  }
  return "";
}
