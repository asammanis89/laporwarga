# LaporWarga — Architecture

Same platform architecture as SIMPEG Lite (see `../../01-simpeg-lite/docs/ARCHITECTURE.md`): static Vite multi-page
frontend + one Hono API bundled to `dist/functions/api/[...rest].js` on Spacefast Functions, database through the D1-style
`Db` interface (MySQL on Spacefast, SQLite locally, MariaDB for parity tests). Shared skeleton files were copied, not linked,
so each project stays independently deployable.

## Components
```mermaid
flowchart LR
  G[Guest / citizen browser] -->|/api/public/*| API
  S[Staff browser] -->|/api/complaints/* cookie + CSRF header| API
  subgraph Spacefast Space
    CDN[(Static pages)]
    API[Worker: Hono app] --> DB[(Space DB via env.DB)]
  end
  G --- CDN
  S --- CDN
```

## Server modules
| Path | Responsibility |
|---|---|
| `routes/public.ts` | options, submission (multipart, honeypot, rate limit, files), tracking, statistics, demo tickets |
| `routes/complaints.ts` | staff list/filter/export, detail, workflow actions, officer list; citizen "my" routes; attachment download |
| `services/complaints.ts` | ticket/code generation (rejection sampling), SLA dates, **workflow rules** (`canPerform`, `allowedActions`) |
| `services/attachments.ts` | signature-based type check, all-or-nothing validation before writes, base64 storage |
| `services/stats.ts` | portable aggregate SQL (`COUNT`, `GROUP BY`, `SUBSTR`) + JS durations |
| `routes/master.ts`, `users.ts`, `activity.ts`, `dashboard.ts`, `setup.ts`, `auth.ts` | as named |
| `auth/session.ts` | sessions, `requireAuth`, `optionalAuth` (public routes), `requireRole`, CSRF guard, generic DB rate limiter |

## Workflow enforcement
`canPerform(action, status, role, isAssignee)` is the single source of truth. The API calls it before every action
(409 when not allowed) and returns `allowedActions` with the detail so the UI only shows valid buttons.
Operator scope is applied in SQL (`c.assigned_to = ?`) for lists, exports and detail access.

## Transactions
Verify (status + public update + assignment note), assign, reject, start, resolve, respond and citizen comment use
`atomic()` → `db.batch()` (transactional on D1/Spacefast; BEGIN/COMMIT in the SQLite and MySQL adapters).

## Privacy design
- Anonymous reports: name/email not stored; staff views mask the reporter and the reporter's own timeline entries.
- Tracking code: random 8 chars from a 31-symbol alphabet (~39 bits), shown once, stored as SHA-256; tracking is throttled
  and responds identically for unknown ticket vs wrong code.
- Public views (tracking, citizen detail) select only `visibility = 'public'` updates.

## Role matrix
| Capability | admin | supervisor | operator | citizen | guest |
|---|:-:|:-:|:-:|:-:|:-:|
| Submit report, track, public stats | ✔ view | ✔ view | ✔ view | ✔ | ✔ |
| List / export reports | all | all | assigned | own ("my") | ✖ |
| Verify / assign / reject | ✔ | ✔ | ✖ | ✖ | ✖ |
| Start / resolve / respond / note | ✔ | ✔ | assigned | ✖ | ✖ |
| Comment on own open report | — | — | — | ✔ | ✖ |
| Categories & districts write | ✔ | read | read | ✖ | ✖ |
| Accounts, audit log, demo reset | ✔ | ✖ | ✖ | ✖ | ✖ |
