# LaporWarga — Design System "Service Counter"

Redesigned 2026-11-27. Source of direction: `design-system/laporwarga/MASTER.md` (ui-ux-pro-max: Government/Public Service,
Accessible & Ethical style, high-contrast slate + service blue, Atkinson Hyperlegible) and the vectorlab anti-slop rules.
The citizen side behaves like a service counter: one column, one task per screen, large legible type, an obvious next step.
Staff work under a dark task bar. It deliberately shares no shell with SatuData Daerah (editorial masthead) or SIMPEG Lite (sidebar).

## Tokens (`src/client/styles/app.css`)
| Token | Value | Use | Contrast |
|---|---|---|---|
| slate-900 | `#0f172a` | headings, staff task bar, footer rule, step-number rules | 17.9:1 on white |
| slate-600 | `#475569` | secondary text | 7.6:1 |
| blue | `#0369a1` | primary buttons, links, step numerals, chart series | white on blue 5.9:1 |
| yellow focus | `#fde047` + slate ring | focus indicator on light and dark surfaces | — |
| status tags | baru `#1d4ed8`, diverifikasi `#6b21a8`, diproses `#854d0e`, selesai `#166534`, ditolak `#991b1b` on tinted white | outlined uppercase tags | 6.2–8.1:1 |

Type: **Atkinson Hyperlegible** 400/700 for everything; body 17px, line-height 1.6. Radius 6px. No shadows except a 3px
bottom edge on primary buttons (pressable affordance).

## Layout and components
- **Public header**: logo + text links (Buat laporan · Lacak · Statistik · Masuk), active link underlined in blue. Content column 760px.
- **Home**: plain-language headline, two actions (Buat laporan / Lacak laporan saya), "dalam angka" figures with a dark left rule,
  numbered steps (large blue numerals), service list with SLA days, demo tickets as plain buttons.
- **Staff shell**: dark task bar (brand, task links, user + Keluar); below 992px the links collapse behind a "Menu" button
  (`aria-expanded`, Escape closes).
- **Status**: outlined square tags whose word carries the meaning (not colour alone).
- **Ticket receipt**: dark-bordered slip with the ticket number in monospace.
- Timeline markers are squares; internal notes use a yellow left rule.

## Anti-slop check (2026-11-27)
No `radial-gradient`, `backdrop-filter`, `rounded-pill` or icon circles in `src`, `scripts` or generated HTML. Decorative icons removed
from buttons in the shell; functional icons (password toggle) kept. Tables keep row dividers and headers.
