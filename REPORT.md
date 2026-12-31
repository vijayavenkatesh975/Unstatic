# Release verification

| Area | Result |
| --- | --- |
| TypeScript and Vite | Production build passed. Bundler warns about ignored use-client directives in dependencies. |
| Seed sites | Both returned HTTP 200. Captured actual desktop and narrow viewport screenshots with Chromium. |
| Public Playwright checks | Both cards, search, category filtering, preview screenshot, mobile switch, original URL popup and 390 px layout passed. |
| Admin Playwright checks | Loopback sign-in, unsuccessful extraction, manual addition, persistence across reload, publish, archive and recorded click totals passed. |
| Access control | Anonymous save returned 403. Private project omitted. Uploaded thumbnail returned 200 after publication and 404 after archival. Notes, repository and local path omitted after publishing. Local, metadata-service and credential-bearing URL validation cases passed. |
| Live importer | The guarded endpoint retrieved the Creative Experiences title and both images. Tests behind this workspace's intercepting proxy allowed its untrusted certificate. Production retains TLS validation. |
| Database | Ran the migration in PGlite with substitute Supabase roles and bucket table. Saved two projects and confirmed anonymous SELECT was denied. Hosted Auth, Storage, PostgREST and RLS integration still need verification. |
| Deployment | GitHub denied creation and push failed. Render workspace was accessible but no source repository or Supabase configuration was available. No image build or deployment was verified. |

## Checks still needed before public release

Verify the Docker build, Render cold start, real sign-in and storage permissions, captured assets on a third-party site with restrictive embedding headers, custom email destination, mobile installation, and resource use on the free instance. The local fallback test verifies screenshot display without iframe permission. It does not simulate a remote policy changing after import. No formal accessibility, performance or security audit was performed.
