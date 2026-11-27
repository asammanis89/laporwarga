# LaporWarga — API Documentation

Base `/api`. JSON unless noted. Writes require `X-Requested-With: fetch` (CSRF guard). Errors: `{ message, errors? }`.
Roles: A admin, S supervisor, O operator, C citizen, G guest.

## Public
| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/health` | all | |
| GET | `/public/options` | all | active categories (with SLA) + districts |
| POST | `/public/complaints` | G, C | **multipart**: `title, description, category_id, region_id, location_detail, incident_date, is_anonymous, reporter_name?, reporter_email?, website (honeypot, must be empty), files[] (≤3)` → 201 `{ticket, tracking_code, due_date}`; staff accounts 403; 429 after 5/h per IP |
| POST | `/public/track` | all | `{ticket, code}` → public view + timeline; 404 for unknown/wrong; 429 after 10/min per IP |
| GET | `/public/stats` | all | totals, by_status, by_category, by_region, monthly (12), avg_resolution_days, sla_compliance_pct |
| GET | `/public/demo-tickets` | all | demo mode only: 2 seeded tickets |

## Auth
`POST /auth/login {email,password}` · `POST /auth/register {name,email,password,password_confirmation,website}` (always role citizen, 5/h per IP) ·
`POST /auth/logout` · `GET /auth/me` · `POST /auth/password {current_password,password,password_confirmation}`

## Staff (A S O)
| Method | Path | Notes |
|---|---|---|
| GET | `/complaints?q&status&category_id&region_id&priority&assigned=me\|unassigned&overdue=1&sort=newest\|oldest\|due&page` | O limited to assigned |
| GET | `/complaints/export?…` | ≤ 5,000 rows, logged |
| GET | `/complaints/officers` | A S — active operators with open counts |
| GET | `/complaints/:id` | full detail + timeline (internal included) + attachments + `actions` allowed for the caller |
| POST | `/complaints/:id/verify` | A S, `baru` → `diverifikasi`: `{assigned_to, priority, message?}` |
| POST | `/complaints/:id/assign` | A S, open & not `baru`: `{assigned_to, priority}` |
| POST | `/complaints/:id/reject` | A S, `baru`/`diverifikasi`: `{message}` (public) |
| POST | `/complaints/:id/start` | assignee or A S, `diverifikasi` → `diproses` |
| POST | `/complaints/:id/resolve` | assignee or A S, `diproses` → `selesai`: `{message}` (public) |
| POST | `/complaints/:id/responses` | public response `{message}` |
| POST | `/complaints/:id/notes` | internal note `{message}` |
Workflow violations → 409; wrong officer → 403.

## Citizen (C)
`GET /my/complaints?page` · `GET /my/complaints/:id` (public timeline only, `can_comment`) · `POST /my/complaints/:id/comments {message}`

## Attachments
`GET /attachments/:id/download` — A S, assigned O, or reporting C; `attachment`, `nosniff`, `no-store`.

## Dashboard & master & admin
`GET /dashboard` (role-specific) · `GET|POST|PUT|DELETE /categories[/:id]` and `/regions[/:id]` (read A S O, write A; delete in use → 409) ·
`/users` CRUD (A) · `GET /activity-logs?q&action&from&to&page` (A) ·
`POST /setup/migrate`, `POST /setup/seed[?force=1]` (Bearer `SETUP_TOKEN`) · `POST /setup/demo-reset` (A, `DEMO_MODE=true`)
