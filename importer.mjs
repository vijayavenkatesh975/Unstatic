import express from "express";
import { rateLimit } from "express-rate-limit";
import { createClient } from "@supabase/supabase-js";
import { normalize, capture } from "./capture.mjs";
const app = express();
app.set("trust proxy", 1);
app.get("/health", (_, res) => res.send("ok"));
app.use((req, res, next) => {
  res.set({
    "Access-Control-Allow-Origin": "https://unstatic.onrender.com",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Cache-Control": "no-store",
  });
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});
app.post(
  "/import",
  rateLimit({ windowMs: 60000, limit: 8 }),
  express.json({ limit: "8kb" }),
  async (req, res) => {
    const token = req.headers.authorization;
    if (!token?.startsWith("Bearer ")) return res.sendStatus(401);
    const client = createClient(
      process.env.SUPABASE_URL,
      process.env.PUBLISHABLE_KEY,
      {
        global: { headers: { Authorization: token } },
        auth: { persistSession: false },
      },
    );
    const { data, error } = await client.rpc("is_portfolio_owner");
    if (error || data !== true) return res.sendStatus(403);
    try {
      const url = normalize(req.body.url);
      try {
        res.json({
          ...(await capture(url)),
          url,
          status: "Online",
          checked: new Date().toISOString(),
        });
      } catch {
        res.json({ url, failed: true });
      }
    } catch {
      res.sendStatus(400);
    }
  },
);
app.listen(process.env.PORT || 4174, "0.0.0.0");
