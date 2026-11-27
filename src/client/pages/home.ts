import '../styles/app.css';
import { api } from '../lib/api';
import { $, html, setHtml } from '../lib/dom';
import { mountPublic } from '../lib/layout';

mountPublic('home');

const [stats, options] = await Promise.all([api('/public/stats').catch(() => null), api('/public/options').catch(() => null)]);

if (stats) {
  const t = stats.totals;
  const rows: [unknown, string][] = [
    [t.total, 'laporan masuk'],
    [t.open, 'sedang ditangani'],
    [t.resolved, 'sudah selesai'],
    [t.sla_compliance_pct === null ? '—' : `${t.sla_compliance_pct}%`, 'selesai tepat waktu (12 bulan terakhir)'],
  ];
  setHtml($('#home-stats'), html`${rows.map(([v, l]) => html`<div><dt>${l}</dt><dd>${v}</dd></div>`)}`);
}

if (options) {
  setHtml(
    $('#home-categories'),
    html`${options.categories.map((c: any) => html`<div><dt>${c.name}<span>${c.description ?? ''}</span></dt><dd>${c.sla_days} hari</dd></div>`)}`,
  );
}

// Two seeded tickets for the tracking demo (synthetic data, shared demo code).
api('/public/demo-tickets')
  .then((r) => setHtml($('#demo-tickets'), html`${r.data.map((t: string) => html`<a class="btn btn-light mono" href="/lacak.html?demo=${t}">${t}</a>`)}`))
  .catch(() => undefined);
