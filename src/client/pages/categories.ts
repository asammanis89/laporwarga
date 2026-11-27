import { crudPage } from '../lib/crud-page';
import { html } from '../lib/dom';
import { mountApp } from '../lib/layout';

const { user } = await mountApp('categories', ['admin', 'supervisor']);

interface Category { id: number; name: string; description: string | null; sla_days: number; is_active: number; complaint_count: number }

crudPage<Category>({
  endpoint: '/categories',
  noun: 'kategori',
  canWrite: user.role === 'admin',
  columns: 5,
  deleteName: (c) => c.name,
  row: (c, actions) => html`<tr>
    <td data-label="Kategori"><span class="cell-strong">${c.name}</span><div class="small text-muted">${c.description ?? ''}</div></td>
    <td data-label="SLA">${c.sla_days} hari</td>
    <td data-label="Status">${Number(c.is_active) ? html`<span class="badge badge-status badge-selesai">Aktif</span>` : html`<span class="badge badge-status badge-prio-rendah">Nonaktif</span>`}</td>
    <td data-label="Laporan">${c.complaint_count}</td>
    <td class="text-end actions text-nowrap">${actions}</td></tr>`,
  fields: () => html`
    <div class="mb-3"><label class="form-label" for="name">Nama kategori *</label><input class="form-control" id="name" name="name" required maxlength="100" /></div>
    <div class="mb-3"><label class="form-label" for="description">Keterangan</label><textarea class="form-control" id="description" name="description" rows="2" maxlength="500"></textarea></div>
    <div class="mb-3"><label class="form-label" for="sla_days">Batas waktu layanan (hari) *</label><input type="number" class="form-control" id="sla_days" name="sla_days" min="1" max="90" required /></div>
    <div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="is_active" name="is_active" checked /><label class="form-check-label" for="is_active">Aktif (tampil di formulir laporan)</label></div>`,
}).load();
