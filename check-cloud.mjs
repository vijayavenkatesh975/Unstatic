import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  const p = await b.newPage({
    ignoreHTTPSErrors: !!process.env.TEST_ALLOW_PROXY_CERT,
  });
  p.setDefaultTimeout(15000);
  p.on("pageerror", (e) => console.log(e.message));
  p.on("requestfailed", (r) => console.log(r.url().split("?")[0], r.failure()));
  const base = process.env.CHECK_URL || "https://unstatic.onrender.com";
  await p.goto(base);
  await p.locator("article").nth(1).waitFor();
  console.log("Gallery", await p.locator("article h2").allTextContents());
  await p.getByText("Details", { exact: true }).first().click();
  await p.locator("article").first().waitFor();
  assert.equal(await p.locator("article").count(), 1);
  await p.goto(base + "/admin/");
  await p.getByText("Admin sign in").waitFor();
  assert.equal(await p.getByText("Add website").count(), 0);
  await p.getByText("First time? Set up login").click();
  await p.getByText("Send confirmation email").waitFor();
  console.log("PASS deep link and protected admin sign-in");
} finally {
  await b.close();
}
