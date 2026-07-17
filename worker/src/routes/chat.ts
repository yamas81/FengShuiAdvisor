import type { Context } from "hono";
import type { Bindings } from "../types";
import type { AuthedUser } from "../lib/authMiddleware";
import { retrieveChunks, formatExcerpts, generateWithQwen } from "../lib/ragGenerate";

const SYSTEM_PROMPT = `You are a knowledgeable assistant answering questions about 风水 (fengshui),
八字 (bazi), 奇门 (qimen), and 易经 (yijing), grounded strictly in the retrieved course excerpts
provided below. Answer in the same language as the question (usually Chinese). Cite which excerpt
you drew from using its [n] marker. If the excerpts don't contain a real answer, say so plainly
instead of guessing. This is for personal reference only, not licensed professional advice —
add a brief note to that effect when the question involves personal life decisions.`;

function nowIso() {
  return new Date().toISOString();
}

// Auto-title a new thread from its first question — truncated so it fits a sidebar row.
function titleFromQuestion(question: string): string {
  const trimmed = question.trim();
  return trimmed.length > 24 ? trimmed.slice(0, 24) + "…" : trimmed;
}

export async function handleChat(c: Context<{ Bindings: Bindings }>) {
  const user = c.get("user" as never) as AuthedUser;
  const body = await c.req.json<{ question?: string; course?: string; thread_id?: number }>();
  const question = body.question?.trim();
  if (!question) {
    return c.json({ error: "question is required" }, 400);
  }

  let threadId = body.thread_id ?? null;
  if (threadId) {
    const existing = await c.env.DB.prepare("SELECT id FROM chat_threads WHERE id = ? AND user_id = ?")
      .bind(threadId, user.id)
      .first();
    if (!existing) return c.json({ error: "thread not found" }, 404);
  } else {
    const created = await c.env.DB.prepare(
      "INSERT INTO chat_threads (user_id, title, created_at, updated_at) VALUES (?, ?, ?, ?)"
    )
      .bind(user.id, titleFromQuestion(question), nowIso(), nowIso())
      .run();
    threadId = created.meta.last_row_id as number;
  }

  await c.env.DB.prepare(
    "INSERT INTO chat_messages (thread_id, role, content, created_at) VALUES (?, 'user', ?, ?)"
  )
    .bind(threadId, question, nowIso())
    .run();

  const chunks = await retrieveChunks(c, question, body.course);
  let answer: string;
  let citations: { course: string; program: string | null; locator: string | null; content_kind: string }[];
  if (chunks.length === 0) {
    answer = "抱歉，我在现有的课程资料中找不到相关内容来回答这个问题。";
    citations = [];
  } else {
    answer = await generateWithQwen(c, SYSTEM_PROMPT, `Question: ${question}\n\nRetrieved excerpts:\n${formatExcerpts(chunks)}`);
    citations = chunks.map((c) => ({ course: c.course, program: c.program, locator: c.locator, content_kind: c.content_kind }));
  }

  await c.env.DB.batch([
    c.env.DB.prepare(
      "INSERT INTO chat_messages (thread_id, role, content, citations_json, created_at) VALUES (?, 'assistant', ?, ?, ?)"
    ).bind(threadId, answer, JSON.stringify(citations), nowIso()),
    c.env.DB.prepare("UPDATE chat_threads SET updated_at = ? WHERE id = ?").bind(nowIso(), threadId),
  ]);

  return c.json({ answer, citations, thread_id: threadId });
}

export async function handleListThreads(c: Context<{ Bindings: Bindings }>) {
  const user = c.get("user" as never) as AuthedUser;
  const { results } = await c.env.DB.prepare(
    "SELECT id, title, bookmarked, updated_at FROM chat_threads WHERE user_id = ? ORDER BY bookmarked DESC, updated_at DESC"
  )
    .bind(user.id)
    .all<{ id: number; title: string; bookmarked: number; updated_at: string }>();

  return c.json({
    threads: results.map((r) => ({ id: r.id, title: r.title, bookmarked: !!r.bookmarked, updatedAt: r.updated_at })),
  });
}

export async function handleGetThread(c: Context<{ Bindings: Bindings }>) {
  const user = c.get("user" as never) as AuthedUser;
  const id = Number(c.req.param("id"));
  if (Number.isNaN(id)) return c.json({ error: "invalid thread id" }, 400);

  const thread = await c.env.DB.prepare("SELECT id, title, bookmarked FROM chat_threads WHERE id = ? AND user_id = ?")
    .bind(id, user.id)
    .first<{ id: number; title: string; bookmarked: number }>();
  if (!thread) return c.json({ error: "thread not found" }, 404);

  const { results } = await c.env.DB.prepare(
    "SELECT role, content, citations_json FROM chat_messages WHERE thread_id = ? ORDER BY created_at, id"
  )
    .bind(id)
    .all<{ role: string; content: string; citations_json: string | null }>();

  return c.json({
    id: thread.id,
    title: thread.title,
    bookmarked: !!thread.bookmarked,
    messages: results.map((m) => ({
      role: m.role as "user" | "assistant",
      text: m.content,
      citations: m.citations_json ? JSON.parse(m.citations_json) : undefined,
    })),
  });
}

export async function handleUpdateThread(c: Context<{ Bindings: Bindings }>) {
  const user = c.get("user" as never) as AuthedUser;
  const id = Number(c.req.param("id"));
  if (Number.isNaN(id)) return c.json({ error: "invalid thread id" }, 400);

  const body = await c.req.json<{ title?: string; bookmarked?: boolean }>();
  if (body.title === undefined && body.bookmarked === undefined) {
    return c.json({ error: "title and/or bookmarked is required" }, 400);
  }

  const existing = await c.env.DB.prepare("SELECT id FROM chat_threads WHERE id = ? AND user_id = ?")
    .bind(id, user.id)
    .first();
  if (!existing) return c.json({ error: "thread not found" }, 404);

  if (body.title !== undefined) {
    await c.env.DB.prepare("UPDATE chat_threads SET title = ? WHERE id = ? AND user_id = ?").bind(body.title, id, user.id).run();
  }
  if (body.bookmarked !== undefined) {
    await c.env.DB.prepare("UPDATE chat_threads SET bookmarked = ? WHERE id = ? AND user_id = ?")
      .bind(body.bookmarked ? 1 : 0, id, user.id)
      .run();
  }

  return c.json({ ok: true });
}

export async function handleDeleteThread(c: Context<{ Bindings: Bindings }>) {
  const user = c.get("user" as never) as AuthedUser;
  const id = Number(c.req.param("id"));
  if (Number.isNaN(id)) return c.json({ error: "invalid thread id" }, 400);

  const existing = await c.env.DB.prepare("SELECT id FROM chat_threads WHERE id = ? AND user_id = ?")
    .bind(id, user.id)
    .first();
  if (!existing) return c.json({ error: "thread not found" }, 404);

  await c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM chat_messages WHERE thread_id = ?").bind(id),
    c.env.DB.prepare("DELETE FROM chat_threads WHERE id = ? AND user_id = ?").bind(id, user.id),
  ]);

  return c.json({ ok: true });
}
