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
    <script src="/theme-init.js"></script>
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

page("index.html", "Beranda", """      <div class="container">
        <section class="hero-card" aria-labelledby="home-title">
          <div class="text">
            <span class="eyebrow"><i class="bi bi-shield-check me-1" aria-hidden="true"></i>Layanan Pengaduan Warga · Demo</span>
            <h1 id="home-title" data-editable="hero_title">Sampaikan keluhan, <span class="accent">pantau sampai tuntas.</span></h1>
            <p data-editable="hero_text">Setiap laporan dapat nomor tiket. Supervisor memeriksanya, petugas menanganinya sesuai batas waktu, dan jawabannya bisa dilihat siapa saja. Tidak perlu akun, boleh anonim.</p>
            <div class="actions">
              <a class="btn btn-accent" href="/lapor.html"><i class="bi bi-megaphone-fill me-2" aria-hidden="true"></i>Buat Laporan</a>
              <a class="btn btn-outline-primary" href="/lacak.html"><i class="bi bi-search me-2" aria-hidden="true"></i>Lacak Laporan</a>
            </div>
            <p class="small text-muted mt-3 mb-0">Demo portofolio dengan data sintetis. Jangan kirim laporan sungguhan.</p>
          </div>
          <div class="photo" data-editable-bg="hero" role="img" aria-label="Foto taman kota dengan gedung tinggi">
            <div class="float-stat top"><span class="ico"><i class="bi bi-inboxes-fill" aria-hidden="true"></i></span><span><b id="hero-total">—</b>laporan tercatat</span></div>
            <div class="float-stat"><span class="ico"><i class="bi bi-check2-circle" aria-hidden="true"></i></span><span><b id="hero-sla">—</b>selesai tepat waktu</span></div>
          </div>
        </section>

        <section class="section" aria-labelledby="svc-title">
          <div class="section-head"><div><h2 id="svc-title">Layanan pengaduan</h2><p>Pilih jenis masalahnya. Tiap kategori punya batas waktu penanganan sendiri.</p></div><a href="/lapor.html">Buat laporan</a></div>
          <div class="row g-3" id="home-categories"></div>
        </section>

        <section class="section" aria-labelledby="steps-title"><div class="row g-3">
          <div class="col-lg-8">
            <div class="section-head"><div><h2 id="steps-title">Cara kerja LaporWarga</h2><p>Dari laporan masuk sampai ada jawaban.</p></div></div>
            <div class="row g-3">
              <div class="col-sm-6"><div class="step-card"><span class="num">01</span><span class="ico"><i class="bi bi-pencil-square" aria-hidden="true"></i></span><h3>Kirim laporan</h3><p>Pilih kategori dan kecamatan, tulis uraian, lampirkan bukti bila ada.</p></div></div>
              <div class="col-sm-6"><div class="step-card"><span class="num">02</span><span class="ico"><i class="bi bi-patch-check-fill" aria-hidden="true"></i></span><h3>Diverifikasi</h3><p>Supervisor memeriksa laporan, memberi prioritas, lalu menugaskan petugas.</p></div></div>
              <div class="col-sm-6"><div class="step-card"><span class="num">03</span><span class="ico"><i class="bi bi-tools" aria-hidden="true"></i></span><h3>Ditindaklanjuti</h3><p>Petugas menangani laporan dalam batas waktu layanan (SLA) kategori.</p></div></div>
              <div class="col-sm-6"><div class="step-card"><span class="num">04</span><span class="ico"><i class="bi bi-chat-left-text-fill" aria-hidden="true"></i></span><h3>Dijawab terbuka</h3><p>Status dan tanggapan bisa dilacak kapan saja dengan nomor tiket.</p></div></div>
            </div>
          </div>
          <div class="col-lg-4"><div class="stat-panel">
            <h2><i class="bi bi-bar-chart-fill me-2" aria-hidden="true"></i>Layanan dalam angka</h2>
            <div class="grid" id="home-stats"></div>
            <a href="/statistik.html">Lihat statistik lengkap <i class="bi bi-arrow-right" aria-hidden="true"></i></a>
          </div></div>
        </div></section>

        <section class="section"><div class="card"><div class="card-body d-flex flex-wrap align-items-center gap-3">
          <div class="me-auto"><h2 class="h5 mb-1"><i class="bi bi-ticket-perforated-fill text-warning me-2" aria-hidden="true"></i>Coba lacak laporan contoh</h2>
            <p class="text-muted mb-0 small">Gunakan kode pelacakan <code>WARGA234</code> untuk tiket berikut.</p></div>
          <div id="demo-tickets" class="d-flex flex-wrap gap-2"></div>
        </div></div></section>
      </div>""", "home")

