import { STATUS_LABELS, type Status } from '../../shared/constants';
import { emptyState, html, setHtml } from './dom';
import { chartCard, drawBar, drawDoughnut, drawTrend, statCard, STATUS_COLORS } from './ui';

/** Renders the public statistics into `target` (also reused by the staff dashboard). */
export async function renderStats(target: HTMLElement, s: any, prefix = 's') {
  const byStatus = s.by_status.map((r: any) => ({ label: STATUS_LABELS[r.label as Status], total: r.total }));
  setHtml(
    target,
    html`<div class="row g-3 mb-3">
        ${statCard('inboxes', 'navy', s.totals.total, 'Total laporan')}
        ${statCard('hourglass-split', 'saffron', s.totals.open, 'Sedang ditangani')}
        ${statCard('clock', 'green', s.totals.avg_resolution_days === null ? '—' : `${s.totals.avg_resolution_days} hari`, 'Rata-rata penyelesaian (12 bln)')}
        ${statCard('speedometer2', 'red', s.totals.sla_compliance_pct === null ? '—' : `${s.totals.sla_compliance_pct}%`, 'Selesai tepat waktu (12 bln)')}
      </div>
      <div class="row g-3 mb-3">
        <div class="col-lg-8"><div class="card h-100"><div class="card-header">Tren 12 bulan: laporan masuk vs selesai</div><div class="card-body">
          <div class="chart-box" style="height:280px"><canvas id="${prefix}-trend" role="img" aria-label="Tren laporan 12 bulan"></canvas></div>
          <table class="visually-hidden"><caption>Tren laporan</caption><tbody>${s.monthly.map((m: any) => html`<tr><th>${m.month}</th><td>${m.created} masuk</td><td>${m.resolved} selesai</td></tr>`)}</tbody></table>
        </div></div></div>
        ${chartCard(`${prefix}-status`, 'Status laporan', byStatus, 'col-lg-4', 280)}
      </div>
      <div class="row g-3">
        ${chartCard(`${prefix}-category`, 'Laporan per kategori', s.by_category, 'col-lg-6', 300)}
        <div class="col-lg-6"><div class="card h-100"><div class="card-header">Sebaran per kecamatan</div>
          ${s.by_region.length
            ? html`<div class="table-responsive"><table class="table table-stack"><thead><tr><th>Kecamatan</th><th class="text-end">Total</th><th class="text-end">Masih terbuka</th></tr></thead>
              <tbody>${s.by_region.map((r: any) => html`<tr><td data-label="Kecamatan">${r.label}</td><td data-label="Total" class="text-end">${r.total}</td><td data-label="Terbuka" class="text-end">${r.open}</td></tr>`)}</tbody></table></div>`
            : emptyState('geo-alt', 'Belum ada data')}
        </div></div>
      </div>`,
  );
  await drawTrend(`${prefix}-trend`, s.monthly);
  await drawDoughnut(`${prefix}-status`, byStatus, s.by_status.map((r: any) => STATUS_COLORS[r.label as Status]));
  await drawBar(`${prefix}-category`, s.by_category, { horizontal: true });
}

