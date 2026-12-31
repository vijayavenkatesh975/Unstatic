# Unstatic

Beyond Static. Built to Experience.

A single-admin portfolio. React, TypeScript, Vite and Tailwind serve the interface, with GSAP, ScrollTrigger, Framer Motion and a procedural canvas ribbon. The [live gallery](https://unstatic.onrender.com/) and [admin dashboard](https://unstatic.onrender.com/admin/) use Supabase Auth, PostgreSQL and a private Storage bucket. The Render static build runs npm ci and npm run gallery and serves gallery-dist. The separate free Docker service uses Dockerfile.import and only accepts capture requests from a verified owner session.

## Live setup and storage

Sign in with the approved email. For a new account select First time? Set up login, choose a password, request the confirmation email and confirm it. Return to /admin/ to sign in. If email delivery fails, create the confirmed owner in Supabase Authentication → Users. Set the Supabase Auth Site URL to https://unstatic.onrender.com and allow https://unstatic.onrender.com/admin/ for confirmation redirects. Never share your password.

Open Projects → Add website, paste a deployed URL, check the extracted details and select Published before saving. A free importer may take a minute to wake. Manual entry and uploads remain available. Existing gallery tabs refresh within a minute. Signed media links last five minutes. Hiding a project immediately prevents new public links. The two original seed assets are static files.

Expand Storage to check database and bucket usage. Download Back up projects & images regularly, before deleting projects and before removing images. Store the ZIP privately. It contains notes and project records. It excludes passwords and the source of linked sites. Large backups need available browser memory. Archiving retains images. Saving without images or deleting a record attempts to remove files that are no longer referenced. Verify space in Supabase Storage after cleanup. Keep separate exports of the database and bucket as the portfolio grows.

For a fresh deployment apply migration.sql, usage.sql, access.sql and cleanup.sql in order in a dedicated project. Configure the approved lower-case email in portfolio_private.owner using SQL Editor and initialize public.save_portfolio with the JSON from initial.mjs. Replace the project URL and publishable key in cloud.ts and set SUPABASE_URL and PUBLISHABLE_KEY on the importer. Update the allowed site origin in importer.mjs and importer URL in cloud.ts. Never use a secret key in the browser. The current deployment already has these migrations. Run node check-cloud.mjs with Chromium installed to test public access and first-time setup without submitting credentials.

## Alternative Express deployment

The remaining instructions refer to the alternative Express build and its local tests. The live Render services use the setup above. The Express build includes periodic health checks. The live gallery records status during import.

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

[Deploy the Blueprint on Render](https://dashboard.render.com/blueprint/new?repo=https://github.com/vijayavenkatesh975/Unstatic) after the push. Authorize only this repository. Review render.yaml, retain one free web instance and supply the four environment values above. The Docker build installs Chromium. Check /api/projects, / and /admin using the HTTPS hostname Render assigns. Confirm the response omits notes, repository and path. 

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