page("lapor.html", "Buat Laporan", """      <div class="container py-4" style="max-width: 920px">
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

page("lacak.html", "Lacak Laporan", """      <div class="container py-4" style="max-width: 920px">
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

page("app/site.html", "Tampilan Situs", """      <div class="page-header"><div><h1>Tampilan Situs</h1><p class="lead-sm">Ganti foto dan teks utama di beranda.</p></div>
        <div class="d-flex flex-wrap gap-2">
          <a class="btn btn-outline-primary" href="/"><i class="bi bi-box-arrow-up-right me-1" aria-hidden="true"></i>Lihat hasil</a>
          <button type="button" class="btn btn-outline-danger" id="site-reset"><i class="bi bi-arrow-counterclockwise me-1" aria-hidden="true"></i>Kembalikan ke bawaan</button>
        </div></div>
      <div class="alert alert-info small"><i class="bi bi-info-circle me-1" aria-hidden="true"></i>Perubahan di halaman ini hanya tersimpan di browser Anda. Pengunjung lain tetap melihat tampilan bawaan.</div>
      <div class="row g-3">
        <div class="col-lg-6"><div class="card h-100">
          <div class="card-header">Foto beranda</div>
          <div class="card-body">
            <div id="hero-preview" class="mb-3"></div>
            <div class="dropzone" id="hero-dropzone">
              <i class="bi bi-cloud-arrow-up fs-3 d-block mb-1" aria-hidden="true"></i>
              <label class="form-label fw-semibold" for="hero-file">Pilih foto baru atau seret ke sini</label>
              <input type="file" class="form-control" id="hero-file" accept="image/jpeg,image/png,image/webp" aria-describedby="hero-file-help hero-file-error" />
              <div class="invalid-feedback" id="hero-file-error"></div>
              <div class="form-text" id="hero-file-help">JPG, PNG, atau WebP, maksimal 2 MB. Foto melebar (landscape) hasilnya paling bagus.</div>
            </div>
          </div>
        </div></div>
        <div class="col-lg-6"><form class="card h-100" id="text-form" novalidate>
          <div class="card-header">Teks beranda</div>
          <div class="card-body">
            <div class="mb-3"><label class="form-label" for="hero_title">Judul</label><input class="form-control" id="hero_title" name="hero_title" placeholder="Sampaikan keluhan, pantau sampai tuntas." aria-describedby="hero-title-help" /><div class="form-text" id="hero-title-help">Kosongkan untuk memakai judul bawaan.</div></div>
            <div><label class="form-label" for="hero_text">Keterangan</label><textarea class="form-control" id="hero_text" name="hero_text" rows="4" placeholder="Setiap laporan dapat nomor tiket. Supervisor memeriksanya, petugas menanganinya sesuai batas waktu, dan jawabannya bisa dilihat siapa saja. Tidak perlu akun, boleh anonim." aria-describedby="hero-text-help"></textarea><div class="form-text" id="hero-text-help">Kosongkan untuk memakai keterangan bawaan.</div></div>
          </div>
          <div class="card-footer bg-transparent text-end"><button type="submit" class="btn btn-primary" id="text-submit">Simpan teks</button></div>
        </form></div>
      </div>""", "site")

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
