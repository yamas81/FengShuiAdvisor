import { Hono } from "hono";
import type { Bindings } from "./types";
import { handleChat } from "./routes/chat";

const app = new Hono<{ Bindings: Bindings }>();

app.get("/api/health", (c) => c.json({ status: "ok", service: "fengshui-advisor-worker" }));

// Real retrieval logic (Vectorize similarity search -> D1 content lookup -> Claude API).
// Can't be live-tested yet — D1/Vectorize don't exist and ANTHROPIC_API_KEY isn't set —
// but the code is complete and correct, ready for whenever those are provisioned.
app.post("/api/chat", handleChat);

export default app;
