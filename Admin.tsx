import { useState } from "react";
import { api, Modal, toast, type Project, type Data } from "./main";
import { GripVertical, Plus } from "lucide-react";
export function Admin({
  data,
  reload,
}: {
  data: Data;
  reload: () => Promise<void>;
}) {
  const { projects, categories, events } = data;
  const [setup, setSetup] = useState(false);
  const [tab, T] = useState("Projects"),
    [edit, E] = useState<Partial<Project> | null>(
      location.hash === "#add" ? {} : null,
    ),
    [urls, U] = useState(""),
    [busy, B] = useState(false),
    [message, M] = useState("");
  async function run(fn: () => Promise<void>) {
    B(true);
    M("");
    try {
      await fn();
    } catch (e) {
      M((e as Error).message);
    } finally {
      B(false);
    }
  }
  const save = (action: string, id?: string, value?: unknown) =>
    run(async () => {
      await api("admin/save", { action, id, value });
      await reload();
      toast("Saved");
    });
  if (!data.admin)
    return (
      <main className="limit login">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const body = Object.fromEntries(new FormData(e.currentTarget));
            run(async () => {
              if (setup) {
                await api("setup", body);
                setSetup(false);
                M(
                  "Check your email and confirm the link, then return here to sign in. If you already have an account, use your existing password.",
                );
                return;
              }
              sessionStorage.token = (await api("login", body)).token;
              await reload();
            });
          }}
        >
          <h2>{setup ? "Set up admin login" : "Admin sign in"}</h2>
          <p>
            {setup
              ? "Use the approved owner email and choose a private password. Only the verified owner can manage projects."
              : "Manage your Unstatic portfolio."}
          </p>
          <input type="email" name="email" placeholder="Email" required />
          <input
            type="password"
            name="password"
            minLength={setup ? 10 : undefined}
            autoComplete={setup ? "new-password" : "current-password"}
            placeholder={
              setup ? "Choose password (10+ characters)" : "Password"
            }
            required
          />
          <button className="primary" disabled={busy}>
            {setup ? "Send confirmation email" : "Sign in"}
          </button>
          {import.meta.env.MODE === "gallery" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                M("");
                setSetup(!setup);
              }}
            >
              {setup ? "Back to sign in" : "First time? Set up login"}
            </button>
          )}
          <p>{message}</p>
          <a href="/">Back to portfolio</a>
        </form>
      </main>
    );
  function patch(v: Partial<Project>) {
    E({ ...edit, ...v });
  }
  function inspect(url: string) {
    run(async () => {
      const result = await api("admin/import", { url, id: edit?.id });
      if (result.failed) {
        patch({ url: result.url });
        M(
          "Capture unavailable. Enter details and upload a thumbnail manually.",
        );
      } else
        patch(
          edit?.id
            ? {
                image: result.image,
                mobile: result.mobile,
                checked: result.checked,
                status: result.status,
                embed: result.embed,
              }
            : result,
        );
    });
  }
  function backup() {
    run(async () => {
      const r =
        import.meta.env.MODE === "gallery"
          ? await (await import("./cloud")).backupCloud()
          : await fetch("/api/admin/backup", {
              headers: { Authorization: sessionStorage.token || "" },
            });
      if (!r.ok) throw Error("Backup failed. Sign in again and retry.");
      const a = document.createElement("a");
      a.download = "unstatic-" + new Date().toISOString().slice(0, 10) + ".zip";
      a.href = URL.createObjectURL(await r.blob());
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    });
  }
  function download(csv: boolean) {
    const fields = Object.keys(
      Object.assign({}, ...projects),
    ) as (keyof Project)[];
    const cell = (v: unknown) =>
      '"' +
      String(v ?? "")
        .replace(/^[=+@-]/, "'$&")
        .replaceAll('"', '""') +
      '"';
    const a = document.createElement("a");
    a.download = "projects." + (csv ? "csv" : "json");
    a.href = URL.createObjectURL(
      new Blob([
        csv
          ? [
              fields.join(","),
              ...projects.map((p) => fields.map((k) => cell(p[k])).join(",")),
            ].join("\r\n")
          : JSON.stringify(projects, null, 2),
      ]),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  const published = projects.filter((p) => p.published && !p.archived).length;
  const trends = (n: number) => {
    const counts: Record<string, number> = {};
    for (const e of events) {
      const d = e.day.slice(0, n);
      counts[d] = (counts[d] || 0) + 1;
    }
    return Object.entries(counts).map(([d, v]) => (
      <p key={d}>
        {d} <meter value={v} max={events.length} /> {v}
      </p>
    ));
  };
  return (
    <main className="limit admin">
      <aside>
        {["Projects", "Analytics", "Categories"].map((x) => (
          <button
            className={tab === x ? "active" : ""}
            key={x}
            onClick={() => T(x)}
          >
            {x}
          </button>
        ))}
        <button
          onClick={async () => {
            await api("admin/logout", {});
            sessionStorage.removeItem("token");
            location.href = "/";
          }}
        >
          Sign out
        </button>
      </aside>
      <div className="stack">
        <h2>{tab}</h2>
        {data.usage && (
          <details className="box">
            <summary>
              Storage · {(data.usage.images / 1e6).toFixed(1)} MB of images ·{" "}
              {(data.usage.database / 1e6).toFixed(1)} MB database
            </summary>
            <p>
              {data.usage.files} uploaded files. Back up your projects before
              removing images. You can save a link without a screenshot.
              Archiving keeps files.
            </p>
            <a
              href="https://supabase.com/dashboard/org/djceugdcqphrocftdrcb/usage"
              target="_blank"
              rel="noopener"
            >
              Check plan limits ↗
            </a>
          </details>
        )}
        {!edit && message}
        {tab === "Projects" ? (
          <>
            <div className="row wrap">
              <button
                className="primary"
                onClick={() => {
                  M("");
                  E({});
                }}
              >
                <Plus />
                Add website
              </button>
              <button onClick={() => download(true)}>Export CSV</button>
              <button onClick={() => download(false)}>Export JSON</button>
              <button onClick={backup} disabled={busy}>
                Back up projects & images
              </button>
            </div>
            {projects.map((p, i) => (
              <section
                className="box"
                key={p.id}
                draggable
                onDragStart={(e) => e.dataTransfer.setData("text/plain", p.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) =>
                  save("move", e.dataTransfer.getData("text/plain"), i)
                }
              >
                <h3>
                  <GripVertical />
                  {p.title}
                </h3>
                <p>
                  {p.archived
                    ? "Archived"
                    : p.published
                      ? "Published"
                      : "Private"}{" "}
                  · {p.status} · {p.checked}
                </p>
                <div className="row wrap">
                  <button
                    onClick={() => {
                      E(p);
                      M("");
                    }}
                  >
                    Edit
                  </button>
                  {(["published", "featured", "archived"] as const).map(
                    (k, i) => (
                      <button
                        key={k}
                        onClick={() =>
                          save("update", p.id, { ...p, [k]: !p[k] })
                        }
                      >
                        {
                          (p[k]
                            ? ["Make private", "Unpin", "Restore"]
                            : ["Publish", "Feature", "Archive"])[i]
                        }
                      </button>
                    ),
                  )}
                  <button onClick={() => save("duplicate", p.id)}>
                    Duplicate
                  </button>
                  <button
                    onClick={() =>
                      confirm("Delete this project?") && save("delete", p.id)
                    }
                  >
                    Delete
                  </button>
                </div>
              </section>
            ))}
          </>
        ) : tab === "Categories" ? (
          <form
            key={categories.join()}
            onSubmit={(e) => {
              e.preventDefault();
              save(
                "categories",
                "",
                e.currentTarget.names.value
                  .split("\n")
                  .map((x: string) => x.trim()),
              );
            }}
          >
            <p>One per line. Existing project labels are retained.</p>
            <textarea
              rows={10}
              name="names"
              defaultValue={categories.join("\n")}
            />
            <button>Save categories</button>
          </form>
        ) : (
          <>
            <h3>
              {projects.length} stored · {published} published ·{" "}
              {projects.filter((p) => !p.published).length} private ·{" "}
              {events.length} clicks
            </h3>
            <h2>Most visited & availability</h2>
            {projects
              .slice()
              .sort((a, b) => b.clicks - a.clicks)
              .map((p) => (
                <p key={p.id}>
                  {p.title} · {p.clicks} clicks · {p.status} · {p.checked}
                </p>
              ))}
            <h2>Recently added</h2>
            {projects
              .slice()
              .sort((a, b) => b.created.localeCompare(a.created))
              .slice(0, 5)
              .map((p) => (
                <p key={p.id}>{p.title}</p>
              ))}
            <h2>Categories</h2>
            {categories.map((c) => (
              <p key={c}>
                {c} · {projects.filter((p) => p.category === c).length}
              </p>
            ))}
            <h2>Daily clicks</h2>
            {trends(10)}
            <h2>Monthly clicks</h2>
            {trends(7)}
          </>
        )}
      </div>
      {edit && (
        <Modal
          close={() => {
            E(null);
            M("");
            U("");
          }}
        >
          <h2>{edit.id ? "Edit website" : "Add website"}</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(async () => {
                await api("admin/save", {
                  id: edit.id,
                  value: { ...edit, category: edit.category || categories[0] },
                });
                await reload();
                toast("Saved");
                const [next, ...rest] = urls.split("\n").filter(Boolean);
                U(rest.join("\n"));
                E(next ? { url: next } : null);
              });
            }}
          >
            <label>
              Website URL
              <input
                required
                placeholder="https://"
                value={edit.url || ""}
                onChange={(e) =>
                  patch({
                    url: e.target.value,
                    embed: false,
                    status: "Unknown",
                    checked: "",
                  })
                }
                onPaste={(e) => {
                  const [url, ...rest] = e.clipboardData
                    .getData("text")
                    .trim()
                    .split(/\s+/);
                  e.preventDefault();
                  U(rest.join("\n"));
                  patch({ url });
                  if (!edit.id) inspect(url);
                }}
              />
            </label>
            <button
              type="button"
              disabled={busy}
              onClick={() => inspect(edit.url || "")}
            >
              {busy
                ? "Working…"
                : edit.id
                  ? "Refresh screenshots"
                  : "Import website"}
            </button>
            {urls && (
              <p>{urls.split("\n").length} more URLs queued for review</p>
            )}
            <span role="alert">{message}</span>
            {import.meta.env.MODE === "gallery" &&
              (edit.image || edit.mobile) && (
                <button
                  type="button"
                  onClick={() =>
                    patch({
                      image: null,
                      mobile: null,
                    } as unknown as Partial<Project>)
                  }
                >
                  Save without images
                </button>
              )}
            {edit.image && <img className="thumb" src={edit.image} />}
            <label>
              Custom thumbnail
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    const r = new FileReader();
                    r.onload = () => patch({ image: String(r.result) });
                    r.readAsDataURL(f);
                  }
                }}
              />
            </label>
            {(
              [
                "title",
                "description",
                "category",
                "tags",
                "icon",
                "notes",
                "repository",
                "path",
              ] as const
            ).map((k) => (
              <label key={k}>
                {k}
                {["notes", "repository", "path"].includes(k) && " (private)"}
                <input
                  list={k === "category" ? "categories" : undefined}
                  required={k === "title"}
                  value={edit[k] ?? (k === "category" ? categories[0] : "")}
                  onChange={(e) => patch({ [k]: e.target.value })}
                />
              </label>
            ))}
            <datalist id="categories">
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </datalist>
            {(["published", "featured"] as const).map((k) => (
              <label key={k}>
                <input
                  type="checkbox"
                  checked={!!edit[k]}
                  onChange={(e) => patch({ [k]: e.target.checked })}
                />{" "}
                {k}
              </label>
            ))}
            <button className="primary" disabled={busy}>
              Save website
            </button>
          </form>
        </Modal>
      )}
    </main>
  );
}
