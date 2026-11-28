# Open-Source Attributions — LaporWarga

Versions as installed in `package-lock.json` on 2026-11-27. No source code was copied from other repositories;
all listed packages are used as dependencies under their licenses.

## Runtime (shipped to the browser or the worker)
| Package | Version | License | Used for |
|---|---|---|---|
| hono | 4.13.23 | MIT | API router / middleware (worker + Node) |
| zod | 4.6.7 | MIT | Input validation (shared by API and UI) |
| bootstrap | 5.3.9 | MIT | UI components and grid |
| @popperjs/core | 2.11.8 | MIT | Bootstrap positioning dependency |
| bootstrap-icons | 1.13.2 | MIT | Icons |
| chart.js | 4.6.2 | MIT | Dashboard charts |
| write-excel-file | 4.1.1 | MIT | XLSX generation in the browser |
| @fontsource/manrope | 5.3.0 | OFL-1.1 (font) / MIT (package) | Self-hosted typeface |
| gsap (+ ScrollTrigger) | 3.15.1 | GSAP Standard "No Charge" License (https://gsap.com/standard-license) | Page motion |

## Development / build / test only
| Package | Version | License |
|---|---|---|
| vite | 8.4.0 | MIT |
| typescript | 7.0.2 | Apache-2.0 |
| esbuild | 0.28.2 | MIT |
| vitest | 5.1.2 | MIT |
| tsx | 4.23.15 | MIT |
| @hono/node-server | 2.1.11 | MIT |
| mysql2 | 3.24.6 | MIT |
| @cloudflare/workers-types | 5.20261127.1 | MIT OR Apache-2.0 |
| @types/bootstrap, @types/node | — | MIT |

## Tools

- MariaDB 10.4.32 from the local XAMPP install (GPL-2.0) — used only to run the test suite against a MySQL-family engine.
- Spacefast CLI 0.10.0 (`npx spacefast`) — deployment tooling.

## Photos
| File | Author | Source | License |
|---|---|---|---|
| `public/img/hero.webp` | Muhammad Syafi Al-adam | https://unsplash.com/photos/people-walking-on-park-near-high-rise-buildings-during-daytime-xbaaMKy99xk | Unsplash License (free use, no attribution required; credited anyway) |
