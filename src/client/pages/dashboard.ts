import { STATUS_LABELS, type Status } from '../../shared/constants';
import { api } from '../lib/api';
import { $, confirmDialog, emptyState, formatDateTime, html, raw, setHtml, showError, withLoading } from '../lib/dom';
import { mountApp } from '../lib/layout';
import { renderStats } from '../lib/stats-view';
import { dueCell, priorityBadge, statCard, statusBadge } from '../lib/ui';

const { user } = await mountApp('dashboard');
const body = $('#dash-body')!;

function queueTable(rows: any[], today: string) {
  if (!rows.length) return html`<div class="card-body">${emptyState('inbox', 'Tidak ada laporan terbuka.')}</div>`;
  return html`<div class="table-responsive"><table class="table table-hover table-stack">
    <thead><tr><th>Tiket</th><th>Laporan</th><th>Status</th><th>Prioritas</th><th>Batas waktu</th></tr></thead>
    <tbody>${rows.map(
      (r) => html`<tr><td data-label="Tiket"><a class="mono" href="/app/complaint.html?id=${r.id}">${r.ticket}</a></td>
        <td data-label="Laporan"><span class="cell-strong">${r.title}</span><div class="small text-muted">${r.category_name} · ${r.region_name}</div></td>
        <td data-label="Status">${statusBadge(r.status)}</td><td data-label="Prioritas">${priorityBadge(r.priority)}</td>
        <td data-label="Batas waktu">${dueCell(r.due_date, r.status, today)}</td></tr>`,
    )}</tbody></table></div>`;
}

async function staff() {
  const d = await api('/dashboard');
  const lead = user.role !== 'operator';
  $('#dash-sub')!.textContent = lead ? 'Ringkasan seluruh layanan pengaduan.' : 'Antrean laporan yang ditugaskan kepada Anda.';
  setHtml(
    body,
    html`<div class="row g-3 mb-3">
        ${lead ? statCard('envelope-exclamation', 'navy', d.awaiting_verification, 'Menunggu verifikasi', 'col-6 col-xl-4') : statCard('person-workspace', 'navy', d.my_open, 'Tugas terbuka saya', 'col-6 col-xl-4')}
        ${statCard('alarm', 'red', d.overdue, lead ? 'Lewat batas waktu (semua)' : 'Tugas saya lewat batas waktu', 'col-6 col-xl-4')}
        <div class="col-12 col-xl-4 d-flex align-items-stretch"><a class="card stat-card w-100 text-decoration-none" href="/app/complaints.html${lead ? '?status=baru' : '?extra=me'}">
          <div class="stat-icon saffron"><i class="bi bi-arrow-right-circle" aria-hidden="true"></i></div><div><div class="fw-semibold">${lead ? 'Verifikasi laporan baru' : 'Buka daftar tugas'}</div><div class="stat-label">Ke daftar laporan</div></div></a></div>
      </div>
      <div class="row g-3 mb-4">
        <div class="${lead ? 'col-lg-8' : 'col-12'}"><div class="card h-100"><div class="card-header">Prioritas antrean ${lead ? '(semua petugas)' : 'saya'}</div>${queueTable(d.queue, d.today)}</div></div>
        ${lead
          ? html`<div class="col-lg-4"><div class="card h-100"><div class="card-header">Beban kerja petugas</div><ul class="list-group list-group-flush">
              ${d.workload.map((w: any) => html`<li class="list-group-item d-flex justify-content-between"><span>${w.label}</span><span class="small"><span class="badge badge-diproses badge-status">${w.open} terbuka</span> <span class="badge badge-selesai badge-status">${w.resolved} selesai</span></span></li>`)}
            </ul></div></div>`
          : raw('')}
      </div>
      ${lead ? html`<h2 class="h5 mb-3">Statistik layanan</h2><div id="dash-stats"></div>` : raw('')}
      ${user.role === 'admin' ? html`<div class="mt-4 text-end"><button class="btn btn-outline-secondary btn-sm" id="demo-reset"><i class="bi bi-arrow-counterclockwise me-1" aria-hidden="true"></i>Pulihkan data demo</button></div>` : raw('')}`,
  );
  if (lead && d.stats) await renderStats($('#dash-stats')!, d.stats, 'd');
  $('#demo-reset')?.addEventListener('click', async (e) => {
    const ok = await confirmDialog({ title: 'Pulihkan data demo?', message: 'Semua laporan, akun baru, dan log akan dihapus lalu data sintetis awal dibuat ulang. Semua pengguna akan keluar.', confirmText: 'Pulihkan' });
    if (!ok) return;
    await withLoading(e.currentTarget as HTMLButtonElement, async () => {
      try {
        await api('/setup/demo-reset', { method: 'POST' });
        location.href = '/masuk.html?logout=1';
      } catch (error) {
        showError(error);
      }
    });
  });
}

async function citizen() {
  const d = await api('/dashboard');
  $('#dash-sub')!.textContent = `Halo, ${user.name}. Berikut ringkasan laporan Anda.`;
  const count = (s: Status) => d.by_status.find((r: any) => r.label === s)?.total ?? 0;
  setHtml(
    body,
    html`<div class="row g-3 mb-3">
        ${statCard('send', 'navy', count('baru') + count('diverifikasi'), 'Menunggu / diverifikasi')}
        ${statCard('hourglass-split', 'saffron', count('diproses'), STATUS_LABELS.diproses)}
        ${statCard('check2-circle', 'green', count('selesai'), STATUS_LABELS.selesai)}
        ${statCard('x-circle', 'red', count('ditolak'), STATUS_LABELS.ditolak)}
      </div>
      <div class="card"><div class="card-header d-flex justify-content-between align-items-center"><span>Pembaruan terbaru</span><a class="btn btn-sm btn-primary" href="/lapor.html"><i class="bi bi-plus-lg me-1" aria-hidden="true"></i>Buat Laporan</a></div>
        ${d.recent.length
          ? html`<ul class="list-group list-group-flush">${d.recent.map(
              (r: any) => html`<li class="list-group-item d-flex flex-wrap justify-content-between gap-2">
                <a href="/app/my-complaint.html?id=${r.id}" class="cell-strong">${r.title}</a>
                <span class="small text-muted">${statusBadge(r.status)} · ${formatDateTime(r.updated_at)}</span></li>`,
            )}</ul>`
          : html`<div class="card-body">${emptyState('chat-square-text', 'Belum ada laporan.', 'Laporan yang Anda kirim saat masuk akan tampil di sini.')}</div>`}
      </div>`,
  );
}

try {
  if (user.role === 'citizen') await citizen();
  else await staff();
} catch (error) {
  setHtml(body, html`<div class="card">${emptyState('exclamation-triangle', 'Gagal memuat dasbor.', (error as Error).message)}</div>`);
}
