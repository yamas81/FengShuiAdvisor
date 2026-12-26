import { handleYearReading, handleYearPerson } from "./routes/yearReading";
import { handleBaziExplain } from "./routes/baziExplain";
import { Hono } from "hono";
import type { Bindings } from "./types";
import { handleChat, handleChatHome, handleListThreads, handleGetThread, handleUpdateThread, handleDeleteThread } from "./routes/chat";
import { handleSetup, handleInvite, handleRegister, handleLogin } from "./routes/auth";
import { handleListUsers, handleUpdateUser, handleDeleteUser } from "./routes/admin";
import {
  handlePersonalDirections,
  handleLuckCycles,
  handleLiuyaoCasting,
  handleAnnualFlyingStars,
  handleWealthAnalysis,
  handleBaziComprehensive,
  handleCompatibility,
  handleFengshuiTools,
  handleQimenTools,
  handleDailyCalendar,
  handleDateSelection,
  handleYearOverview,
} from "./routes/tools";
import { handleYearlyFortune } from "./routes/yearlyFortune";
import {
  handleListMembers,
  handleCreateMember,
  handleUpdateMember,
  handleReorderMembers,
  handleDeleteMember,
  handleSetSelfMember,
} from "./routes/members";
import { requireAuth } from "./lib/authMiddleware";

const app = new Hono<{ Bindings: Bindings }>();

app.get("/api/health", (c) => c.json({ status: "ok", service: "fengshui-advisor-worker" }));

// Auth: invite-only, app-level (decided 2026-07-10) — not Cloudflare Access.
// /setup is a one-time bootstrap (self-disables once the first user exists).
app.post("/api/auth/setup", handleSetup);
app.post("/api/auth/register", handleRegister);
app.post("/api/auth/login", handleLogin);
app.post("/api/auth/invite", requireAuth, handleInvite);

// Member management (admin-only) — list/edit/suspend/expire/delete other accounts.
app.get("/api/admin/users", requireAuth, handleListUsers);
app.patch("/api/admin/users/:id", requireAuth, handleUpdateUser);
app.delete("/api/admin/users/:id", requireAuth, handleDeleteUser);

// Chat is gated — no public unauthenticated access to the copyrighted course
// content, per the owner's explicit requirement (2026-07-10).
app.post("/api/chat", requireAuth, handleChat);
app.get("/api/chat/home", requireAuth, handleChatHome);
app.get("/api/chat/threads", requireAuth, handleListThreads);
app.get("/api/chat/threads/:id", requireAuth, handleGetThread);
app.patch("/api/chat/threads/:id", requireAuth, handleUpdateThread);
app.delete("/api/chat/threads/:id", requireAuth, handleDeleteThread);

// Calculator tools (see PROJECT_BRIEF.md §11) — same auth gate as chat.
app.post("/api/tools/personal-directions", requireAuth, handlePersonalDirections);
app.post("/api/tools/luck-cycles", requireAuth, handleLuckCycles);
app.post("/api/tools/liuyao-casting", requireAuth, handleLiuyaoCasting);
app.post("/api/tools/annual-flying-stars", requireAuth, handleAnnualFlyingStars);
app.post("/api/tools/yearly-fortune", requireAuth, handleYearlyFortune);
app.post("/api/tools/wealth-analysis", requireAuth, handleWealthAnalysis);
app.post("/api/tools/bazi-comprehensive", requireAuth, handleBaziComprehensive);
app.post("/api/tools/bazi-explain", requireAuth, handleBaziExplain);
app.post("/api/tools/compatibility", requireAuth, handleCompatibility);
app.post("/api/tools/fengshui", requireAuth, handleFengshuiTools);
app.post("/api/tools/qimen", requireAuth, handleQimenTools);
app.post("/api/tools/daily-calendar", requireAuth, handleDailyCalendar);
app.post("/api/tools/date-selection", requireAuth, handleDateSelection);
app.post("/api/tools/year-overview", requireAuth, handleYearOverview);
app.post("/api/tools/year-reading", requireAuth, handleYearReading);
app.post("/api/tools/year-person", requireAuth, handleYearPerson);

// Saved family-member birth profiles, scoped per-user.
app.get("/api/members", requireAuth, handleListMembers);
app.post("/api/members", requireAuth, handleCreateMember);
app.put("/api/members/reorder", requireAuth, handleReorderMembers);
app.put("/api/members/:id/self", requireAuth, handleSetSelfMember);
app.patch("/api/members/:id", requireAuth, handleUpdateMember);
app.delete("/api/members/:id", requireAuth, handleDeleteMember);

export default app;
