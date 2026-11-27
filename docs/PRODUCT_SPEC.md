# LaporWarga — Product Specification

> Independent portfolio demonstration. Not SP4N-LAPOR! and not connected to any government system. Synthetic data only.

## 1. Problem
Citizens report everyday problems (broken roads, garbage, street lights, slow services) through scattered channels.
Reports get lost, reporters cannot see progress, and the agency cannot measure response time or workload.

## 2. Users and roles
| Role | Code | Can do |
|---|---|---|
| Guest | — | Submit a report (named or anonymous), track it with ticket + code, view public statistics |
| Warga (citizen) | `citizen` | Same as guest + "Laporan Saya" list/detail, add follow-up info, download own attachments; self-registration |
| Petugas (officer) | `operator` | See and handle **only reports assigned to them**: start, internal notes, public responses, resolve |
| Supervisor | `supervisor` | All reports: verify + assign + priority, re-assign, reject; everything an officer can do |
| Administrator | `admin` | Supervisor rights + categories/districts write, accounts, audit log, demo reset |

## 3. Workflow
```mermaid
stateDiagram-v2
  [*] --> baru: submitted (guest / citizen)
  baru --> diverifikasi: verify + assign officer + priority (supervisor/admin)
  baru --> ditolak: reject with public reason (supervisor/admin)
  diverifikasi --> diproses: start (assigned officer or supervisor/admin)
  diverifikasi --> ditolak: reject
  diproses --> selesai: resolve with public answer
  selesai --> [*]
  ditolak --> [*]
```
Due date = submission date + category SLA days. Open reports past the due date are "overdue".

## 4. User stories & acceptance criteria
**US1 Submit.** As a citizen I submit a report without an account.
- AC: title ≥ 10, description ≥ 30 chars, category, district, location, incident date not in the future; name required unless anonymous;
  ≤ 3 files, each ≤ 2 MB, PDF/JPG/PNG by signature; 6th submission from the same IP within an hour → 429; honeypot filled → 422;
  response shows ticket + tracking code once; only the code's SHA-256 is stored.

**US2 Track.** As a reporter I track my report.
- AC: correct ticket + code → status, category, district, due date, public timeline; wrong code and unknown ticket give the same 404;
  11th attempt per minute per IP → 429; never shows reporter identity or internal notes.

**US3 Verify & assign.** As a supervisor I verify a new report and assign an officer with a priority.
- AC: only `baru` reports; officer must be an active operator; status, assignment and public message are written in one transaction.

**US4 Handle.** As an officer I handle my assigned reports.
- AC: other officers' reports → 403; start only from `diverifikasi`; resolve only from `diproses` with a public answer ≥ 5 chars;
  internal notes never reach citizens or the public tracker.

**US5 Reject.** As a supervisor I reject an out-of-scope report with a reason visible to the reporter.

**US6 Follow up.** As a signed-in citizen I add information to my open report; closed reports refuse comments.

**US7 Anonymity.** Anonymous reports store no name/email and show "Anonim" to all staff.

**US8 Transparency.** Anyone sees live statistics: totals, open, average resolution days, SLA compliance (12 months), monthly trend,
per status, category and district.

**US9 Oversight.** Admin sees an audit log of logins, submissions, workflow actions, downloads and exports (tracking codes never logged).

## 5. Non-functional
Security and privacy per `SECURITY_REVIEW.md`; responsive (375 px – desktop); accessible forms and charts (hidden data tables);
public pages work without JavaScript errors for guests; no tracking code in URLs.

## 6. Out of scope
Email/SMS notifications, geolocation/maps (planned in Project 07), automatic category detection, integration with official platforms.
