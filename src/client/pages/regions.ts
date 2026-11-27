import { crudPage } from '../lib/crud-page';
import { html } from '../lib/dom';
import { mountApp } from '../lib/layout';

const { user } = await mountApp('regions', ['admin', 'supervisor']);

interface Region { id: number; code: string; name: string; complaint_count: number }

crudPage<Region>({
  endpoint: '/regions',
  noun: 'wilayah',
  canWrite: user.role === 'admin',
  columns: 4,
  deleteName: (r) => r.name,
  row: (r, actions) => html`<tr>
    <td data-label="Kode"><span class="mono">${r.code}</span></td>
    <td data-label="Kecamatan" class="cell-strong">${r.name}</td>
    <td data-label="Laporan">${r.complaint_count}</td>
    <td class="text-end actions text-nowrap">${actions}</td></tr>`,
  fields: () => html`
    <div class="mb-3"><label class="form-label" for="code">Kode *</label><input class="form-control mono text-uppercase" id="code" name="code" required maxlength="10" /></div>
    <div><label class="form-label" for="name">Nama kecamatan *</label><input class="form-control" id="name" name="name" required maxlength="100" /></div>`,
}).load();
