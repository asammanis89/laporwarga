import '../styles/app.css';
import { api } from '../lib/api';
import { $, html, setHtml } from '../lib/dom';
import { mountPublic } from '../lib/layout';
import { statCard } from '../lib/ui';

mountPublic('home');

const [stats, options] = await Promise.all([api('/public/stats').catch(() => null), api('/public/options').catch(() => null)]);

if (stats) {
  setHtml(
    $('#home-stats'),
    html`${statCard('inboxes', 'navy', stats.totals.total, 'Total laporan')}
      ${statCard('hourglass-split', 'saffron', stats.totals.open, 'Sedang ditangani')}
      ${statCard('check2-circle', 'green', stats.totals.resolved, 'Selesai')}
      ${statCard('speedometer2', 'red', stats.totals.sla_compliance_pct === null ? '—' : `${stats.totals.sla_compliance_pct}%`, 'Selesai tepat waktu (12 bln)')}`,
  );
}

if (options) {
  setHtml(
    $('#home-categories'),
    html`<ul class="list-group list-group-flush">${options.categories.map(
      (c: any) => html`<li class="list-group-item d-flex justify-content-between gap-3 px-0">
        <div><div class="fw-semibold">${c.name}</div><div class="small text-muted">${c.description ?? ''}</div></div>
        <span class="badge badge-role align-self-center text-nowrap">${c.sla_days} hari</span></li>`,
    )}</ul>`,
  );
}

// Two seeded tickets for the tracking demo (synthetic data, shared demo code).
api('/public/demo-tickets')
  .then((r) =>
    setHtml(
      $('#demo-tickets'),
      html`${r.data.map((t: string) => html`<a class="btn btn-light border mono text-start" href="/lacak.html?demo=${t}"><i class="bi bi-ticket-perforated me-2" aria-hidden="true"></i>${t}</a>`)}`,
    ),
  )
  .catch(() => undefined);
