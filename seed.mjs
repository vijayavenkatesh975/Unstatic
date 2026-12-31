import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
let b = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--enable-unsafe-swiftshader"],
});
await Promise.all(
  ["creative-experiences-intro", "perfume-eau-de-parfum"].map(
    async (host, i) => {
      let p = await b.newPage({ viewport: { width: 1440, height: 900 } });
      p.on("pageerror", (e) => console.log(e.message.slice(0, 80)));
      await p.goto("https://" + host + ".onrender.com/", {
        waitUntil: "domcontentloaded",
        timeout: 60000,
      });
      for (let m of ["", "m"]) {
        if (m) await p.setViewportSize({ width: 390, height: 844 });
        await p.waitForTimeout(7000);
        console.log(i, (await p.locator("body").innerText()).slice(0, 300));
        await p.screenshot({ path: "public/" + i + m + ".jpg", quality: 90 });
      }
    },
  ),
);
await b.close();
