# Unstatic

Beyond Static. Built to Experience.

A single-admin portfolio. React, TypeScript, Vite and Tailwind serve the interface, with GSAP, ScrollTrigger, Framer Motion and a procedural canvas ribbon. Express serves the production build and JSON API from one origin. The server owns authentication, storage, URL checks, screenshot capture and analytics.

## Run locally

Use Node 24, npm and Chromium. From the extracted project, or after cloning into C:\Vijay\Workspace\Unstatic, run the following commands in PowerShell.

```powershell
npm ci
npx playwright install chromium
Copy-Item .env.example .env
npm run build
npm start
```

Before starting, set LOCAL_PASSWORD to a long random development password in .env and CONTACT_EMAIL to your public enquiry address. With no Supabase configuration the loopback server accepts any valid email and that password. Without the password local login is disabled. Local records and uploads persist under .data. Do not publish that folder or expose a development server. The server reads .env directly. CHROME_PATH can select an already installed Chromium executable.

Open http://127.0.0.1:4173 and http://127.0.0.1:4173/admin. Rebuild after client edits. Run npm test after building for the isolated Playwright suite. It uses port 4818, a temporary database and a random local password. Set TEST_LIVE=1 to test a real capture as well. TEST_ALLOW_PROXY_CERT is solely for tests behind an intercepting proxy. Never configure test variables in production.

## Supabase

1. Create a dedicated free Supabase project. In SQL Editor run migration.sql once in a fresh database. It creates the tables, RLS restrictions, transactional save function and private captures bucket. Clients have no direct table access. Only the backend service role accesses the data.
2. In Authentication disable public signup and create one confirmed email and password account. Copy its user UUID to ADMIN_USER_ID.
3. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from the project settings in the server environment. Never prefix secrets with VITE_, commit .env or paste credentials into chat. Remove LOCAL_PASSWORD. Set CONTACT_EMAIL to a public address for mailto enquiries.
4. First startup seeds both websites. Switching from local storage starts a separate database. Export local edits before switching. Verify sign-in, upload, publication and an anonymous read before sharing the deployment.

## Publish

Create an empty private repository named Unstatic under vijayavenkatesh975. Give the GitHub integration access to it. The working repository has origin configured. Push with git push -u origin main. If working from the Git bundle, clone the bundle first and replace its origin.

```powershell
git clone .\Unstatic.bundle C:\Vijay\Workspace\Unstatic
cd C:\Vijay\Workspace\Unstatic
git remote set-url origin https://github.com/vijayavenkatesh975/Unstatic.git
git push -u origin main
```

[Deploy the Blueprint on Render](https://dashboard.render.com/blueprint/new?repo=https://github.com/vijayavenkatesh975/Unstatic) after the push. Authorize only this repository. Review render.yaml, retain one free web instance and supply the four environment values above. The Docker build installs Chromium. Check /api/projects, / and /admin using the HTTPS hostname Render assigns. Confirm the response omits notes, repository and path. No production hostname has been verified yet.

## Using the portfolio

- In Admin choose Add website. Paste a URL or multiple whitespace-separated URLs. Review each in sequence, using Import website for subsequent entries. Check the title, summary, tags, category and thumbnail. Upload a JPEG, WebP or PNG if extraction fails. The complete JSON request must fit in 6 MB. Select Published and save, or keep a draft private. Refresh screenshots from Edit.
- Drag project rows to reorder within featured and ordinary groups. Archive hides a project. Duplicate makes a private copy. Remove obsolete category labels from projects manually when changing the category list. CSV and JSON exports contain private fields. They do not back up image binaries.
- Choose **Back up projects & images** to download a private ZIP containing portfolio.json with project details, categories and analytics plus the referenced thumbnails and mobile screenshots. Save copies securely outside Supabase. This is a manual export. It does not archive the linked websites themselves or include authentication credentials.
- Use Ctrl+K or Cmd+K for navigation and quick add. Favorites and recent history are browser-local. Share a favorites or category selection as a collection link. Public pages refresh within a minute. Enquiries open the visitor's email client.
- Analytics count live-link clicks, not unique visitors. Dates use UTC. Health checks run every 30 minutes while awake. HTTP 503 is treated as possible warmup, timeout as unknown and other unsuccessful responses as unreachable.

## Implementation and limits

Public and admin features, device previews, live-link tracking, capture and manual fallback are implemented. The original sites declare empty favicon data, so cards use a globe. Bundled seed images are public assets. New uploads use protected media routes. Screenshots appear first. Interactive mode is offered for captures without blocking frame headers. Later policy changes or script restrictions can still break an iframe. Switch back to Screenshot or use the live link. Mobile capture resizes the viewport. The manifest provides install metadata without offline data caching.

Run one server instance. Sessions expire after one hour or restart. The database stores an ordered snapshot and transactional table projections. Do not edit the projections separately. Analytics are loaded in memory. Large collections need pagination, shared sessions and background capture workers. Deleted uploads may remain in the private bucket until cleaned up. Back up both PostgreSQL and Storage. Free instances may sleep or run out of memory on graphics-heavy sites. Keep Chromium updated and isolate capture workloads with network egress controls before allowing untrusted operators. The importer permits public IPv4 destinations on default web ports and checks proxy connection addresses. Do not put private URLs or access tokens into published fields.

See REPORT.md for verification and outstanding release work.

## Public gallery before database setup

For a free Render Static Site use Node 24, build command `npm ci && npm run gallery` and publish directory `gallery-dist`. This standalone build serves only the two public seed projects, with stable project links. It has no authentication, admin API, analytics or background monitoring. CONTACT_EMAIL is optional and public. Use the Docker web service instructions above for the full platform once Supabase is ready.
