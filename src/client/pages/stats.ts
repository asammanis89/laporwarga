import '../styles/app.css';
import { api } from '../lib/api';
import { $, emptyState, formatDateTime, html, setHtml } from '../lib/dom';
import { mountPublic } from '../lib/layout';
import { renderStats } from '../lib/stats-view';

mountPublic('statistik');
const body = $('#stats-body')!;

if (body) {
  try {
    const s = await api('/public/stats');
    $('#stats-generated')!.textContent = `Diperbarui ${formatDateTime(s.generated_at)}.`;
    await renderStats(body, s);
  } catch (error) {
    setHtml(body, html`<div class="card">${emptyState('exclamation-triangle', 'Gagal memuat statistik.', (error as Error).message)}</div>`);
  }
}
