import '../styles/app.css';
import { api } from '../lib/api';
import { $, html, setHtml } from '../lib/dom';
import { mountPublic } from '../lib/layout';
import { applyOverrides } from '../lib/site-overrides';

// Texts are applied synchronously (before the headline animation); the photo follows once IndexedDB answers.
void applyOverrides();
mountPublic('home');

/** Icon per seeded category name; unknown categories fall back to a generic speech bubble. */
const CATEGORY_ICON: Record<string, string> = {
  'Jalan & Jembatan': 'signpost-split-fill',
  'Kebersihan & Sampah': 'trash3-fill',
  'Penerangan Jalan Umum': 'lightbulb-fill',
  'Drainase & Banjir': 'water',
  'Pelayanan Administrasi': 'file-earmark-text-fill',
  Kesehatan: 'heart-pulse-fill',
  Pendidikan: 'mortarboard-fill',
  'Ketertiban Umum': 'cone-striped',
};

const [stats, options] = await Promise.all([api('/public/stats').catch(() => null), api('/public/options').catch(() => null)]);

if (stats) {
  const t = stats.totals;
  const sla = t.sla_compliance_pct === null ? '—' : `${t.sla_compliance_pct}%`;
  $('#hero-total')!.textContent = String(t.total);
  $('#hero-sla')!.textContent = sla;
  const rows: [unknown, string][] = [
    [t.total, 'laporan masuk'],
    [t.open, 'sedang ditangani'],
    [t.resolved, 'sudah selesai'],
    [sla, 'tepat waktu (12 bln)'],
  ];
  setHtml($('#home-stats'), html`${rows.map(([v, l]) => html`<div><b>${v}</b><span>${l}</span></div>`)}`);
}

if (options) {
  setHtml(
    $('#home-categories'),
    html`${options.categories.map(
      (c: any, i: number) => html`<div class="col-6 col-md-4 col-lg-3"><a class="service-tile" href="/lapor.html">
        <span class="ico tone-${i % 8}"><i class="bi bi-${CATEGORY_ICON[c.name] ?? 'chat-square-text-fill'}" aria-hidden="true"></i></span>
        <span class="name">${c.name}</span><span class="desc">${c.description ?? ''}</span>
        <span class="sla"><i class="bi bi-clock me-1" aria-hidden="true"></i>Maks. ${c.sla_days} hari</span></a></div>`,
    )}`,
  );
}

// Two seeded tickets for the tracking demo (synthetic data, shared demo code).
api('/public/demo-tickets')
  .then((r) => setHtml($('#demo-tickets'), html`${r.data.map((t: string) => html`<a class="btn btn-light mono" href="/lacak.html?demo=${t}">${t}</a>`)}`))
  .catch(() => undefined);
