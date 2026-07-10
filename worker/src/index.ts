import { Hono } from "hono";

type Bindings = {
  // DB: D1Database;
  // VECTORIZE: VectorizeIndex;
};

const app = new Hono<{ Bindings: Bindings }>();

app.get("/api/health", (c) => c.json({ status: "ok", service: "fengshui-advisor-worker" }));

// Placeholder — real retrieval (hybrid D1 keyword + Vectorize similarity search,
// then Claude API for the grounded answer) lands once D1/Vectorize are provisioned
// and chunks/embeddings are pushed (see pipeline/push_to_cloudflare.py).
app.post("/api/chat", async (c) => {
  return c.json({ error: "not implemented yet — retrieval backend not provisioned" }, 501);
});

export default app;
