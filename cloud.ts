import { createClient } from "@supabase/supabase-js";
import type { Project } from "./main";
// Only the publishable key belongs here. Postgres and Storage enforce permissions.
const db = createClient(
  "https://csitrkkszowpcvckudav.supabase.co",
  "sb_publishable_bjeNKpqy0_R2Tz5us5clFg__DXTSwkY",
  { auth: { storage: sessionStorage } },
);
const bucket = db.storage.from("captures");
type Snapshot = {
  projects: Project[];
  categories: string[];
  revision?: number;
  admin: boolean;
  events: { day: string; project: string }[];
  usage?: { database: number; images: number; files: number };
};
let snapshot: Snapshot | undefined;
const keys = ["image", "mobile"] as const;
function normalize(input: string) {
  const text = input.trim();
  const u = new URL(/^https?:\/\//i.test(text) ? text : "https://" + text);
  if (
    !u.hostname.includes(".") ||
    u.username ||
    u.password ||
    u.port ||
    !/^https?:$/.test(u.protocol)
  )
    throw Error("Enter a public website URL");
  return u.href;
}
async function rpc(name: string, args = {}) {
  const { data, error } = await db.rpc(name, args);
  if (error) throw Error(error.message);
  return data;
}
async function load() {
  let admin =
    location.pathname.replace(/\/$/, "") === "/admin" &&
    !!(await db.auth.getSession()).data.session;
  if (admin && !(await rpc("is_portfolio_owner"))) {
    await db.auth.signOut({ scope: "local" });
    admin = false;
  }
  const raw: Snapshot = await rpc(admin ? "owner_portfolio" : "gallery");
  if (admin) snapshot = raw;
  const data = structuredClone(raw);
  const names = data.projects
    .flatMap((p) => keys.map((k) => p[k]))
    .filter((n) => n && !n.startsWith("/"));
  const links = new Map<string, string>();
  for (let i = 0; i < names.length; i += 100) {
    const { data: urls } = await bucket.createSignedUrls(
      names.slice(i, i + 100),
      300,
    );
    for (const item of urls || [])
      if (item.path && item.signedUrl) links.set(item.path, item.signedUrl);
  }
  for (const p of data.projects) {
    if (admin) p.clicks = data.events.filter((e) => e.project === p.id).length;
    for (const k of keys)
      if (p[k] && !p[k].startsWith("/")) p[k] = links.get(p[k]) || "";
  }
  return data;
}
async function upload(src: string) {
  const blob = await (await fetch(src)).blob();
  if (
    !["image/png", "image/webp", "image/jpeg"].includes(blob.type) ||
    blob.size > 4194304
  )
    throw Error("Choose a JPEG, PNG or WebP under 4 MB.");
  const name = crypto.randomUUID() + "." + blob.type.split("/")[1];
  const { error } = await bucket.upload(name, blob);
  if (error)
    throw Error(
      "Image upload failed. Try saving without images or check storage usage.",
    );
  return name;
}
type Change = { action?: string; id?: string; value: any };
async function save({ action, id, value }: Change) {
  if (!snapshot) throw Error("Sign in again.");
  const { projects, categories, revision } = structuredClone(snapshot);
  const item = projects.find((p) => p.id === id);
  const payload = { projects, categories };
  const fresh = { id: crypto.randomUUID(), created: new Date().toISOString() };
  const added: string[] = [];
  try {
    if (action === "categories")
      payload.categories = [...new Set<string>(value.filter(Boolean))];
    else if (action === "move" && item) {
      projects.splice(projects.indexOf(item), 1);
      projects.splice(value, 0, item);
    } else if (action === "delete" && item)
      projects.splice(projects.indexOf(item), 1);
    else if (action === "duplicate" && item)
      projects.unshift({
        ...item,
        ...fresh,
        title: item.title + " (copy)",
        published: false,
      });
    else {
      const url = normalize(value.url);
      if (!value.title?.trim()) throw Error("Enter a title.");
      if (item?.url !== url && projects.some((p) => p.url === url))
        throw Error("URL already saved.");
      const record = {
        ...value,
        url,
        id: item?.id || fresh.id,
        created: item?.created || fresh.created,
      };
      delete record.clicks;
      if (record.icon)
        try {
          record.icon = normalize(record.icon);
        } catch {
          record.icon = "";
        }
      for (const k of keys) {
        if (value[k]?.startsWith("data:image/")) {
          record[k] = await upload(value[k]);
          added.push(record[k]);
        } else record[k] = value[k] === null ? "" : item?.[k] || "";
      }
      if (item) Object.assign(item, record);
      else projects.unshift(record);
    }
    await rpc("owner_save", { payload, expected_revision: revision || 0 });
  } catch (e) {
    if (added.length) await bucket.remove(added);
    throw e;
  }
  const old = snapshot.projects
    .flatMap((p) => keys.map((k) => p[k]))
    .filter(
      (n) =>
        n &&
        !n.startsWith("/") &&
        !projects.some((p) => p.image === n || p.mobile === n),
    );
  if (old.length) await bucket.remove([...new Set(old)]);
}
export async function cloudApi(path: string, body: any) {
  if (path === "projects") return load();
  if (path === "setup") {
    const { error } = await db.auth.signUp({
      ...body,
      options: { emailRedirectTo: location.origin + "/admin/" },
    });
    if (error)
      throw Error(
        error.message +
          " If delivery is unavailable, create the user in Supabase Authentication → Users.",
      );
    return;
  }
  if (path === "login") {
    const { error } = await db.auth.signInWithPassword(body);
    if (error)
      throw Error(
        "Check your email and password. Confirm the account in Supabase Users first.",
      );
    if (!(await rpc("is_portfolio_owner"))) {
      await db.auth.signOut({ scope: "local" });
      throw Error("This account does not have admin access.");
    }
    return { token: "cloud" };
  }
  if (path === "admin/logout") {
    snapshot = undefined;
    return db.auth.signOut({ scope: "local" });
  }
  if (path.startsWith("click/"))
    return rpc("track_open", { item: path.split("/")[1] });
  if (path === "admin/save") return save(body);
  if (path === "admin/import") {
    const url = normalize(body.url);
    if (snapshot?.projects.some((p) => p.url === url && p.id !== body.id))
      throw Error("URL already saved.");
    try {
      const session = (await db.auth.getSession()).data.session;
      const res = await fetch("https://unstatic-import.onrender.com/import", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + session?.access_token,
        },
        body: JSON.stringify({ url }),
        signal: AbortSignal.timeout(85000),
      });
      if (res.ok) return await res.json();
    } catch {}
    return { url, failed: true };
  }
  throw Error("Unknown operation");
}
export async function backupCloud() {
  if (!snapshot) throw Error("Sign in first.");
  const { zipSync, strToU8 } = await import("fflate");
  const files: Record<string, Uint8Array> = {
    "portfolio.json": strToU8(JSON.stringify(snapshot, null, 2)),
  };
  for (const p of snapshot.projects)
    for (const k of keys) {
      const n = p[k];
      if (!n) continue;
      const local = /^\/[01]m?\.jpg$/.test(n);
      if (!local && !/^[\da-f-]+\.(png|jpeg|webp)$/.test(n))
        throw Error("Invalid image name");
      const file = local ? "public" + n : "captures/" + n;
      if (files[file]) continue;
      const blob = local
        ? await (await fetch(n)).blob()
        : (await bucket.download(n)).data;
      if (!blob) throw Error("Couldn't download an image. Please retry.");
      files[file] = new Uint8Array(await blob.arrayBuffer());
    }
  return new Response(
    new Blob([new Uint8Array(zipSync(files, { level: 0 }))], {
      type: "application/zip",
    }),
  );
}
