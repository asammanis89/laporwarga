# LaporWarga — Security Review

Reviewed 2026-11-27 (self-review, not a third-party pentest). Base controls are shared with SIMPEG Lite
(PBKDF2 passwords, hashed session tokens, HttpOnly/Secure/SameSite cookies, CSRF header + Origin check, parameterised SQL,
escaping `html` templating, CSP via `public/_headers`, generic 500s, `no-store` API responses, demo-account protection).

## Public-facing risks specific to a complaint portal
| Risk | Control | Evidence |
|---|---|---|
| Spam / flooding submissions | 5 submissions per IP per hour (DB rate limiter), honeypot field, size limits (7 MB request, 2 MB/file, 3 files) | tests `rejects bots…`, `accepts PDF evidence…` |
| Ticket enumeration / brute-forcing codes | ~39-bit random code, stored as SHA-256, identical 404 for unknown ticket vs wrong code, 10 attempts/min per IP | tests `answers wrong code and unknown ticket identically…` |
| Leaking internal notes or reporter identity | public views select `visibility='public'` only; anonymous reports store no name/email and staff see "Anonim" | tests `shows status + public timeline…`, `hides the identity of anonymous reporters…` |
| Officers reading others' reports (IDOR) | operator scope in SQL + `assertStaffAccess` on detail, actions and downloads | tests `refuses…`, attachment authz test |
| Invalid workflow transitions | central `canPerform`, 409 otherwise; transitions are transactional | workflow tests |
| Malicious uploads | type by magic bytes (PDF/PNG/JPEG), sanitised filenames, served as `attachment` + `nosniff`, never inline | upload tests |
| Self-registration privilege escalation | role fixed to `citizen` server-side; 5 registrations/h per IP | test `client cannot choose role` |
| Tracking code in logs or URLs | audit redacts `tracking_code`/`code`; demo links pass only the ticket | test `audit log never contains tracking hashes` |
| Staff filing fake citizen reports | staff accounts get 403 on submission | test |

## Accepted risks
- IP-based limits can be bypassed by rotating IPs; acceptable for a demo behind Spacefast's edge protection.
- All seeded reports share the published demo code `WARGA234` (synthetic data, documented); real submissions get random codes.
- Uploaded files on the public demo are visible to staff accounts that anyone can use (shared demo credentials); the UI warns not to upload real documents and admin reset clears them.
- No CAPTCHA (honeypot + rate limits only).

## Findings fixed during development
1. Hero decoration overlapped text (UI, not security).
2. Demo tracking links were changed to carry only the ticket; the tracking code never appears in a URL.

`npm audit`: 0 vulnerabilities (2026-11-27).
