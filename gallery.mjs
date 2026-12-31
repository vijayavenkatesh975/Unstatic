import fs from "node:fs";
import { initial } from "./initial.mjs";
const projects = initial.projects.map((p) => ({ ...p, clicks: 0 }));
fs.writeFileSync(
  "gallery-dist/gallery.json",
  JSON.stringify({
    projects,
    categories: initial.categories,
    admin: false,
    events: [],
    email: process.env.CONTACT_EMAIL,
  }),
);
for (const { id } of projects) {
  const folder = "gallery-dist/project/" + id;
  fs.mkdirSync(folder, { recursive: true });
  fs.copyFileSync("gallery-dist/index.html", folder + "/index.html");
}
fs.mkdirSync("gallery-dist/admin", { recursive: true });
fs.copyFileSync("gallery-dist/index.html", "gallery-dist/admin/index.html");
