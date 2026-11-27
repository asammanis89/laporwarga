# LaporWarga — Deployment (Spacefast)

> **DEPLOYED and verified 2026-11-27** — https://laporwarga-demo.space.fast/ (Space `laporwarga-demo`, team `ardha-team`,
> public, `noindex`).

Same procedure as SIMPEG Lite (`../../01-simpeg-lite/docs/DEPLOYMENT.md`), with this project's names:

```bash
cd projects/02-laporwarga
npm ci && npm run typecheck && npm test && npm run build
npx spacefast publish ./dist --prebuilt --team ardha-team --slug laporwarga-demo --name "LaporWarga (Demo Portofolio)" --access public --noindex
node -e "process.stdout.write(require('crypto').randomBytes(24).toString('hex'))" > .setup-token   # git-ignored
npx spacefast env set SETUP_TOKEN --secret --value-from-stdin --space laporwarga-demo < .setup-token
npx spacefast env set DEMO_MODE true --space laporwarga-demo
npx spacefast env set DB_DIALECT mysql --space laporwarga-demo
curl -X POST https://laporwarga-demo.space.fast/api/setup/seed -H "Authorization: Bearer $(cat .setup-token)" -H "X-Requested-With: fetch"
```
Later updates: `npm run build && npx spacefast publish ./dist --prebuilt --space laporwarga-demo`.

## Verification (2026-11-27)
| Check | Result |
|---|---|
| `/api/health` | ✔ |
| Seed | ✔ 8 categories, 8 districts, 16 users, 220 reports, 1,084 timeline entries |
| Public stats | ✔ totals 220, avg resolution 6.7 days, SLA compliance 74.4 % |
| Citizen submission with PDF → tracking (right code 200, wrong 404) | ✔ |
| Supervisor verify → officer start / internal note / resolve | ✔ |
| Citizen view: *selesai*, internal note not visible, attachment download byte-identical | ✔ |
| Citizen → staff list | ✔ 403 |
| Headers: CSP on pages, `Cache-Control: no-store` on API | ✔ |
| Clean URLs (`/lapor.html` → 308 → `/lapor` 200), logo asset | ✔ |
| Demo reset after testing | ✔ dataset restored |
