# LaporWarga — Database Design

Source of truth: `src/server/db/migrations.ts` (4 versioned migrations, rendered for MySQL or SQLite).

```mermaid
erDiagram
  categories ||--o{ complaints : ""
  regions    ||--o{ complaints : ""
  users      |o--o{ complaints : "reporter_user_id"
  users      |o--o{ complaints : "assigned_to"
  complaints ||--o{ complaint_updates : "timeline"
  users      |o--o{ complaint_updates : "author"
  complaints ||--o{ attachments : ""
  attachments ||--|| attachment_files : "bytes"
  users      ||--o{ sessions : ""
  users      |o--o{ activity_logs : ""
```

| Table | Key columns / constraints |
|---|---|
| `categories` | `name` UNIQUE, `sla_days` 1–90, `is_active` (inactive = hidden from the form, kept for history) |
| `regions` | `code` UNIQUE, `name` UNIQUE (fictional districts) |
| `users` | `email` UNIQUE, `role` ∈ admin/supervisor/operator/citizen, `is_active` |
| `complaints` | `ticket` UNIQUE, `tracking_code_hash` (SHA-256), FK category/region (RESTRICT), reporter & assignee (SET NULL), `is_anonymous`, `status`, `priority`, `due_date`, `verified_at`, `resolved_at` |
| `complaint_updates` | `kind` ∈ status/response/note/assignment/comment, `visibility` ∈ public/internal, `from_status`/`to_status`, `message` |
| `attachments` / `attachment_files` | metadata (mime by signature, size, sha256) / base64 bytes, CASCADE with the complaint |
| `sessions`, `rate_limits`, `activity_logs` | as in SIMPEG; `rate_limits` keys: `email|ip` (login), `submit|ip`, `register|ip`, `track|ip` |

Indexes: `complaints(status, created_at)`, `(assigned_to, status)`, `category_id`, `region_id`, `reporter_user_id`, `due_date`;
`complaint_updates(complaint_id, created_at)`; `attachments(complaint_id)`; `rate_limits(throttle_key, attempted_at)`.

## Synthetic data (`src/server/db/seed.ts`)
Deterministic: 8 categories with SLA, 8 fictional districts, 16 users (4 demo accounts + 2 more officers + 10 citizens),
220 reports spread over 12 months (older ones mostly closed, ~22 % resolved after the SLA), ~1,080 timeline entries.
All seeded reports share the demo tracking code `WARGA234` (documented); new reports get random codes.
Bulk inserts are chunked to ≤ 256 bound parameters (Spacefast broker limit).
