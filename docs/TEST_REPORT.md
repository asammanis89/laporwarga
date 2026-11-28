# LaporWarga — Test Report

Date: 2026-11-27 · Windows 10, Node 22.19 · All results below come from runs in this session.

## Automated
| Check | Result |
|---|---|
| `npm run typecheck` (client, server, worker configs) | ✔ 0 errors |
| `npm test` on SQLite | ✔ **37 / 37** (4 files) |
| Same suite on MariaDB 10.4.32 (`TEST_MYSQL_URL`, isolated instance) | ✔ **36 / 36** — run before the 37th test (demo-account protection) was added; that test was run on SQLite only |
| `npm run build` | ✔ static pages + worker bundle 533 KiB; no inline scripts / `eval` in output (CSP-safe) |
| `npm audit` | ✔ 0 vulnerabilities |

### Coverage by behaviour
- **Public (11):** guest submission returns ticket + code and stores only the hash · field validation, name-unless-anonymous, unknown category ·
  anonymous reports store no identity · honeypot 422 and 5/h per-IP limit (429), other IP unaffected · PDF evidence accepted,
  disguised file 415, 4 files 422, no half-saved report · signed-in citizen linked, staff account 403 · tracking shows public timeline only,
  no identity, no hash · wrong code = unknown ticket (404, same message), throttled to 429 · demo code tracks seeded tickets ·
  statistics totals equal DB counts, 12 months · registration signs in, duplicates 409, client cannot choose role.
- **Workflow (14):** full baru → diverifikasi → diproses → selesai with correct actors, officer cannot verify, other officer 403,
  resolve-before-start 409, closed report refuses actions, citizen timeline hides internal notes · reject validates reason, verify after reject 409 ·
  assign to non-officer 422, re-assignment moves access · anonymous identity hidden from admin · citizen comments only on own open reports ·
  operator list scope matches DB, filters, invalid filters ignored · export filtered + logged, citizen 403 · attachment download authz
  (reporter, supervisor ✔; unassigned officer, guest ✖), byte-identical · role dashboards · master/users/audit admin-only, duplicate 409,
  in-use delete 409 · audit log never contains tracking hashes · demo accounts protected in demo mode.
- **Auth (11):** reused SIMPEG suite (cookie flags, hashed sessions, generic errors, throttling, deactivation, logout, CSRF, password change, audit).
- **Unit (3):** broker date normalisation.

## Manual browser checks (local dev, narrow pane ≈ phone/tablet width)
| Scenario | Result |
|---|---|
| Landing: hero, live stat cards, steps, SLA list, demo tickets | ✔ (fixed: decorative circle tinted the heading) |
| Report form: empty submit shows field errors; valid submit shows ticket + code once | ✔ |
| Tracking with the new ticket/code | ✔ status *Baru*, 1 timeline entry |
| Supervisor detail → Verifikasi & tugaskan modal → actions switch to assign/reject/start/respond/note | ✔ |
| Supervisor dashboard (3 charts, workload) and "Lewat batas waktu" filter (24 = dashboard count) | ✔ |
| Citizen: sidebar limited to own pages, `/app/complaints.html` redirects, my-complaint comment form | ✔ |
| Public statistics charts, no console errors | ✔ |

## Live checks (https://laporwarga-demo.space.fast/)
Seed (220 reports) · health · stats · citizen submission with PDF · tracking (right code 200, wrong 404) · supervisor verify ·
officer start/note/resolve · citizen view shows *selesai* without the internal note · attachment download byte-identical ·
citizen → staff list 403 · CSP and `Cache-Control: no-store` headers · logo asset 200. Demo data reset afterwards.

## Not verified
Desktop-width screenshots of LaporWarga (pane was narrow), real screen reader, email notifications (not implemented).

## Redesign 2 + theme + motion + Tampilan Situs (2026-11-28)
`npm run typecheck` ✔ · `npm test` (SQLite) ✔ **49 / 49** (new: theme/count-up parsing 7, image sniffing/validation/text cleaning 5) ·
`npm run build` ✔ · `npm audit --omit=dev` ✔ 0 vulnerabilities. MariaDB suite not re-run (no server code changed in this round).
Browser (local, 1366 px and 375 px): light ↔ dark switch persists; headline/card/row/count-up motion completes to full opacity;
Tampilan Situs: PNG/JPEG/WebP made in the browser accepted and shown on the public page, SVG rejected with inline error + toast,
title saved and shown, reset clears it; no horizontal scroll at 375 px. Found and fixed: override text limit (160 → 240) shorter than a
default text; LaporWarga staff bar wrapped at 1366 px (menu now collapses below 1440 px); images dropped outside the dropzone opened in the tab.
Live v6 (https://laporwarga-demo.space.fast/): home, `/app/site`, `/theme-init.js` 200, `/api/health` ok. Console shows only the known
Spacefast analytics request blocked by our CSP and the expected 401 from `/auth/me` when signed out.
Not verified: screen reader, Safari/Firefox (View Transitions are Chromium-only and simply skipped elsewhere).
