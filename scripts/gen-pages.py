"""Generates the page shells (head + #page markup + module script). Run once: python -I scripts/gen-pages.py"""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent


def page(path, title, body, script, extra_after=""):
    target = ROOT / path
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(
        f"""<!doctype html>
<html lang="id">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="description" content="LaporWarga — demo layanan pengaduan dan aspirasi warga (proyek portofolio independen, data sintetis)." />
    <meta name="robots" content="noindex" />
    <title>{title} · LaporWarga</title>
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  </head>
  <body>
    <div id="page" hidden>
{body}
    </div>{extra_after}
    <script type="module" src="/src/client/pages/{script}.ts"></script>
  </body>
</html>
""",
        encoding="utf-8",
    )


SPINNER = '<div class="state-box"><div class="spinner-border text-primary" role="status"><span class="visually-hidden">Memuat…</span></div></div>'

page("index.html", "Beranda", """      <div class="container narrow">
        <section class="intro">
          <h1>Ada jalan rusak, lampu mati, atau layanan yang macet? Laporkan di sini.</h1>
          <p class="lead">Laporan Anda dapat nomor tiket, diperiksa supervisor, dikerjakan petugas dalam batas waktu, dan dijawab secara terbuka. Bisa tanpa akun, bisa anonim.</p>
          <div class="start-actions">
            <a class="btn btn-primary" href="/lapor.html">Buat laporan</a>
            <a class="btn btn-light" href="/lacak.html">Lacak laporan saya</a>
          </div>
          <p class="small text-muted mt-3 mb-0">Ini demo portofolio dengan data sintetis. Jangan kirim laporan sungguhan.</p>
        </section>
        <section class="block" aria-labelledby="numbers-title">
          <h2 id="numbers-title">Layanan ini dalam angka</h2>
          <dl class="numbers" id="home-stats"></dl>
          <p class="mt-3 mb-0"><a href="/statistik.html">Lihat statistik lengkap per kategori dan kecamatan</a></p>
        </section>
        <section class="block" aria-labelledby="steps-title">
          <h2 id="steps-title">Apa yang terjadi setelah Anda melapor</h2>
          <ol class="steps">
            <li><strong>Laporan tercatat</strong><span class="text-muted">Anda menerima nomor tiket dan kode pelacakan. Simpan keduanya.</span></li>
            <li><strong>Diperiksa supervisor</strong><span class="text-muted">Laporan diverifikasi, diberi prioritas, lalu ditugaskan ke petugas.</span></li>
            <li><strong>Dikerjakan petugas</strong><span class="text-muted">Setiap kategori punya batas waktu layanan (SLA), lihat daftar di bawah.</span></li>
            <li><strong>Dijawab terbuka</strong><span class="text-muted">Tanggapan dan status bisa Anda lacak kapan saja dengan nomor tiket.</span></li>
          </ol>
        </section>
        <section class="block" aria-labelledby="sla-title">
          <h2 id="sla-title">Jenis laporan dan batas waktunya</h2>
          <dl class="service-list" id="home-categories"></dl>
        </section>
        <section class="block" aria-labelledby="demo-title">
          <h2 id="demo-title">Coba lacak laporan contoh</h2>
          <p>Gunakan kode pelacakan <code>WARGA234</code> untuk tiket di bawah ini.</p>
          <div id="demo-tickets" class="d-flex flex-wrap gap-2"></div>
        </section>
      </div>""", "home")

