import '../styles/app.css';
import { api, ApiError } from '../lib/api';
import { $, emptyState, formatDate, html, setHtml, withLoading } from '../lib/dom';
import { mountPublic } from '../lib/layout';
import { statusBadge, timeline } from '../lib/ui';

mountPublic('lacak');
const form = $<HTMLFormElement>('#track-form')!;
const ticket = $<HTMLInputElement>('#ticket')!;
const code = $<HTMLInputElement>('#code')!;
const result = $('#track-result')!;

// Demo links carry only the (non-secret) ticket; the shared demo code is filled in here.
const demo = new URLSearchParams(location.search).get('demo');
if (demo && /^LW-\d{6}-[A-Z2-9]{5}$/.test(demo)) {
  ticket.value = demo;
  code.value = 'WARGA234';
  history.replaceState(null, '', location.pathname);
}

async function track() {
  await withLoading($<HTMLButtonElement>('#track-submit'), async () => {
    try {
      const { data: c } = await api('/public/track', { method: 'POST', body: { ticket: ticket.value, code: code.value } });
      setHtml(
        result,
        html`<div class="card"><div class="card-body">
          <div class="d-flex flex-wrap justify-content-between gap-2 mb-3">
            <div><div class="mono text-muted">${c.ticket}</div><h2 class="h5 mb-1">${c.title}</h2><div class="small text-muted">${c.category_name} · ${c.region_name}</div></div>
            <div class="text-end">${statusBadge(c.status)}<div class="small text-muted mt-1">Target: ${formatDate(c.due_date)}</div></div>
          </div>
          <dl class="dl-grid mb-4">
            <div><dt>Dikirim</dt><dd>${formatDate(c.created_at)}</dd></div>
            <div><dt>Diselesaikan</dt><dd>${c.resolved_at ? formatDate(c.resolved_at) : '—'}</dd></div>
            <div><dt>Lampiran</dt><dd>${c.attachment_count} berkas</dd></div>
          </dl>
          <h3 class="h6">Riwayat penanganan</h3>
          ${timeline(c.timeline)}
        </div></div>`,
      );
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Gagal melacak laporan.';
      setHtml(result, html`<div class="card">${emptyState('search', message, 'Periksa kembali nomor tiket dan kode pelacakan.')}</div>`);
    }
  });
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  track();
});
if (demo && ticket.value) track();
