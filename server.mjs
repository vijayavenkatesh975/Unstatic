import yazl from "yazl";
import { Readable } from "node:stream";
import { initial } from "./initial.mjs";
import express from "express";
import { rateLimit } from "express-rate-limit";
import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { capture, normalize, health } from "./capture.mjs";
if (!process.env.TEST_STORE && fs.existsSync(".env")) process.loadEnvFile();
const {
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  ADMIN_USER_ID,
  LOCAL_PASSWORD,
  RENDER,
  PORT,
  CONTACT_EMAIL,
} = process.env;
const db = SUPABASE_URL
  ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    })
  : null;
if (
  RENDER &&
  (!db || !ADMIN_USER_ID || !CONTACT_EMAIL || process.env.TEST_STORE)
)
  throw Error("Configure Supabase before deployment");
const bucket = db?.storage.from("captures");
const unwrap = ({ data, error }) => {
  if (error) throw error;
  return data;
};
const dir = process.env.TEST_STORE || ".data";
fs.mkdirSync(dir, { recursive: true });
const app = express();
if (RENDER) app.set("trust proxy", 1);
const limit = (n) => rateLimit({ windowMs: 60000, limit: n });
app.use("/api", limit(180), (req, res, next) => {
  res.set({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
  next();
});
const now = () => new Date().toISOString();
let state = db
  ? unwrap(
      await db
        .from("admin_settings")
        .select("data")
        .eq("id", "portfolio")
        .maybeSingle(),
    )?.data
  : fs.existsSync(dir + "/store")
    ? JSON.parse(fs.readFileSync(dir + "/store"))
    : null;
async function save(next) {
  if (db) unwrap(await db.rpc("save_portfolio", { state: next }));
  else {
    fs.writeFileSync(dir + "/temp", JSON.stringify(next));
    fs.renameSync(dir + "/temp", dir + "/store");
  }
  state = next;
}
if (!state) await save(initial);
let queue = Promise.resolve();
function update(fn) {
  const job = queue.then(async () => {
    const next = structuredClone(state);
    await fn(next);
    await save(next);
  });
  queue = job.catch(() => {});
  return job;
}
const sessions = new Map();
app.post("/api/login", limit(6), express.json(), async (req, res) => {
  const { email, password } = req.body;
  if (db) {
    const { data } = await createClient(
      SUPABASE_URL,
      SUPABASE_SERVICE_ROLE_KEY,
      { auth: { persistSession: false, autoRefreshToken: false } },
    ).auth.signInWithPassword({ email, password });
    if (!data.user || data.user.id !== ADMIN_USER_ID)
      return res.sendStatus(401);
  } else if (!LOCAL_PASSWORD || password !== LOCAL_PASSWORD)
    return res.sendStatus(401);
  const token = crypto.randomUUID();
  sessions.set(token, Date.now() + 3600000);
  res
    .cookie("media", token, {
      httpOnly: true,
      sameSite: "strict",
      secure: !!RENDER,
      path: "/api/media",
    })
    .json({ token });
});
app.use("/api", (req, res, next) => {
  req.token = req.headers.authorization;
  req.admin = sessions.get(req.token) > Date.now();
  if (req.path.toLowerCase().startsWith("/admin") && !req.admin)
    return res.sendStatus(403);
  next();
});
const visible = (p) => p.published && !p.archived;
const fields =
  "published id url title description category tags icon featured created status checked embed".split(
    " ",
  );
function project(p, admin) {
  const out = admin
    ? { ...p }
    : Object.fromEntries(fields.map((k) => [k, p[k]]));
  for (const k of ["image", "mobile"])
    out[k] = p[k]?.startsWith("/")
      ? p[k]
      : p[k]
        ? "/api/media/" + p.id + "/" + k + "?v=" + p[k]
        : "";
  return out;
}
app.get("/api/projects", (req, res) => {
  const projects = state.projects.filter((p) => req.admin || visible(p));
  res.json({
    admin: req.admin,
    email: CONTACT_EMAIL,
    projects: projects.map((p) => ({
      ...project(p, req.admin),
      clicks: events.filter((e) => e.project === p.id).length,
    })),
    categories: state.categories,
    events: req.admin ? events : [],
  });
});
app.get("/api/media/:id/:key", async (req, res) => {
  const { id, key } = req.params,
    p = state.projects.find((p) => p.id === id);
  if (
    !p ||
    !["image", "mobile"].includes(key) ||
    !p[key] ||
    p[key].startsWith("/") ||
    (!visible(p) &&
      !req.admin &&
      !(
        sessions.get(req.headers.cookie?.match(/media=([a-f0-9-]+)/)?.[1]) >
        Date.now()
      ))
  )
    return res.sendStatus(404);
  const buf = db
    ? Buffer.from(await unwrap(await bucket.download(p[key])).arrayBuffer())
    : fs.readFileSync(dir + "/" + p[key]);
  res.type(p[key].split(".").pop()).send(buf);
});
let events = [];
if (db) {
  for (;;) {
    let rows = unwrap(
      await db
        .from("project_analytics")
        .select("project,day")
        .order("id")
        .range(events.length, events.length + 999),
    );
    events.push(...rows);
    if (rows.length < 1000) break;
  }
} else if (!process.env.TEST_STORE && fs.existsSync(dir + "/events"))
  events = fs
    .readFileSync(dir + "/events", "utf8")
    .trim()
    .split("\n")
    .map((x) => JSON.parse(x));
app.post("/api/click/:id", limit(30), async (req, res) => {
  if (!state.projects.some((p) => p.id === req.params.id && visible(p)))
    return res.sendStatus(404);
  const event = { project: req.params.id, day: now().slice(0, 10) };
  if (db) unwrap(await db.from("project_analytics").insert(event));
  else fs.appendFileSync(dir + "/events", JSON.stringify(event) + "\n");
  events.push(event);
  res.sendStatus(204);
});
app.use("/api/admin", express.json({ limit: "6mb" }));
app.get("/api/admin/backup", (req, res) => {
  const archive = new yazl.ZipFile();
  const paths = new Set(
    state.projects.flatMap((p) => [p.image, p.mobile]).filter(Boolean),
  );
  archive.addBuffer(
    Buffer.from(
      JSON.stringify(
        { version: 1, exported: now(), ...state, events },
        null,
        2,
      ),
    ),
    "portfolio.json",
  );
  for (const path of paths) {
    if (/^\/[01]m?\.jpg$/.test(path))
      archive.addFile("public" + path, "public" + path, { compress: false });
    else if (/^[a-f0-9-]+\.(jpeg|webp|png)$/.test(path)) {
      if (!db)
        archive.addFile(dir + "/" + path, "captures/" + path, {
          compress: false,
        });
      else
        archive.addReadStreamLazy(
          "captures/" + path,
          { compress: false },
          (done) => {
            bucket
              .download(path)
              .then(unwrap)
              .then((blob) => done(null, Readable.fromWeb(blob.stream())))
              .catch(done);
          },
        );
    }
  }
  res.attachment("unstatic-backup.zip");
  archive.on("error", () => res.destroy());
  archive.outputStream.on("error", () => res.destroy()).pipe(res);
  archive.end();
});
app.post("/api/admin/logout", (req, res) => {
  sessions.delete(req.token);
  res.sendStatus(204);
});
app.post("/api/admin/import", limit(8), async (req, res) => {
  try {
    const url = normalize(req.body.url);
    if (state.projects.some((p) => p.url === url && p.id !== req.body.id))
      return res.status(409).send("URL already saved");
    try {
      res.json({
        url,
        ...(await capture(url)),
        status: "Online",
        checked: now(),
      });
    } catch {
      res.json({ url, failed: true });
    }
  } catch {
    res.status(400).send("Enter a public website URL");
  }
});
async function upload(src) {
  const match = /^data:image\/(jpeg|webp|png);base64,(.+)$/.exec(src);
  if (!match) throw Error();
  const name = crypto.randomUUID() + "." + match[1],
    buf = Buffer.from(match[2], "base64");
  if (db)
    unwrap(
      await bucket.upload(name, buf, { contentType: "image/" + match[1] }),
    );
  else fs.writeFileSync(dir + "/" + name, buf);
  return name;
}
app.post("/api/admin/save", async (req, res) => {
  const { action, id, value } = req.body;
  await update(async (s) => {
    const p = s.projects.find((x) => x.id === id);
    if (action === "categories") {
      s.categories = [...new Set(value.filter(Boolean))];
      return;
    }
    if (action === "delete") {
      s.projects = s.projects.filter((x) => x.id !== id);
      return;
    }
    if (action === "move") {
      if (p) {
        s.projects.splice(s.projects.indexOf(p), 1);
        s.projects.splice(value, 0, p);
      }
      return;
    }
    if (action === "duplicate") {
      s.projects.unshift({
        ...p,
        id: crypto.randomUUID(),
        published: false,
        created: now(),
        title: p.title + " (copy)",
      });
      return;
    }
    const url = normalize(value.url);
    if (!value.title || (!p && s.projects.some((x) => x.url === url)))
      throw Error();
    const record = {
      ...value,
      url,
      id: p?.id || crypto.randomUUID(),
      created: p?.created || now(),
    };
    delete record.clicks;
    for (const key of ["image", "mobile"])
      record[key] = value[key]?.startsWith("data:")
        ? await upload(value[key])
        : p?.[key] || "";
    if (record.icon)
      try {
        record.icon = normalize(record.icon);
      } catch {
        record.icon = "";
      }
    if (p) Object.assign(p, record);
    else s.projects.unshift(record);
  });
  res.sendStatus(204);
});
async function check() {
  for (const p of state.projects) {
    const status = await health(p.url);
    await update((s) => {
      let item = s.projects.find((x) => x.id === p.id && x.url === p.url);
      if (item) Object.assign(item, { status, checked: now() });
    });
  }
}
setInterval(() => check().catch(console.error), 1800000).unref();
if (RENDER) check().catch(console.error);
app.use("/api", (req, res) => res.sendStatus(404));
app.use((err, req, res, next) =>
  res.status(400).send("Could not save. Check URL, duplicates and file size."),
);
app.use(express.static("dist"));
app.get("/{*path}", (req, res) => res.sendFile("index.html", { root: "dist" }));
app.listen(PORT || 4173, RENDER ? "0.0.0.0" : "127.0.0.1");
