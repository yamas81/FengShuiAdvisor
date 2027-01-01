import { handleYearReading, handleYearPerson } from "./routes/yearReading";
import { handleBaziExplain } from "./routes/baziExplain";
import { Hono } from "hono";
import type { Bindings } from "./types";
import { handleListHouses, handleCreateHouse, handleUpdateHouse, handleDeleteHouse, handleUploadPlan, handleGetPlan, handleHouseChart, handleCreateLevel, handleUpdateLevel, handleDeleteLevel, handleUploadLevelPlan, handleGetLevelPlan, handleMonthlyLayout, handleExteriorCatalog, handleHouseChat, handleHouseReportAi } from "./routes/houses";
import { handleChat, handleChatHome, handleListThreads, handleGetThread, handleUpdateThread, handleDeleteThread } from "./routes/chat";
import { handleSetup, handleInvite, handleRegister, handleLogin, handleMe } from "./routes/auth";
import { handleListUsers, handleUpdateUser, handleDeleteUser, handleCreateUser, handleResetPassword } from "./routes/admin";
import {
  handlePersonalDirections,
  handleLuckCycles,
  handleLiuyaoCasting,
  handleAnnualFlyingStars,
  handleWealthAnalysis,
  handleBaziComprehensive,
  handleDayPillarEnglish,
  handleBaziProseEnglish,
  handleCompatibility,
  handleFengshuiTools,
  handleQimenTools,
  handleQimenChat,
  handleDailyCalendar,
  handleDateSelection,
  handleYearOverview,
} from "./routes/tools";
import { handleYearlyFortune } from "./routes/yearlyFortune";
import { handleBaziReport, handleBaziReportAi } from "./routes/baziReport";
import {
  handleListMembers,
  handleCreateMember,
  handleUpdateMember,
  handleReorderMembers,
  handleDeleteMember,
  handleSetSelfMember,
} from "./routes/members";
import { requireFeature } from "./lib/features";
import { requireAuth } from "./lib/authMiddleware";

const app = new Hono<{ Bindings: Bindings }>();

app.get("/api/health", (c) => c.json({ status: "ok", service: "fengshui-advisor-worker" }));

// Auth: invite-only, app-level (decided 2026-07-10) — not Cloudflare Access.
// /setup is a one-time bootstrap (self-disables once the first user exists).
app.post("/api/auth/setup", handleSetup);
app.post("/api/auth/register", handleRegister);
app.post("/api/auth/login", handleLogin);
app.post("/api/auth/invite", requireAuth, handleInvite);
app.get("/api/auth/me", requireAuth, handleMe);

// Member management (admin-only) — list/edit/suspend/expire/delete other accounts.
app.get("/api/admin/users", requireAuth, handleListUsers);
app.post("/api/admin/users", requireAuth, handleCreateUser);
app.post("/api/admin/users/:id/password", requireAuth, handleResetPassword);
app.patch("/api/admin/users/:id", requireAuth, handleUpdateUser);
app.delete("/api/admin/users/:id", requireAuth, handleDeleteUser);

// Chat is gated — no public unauthenticated access to the copyrighted course
// content, per the owner's explicit requirement (2026-07-10).
app.post("/api/chat", requireAuth, requireFeature("chat"), handleChat);
app.get("/api/chat/home", requireAuth, requireFeature("chat"), handleChatHome);
app.get("/api/chat/threads", requireAuth, requireFeature("chat"), handleListThreads);
app.get("/api/chat/threads/:id", requireAuth, requireFeature("chat"), handleGetThread);
app.patch("/api/chat/threads/:id", requireAuth, requireFeature("chat"), handleUpdateThread);
app.delete("/api/chat/threads/:id", requireAuth, requireFeature("chat"), handleDeleteThread);

