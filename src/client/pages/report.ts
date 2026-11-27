import '../styles/app.css';
import { ATTACHMENT_MAX_BYTES, ATTACHMENT_MAX_FILES } from '../../shared/constants';
import { api, ApiError } from '../lib/api';
import { $, formatDate, html, options, setHtml, showFormErrors, toast, withLoading } from '../lib/dom';
import { mountPublic, type CurrentUser } from '../lib/layout';

mountPublic('lapor');
const form = $<HTMLFormElement>('#report-form')!;
const anon = $<HTMLInputElement>('#is_anonymous')!;
const guestFields = $('#guest-fields')!;
const today = new Date().toISOString().slice(0, 10);
$<HTMLInputElement>('#incident_date')!.max = today;
$<HTMLInputElement>('#incident_date')!.value = today;

const opts = await api('/public/options');
setHtml($('#category_id'), options(opts.categories.map((c: any) => ({ value: c.id, label: c.name })), undefined, 'Pilih kategori'));
setHtml($('#region_id'), options(opts.regions.map((r: any) => ({ value: r.id, label: r.name })), undefined, 'Pilih kecamatan'));
$('#category_id')!.addEventListener('change', (e) => {
  const cat = opts.categories.find((c: any) => String(c.id) === (e.target as HTMLSelectElement).value);
  $('#sla-hint')!.textContent = cat ? `Target penyelesaian: ${cat.sla_days} hari. ${cat.description ?? ''}` : '';
});

// Signed-in citizens report under their account; staff accounts cannot file citizen reports.
let user: CurrentUser | null = null;
try {
  user = (await api<{ user: CurrentUser }>('/auth/me', { redirectOn401: false })).user;
} catch {
  user = null;
}
if (user?.role === 'citizen') {
  $('#login-hint')!.className = 'alert alert-success small';
  setHtml($('#login-hint'), html`<i class="bi bi-person-check me-1" aria-hidden="true"></i>Melapor sebagai <strong>${user.name}</strong>. Laporan akan tampil di <a href="/app/my.html">Laporan Saya</a>.`);
} else if (user) {
  $('#login-hint')!.className = 'alert alert-warning small';
  setHtml($('#login-hint'), html`Anda masuk sebagai petugas (${user.name}). Akun petugas tidak dapat membuat laporan warga.`);
  $<HTMLButtonElement>('#report-submit')!.disabled = true;
}

const syncIdentity = () => {
  const hide = anon.checked || user?.role === 'citizen';
  guestFields.hidden = hide;
  guestFields.querySelectorAll('input').forEach((i) => ((i as HTMLInputElement).disabled = hide));
};
anon.addEventListener('change', syncIdentity);
syncIdentity();

const desc = $<HTMLTextAreaElement>('#description')!;
desc.addEventListener('input', () => ($('#desc-count')!.textContent = `${desc.value.length} / 4000 karakter (minimal 30)`));

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const files = [...($<HTMLInputElement>('#files')!.files ?? [])];
  if (files.length > ATTACHMENT_MAX_FILES || files.some((f) => f.size > ATTACHMENT_MAX_BYTES)) {
    showFormErrors(form, new ApiError(422, 'Lampiran tidak memenuhi syarat.', { files: [`Maksimal ${ATTACHMENT_MAX_FILES} berkas, masing-masing 2 MB.`] }));
    return;
  }
  await withLoading($<HTMLButtonElement>('#report-submit'), async () => {
    try {
      const body = new FormData(form);
      body.set('is_anonymous', anon.checked ? 'true' : 'false');
      const res = await api('/public/complaints', { method: 'POST', body });
      form.hidden = true;
      const box = $('#report-success')!;
      box.hidden = false;
      setHtml(
        box,
        html`<div class="card"><div class="card-body p-4">
          <div class="d-flex align-items-center gap-2 mb-3"><i class="bi bi-check-circle-fill text-success fs-3" aria-hidden="true"></i><h2 class="h4 mb-0">Laporan terkirim</h2></div>
          <p>Simpan nomor tiket dan kode pelacakan berikut. <strong>Kode pelacakan hanya ditampilkan sekali</strong> dan tidak dapat dipulihkan.</p>
          <div class="row g-3 mb-3">
            <div class="col-md-6"><div class="ticket-box"><div class="small text-muted">Nomor tiket</div><div class="ticket-code" id="out-ticket">${res.ticket}</div></div></div>
            <div class="col-md-6"><div class="ticket-box"><div class="small text-muted">Kode pelacakan</div><div class="ticket-code" id="out-code">${res.tracking_code}</div></div></div>
          </div>
          <p class="small text-muted">Target penyelesaian: ${formatDate(res.due_date)}.</p>
          <div class="d-flex flex-wrap gap-2">
            <button class="btn btn-outline-primary" id="copy"><i class="bi bi-clipboard me-1" aria-hidden="true"></i>Salin tiket &amp; kode</button>
            <a class="btn btn-primary" href="/lacak.html">Lacak laporan</a>
            ${user?.role === 'citizen' ? html`<a class="btn btn-light border" href="/app/my.html">Laporan Saya</a>` : ''}
          </div>
        </div></div>`,
      );
      $('#copy')!.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(`Tiket: ${res.ticket}\nKode pelacakan: ${res.tracking_code}`);
          toast('Disalin ke clipboard.');
        } catch {
          toast('Gagal menyalin. Catat secara manual.', 'warning');
        }
      });
      box.scrollIntoView({ behavior: 'smooth' });
    } catch (error) {
      showFormErrors(form, error);
    }
  });
});