page("lapor.html", "Buat Laporan", """      <div class="container py-4" style="max-width: 760px">
        <div class="page-header"><div><h1>Buat Laporan</h1><p class="lead-sm">Kolom bertanda * wajib diisi. Gunakan informasi fiktif — ini adalah demo publik.</p></div></div>
        <div id="report-success" hidden></div>
        <form id="report-form" class="card" novalidate>
          <div class="card-body">
            <div class="alert alert-info small" id="login-hint"><i class="bi bi-person-circle me-1" aria-hidden="true"></i>Anda melapor sebagai tamu. <a href="/masuk.html?next=/lapor.html">Masuk</a> atau <a href="/daftar.html">daftar</a> agar laporan tersimpan di akun Anda.</div>
            <div class="row g-3">
              <div class="col-md-6"><label class="form-label" for="category_id">Kategori *</label><select class="form-select" id="category_id" name="category_id" required></select><div class="form-text" id="sla-hint"></div></div>
              <div class="col-md-6"><label class="form-label" for="region_id">Kecamatan *</label><select class="form-select" id="region_id" name="region_id" required></select></div>
              <div class="col-12"><label class="form-label" for="title">Judul laporan *</label><input class="form-control" id="title" name="title" required minlength="10" maxlength="150" placeholder="mis. Lampu jalan mati di depan balai desa" /></div>
              <div class="col-12"><label class="form-label" for="description">Uraian *</label><textarea class="form-control" id="description" name="description" rows="5" required minlength="30" maxlength="4000" aria-describedby="desc-count"></textarea><div class="form-text" id="desc-count">0 / 4000 karakter (minimal 30)</div></div>
              <div class="col-md-8"><label class="form-label" for="location_detail">Detail lokasi *</label><input class="form-control" id="location_detail" name="location_detail" required maxlength="255" placeholder="RT/RW, patokan terdekat" /></div>
              <div class="col-md-4"><label class="form-label" for="incident_date">Tanggal kejadian *</label><input type="date" class="form-control" id="incident_date" name="incident_date" required /></div>
              <div class="col-12"><label class="form-label" for="files">Lampiran bukti (opsional)</label><input type="file" class="form-control" id="files" name="files" multiple accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" aria-describedby="files-help" /><div class="form-text" id="files-help">Maksimal 3 berkas PDF/JPG/PNG, masing-masing 2 MB. Jangan unggah dokumen pribadi asli.</div></div>
            </div>
            <hr class="my-4" />
            <h2 class="h6 text-uppercase text-muted">Identitas pelapor</h2>
            <div class="form-check form-switch mb-3"><input class="form-check-input" type="checkbox" role="switch" id="is_anonymous" name="is_anonymous" /><label class="form-check-label" for="is_anonymous">Kirim sebagai anonim (identitas tidak disimpan dan tidak terlihat petugas)</label></div>
            <div class="row g-3" id="guest-fields">
              <div class="col-md-6"><label class="form-label" for="reporter_name">Nama *</label><input class="form-control" id="reporter_name" name="reporter_name" maxlength="100" autocomplete="name" /></div>
              <div class="col-md-6"><label class="form-label" for="reporter_email">Email (opsional)</label><input type="email" class="form-control" id="reporter_email" name="reporter_email" maxlength="150" autocomplete="email" /></div>
            </div>
            <div class="visually-hidden" aria-hidden="true"><label for="website">Website</label><input id="website" name="website" tabindex="-1" autocomplete="off" /></div>
          </div>
          <div class="card-footer bg-transparent d-flex justify-content-end"><button type="submit" class="btn btn-primary btn-lg" id="report-submit"><i class="bi bi-send me-2" aria-hidden="true"></i>Kirim Laporan</button></div>
        </form>
      </div>""", "report")

page("lacak.html", "Lacak Laporan", """      <div class="container py-4" style="max-width: 760px">
        <div class="page-header"><div><h1>Lacak Laporan</h1><p class="lead-sm">Masukkan nomor tiket dan kode pelacakan yang Anda terima saat mengirim laporan.</p></div></div>
        <form id="track-form" class="card mb-4" novalidate><div class="card-body row g-3 align-items-end">
          <div class="col-md-5"><label class="form-label" for="ticket">Nomor tiket</label><input class="form-control mono text-uppercase" id="ticket" name="ticket" required placeholder="LW-261127-ABCDE" maxlength="15" autocomplete="off" /></div>
          <div class="col-md-4"><label class="form-label" for="code">Kode pelacakan</label><input class="form-control mono text-uppercase" id="code" name="code" required placeholder="8 karakter" maxlength="8" autocomplete="off" /></div>
          <div class="col-md-3"><button type="submit" class="btn btn-primary w-100" id="track-submit"><i class="bi bi-search me-1" aria-hidden="true"></i>Lacak</button></div>
        </div></form>
        <div id="track-result"></div>
      </div>""", "track")

page("statistik.html", "Statistik Publik", f"""      <div class="container py-4">
        <div class="page-header"><div><h1>Statistik Pengaduan</h1><p class="lead-sm">Transparansi layanan, dihitung langsung dari basis data demo. <span id="stats-generated"></span></p></div></div>
        <div id="stats-body">{SPINNER}</div>
      </div>""", "stats")

