import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { normalize } from "./capture.mjs";
for (const u of [
  "127.1",
  "http://169.254.169.254",
  "http://[::1]",
  "https://a.example:8080",
  "https://name:pass@a.example",
])
  assert.throws(() => normalize(u));
const password = crypto.randomUUID(),
  base = "http://127.0.0.1:4818";
const server = spawn(process.execPath, ["server.mjs"], {
  stdio: "inherit",
  env: {
    TEST_ALLOW_PROXY_CERT: process.env.TEST_ALLOW_PROXY_CERT,
    HTTPS_PROXY: process.env.HTTPS_PROXY,
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    CHROME_PATH: process.env.CHROME_PATH,
    TEST_STORE: mkdtempSync(join(tmpdir(), "unstatic-")),
    PORT: "4818",
    LOCAL_PASSWORD: password,
  },
});
let b;
try {
  for (let i = 0; i < 50; i++) {
    try {
      await fetch(base);
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  const p = await b.newPage({
    ignoreHTTPSErrors: !!process.env.TEST_ALLOW_PROXY_CERT,
    viewport: { width: 1440, height: 960 },
  });
  p.setDefaultTimeout(7000);
  p.on("pageerror", console.error);
  await p.goto(base);
  const cards = p.locator("article");
  await cards.first().waitFor();
  assert.equal(await cards.count(), 2);
  await p.waitForTimeout(700);
  await p.screenshot({ path: join(tmpdir(), "portfolio.jpg") });
  const search = p.getByPlaceholder("Search websites...");
  await search.fill("perfume");
  assert.equal(await cards.count(), 1);
  await search.fill("");
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  await click("Creative Experiences");
  assert.equal(await cards.count(), 1);
  await click("All");
  await click("Preview");
  await p.locator(".screen img").waitFor();
  await click("Mobile");
  assert.match(await p.locator(".screen img").getAttribute("src"), /m.jpg/);
  await click("Close");
  const [popup] = await Promise.all([
    p.waitForEvent("popup"),
    p.locator(".photo").first().click(),
  ]);
  assert.match(popup.url(), /creative-experiences-intro.onrender.com/);
  await popup.close();
  await p.setViewportSize({ width: 390, height: 844 });
  assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  console.log(
    "PASS public cards, search, category, screenshot fallback, mobile preview, live popup and viewport",
  );
  const pub = () => fetch(base + "/api/projects").then((r) => r.json());
  assert.equal(
    (await fetch(base + "/api/admin/save", { method: "POST" })).status,
    403,
  );
  await p.goto(base + "/admin");
  await p.fill("[name=email]", "admin@example.com");
  await p.fill("[name=password]", password);
  await click("Sign in");
  await click("Add website");
  if (process.env.TEST_LIVE) {
    const token = await p.evaluate(() => sessionStorage.token);
    const seed = (await pub()).projects[0];
    const r = await fetch(base + "/api/admin/import", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: token },
      body: JSON.stringify(seed),
    });
    const d = await r.json();
    assert(d.title && d.image && d.mobile, JSON.stringify(d).slice(0, 100));
    console.log(
      "PASS guarded live capture",
      d.title,
      d.image.length,
      d.mobile.length,
    );
  }
  await p.getByPlaceholder("https://").fill("https://unreachable.invalid");
  await click("Import website");
  await p.getByText(/Capture unavailable/).waitFor({ timeout: 40000 });
  await p.getByLabel("title", { exact: true }).fill("Test Website");
  await p.getByLabel(/notes/).fill("TOPSECRET");
  await p.getByLabel(/path/).fill("TOPSECRET");
  await p.getByLabel(/repository/).fill("TOPSECRET");
  await p.locator("input[type=file]").setInputFiles("public/0.jpg");
  await p.locator(".thumb").waitFor();
  await click("Save website");
  await p.getByText("Test Website").waitFor();
  await p.reload();
  await p.getByText("Test Website").waitFor();
  assert.equal((await pub()).projects.length, 2);
  assert.equal((await fetch(base + "/api/admin/backup")).status, 403);
  const backup = await fetch(base + "/api/admin/backup", {
    headers: { Authorization: await p.evaluate(() => sessionStorage.token) },
  });
  const bytes = Buffer.from(await backup.arrayBuffer());
  assert(
    bytes.includes("portfolio.json") &&
      bytes.includes("captures/") &&
      bytes.includes("public/0.jpg"),
  );
  console.log("PASS admin-only ZIP backup including uploaded media");
  await click("Publish");
  await p.locator(".box").first().getByText("Make private").waitFor();
  const result = await pub();
  assert.equal(result.projects.length, 3);
  const imageUrl = base + result.projects[0].image;
  assert.equal((await fetch(imageUrl)).status, 200);
  assert(!JSON.stringify(result).includes("TOPSECRET"));
  await click("Archive");
  await p.getByText("Restore").waitFor();
  assert.equal((await pub()).projects.length, 2);
  assert.equal((await fetch(imageUrl)).status, 404);
  await click("Analytics");
  await p
    .getByText(/1 clicks/)
    .first()
    .waitFor();
  console.log(
    "PASS denied visitor writes, login, failed capture, manual add, reload, publish, privacy, archive and click counts",
  );
} finally {
  server.kill();
  await b?.close();
}
