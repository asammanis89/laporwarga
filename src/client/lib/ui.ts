import { ArcElement, BarController, BarElement, CategoryScale, Chart, DoughnutController, Legend, LinearScale, LineController, LineElement, PointElement, Tooltip, Filler } from 'chart.js';
import { PRIORITY_LABELS, STATUS_LABELS, type Priority, type Status } from '../../shared/constants';
import { emptyState, formatDate, formatDateTime, html, raw } from './dom';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, DoughnutController, ArcElement, LineController, LineElement, PointElement, Tooltip, Legend, Filler);
Chart.defaults.font.family = "'Manrope', system-ui, sans-serif";

/** Chart colours follow the theme (CSS variables --chart-text / --chart-grid / --chart-surface). */
function syncChartTheme() {
  const css = getComputedStyle(document.body);
  const v = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  Chart.defaults.color = v('--chart-text', '#5e6b88');
  Chart.defaults.borderColor = v('--chart-grid', '#e4e9f5');
  for (const chart of Object.values(Chart.instances)) {
    if ((chart.config as { type?: string }).type === 'doughnut') for (const ds of chart.data.datasets) (ds as { borderColor?: string }).borderColor = v('--chart-surface', '#ffffff');
    chart.update();
  }
}
syncChartTheme();
document.addEventListener('themechange', syncChartTheme);

export const STATUS_COLORS: Record<Status, string> = { baru: '#2563eb', diverifikasi: '#0f766e', diproses: '#d97706', selesai: '#15803d', ditolak: '#b91c1c' };

export const statusBadge = (s: string) => html`<span class="badge badge-status badge-${s}">${STATUS_LABELS[s as Status] ?? s}</span>`;
export const priorityBadge = (p: string | null) =>
  p ? html`<span class="badge badge-status badge-prio-${p}">${PRIORITY_LABELS[p as Priority] ?? p}</span>` : html`<span class="text-muted small">—</span>`;

export function dueCell(due: string, status: string, today: string) {
  const open = ['baru', 'diverifikasi', 'diproses'].includes(status);
  const late = open && String(due).slice(0, 10) < today;
  return late ? html`<span class="overdue"><i class="bi bi-exclamation-circle me-1" aria-hidden="true"></i>${formatDate(due)}</span>` : html`${formatDate(due)}`;
}

/** Big number with a dark left rule. `icon`/`tone` are kept for call-site compatibility but not drawn. */
export function statCard(icon: string, tone: string, value: unknown, label: string, col = 'col-6 col-xl-3') {
  return html`<div class="${col}"><div class="card stat-card h-100">
    <div class="stat-icon ${tone}"><i class="bi bi-${icon}" aria-hidden="true"></i></div>
    <div><div class="stat-value">${value ?? '—'}</div><div class="stat-label">${label}</div></div></div></div>`;
}

/** Chart card with a hidden data table for screen readers. */
export function chartCard(id: string, title: string, rows: { label: string; total: number }[], col = 'col-lg-6', height = 260) {
  return html`<div class="${col}"><div class="card h-100"><div class="card-header">${title}</div><div class="card-body">
    ${rows.some((r) => r.total > 0)
      ? html`<div class="chart-box" style="height:${height}px"><canvas id="${id}" role="img" aria-label="${title}"></canvas></div>
        <table class="visually-hidden"><caption>${title}</caption><tbody>${rows.map((r) => html`<tr><th>${r.label}</th><td>${r.total}</td></tr>`)}</tbody></table>`
      : emptyState('bar-chart', 'Belum ada data')}
  </div></div></div>`;
}

export async function drawBar(id: string, rows: { label: string; total: number }[], opts: { horizontal?: boolean; colors?: string[] } = {}) {
  await document.fonts.ready;
  const el = document.getElementById(id) as HTMLCanvasElement | null;
  if (!el) return;
  new Chart(el, {
    type: 'bar',
    data: { labels: rows.map((r) => r.label), datasets: [{ label: 'Laporan', data: rows.map((r) => r.total), backgroundColor: opts.colors ?? ['#174a6e', '#1f7a63', '#2a9df4', '#9aa3a8', '#64748b', '#e0675a', '#d4a72c', '#14b8a6'], borderRadius: 8, maxBarThickness: 34 }] },
    options: { indexAxis: opts.horizontal ? 'y' : 'x', maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { ticks: { precision: 0 } }, y: { ticks: { precision: 0 } } } },
  });
}

export async function drawDoughnut(id: string, rows: { label: string; total: number }[], colors: string[]) {
  await document.fonts.ready;
  const el = document.getElementById(id) as HTMLCanvasElement | null;
  if (!el) return;
  new Chart(el, {
    type: 'doughnut',
    data: { labels: rows.map((r) => r.label), datasets: [{ data: rows.map((r) => r.total), backgroundColor: colors, borderWidth: 2, borderColor: '#fff' }] },
    options: { maintainAspectRatio: false, cutout: '62%', plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8 } } } },
  });
}

export async function drawTrend(id: string, months: { month: string; created: number; resolved: number }[]) {
  await document.fonts.ready;
  const el = document.getElementById(id) as HTMLCanvasElement | null;
  if (!el) return;
  const fmt = new Intl.DateTimeFormat('id-ID', { month: 'short', year: '2-digit', timeZone: 'UTC' });
  new Chart(el, {
    type: 'line',
    data: {
      labels: months.map((m) => fmt.format(new Date(`${m.month}-01T00:00:00Z`))),
      datasets: [
        { label: 'Masuk', data: months.map((m) => m.created), borderColor: '#174a6e', backgroundColor: 'rgba(23,74,110,.1)', fill: true, tension: 0.35, borderWidth: 3 },
        { label: 'Selesai', data: months.map((m) => m.resolved), borderColor: '#1f7a63', backgroundColor: 'transparent', tension: 0.35, borderWidth: 3 },
      ],
    },
    options: { maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } },
  });
}

const KIND_TEXT: Record<string, string> = { status: 'Perubahan status', response: 'Tanggapan petugas', note: 'Catatan internal', assignment: 'Penugasan', comment: 'Tambahan dari pelapor' };

/** Timeline renderer shared by tracking, citizen and staff views. */
export function timeline(items: any[], opts: { showAuthor?: boolean } = {}) {
  if (!items.length) return emptyState('clock', 'Belum ada riwayat.');
  return html`<ul class="timeline">${items.map(
    (u) => html`<li class="kind-${u.kind} ${u.kind === 'status' && u.to_status === 'selesai' ? 'current' : ''}">
      <div class="d-flex flex-wrap gap-2 align-items-center">
        <span class="fw-semibold small">${KIND_TEXT[u.kind] ?? u.kind}</span>
        ${u.kind === 'status' && u.to_status ? statusBadge(u.to_status) : raw('')}
        ${u.visibility === 'internal' ? html`<span class="badge text-bg-warning">Internal</span>` : raw('')}
        <span class="text-muted small ms-auto">${opts.showAuthor && u.user_name ? html`${u.user_name} · ` : ''}${formatDateTime(u.created_at)}</span>
      </div>
      ${u.message ? html`<div class="bubble small ${u.visibility === 'internal' ? 'internal' : ''}">${u.message}</div>` : raw('')}
    </li>`,
  )}</ul>`;
}
