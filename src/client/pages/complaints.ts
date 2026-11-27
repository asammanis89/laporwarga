import { STATUS_LABELS } from '../../shared/constants';
import { api } from '../lib/api';
import { $, emptyState, html, loadingRows, options, pagination, setHtml, showError, toast, withLoading } from '../lib/dom';
import { mountApp } from '../lib/layout';
import { dueCell, priorityBadge, statusBadge } from '../lib/ui';

const { user } = await mountApp('complaints', ['admin', 'supervisor', 'operator']);
const form = $<HTMLFormElement>('#filters')!;
const rows = $('#rows')!;
const empty = $('#empty')!;
const pager = $('#pager')!;
if (user.role === 'operator') $('#list-sub')!.textContent = 'Laporan yang ditugaskan kepada Anda.';

const [cats, regs] = await Promise.all([api('/categories'), api('/regions')]);
setHtml($('#f-status'), options(Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label })), undefined, 'Semua status'));
setHtml($('#f-category'), options(cats.data.map((c: any) => ({ value: c.id, label: c.name })), undefined, 'Semua kategori'));
setHtml($('#f-region'), options(regs.data.map((r: any) => ({ value: r.id, label: r.name })), undefined, 'Semua kecamatan'));

/** URL ↔ API query: the "Tampilkan" select maps to overdue / assigned filters. */
function current(): Record<string, string> {
  return Object.fromEntries([...new URLSearchParams(location.search).entries()].filter(([, v]) => v));
}
function toApiQuery(f: Record<string, string>) {
  const { extra, ...rest } = f;
  if (extra === 'overdue') return { ...rest, overdue: '1' };
  if (extra === 'unassigned' || extra === 'me') return { ...rest, assigned: extra };
  return rest;
}
function fill() {
  const f = current();
  for (const el of Array.from(form.elements) as HTMLInputElement[]) if (el.name) el.value = f[el.name] ?? '';
}
function push(next: Record<string, string>) {
  const params = new URLSearchParams(Object.entries(next).filter(([, v]) => v));
  history.replaceState(null, '', `${location.pathname}${params.toString() ? `?${params}` : ''}`);
  load();
}

let req = 0;
async function load() {
  const id = ++req;
  setHtml(rows, loadingRows(7));
  setHtml(empty, html``);
  pager.replaceChildren();
  try {
    const r = await api('/complaints', { query: toApiQuery(current()) });
    if (id !== req) return;
    setHtml(
      rows,
      html`${r.data.map(
        (c: any) => html`<tr>
          <td data-label="Tiket"><a class="mono" href="/app/complaint.html?id=${c.id}">${c.ticket}</a></td>
          <td data-label="Laporan"><a class="cell-strong text-decoration-none" href="/app/complaint.html?id=${c.id}">${c.title}</a><div class="small text-muted">${c.category_name}</div></td>
          <td data-label="Kecamatan">${c.region_name}</td>
          <td data-label="Status">${statusBadge(c.status)}</td>
          <td data-label="Prioritas">${priorityBadge(c.priority)}</td>
          <td data-label="Petugas">${c.assignee_name ?? html`<span class="text-muted small">Belum</span>`}</td>
          <td data-label="Batas waktu">${dueCell(c.due_date, c.status, r.today)}</td></tr>`,
      )}`,
    );
    if (!r.data.length) setHtml(empty, emptyState('inboxes', 'Tidak ada laporan yang cocok.', 'Ubah filter pencarian.'));
    pager.append(pagination(r.meta, (p) => push({ ...current(), page: String(p) })));
  } catch (error) {
    setHtml(rows, html``);
    setHtml(empty, emptyState('exclamation-triangle', 'Gagal memuat laporan.', (error as Error).message));
  }
}

let t: number | undefined;
form.addEventListener('input', (e) => {
  window.clearTimeout(t);
  const apply = () => push({ ...(Object.fromEntries(new FormData(form).entries()) as Record<string, string>), page: '' });
  if ((e.target as HTMLInputElement).name === 'q') t = window.setTimeout(apply, 350);
  else apply();
});
form.addEventListener('submit', (e) => e.preventDefault());
form.addEventListener('reset', () => setTimeout(() => push({}), 0));

$('#export-xlsx')!.addEventListener('click', async (e) => {
  await withLoading(e.currentTarget as HTMLButtonElement, async () => {
    try {
      const r = await api('/complaints/export', { query: toApiQuery(current()) });
      if (!r.data.length) return toast('Tidak ada data untuk diekspor.', 'warning');
      const { exportComplaintsExcel } = await import('../lib/exporters');
      await exportComplaintsExcel(r.data, r.generated_at);
      toast(`${r.data.length} laporan diekspor.`);
    } catch (error) {
      showError(error);
    }
  });
});

fill();
load();
