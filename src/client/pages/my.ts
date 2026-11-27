import { api } from '../lib/api';
import { $, emptyState, formatDateTime, html, loadingRows, pagination, setHtml } from '../lib/dom';
import { mountApp } from '../lib/layout';
import { statusBadge } from '../lib/ui';

await mountApp('my', ['citizen']);
const rows = $('#rows')!;
const empty = $('#empty')!;
const pager = $('#pager')!;
let page = 1;

async function load() {
  setHtml(rows, loadingRows(4, 3));
  pager.replaceChildren();
  try {
    const r = await api('/my/complaints', { query: { page } });
    setHtml(
      rows,
      html`${r.data.map(
        (c: any) => html`<tr>
          <td data-label="Tiket"><a class="mono" href="/app/my-complaint.html?id=${c.id}">${c.ticket}</a></td>
          <td data-label="Laporan"><a class="cell-strong text-decoration-none" href="/app/my-complaint.html?id=${c.id}">${c.title}</a><div class="small text-muted">${c.category_name} · ${c.region_name}</div></td>
          <td data-label="Status">${statusBadge(c.status)}</td>
          <td data-label="Diperbarui" class="small">${formatDateTime(c.updated_at)}</td></tr>`,
      )}`,
    );
    setHtml(empty, r.data.length ? html`` : emptyState('chat-square-text', 'Belum ada laporan.', 'Klik "Buat Laporan" untuk mengirim laporan pertama Anda.'));
    pager.append(pagination(r.meta, (p) => ((page = p), load())));
  } catch (error) {
    setHtml(rows, html``);
    setHtml(empty, emptyState('exclamation-triangle', 'Gagal memuat laporan.', (error as Error).message));
  }
}
load();
