import { api } from '../lib/api';
import { $, emptyState, formatBytes, formatDate, html, setHtml, showFormErrors, toast, withLoading } from '../lib/dom';
import { mountApp } from '../lib/layout';
import { statusBadge, timeline } from '../lib/ui';

await mountApp('my', ['citizen']);
const id = Number(new URLSearchParams(location.search).get('id'));
const detail = $('#detail')!;

async function load() {
  try {
    const { data: c, can_comment } = await api(`/my/complaints/${id}`);
    $('#crumb')!.textContent = c.ticket;
    setHtml(
      detail,
      html`<div class="row g-3">
        <div class="col-lg-8"><div class="card mb-3"><div class="card-body">
          <div class="d-flex justify-content-between flex-wrap gap-2 mb-2"><span class="mono text-muted">${c.ticket}</span>${statusBadge(c.status)}</div>
          <h1 class="h4">${c.title}</h1>
          <p style="white-space: pre-wrap">${c.description}</p>
          <dl class="dl-grid">
            <div><dt>Kategori</dt><dd>${c.category_name}</dd></div><div><dt>Kecamatan</dt><dd>${c.region_name}</dd></div>
            <div><dt>Lokasi</dt><dd>${c.location_detail}</dd></div><div><dt>Target selesai</dt><dd>${formatDate(c.due_date)}</dd></div>
          </dl></div></div>
          <div class="card"><div class="card-header">Riwayat penanganan</div><div class="card-body">${timeline(c.timeline)}</div></div>
        </div>
        <div class="col-lg-4">
          ${can_comment
            ? html`<form class="card mb-3" id="comment-form" novalidate><div class="card-header">Tambahan informasi</div><div class="card-body">
                <label class="form-label visually-hidden" for="message">Pesan</label>
                <textarea class="form-control mb-2" id="message" name="message" rows="4" maxlength="2000" placeholder="Informasi tambahan untuk petugas"></textarea>
                <button class="btn btn-primary w-100" id="comment-submit">Kirim</button></div></form>`
            : html`<div class="alert alert-light border small">Laporan sudah ditutup.</div>`}
          <div class="card"><div class="card-header">Lampiran</div>
            ${c.attachments.length
              ? html`<ul class="list-group list-group-flush">${c.attachments.map((a: any) => html`<li class="list-group-item d-flex justify-content-between align-items-center"><span class="small text-truncate">${a.original_name} · ${formatBytes(Number(a.size_bytes))}</span><a class="btn btn-sm btn-light" href="/api/attachments/${a.id}/download" aria-label="Unduh ${a.original_name}"><i class="bi bi-download"></i></a></li>`)}</ul>`
              : html`<div class="card-body small text-muted">Tidak ada lampiran.</div>`}
          </div>
        </div></div>`,
    );
    const form = $<HTMLFormElement>('#comment-form');
    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      await withLoading($<HTMLButtonElement>('#comment-submit'), async () => {
        try {
          toast((await api(`/my/complaints/${id}/comments`, { method: 'POST', body: { message: $<HTMLTextAreaElement>('#message')!.value } })).message);
          await load();
        } catch (error) {
          showFormErrors(form, error);
        }
      });
    });
  } catch (error) {
    setHtml(detail, html`<div class="card">${emptyState('exclamation-triangle', (error as Error).message)}</div>`);
  }
}
load();