// Calculator tools (see PROJECT_BRIEF.md §11) — same auth gate as chat.
app.post("/api/tools/personal-directions", requireAuth, requireFeature("personal-directions"), handlePersonalDirections);
app.post("/api/tools/luck-cycles", requireAuth, requireFeature("bazi-comprehensive"), handleLuckCycles);
app.post("/api/tools/liuyao-casting", requireAuth, requireFeature("hexagram"), handleLiuyaoCasting);
app.post("/api/tools/annual-flying-stars", requireAuth, requireFeature("personal-directions", "fengshui", "year-overview"), handleAnnualFlyingStars);
app.post("/api/tools/yearly-fortune", requireAuth, requireFeature("bazi-comprehensive"), handleYearlyFortune);
app.post("/api/tools/wealth-analysis", requireAuth, requireFeature("bazi-comprehensive"), handleWealthAnalysis);
app.post("/api/tools/bazi-comprehensive", requireAuth, requireFeature("bazi-comprehensive"), handleBaziComprehensive);
app.post("/api/tools/bazi-prose-en", requireAuth, requireFeature("bazi-comprehensive"), handleBaziProseEnglish);
app.post("/api/tools/day-pillar-en", requireAuth, requireFeature("bazi-comprehensive"), handleDayPillarEnglish);
app.post("/api/tools/bazi-explain", requireAuth, requireFeature("bazi-comprehensive"), handleBaziExplain);
// 八字报告 (owner 2026-12-29): printable report opened from 八字全解.
app.post("/api/tools/bazi-report", requireAuth, requireFeature("bazi-comprehensive"), handleBaziReport);
app.post("/api/tools/bazi-report-ai", requireAuth, requireFeature("bazi-comprehensive"), handleBaziReportAi);
app.post("/api/tools/compatibility", requireAuth, requireFeature("compatibility"), handleCompatibility);
app.post("/api/tools/fengshui", requireAuth, requireFeature("fengshui"), handleFengshuiTools);
// 风水第1期 「我的房子」 (owner 2027-01-01): houses in D1, floor plans in R2, 玄空飛星 宅盤 reading.
app.post("/api/tools/house-chat", requireAuth, requireFeature("fengshui"), handleHouseChat);
app.post("/api/tools/house-report-ai", requireAuth, requireFeature("fengshui"), handleHouseReportAi);
app.post("/api/tools/monthly-layout", requireAuth, requireFeature("fengshui"), handleMonthlyLayout);
app.get("/api/tools/exterior-catalog", requireAuth, requireFeature("fengshui"), handleExteriorCatalog);
app.get("/api/houses", requireAuth, requireFeature("fengshui"), handleListHouses);
app.post("/api/houses", requireAuth, requireFeature("fengshui"), handleCreateHouse);
app.patch("/api/houses/:id", requireAuth, requireFeature("fengshui"), handleUpdateHouse);
app.delete("/api/houses/:id", requireAuth, requireFeature("fengshui"), handleDeleteHouse);
app.put("/api/houses/:id/plan", requireAuth, requireFeature("fengshui"), handleUploadPlan);
app.get("/api/houses/:id/plan", requireAuth, requireFeature("fengshui"), handleGetPlan);
app.post("/api/houses/:id/levels", requireAuth, requireFeature("fengshui"), handleCreateLevel);
app.patch("/api/houses/:id/levels/:lid", requireAuth, requireFeature("fengshui"), handleUpdateLevel);
app.delete("/api/houses/:id/levels/:lid", requireAuth, requireFeature("fengshui"), handleDeleteLevel);
app.put("/api/houses/:id/levels/:lid/plan", requireAuth, requireFeature("fengshui"), handleUploadLevelPlan);
app.get("/api/houses/:id/levels/:lid/plan", requireAuth, requireFeature("fengshui"), handleGetLevelPlan);
app.post("/api/tools/house-chart", requireAuth, requireFeature("fengshui"), handleHouseChart);
app.post("/api/tools/qimen", requireAuth, requireFeature("qimen"), handleQimenTools);
app.post("/api/tools/qimen-chat", requireAuth, requireFeature("qimen"), handleQimenChat);
app.post("/api/tools/daily-calendar", requireAuth, requireFeature("daily-calendar", "date-selection"), handleDailyCalendar);
app.post("/api/tools/date-selection", requireAuth, requireFeature("date-selection"), handleDateSelection);
app.post("/api/tools/year-overview", requireAuth, requireFeature("year-overview"), handleYearOverview);
app.post("/api/tools/year-reading", requireAuth, requireFeature("year-overview"), handleYearReading);
app.post("/api/tools/year-person", requireAuth, requireFeature("year-overview"), handleYearPerson);

// Saved family-member birth profiles, scoped per-user.
app.get("/api/members", requireAuth, handleListMembers);
app.post("/api/members", requireAuth, handleCreateMember);
app.put("/api/members/reorder", requireAuth, handleReorderMembers);
app.put("/api/members/:id/self", requireAuth, handleSetSelfMember);
app.patch("/api/members/:id", requireAuth, handleUpdateMember);
app.delete("/api/members/:id", requireAuth, handleDeleteMember);

export default app;
