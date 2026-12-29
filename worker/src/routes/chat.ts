import type { Context } from "hono";
import type { Bindings } from "../types";
import type { AuthedUser } from "../lib/authMiddleware";
import { retrieveChunks, formatExcerpts, generateWithQwen } from "../lib/ragGenerate";
import { personContext } from "../lib/personContext";
import { memberBirthOrder } from "../lib/baziChart";
import { ENGLISH_ANSWER, L, langOf } from "../lib/lang";

const SYSTEM_PROMPT = `You are a knowledgeable assistant answering questions about 风水 (fengshui),
八字 (bazi), 奇门 (qimen), and 易经 (yijing), grounded strictly in the retrieved course excerpts
provided below. Answer in the same language as the question (usually Chinese). Cite which excerpt
you drew from using its [n] marker. If the excerpts don't contain a real answer, say so plainly
instead of guessing. This is for personal reference only, not licensed professional advice —
add a brief note to that effect when the question involves personal life decisions.`;

// 问答 for a person (owner 2026-12-23): when the question is asked for a family member, the worker adds that
// person's COMPUTED facts (lib/personContext.ts). The model explains, it never calculates (same rule as 白話詳解).
const PERSON_RULES = `

The user also gives a fact sheet of ONE person's already-computed chart results. After the general answer, add a
section that starts on its own line with exactly 「【对你来说】」 and says, in plain friendly words (2-5 sentences),
what the answer means for this person, using ONLY facts from the sheet that are relevant to the question. Never
compute anything new (no new 干支, directions, stars or dates), never contradict or re-judge the facts, and don't
mention software, courses, teachers or page numbers in that section. If no fact is relevant, say so in one sentence.`;

interface MemberRow { id: number; name: string; birth_datetime: string; is_male: number; is_twin_second: number; birth_order: number | null }
async function loadMember(c: Context<{ Bindings: Bindings }>, userId: number, memberId: number) {
  return c.env.DB.prepare("SELECT id, name, birth_datetime, is_male, is_twin_second, birth_order FROM family_members WHERE id = ? AND user_id = ?")
    .bind(memberId, userId)
    .first<MemberRow>();
}
const toPerson = (m: MemberRow) => ({ name: m.name, birthDatetime: m.birth_datetime, isMale: !!m.is_male, birthOrder: memberBirthOrder(m) });
// The portal sends the member's local date, so 「今天」 follows the user's clock, not the worker's UTC.
function parseYmd(s: string | undefined) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? "");
  if (m) return { y: +m[1], m: +m[2], d: +m[3] };
  const t = new Date(Date.now() + 8 * 3600 * 1000);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

// 问答 home: the 「今天给你」 card and suggested questions for one member.
export async function handleChatHome(c: Context<{ Bindings: Bindings }>) {
  const user = c.get("user" as never) as AuthedUser;
  const memberId = Number(c.req.query("member_id"));
  if (!Number.isInteger(memberId)) return c.json({ error: "member_id is required" }, 400);
  const m = await loadMember(c, user.id, memberId);
  if (!m) return c.json({ error: "member not found" }, 404);
  const ctx = personContext(toPerson(m), parseYmd(c.req.query("date")), langOf(c));
  return c.json({ today: ctx.todayCard, suggestions: ctx.suggestions });
}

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
  const body = await c.req.json<{ question?: string; course?: string; thread_id?: number; member_id?: number | null; date?: string }>();
  const question = body.question?.trim();
  if (!question) {
    return c.json({ error: "question is required" }, 400);
  }

  let member: MemberRow | null = null;
  if (body.member_id != null) {
    member = await loadMember(c, user.id, Number(body.member_id));
    if (!member) return c.json({ error: "member not found" }, 404);
  }

  let threadId = body.thread_id ?? null;
  if (threadId) {
    const existing = await c.env.DB.prepare("SELECT id FROM chat_threads WHERE id = ? AND user_id = ?")
      .bind(threadId, user.id)
      .first();
    if (!existing) return c.json({ error: "thread not found" }, 404);
  } else {
    const created = await c.env.DB.prepare(
      "INSERT INTO chat_threads (user_id, title, member_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)"
    )
      .bind(user.id, titleFromQuestion(question), member?.id ?? null, nowIso(), nowIso())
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
    answer = L(langOf(c), "抱歉，我在现有的课程资料中找不到相关内容来回答这个问题。", "Sorry, I couldn't find anything in the course material that answers this question.");
    citations = [];
  } else {
    const facts = member ? personContext(toPerson(member), parseYmd(body.date)).facts : null;
    answer = await generateWithQwen(
      c,
      (facts ? SYSTEM_PROMPT + PERSON_RULES : SYSTEM_PROMPT) + (langOf(c) === "en" ? ENGLISH_ANSWER : ""),
      `Question: ${question}\n\nRetrieved excerpts:\n${formatExcerpts(chunks)}${facts ? `\n\nPerson fact sheet (computed, final):\n${facts.join("\n")}` : ""}`,
      4000 // reasoning + a general answer + 【对你来说】; 1024 left answers empty or cut (owner 2026-12-29)
    );
    citations = chunks.map((c) => ({ course: c.course, program: c.program, locator: c.locator, content_kind: c.content_kind }));
  }

  await c.env.DB.batch([
    c.env.DB.prepare(
      "INSERT INTO chat_messages (thread_id, role, content, citations_json, created_at) VALUES (?, 'assistant', ?, ?, ?)"
    ).bind(threadId, answer, JSON.stringify(citations), nowIso()),
    c.env.DB.prepare("UPDATE chat_threads SET updated_at = ?, member_id = ? WHERE id = ?").bind(nowIso(), member?.id ?? null, threadId),
  ]);

  return c.json({ answer, citations, thread_id: threadId });
}

export async function handleListThreads(c: Context<{ Bindings: Bindings }>) {
  const user = c.get("user" as never) as AuthedUser;
  const { results } = await c.env.DB.prepare(
    "SELECT id, title, bookmarked, updated_at, member_id FROM chat_threads WHERE user_id = ? ORDER BY bookmarked DESC, updated_at DESC"
  )
    .bind(user.id)
    .all<{ id: number; title: string; bookmarked: number; updated_at: string; member_id: number | null }>();

  return c.json({
    threads: results.map((r) => ({ id: r.id, title: r.title, bookmarked: !!r.bookmarked, updatedAt: r.updated_at, memberId: r.member_id })),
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