page("masuk.html", "Masuk", """      <div class="container py-5" style="max-width: 980px"><div class="row g-4 align-items-start">
        <div class="col-lg-6">
          <h1 class="h3 mb-1">Masuk</h1>
          <p class="text-muted mb-4">Warga dapat melapor tanpa akun. Akun diperlukan untuk petugas dan untuk melihat riwayat laporan Anda.</p>
          <div id="login-alert" class="alert d-none" role="alert"></div>
          <form id="login-form" class="card" novalidate><div class="card-body">
            <div class="mb-3"><label for="email" class="form-label">Email</label><input type="email" class="form-control form-control-lg" id="email" name="email" autocomplete="username" required maxlength="150" /></div>
            <div class="mb-3"><label for="password" class="form-label">Kata sandi</label>
              <div class="input-group"><input type="password" class="form-control form-control-lg" id="password" name="password" autocomplete="current-password" required maxlength="200" />
              <button class="btn btn-outline-secondary" type="button" id="toggle-password" aria-label="Tampilkan kata sandi"><i class="bi bi-eye" aria-hidden="true"></i></button></div></div>
            <button type="submit" class="btn btn-primary btn-lg w-100" id="login-submit">Masuk</button>
            <p class="small text-center mt-3 mb-0">Belum punya akun warga? <a href="/daftar.html">Daftar</a></p>
          </div></form>
        </div>
        <div class="col-lg-6">
          <div class="small fw-semibold text-muted mb-2">Akun demo (kata sandi: <code>Demo12345</code>)</div>
          <div class="d-grid gap-2">
            <button type="button" class="btn btn-light demo-account" data-email="warga@laporwarga-demo.test"><span class="fw-semibold d-block">Warga</span><span class="small text-muted">warga@laporwarga-demo.test — laporan saya, tambahan informasi</span></button>
            <button type="button" class="btn btn-light demo-account" data-email="petugas@laporwarga-demo.test"><span class="fw-semibold d-block">Petugas</span><span class="small text-muted">petugas@laporwarga-demo.test — tangani laporan yang ditugaskan</span></button>
            <button type="button" class="btn btn-light demo-account" data-email="supervisor@laporwarga-demo.test"><span class="fw-semibold d-block">Supervisor</span><span class="small text-muted">supervisor@laporwarga-demo.test — verifikasi, disposisi, tolak</span></button>
            <button type="button" class="btn btn-light demo-account" data-email="admin@laporwarga-demo.test"><span class="fw-semibold d-block">Administrator</span><span class="small text-muted">admin@laporwarga-demo.test — semua fitur, akun, data master, log</span></button>
          </div>
        </div>
      </div></div>""", "login")

page("daftar.html", "Daftar Akun Warga", """      <div class="container py-5" style="max-width: 560px">
        <h1 class="h3 mb-1">Daftar akun warga</h1>
        <p class="text-muted mb-4">Gunakan nama dan email fiktif. Akun ini hanya untuk melihat riwayat laporan Anda di demo.</p>
        <form id="register-form" class="card" novalidate><div class="card-body">
          <div class="mb-3"><label class="form-label" for="name">Nama</label><input class="form-control" id="name" name="name" required maxlength="100" autocomplete="name" /></div>
          <div class="mb-3"><label class="form-label" for="email">Email</label><input type="email" class="form-control" id="email" name="email" required maxlength="150" autocomplete="email" /></div>
          <div class="mb-3"><label class="form-label" for="password">Kata sandi</label><input type="password" class="form-control" id="password" name="password" required autocomplete="new-password" aria-describedby="pw-help" /><div class="form-text" id="pw-help">Minimal 8 karakter, mengandung huruf dan angka.</div></div>
          <div class="mb-3"><label class="form-label" for="password_confirmation">Ulangi kata sandi</label><input type="password" class="form-control" id="password_confirmation" name="password_confirmation" required autocomplete="new-password" /></div>
          <div class="visually-hidden" aria-hidden="true"><label for="website">Website</label><input id="website" name="website" tabindex="-1" autocomplete="off" /></div>
          <button type="submit" class="btn btn-primary w-100" id="register-submit">Daftar</button>
          <p class="small text-center mt-3 mb-0">Sudah punya akun? <a href="/masuk.html">Masuk</a></p>
        </div></form>
      </div>""", "register")

page("app/dashboard.html", "Dasbor", f"""      <div class="page-header"><div><h1>Dasbor</h1><p class="lead-sm" id="dash-sub">Ringkasan layanan pengaduan.</p></div></div>
      <div id="dash-body">{SPINNER}</div>""", "dashboard")

page("app/complaints.html", "Daftar Laporan", """      <div class="page-header"><div><h1>Daftar Laporan</h1><p class="lead-sm" id="list-sub">Cari, saring, dan tindak lanjuti laporan warga.</p></div>
        <button class="btn btn-outline-primary" id="export-xlsx"><i class="bi bi-file-earmark-excel me-1" aria-hidden="true"></i>Ekspor Excel</button></div>
      <div class="card mb-3"><div class="card-body">
        <form id="filters" class="filter-bar" role="search">
          <div><label class="form-label small" for="f-q">Cari tiket / judul</label><div class="input-group"><span class="input-group-text"><i class="bi bi-search" aria-hidden="true"></i></span><input type="search" class="form-control" id="f-q" name="q" maxlength="100" placeholder="LW-… atau kata kunci" /></div></div>
          <div><label class="form-label small" for="f-status">Status</label><select class="form-select" id="f-status" name="status"></select></div>
          <div><label class="form-label small" for="f-category">Kategori</label><select class="form-select" id="f-category" name="category_id"></select></div>
          <div><label class="form-label small" for="f-region">Kecamatan</label><select class="form-select" id="f-region" name="region_id"></select></div>
          <div><label class="form-label small" for="f-extra">Tampilkan</label><select class="form-select" id="f-extra" name="extra">
            <option value="">Semua</option><option value="overdue">Lewat batas waktu</option><option value="unassigned">Belum ditugaskan</option><option value="me">Ditugaskan ke saya</option></select></div>
          <div><button type="reset" class="btn btn-light w-100">Reset</button></div>
        </form>
      </div></div>
      <div class="card"><div class="table-responsive"><table class="table table-hover table-stack">
        <thead><tr><th>Tiket</th><th>Laporan</th><th>Kecamatan</th><th>Status</th><th>Prioritas</th><th>Petugas</th><th>Batas waktu</th></tr></thead>
        <tbody id="rows"></tbody></table></div><div id="empty"></div><div id="pager"></div></div>""", "complaints")

