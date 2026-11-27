import { Modal } from 'bootstrap';
import { PRIORITY_LABELS } from '../../shared/constants';
import { api } from '../lib/api';
import { $, clearFormErrors, confirmDialog, emptyState, formatBytes, formatDate, formatDateTime, formData, html, options, setHtml, showError, showFormErrors, toast, withLoading } from '../lib/dom';
import { mountApp } from '../lib/layout';
import { dueCell, priorityBadge, statusBadge, timeline } from '../lib/ui';

await mountApp('complaints', ['admin', 'supervisor', 'operator']);
const id = Number(new URLSearchParams(location.search).get('id'));
const detail = $('#detail')!;
const modalEl = $('#action-modal')!;
const modal = new Modal(modalEl);
const form = $<HTMLFormElement>('#action-form')!;
let officers: any[] | null = null;
let current: any = null;
let submit: (() => Promise<void>) | null = null;

const ACTION_BUTTONS: Record<string, { label: string; icon: string; cls: string }> = {
  verify: { label: 'Verifikasi & tugaskan', icon: 'patch-check', cls: 'btn-primary' },
  start: { label: 'Mulai tangani', icon: 'play-circle', cls: 'btn-primary' },
  resolve: { label: 'Selesaikan', icon: 'check2-circle', cls: 'btn-success' },
  respond: { label: 'Kirim tanggapan publik', icon: 'chat-left-text', cls: 'btn-outline-primary' },
  note: { label: 'Tambah catatan internal', icon: 'journal-text', cls: 'btn-outline-secondary' },
  assign: { label: 'Ubah penugasan', icon: 'people', cls: 'btn-outline-secondary' },
  reject: { label: 'Tolak laporan', icon: 'x-octagon', cls: 'btn-outline-danger' },
};

async function load() {
  try {
    const r = await api(`/complaints/${id}`);
    current = r;
    render(r);
  } catch (error) {
    setHtml(detail, html`<div class="card">${emptyState('exclamation-triangle', (error as Error).message)}</div>`);
  }
}

function render({ data: c, actions, today }: any) {
  document.title = `${c.ticket} · LaporWarga`;
  $('#crumb')!.textContent = c.ticket;
  setHtml(
    detail,
    html`<div class="row g-3">
      <div class="col-lg-8">
        <div class="card mb-3"><div class="card-body">
          <div class="d-flex flex-wrap justify-content-between gap-2 mb-2">
            <span class="mono text-muted">${c.ticket}</span>
            <span>${statusBadge(c.status)} ${priorityBadge(c.priority)}</span>
          </div>
          <h1 class="h4">${c.title}</h1>
          <p class="mb-3" style="white-space: pre-wrap">${c.description}</p>
          <dl class="dl-grid">
            <div><dt>Kategori</dt><dd>${c.category_name} (SLA ${c.sla_days} hari)</dd></div>
            <div><dt>Kecamatan</dt><dd>${c.region_name}</dd></div>
            <div><dt>Lokasi</dt><dd>${c.location_detail}</dd></div>
            <div><dt>Tanggal kejadian</dt><dd>${formatDate(c.incident_date)}</dd></div>
            <div><dt>Pelapor</dt><dd>${Number(c.is_anonymous) ? html`<span class="badge text-bg-secondary">Anonim</span>` : c.reporter_name ?? '—'}${c.reporter_email ? html`<div class="small text-muted">${c.reporter_email}</div>` : ''}</dd></div>
            <div><dt>Masuk</dt><dd>${formatDateTime(c.created_at)}</dd></div>
            <div><dt>Batas waktu</dt><dd>${dueCell(c.due_date, c.status, today)}</dd></div>
            <div><dt>Petugas</dt><dd>${c.assignee_name ?? '—'}</dd></div>
          </dl>
        </div></div>
        <div class="card"><div class="card-header">Riwayat &amp; komunikasi</div><div class="card-body">${timeline(c.timeline, { showAuthor: true })}</div></div>
      </div>
      <div class="col-lg-4">
        <div class="card mb-3 action-panel"><div class="card-header">Tindakan</div><div class="card-body d-grid gap-2">
          ${actions.length
            ? actions.map((a: string) => html`<button class="btn ${ACTION_BUTTONS[a]!.cls}" data-action="${a}"><i class="bi bi-${ACTION_BUTTONS[a]!.icon} me-2" aria-hidden="true"></i>${ACTION_BUTTONS[a]!.label}</button>`)
            : html`<p class="small text-muted mb-0">${['selesai', 'ditolak'].includes(c.status) ? 'Laporan sudah ditutup.' : 'Tidak ada tindakan untuk peran Anda pada status ini.'}</p>`}
        </div></div>
        <div class="card"><div class="card-header">Lampiran (${c.attachments.length})</div>
          ${c.attachments.length
            ? html`<ul class="list-group list-group-flush">${c.attachments.map(
                (a: any) => html`<li class="list-group-item d-flex justify-content-between align-items-center gap-2">
                  <span class="small text-truncate">${a.original_name}<span class="text-muted"> · ${formatBytes(Number(a.size_bytes))}</span></span>
                  <a class="btn btn-sm btn-light" href="/api/attachments/${a.id}/download" aria-label="Unduh ${a.original_name}"><i class="bi bi-download"></i></a></li>`,
              )}</ul>`
            : html`<div class="card-body small text-muted">Tidak ada lampiran.</div>`}
        </div>
      </div>
    </div>`,
  );
}

