import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { motion, MotionConfig } from "framer-motion";
import {
  Heart,
  Clock3,
  LayoutGrid,
  Sun,
  Moon,
  LockKeyhole,
  Share2,
  ArrowDown,
  Search,
  List,
  Star,
  ArrowUpRight,
  Eye,
  X,
  Monitor,
  Laptop,
  Smartphone,
  Maximize,
  Copy,
  QrCode,
  RefreshCw,
  Menu,
  ChevronDown,
  ArrowDownWideNarrow,
  Globe,
  Mail,
} from "lucide-react";
import { Wave } from "./Wave";
const Admin = React.lazy(async () => ({
  default: (await import("./Admin")).Admin,
}));
import "@fontsource-variable/manrope";
import "./style.css";
export type Project = {
  id: string;
  title: string;
  url: string;
  description: string;
  tags: string;
  category: string;
  image: string;
  mobile: string;
  featured: boolean;
  created: string;
  icon: string;
  status: string;
  checked: string;
  clicks: number;
  published: boolean;
  archived: boolean;
  embed: boolean;
  notes: string;
  repository: string;
  path: string;
  og: string;
};
export type Data = {
  projects: Project[];
  categories: string[];
  admin: boolean;
  usage?: { database: number; images: number; files: number };
  email: string;
  events: { day: string; project: string }[];
};
const galleryOnly = import.meta.env.MODE === "gallery";
export async function api(path: string, body?: unknown) {
  if (galleryOnly) return (await import("./cloud")).cloudApi(path, body);
  const r = await fetch("/api/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: sessionStorage.token || "",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!r.ok)
    throw Error(
      r.status === 401
        ? "Sign-in failed. Check admin configuration and credentials."
        : r.status === 403
          ? "Please sign in again."
          : await r.text(),
    );
  return r.status === 204 ? null : r.json();
}
const projectLink = (id: string) =>
  (galleryOnly ? "/?project=" : "/project/") + id;
const base = location.origin,
  params = new URLSearchParams(location.search);
let timer: number;
export function toast(msg: string) {
  const e = document.querySelector("output")!;
  e.innerText = msg;
  clearTimeout(timer);
  timer = window.setTimeout(() => (e.innerText = ""), 3600);
}
async function share(url: string) {
  try {
    if (navigator.share) await navigator.share({ url });
    else {
      await navigator.clipboard.writeText(url);
      toast("Link copied");
    }
  } catch {
    prompt("Copy this link", url);
  }
}
export function Modal({
  children,
  close,
}: {
  children: React.ReactNode;
  close: () => void;
}) {
  const ref = React.useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="panel">
        <button className="close" aria-label="Close" onClick={close}>
          <X />
        </button>
        {children}
      </div>
    </dialog>
  );
}
function Preview({
  p,
  close,
  open,
}: {
  p: Project;
  close: () => void;
  open: () => void;
}) {
  const [device, D] = useState(0),
    [qr, Q] = useState(""),
    [live, L] = useState(false),
    [version, V] = useState(0);
  return (
    <Modal close={close}>
      <h2>{p.title}</h2>
      <div className="row wrap">
        {[Monitor, Laptop, Smartphone].map((Icon, i) => (
          <button
            key={i}
            title={["Desktop", "Laptop", "Mobile"][i]}
            className={device === i ? "active" : ""}
            onClick={() => D(i)}
          >
            <Icon />
          </button>
        ))}
        <button
          title="Fullscreen"
          onClick={() =>
            document.fullscreenElement
              ? document.exitFullscreen()
              : document.querySelector(".screen")?.requestFullscreen()
          }
        >
          <Maximize />
        </button>
        <button title="Refresh preview" onClick={() => V(version + 1)}>
          <RefreshCw />
        </button>
        <button
          title="Copy URL"
          onClick={() =>
            navigator.clipboard.writeText(p.url).then(() => toast("Copied"))
          }
        >
          <Copy />
        </button>
        <button
          title="QR code"
          onClick={async () =>
            Q(qr ? "" : await (await import("qrcode")).toDataURL(p.url))
          }
        >
          <QrCode />
        </button>
        {p.embed && (
          <button onClick={() => L(!live)}>
            {live ? "Screenshot" : "Interactive"}
          </button>
        )}
      </div>
      {qr && <img src={qr} alt="Website QR" />}
      <div className={"screen d" + device} key={version}>
        {live ? (
          <iframe
            sandbox="allow-scripts"
            title={p.title}
            src={p.url}
            onError={() => L(false)}
          />
        ) : p.image ? (
          <img
            src={
              ((device === 2 && p.mobile) || p.image) +
              (version
                ? (p.image.includes("?") ? "&" : "?") + "reload=" + version
                : "")
            }
            alt={p.title}
          />
        ) : (
          <Globe />
        )}
      </div>
      <p>{p.description}</p>
      <div className="row wrap">
        <button className="primary" onClick={open}>
          Open Live Website <ArrowUpRight />
        </button>
        <a href={projectLink(p.id)}>Details</a>
      </div>
    </Modal>
  );
}
function App() {
  const [data, A] = useState<Data>(),
    [tab, T] = useState(0),
    [q, S] = useState(""),
    [cat, C] = useState("All"),
    [sort, B] = useState("Curated"),
    [list, G] = useState(false),
    [preview, P] = useState<Project>(),
    [modal, M] = useState(""),
    [light, H] = useState(localStorage.theme === "light"),
    [fav, F] = useState<string[]>(JSON.parse(localStorage.fav || "[]")),
    [recent, R] = useState<string[]>(JSON.parse(localStorage.recent || "[]"));
  const admin = location.pathname.replace(/\/$/, "") === "/admin";
  async function reload() {
    A(await api("projects"));
  }
  useEffect(() => {
    reload().catch(() => toast("Could not load websites"));
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        M("Commands");
      }
    };
    window.addEventListener("keydown", key);
    const id = setInterval(() => {
      if (!admin && !document.hidden)
        reload().catch(() => toast("Refresh failed"));
    }, 60000);
    return () => {
      clearInterval(id);
      window.removeEventListener("keydown", key);
    };
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("light", light);
    localStorage.theme = light ? "light" : "dark";
  }, [light]);
  const all = data?.projects.filter((p) => p.published && !p.archived) || [];
  const detail =
      params.get("project") || location.pathname.startsWith("/project/"),
    collection = params.get("collection")?.split(",");
  const items = all
    .filter(
      (p) =>
        (!detail ||
          params.get("project") === p.id ||
          location.pathname.replace(/\/$/, "") === "/project/" + p.id) &&
        (!collection || collection.includes(p.id)) &&
        (!tab || (tab === 1 ? fav : recent).includes(p.id)) &&
        (cat === "All" ||
          cat === p.category ||
          (cat === "Featured" && p.featured) ||
          (cat === "Recently added" &&
            all
              .slice()
              .sort((a, b) => b.created.localeCompare(a.created))
              .slice(0, 5)
              .includes(p))) &&
        [p.title, p.tags, p.description, p.category, p.url]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "Popular"
        ? b.clicks - a.clicks
        : sort === "A–Z"
          ? a.title.localeCompare(b.title)
          : sort === "Latest"
            ? b.created.localeCompare(a.created)
            : sort === "Oldest"
              ? a.created.localeCompare(b.created)
              : tab === 2
                ? recent.indexOf(a.id) - recent.indexOf(b.id)
                : Number(b.featured) - Number(a.featured),
    );
  function open(p: Project) {
    window.open(p.url, "_blank", "noopener,noreferrer");
    api("click/" + p.id, {}).catch(() => {});
    const next = [p.id, ...recent.filter((x) => x !== p.id)].slice(0, 30);
    R(next);
    localStorage.recent = JSON.stringify(next);
  }
  function navigate(i: number) {
    if (admin || detail || collection) {
      location.href = "/#" + ["gallery", "favorites", "recent"][i];
      return;
    }
    T(i);
    C("All");
    S("");
    M("");
    document.getElementById("gallery")?.scrollIntoView();
  }
  useEffect(() => {
    if (location.hash === "#favorites") navigate(1);
    if (location.hash === "#recent") navigate(2);
  }, []);
  const nav = ["Portfolio", "Favorites", "Recent"].map((n, i) => {
    const I = [LayoutGrid, Heart, Clock3][i];
    return (
      <button
        key={n}
        className={!admin && tab === i ? "selected" : ""}
        onClick={() => navigate(i)}
      >
        <I />
        {n}
      </button>
    );
  });
  return (
    <>
      <header>
        <div className="limit row">
          <a className="brand" href="/">
            <img src="/logo.svg" />
            Unstatic
          </a>
          <nav>{nav}</nav>
          <div className="row">
            <button title="Switch theme" onClick={() => H(!light)}>
              {light ? <Moon /> : <Sun />}
            </button>
            {
              <a className="btn" href="/admin">
                <LockKeyhole />
                Admin
              </a>
            }
            <button className="mobile" title="Menu" onClick={() => M("Menu")}>
              <Menu />
            </button>
          </div>
        </div>
      </header>
      {admin ? (
        data && (
          <React.Suspense fallback={<div className="skeleton" />}>
            <Admin data={data} reload={reload} />
          </React.Suspense>
        )
      ) : (
        <>
          {!detail && (
            <section className="hero">
              <Wave />
              <motion.div
                className="limit"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <h1>
                  Unstatic<span>.</span>
                </h1>
                <h3>Beyond Static. Built to Experience.</h3>
                <div className="row">
                  <a
                    className="btn primary"
                    onPointerMove={(e) => {
                      const r = e.currentTarget.getBoundingClientRect();
                      e.currentTarget.style.translate =
                        (e.clientX - r.left - r.width / 2) * 0.07 +
                        "px " +
                        (e.clientY - r.top - r.height / 2) * 0.12 +
                        "px";
                    }}
                    onPointerLeave={(e) =>
                      (e.currentTarget.style.translate = "")
                    }
                    href="#gallery"
                  >
                    Explore websites <ArrowDown />
                  </a>
                  <button className="btn" onClick={() => share(base)}>
                    <Share2 />
                    Share portfolio
                  </button>
                </div>
              </motion.div>
            </section>
          )}
          <main className="limit" id="gallery">
            <div className="row between wrap">
              <h2>
                {detail
                  ? "Project details"
                  : collection
                    ? "Shared collection"
                    : ["Website gallery", "Favorites", "Recently opened"][
                        tab
                      ]}{" "}
                <small>{items.length}</small>
              </h2>
              {!detail && (
                <div className="row tools">
                  <label className="row search">
                    <Search />
                    <input
                      placeholder="Search websites..."
                      value={q}
                      onChange={(e) => S(e.target.value)}
                    />
                    <button title="Commands" onClick={() => M("Commands")}>
                      ⌘ K
                    </button>
                  </label>
                  <label className="row sort">
                    <ArrowDownWideNarrow />
                    {sort}
                    <ChevronDown />
                    <select
                      aria-label="Sort"
                      value={sort}
                      onChange={(e) => B(e.target.value)}
                    >
                      {["Curated", "Latest", "Oldest", "Popular", "A–Z"].map(
                        (x) => (
                          <option key={x}>{x}</option>
                        ),
                      )}
                    </select>
                  </label>
                  <div className="row toggle">
                    {[LayoutGrid, List].map((I, i) => (
                      <button
                        title={i ? "List" : "Grid"}
                        key={i}
                        className={list === !!i ? "active" : ""}
                        onClick={() => G(!!i)}
                      >
                        <I />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            {!detail && (
              <div className="row filters">
                {[
                  "All",
                  "Featured",
                  ...new Set(all.map((p) => p.category)),
                  "Recently added",
                ].map((x) => (
                  <button
                    key={x}
                    className={cat === x ? "chosen" : ""}
                    onClick={() => C(x)}
                  >
                    {x === "Featured" && <Star />}
                    {x}
                  </button>
                ))}
                {(tab === 1 || cat !== "All") && items.length > 0 && (
                  <button
                    onClick={() =>
                      share(base + "/?collection=" + items.map((p) => p.id))
                    }
                  >
                    <Share2 />
                    Share collection
                  </button>
                )}
              </div>
            )}
            <div
              className={
                "cards " + (list ? "rows " : "") + (detail ? "detail" : "")
              }
            >
              {!data && <div className="skeleton" />}
              {data && !items.length && (
                <p>
                  No websites here yet. <a href="/">Browse all websites</a>
                </p>
              )}
              {items.map((p) => (
                <motion.article
                  key={p.id}
                  layout="position"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  onPointerMove={(e) => {
                    const r = e.currentTarget.getBoundingClientRect(),
                      s = e.currentTarget.style;
                    s.setProperty("--x", e.clientX - r.left + "px");
                    s.setProperty("--y", e.clientY - r.top + "px");
                    s.setProperty(
                      "--tilt",
                      ((e.clientX - r.left) / r.width - 0.5) * 4 + "deg",
                    );
                  }}
                >
                  <a
                    className="photo"
                    target="_blank"
                    rel="noopener noreferrer"
                    href={p.url}
                    onClick={(e) => {
                      e.preventDefault();
                      open(p);
                    }}
                  >
                    {p.image ? <img src={p.image} alt={p.title} /> : <Globe />}
                  </a>
                  {p.featured && (
                    <b>
                      <Star fill="currentColor" />
                      Featured
                    </b>
                  )}
                  <button
                    className="heart"
                    title="Favorite"
                    aria-pressed={fav.includes(p.id)}
                    onClick={() => {
                      const v = fav.includes(p.id)
                        ? fav.filter((x) => x !== p.id)
                        : [...fav, p.id];
                      F(v);
                      localStorage.fav = JSON.stringify(v);
                    }}
                  >
                    <Heart fill={fav.includes(p.id) ? "#ff692b" : "none"} />
                  </button>
                  <div
                    className="body"
                    onClick={(e) => {
                      if (!(e.target as HTMLElement).closest("a,button"))
                        open(p);
                    }}
                  >
                    <div className="row between">
                      <span>{p.category}</span>
                      <em data-status={p.status} title={p.checked}>
                        {p.status || "Unknown"}
                      </em>
                    </div>
                    <h2>
                      {!p.icon && <Globe />}
                      {p.icon && (
                        <img
                          src={p.icon}
                          referrerPolicy="no-referrer"
                          onError={(e) => (e.currentTarget.hidden = true)}
                        />
                      )}
                      {p.title}
                    </h2>
                    <p>{p.description}</p>
                    <p>{p.tags}</p>
                    <div className="row wrap">
                      <button className="primary" onClick={() => open(p)}>
                        View live website <ArrowUpRight />
                      </button>
                      <button onClick={() => P(p)}>
                        <Eye />
                        Preview
                      </button>
                      <button
                        title="Share project"
                        onClick={() => share(base + projectLink(p.id))}
                      >
                        <Share2 />
                      </button>
                      <a href={projectLink(p.id)}>Details</a>
                    </div>
                  </div>
                </motion.article>
              ))}
            </div>
            {data?.email && (
              <footer className="row between">
                <h2>Have a project in mind?</h2>
                <button className="btn" onClick={() => M("Project enquiry")}>
                  <Mail />
                  Get in touch
                </button>
              </footer>
            )}
          </main>
        </>
      )}
      {preview && (
        <Preview
          p={preview}
          close={() => P(undefined)}
          open={() => open(preview)}
        />
      )}
      {modal && (
        <Modal close={() => M("")}>
          <h2>{modal}</h2>
          {modal === "Project enquiry" ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                location.href =
                  "mailto:" +
                  (data?.email || "") +
                  "?subject=Unstatic%20project%20enquiry&body=" +
                  encodeURIComponent(e.currentTarget.enquiry.value);
              }}
            >
              <textarea
                name="enquiry"
                required
                placeholder="Tell me about your project"
              />
              <button className="primary">Open email app</button>
            </form>
          ) : (
            <div className="stack">
              {nav}
              {<a href="/admin#add">Add website</a>}
              {data?.email && (
                <button onClick={() => M("Project enquiry")}>
                  Project enquiry
                </button>
              )}
            </div>
          )}
        </Modal>
      )}
      <output role="status" />
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <MotionConfig reducedMotion="user">
    <App />
  </MotionConfig>,
);