ACTION_MODAL = """
    <div class="modal fade" id="action-modal" tabindex="-1" aria-labelledby="action-title" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered"><form class="modal-content" id="action-form" novalidate>
        <div class="modal-header"><h2 class="modal-title fs-5" id="action-title">Aksi</h2><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Tutup"></button></div>
        <div class="modal-body" id="action-fields"></div>
        <div class="modal-footer"><button type="button" class="btn btn-light" data-bs-dismiss="modal">Batal</button><button type="submit" class="btn btn-primary" id="action-submit">Simpan</button></div>
      </form></div>
    </div>"""
page("app/complaint.html", "Detail Laporan", f"""      <nav aria-label="breadcrumb"><ol class="breadcrumb small"><li class="breadcrumb-item"><a href="/app/complaints.html">Daftar Laporan</a></li><li class="breadcrumb-item active" aria-current="page" id="crumb">Detail</li></ol></nav>
      <div id="detail">{SPINNER}</div>""", "complaint", ACTION_MODAL)

page("app/my.html", "Laporan Saya", """      <div class="page-header"><div><h1>Laporan Saya</h1><p class="lead-sm">Laporan yang Anda kirim saat masuk dengan akun ini.</p></div>
        <a class="btn btn-primary" href="/lapor.html"><i class="bi bi-plus-lg me-1" aria-hidden="true"></i>Buat Laporan</a></div>
      <div class="card"><div class="table-responsive"><table class="table table-hover table-stack">
        <thead><tr><th>Tiket</th><th>Laporan</th><th>Status</th><th>Diperbarui</th></tr></thead><tbody id="rows"></tbody></table></div>
        <div id="empty"></div><div id="pager"></div></div>""", "my")

page("app/my-complaint.html", "Detail Laporan Saya", f"""      <nav aria-label="breadcrumb"><ol class="breadcrumb small"><li class="breadcrumb-item"><a href="/app/my.html">Laporan Saya</a></li><li class="breadcrumb-item active" aria-current="page" id="crumb">Detail</li></ol></nav>
      <div id="detail">{SPINNER}</div>""", "my-complaint")

CRUD_MODAL = """
    <div class="modal fade" id="crud-modal" tabindex="-1" aria-labelledby="crud-title" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered"><form class="modal-content" id="crud-form" novalidate>
        <div class="modal-header"><h2 class="modal-title fs-5" id="crud-title">Data</h2><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Tutup"></button></div>
        <div class="modal-body" id="crud-fields"></div>
        <div class="modal-footer"><button type="button" class="btn btn-light" data-bs-dismiss="modal">Batal</button><button type="submit" class="btn btn-primary" id="crud-submit">Simpan</button></div>
      </form></div>
    </div>"""


def crud_page(file, title, lead, thead, add):
    page(f"app/{file}.html", title, f"""      <div class="page-header"><div><h1>{title}</h1><p class="lead-sm">{lead}</p></div>
        <button class="btn btn-primary" id="add"><i class="bi bi-plus-lg me-1" aria-hidden="true"></i>{add}</button></div>
      <div class="card"><div class="table-responsive"><table class="table table-hover table-stack">
        <thead><tr>{thead}<th class="text-end">Aksi</th></tr></thead><tbody id="rows"></tbody></table></div><div id="empty"></div></div>""", file, CRUD_MODAL)


crud_page("categories", "Kategori &amp; SLA", "Kategori laporan dan batas waktu layanan (hari). Hanya administrator yang dapat mengubah.", "<th>Kategori</th><th>SLA</th><th>Status</th><th>Laporan</th>", "Tambah Kategori")
crud_page("regions", "Wilayah", "Daftar kecamatan fiktif untuk demo. Hanya administrator yang dapat mengubah.", "<th>Kode</th><th>Kecamatan</th><th>Laporan</th>", "Tambah Wilayah")
print("pages written")
