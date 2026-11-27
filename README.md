# LaporWarga

**Layanan pengaduan & aspirasi warga** — public complaint submission with ticket + tracking code, verification and
assignment workflow, internal notes vs public responses, SLA tracking, public transparency statistics.

> ⚠️ **Independent portfolio demonstration.** Not an official government system, not affiliated with SP4N-LAPOR! or any
> institution. Region names ("Kabupaten Contoh" districts), people and reports are **synthetic**. Do not submit real personal data.

| | |
|---|---|
| Status | DEPLOYED (verified 2026-11-27, see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)) |
| Live demo | https://laporwarga-demo.space.fast/ |
| Stack | TypeScript · Hono · zod · Vite · Bootstrap 5.3 · Chart.js · write-excel-file |
| Runtime | Spacefast Functions (worker) + static CDN; Node 22 locally |
| Database | Space DB via D1 API (MySQL); SQLite locally; tested on SQLite and MariaDB |
| Tests | 36 tests, passing on SQLite and MariaDB 10.4 ([docs/TEST_REPORT.md](docs/TEST_REPORT.md)) |

## Features
- Public report form (guest, anonymous, or signed-in citizen), evidence upload (≤ 3 × 2 MB PDF/JPG/PNG), honeypot + rate limit
- Ticket `LW-YYMMDD-XXXXX` and a one-time 8-character tracking code (only its hash is stored)
- Public tracking page (ticket + code) showing status and public timeline only
- Workflow: **baru → diverifikasi → diproses → selesai**, or **ditolak**; supervisor verifies/assigns/rejects, officer handles
- Internal notes (staff only) vs public responses; citizens can add follow-up information
- SLA per category, due dates, overdue highlighting and filters
- Staff list with search/filters/pagination and Excel export; operators see only their assignments
- Role dashboards: supervisor/admin (queue, workload, statistics), officer (own queue), citizen (own reports)
- Public statistics: 12-month trend, status, category, district, average resolution time, SLA compliance
- Categories & districts master data, account management, citizen self-registration, audit log, demo reset

## Demo accounts
Password for all: `Demo12345`
| Role | Email |
|---|---|
| Administrator | `admin@laporwarga-demo.test` |
| Supervisor | `supervisor@laporwarga-demo.test` |
| Petugas (operator) | `petugas@laporwarga-demo.test` |
| Warga (citizen) | `warga@laporwarga-demo.test` |

Every seeded report can be tracked with the demo code `WARGA234` (the landing page links two tickets).
Reports you submit yourself get their own random tracking code.

## Run locally
```bash
npm install
npm run dev          # API http://127.0.0.1:8788 (SQLite, auto-migrate + seed) + web http://localhost:5174
```

## Quality gates
```bash
npm run typecheck && npm test && npm run build && npm audit
TEST_MYSQL_URL=mysql://user:pass@127.0.0.1:3307/laporwarga_test npm test
```

## Documentation
[Product spec](docs/PRODUCT_SPEC.md) · [Architecture](docs/ARCHITECTURE.md) · [Database](docs/DATABASE_DESIGN.md) ·
[API](docs/API_DOCUMENTATION.md) · [Design system](docs/DESIGN_SYSTEM.md) · [User guide (ID)](docs/USER_GUIDE.md) ·
[Test report](docs/TEST_REPORT.md) · [Security review](docs/SECURITY_REVIEW.md) · [Deployment](docs/DEPLOYMENT.md) ·
[Attributions](OPEN_SOURCE_ATTRIBUTIONS.md)

## License
No license chosen yet — the author should add a `LICENSE` file before publishing the repository.