async function officerOptions(selected?: number) {
  officers ??= (await api('/complaints/officers')).data;
  return options(officers!.map((o) => ({ value: o.id, label: `${o.name} (${o.open_count} tugas terbuka)` })), selected, 'Pilih petugas');
}
const priorityOptions = (selected?: string) => options(Object.entries(PRIORITY_LABELS).map(([value, label]) => ({ value, label })), selected ?? 'sedang');
const messageField = (label: string, help: string, placeholder = '') =>
  html`<label class="form-label" for="a-message">${label}</label><textarea class="form-control" id="a-message" name="message" rows="4" maxlength="2000" placeholder="${placeholder}"></textarea><div class="form-text">${help}</div>`;

async function open(action: string) {
  const c = current.data;
  const endpoint = `/complaints/${id}/${action === 'respond' ? 'responses' : action === 'note' ? 'notes' : action}`;
  if (action === 'start') {
    if (!(await confirmDialog({ title: 'Mulai tangani?', message: 'Status berubah menjadi Diproses dan pelapor melihat pembaruan ini.', confirmText: 'Mulai', danger: false }))) return;
    try {
      toast((await api(endpoint, { method: 'POST' })).message);
      await load();
    } catch (error) {
      showError(error);
    }
    return;
  }
  const fields: Record<string, () => Promise<ReturnType<typeof html>>> = {
    verify: async () => html`<div class="mb-3"><label class="form-label" for="a-officer">Petugas *</label><select class="form-select" id="a-officer" name="assigned_to" required>${await officerOptions()}</select></div>
      <div class="mb-3"><label class="form-label" for="a-priority">Prioritas *</label><select class="form-select" id="a-priority" name="priority">${priorityOptions()}</select></div>
      ${messageField('Pesan untuk pelapor (opsional)', 'Kosongkan untuk pesan standar.')}`,
    assign: async () => html`<div class="mb-3"><label class="form-label" for="a-officer">Petugas *</label><select class="form-select" id="a-officer" name="assigned_to" required>${await officerOptions(c.assigned_to)}</select></div>
      <div><label class="form-label" for="a-priority">Prioritas *</label><select class="form-select" id="a-priority" name="priority">${priorityOptions(c.priority)}</select></div>`,
    reject: async () => messageField('Alasan penolakan *', 'Dikirim ke pelapor dan tampil di pelacakan publik.'),
    resolve: async () => messageField('Tanggapan penyelesaian *', 'Jelaskan tindakan yang sudah dilakukan. Tampil untuk pelapor.'),
    respond: async () => messageField('Tanggapan publik *', 'Tampil untuk pelapor dan di pelacakan publik.'),
    note: async () => messageField('Catatan internal *', 'Hanya terlihat oleh petugas, supervisor, dan admin.'),
  };
  $('#action-title')!.textContent = ACTION_BUTTONS[action]!.label;
  setHtml($('#action-fields'), await fields[action]!());
  clearFormErrors(form);
  const submitBtn = $<HTMLButtonElement>('#action-submit')!;
  submitBtn.className = `btn ${action === 'reject' ? 'btn-danger' : 'btn-primary'}`;
  submit = async () => {
    const body = formData(form);
    toast((await api(endpoint, { method: 'POST', body })).message);
    modal.hide();
    await load();
  };
  modal.show();
  modalEl.addEventListener('shown.bs.modal', () => form.querySelector<HTMLElement>('select,textarea')?.focus(), { once: true });
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!submit) return;
  await withLoading($<HTMLButtonElement>('#action-submit'), async () => {
    try {
      await submit!();
    } catch (error) {
      showFormErrors(form, error);
    }
  });
});

detail.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-action]');
  if (btn) open(btn.dataset.action!);
});

if (!id) setHtml(detail, html`<div class="card">${emptyState('question-circle', 'Laporan tidak ditemukan.')}</div>`);
else await load();
