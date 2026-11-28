<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/brand/logo-on-dark.svg">
  <img src="public/brand/logo.svg" alt="LaporWarga" height="64">
</picture>

### Sampaikan keluhan, pantau sampai tuntas

Aplikasi web pengaduan warga: setiap laporan dapat nomor tiket, diperiksa, ditangani dalam batas waktu, dan dijawab terbuka.

[**Coba demo langsung →**](https://laporwarga-demo.space.fast/) &nbsp;·&nbsp; [Panduan pengguna](docs/USER_GUIDE.md) &nbsp;·&nbsp; [Dokumentasi teknis](#dokumentasi)

![Demo live](https://img.shields.io/badge/demo-live-1F7A63?style=flat-square)
![TypeScript](https://img.shields.io/badge/TypeScript-081C2D?style=flat-square&logo=typescript&logoColor=white)
![Hono](https://img.shields.io/badge/Hono-081C2D?style=flat-square&logo=hono&logoColor=white)
![Bootstrap](https://img.shields.io/badge/Bootstrap_5.3-081C2D?style=flat-square&logo=bootstrap&logoColor=white)
![Tes](https://img.shields.io/badge/tes-49%2F49_lulus-1F7A63?style=flat-square)

<img src="docs/screenshots/01-beranda.webp" alt="Beranda LaporWarga: judul besar, tombol Buat Laporan dan Lacak Laporan, foto kota" width="100%">

</div>

> **Demo portofolio independen.** Bukan sistem resmi pemerintah dan tidak berafiliasi dengan SP4N-LAPOR! atau instansi mana pun.
> Nama wilayah ("Kabupaten Contoh"), orang, dan laporan **sintetis**. Jangan kirim laporan sungguhan atau data pribadi.

## Apa ini?

Warga sering tidak tahu laporannya sampai di mana. LaporWarga membuat prosesnya terlihat: begitu laporan dikirim, warga
mendapat **nomor tiket dan kode lacak**. Supervisor memeriksa dan menugaskan petugas, petugas menangani sesuai **batas waktu
layanan (SLA)** tiap kategori, dan jawabannya bisa dilihat siapa saja yang punya kode lacak. Melapor tidak perlu akun,
bahkan boleh anonim.

## Alur kerjanya

```mermaid
flowchart LR
  A[Warga mengirim laporan<br/>boleh tanpa akun / anonim] --> B[Nomor tiket +<br/>kode lacak]
  B --> C{Supervisor}
  C -- verifikasi --> D[Ditugaskan ke petugas]
  C -- tolak --> X[Ditolak dengan alasan]
  D --> E[Petugas menangani<br/>sesuai batas waktu]
  E --> F[Selesai +<br/>jawaban terbuka]
  B -.-> G[Warga melacak<br/>status kapan saja]
  F -.-> G
```

## Lihat tampilannya

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/03-buat-laporan.webp" alt="Form buat laporan"><br><sub><b>Buat laporan</b> — pilih kategori dan kecamatan, lampirkan bukti.</sub></td>
    <td width="50%"><img src="docs/screenshots/04-lacak-laporan.webp" alt="Halaman lacak laporan dengan riwayat penanganan"><br><sub><b>Lacak laporan</b> — status dan riwayat penanganan.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/05-dasbor-supervisor.webp" alt="Dasbor supervisor dengan antrean prioritas dan beban kerja petugas"><br><sub><b>Dasbor supervisor</b> — antrean prioritas dan beban kerja.</sub></td>
    <td><img src="docs/screenshots/06-daftar-laporan.webp" alt="Daftar laporan untuk petugas dengan filter"><br><sub><b>Daftar laporan</b> — filter status, kategori, kecamatan, terlambat.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/02-beranda-gelap.webp" alt="Beranda dalam tema gelap"><br><sub><b>Tema gelap</b> — satu klik di tombol bulan/matahari.</sub></td>
    <td align="center"><img src="docs/screenshots/07-hp.webp" alt="Beranda di layar HP" width="260"><br><sub><b>Di HP</b> — semua alur bisa dipakai dari ponsel.</sub></td>
  </tr>
</table>

## Fitur utama

| | |
|---|---|
| **Lapor tanpa ribet** | tamu, anonim, atau akun warga; lampiran bukti hingga 3 berkas × 2 MB |
| **Tiket + kode lacak** | `LW-YYMMDD-XXXXX` dan kode 8 karakter (yang disimpan hanya hash-nya) |
| **Alur penanganan** | baru → diverifikasi → diproses → selesai, atau ditolak dengan alasan |
| **Batas waktu (SLA)** | per kategori; laporan terlambat ditandai dan bisa disaring |
| **Catatan internal vs jawaban publik** | petugas bisa berdiskusi tanpa terlihat warga |
| **Statistik publik** | tren 12 bulan, per kategori dan kecamatan, persentase selesai tepat waktu |
| **Dasbor per peran** | supervisor, petugas, dan warga melihat hal yang relevan saja |
| **Tampilan** | tema terang/gelap, animasi halus, halaman admin "Tampilan Situs" |

## Coba sendiri

1. Buka **https://laporwarga-demo.space.fast/**
2. Kirim laporan sebagai tamu, atau masuk dengan akun demo (kata sandi semua akun: `Demo12345`).

| Peran | Email | Yang bisa dicoba |
|---|---|---|
| Administrator | `admin@laporwarga-demo.test` | semua fitur, data master, akun, log |
| Supervisor | `supervisor@laporwarga-demo.test` | verifikasi, tugaskan, tolak laporan |
| Petugas | `petugas@laporwarga-demo.test` | tangani laporan yang ditugaskan |
| Warga | `warga@laporwarga-demo.test` | laporan saya, tambah informasi |

Laporan contoh bisa dilacak dengan kode `WARGA234` (tiketnya ada di beranda).

## Teknologi

| Bagian | Yang dipakai |
|---|---|
| Tampilan | TypeScript, Vite (multi-halaman), Bootstrap 5.3, Chart.js, GSAP |
| Server | Hono di Spacefast Functions, validasi dengan zod |
| Database | Space DB (MySQL) di produksi, SQLite di komputer lokal |

## Kualitas & keamanan

- **49 tes otomatis** lulus (SQLite); rangkaian tes juga diuji di MariaDB 10.4.
- Diuji di browser pada layar desktop dan HP, lalu dicek ulang di situs live.
- Honeypot dan batas pengiriman untuk mencegah spam, kode lacak disimpan sebagai hash, perlindungan CSRF, sesi aman.

Detail: [laporan uji](docs/TEST_REPORT.md) · [review keamanan](docs/SECURITY_REVIEW.md)

## Jalankan di komputer

Butuh Node.js 22.5 atau lebih baru.

```bash
npm install
npm run dev     # API http://127.0.0.1:8788 (SQLite, data demo terisi otomatis) + web http://localhost:5174
```

## Dokumentasi

[Spesifikasi produk](docs/PRODUCT_SPEC.md) · [Arsitektur](docs/ARCHITECTURE.md) · [Database](docs/DATABASE_DESIGN.md) ·
[API](docs/API_DOCUMENTATION.md) · [Sistem desain](docs/DESIGN_SYSTEM.md) · [Panduan pengguna](docs/USER_GUIDE.md) ·
[Laporan uji](docs/TEST_REPORT.md) · [Review keamanan](docs/SECURITY_REVIEW.md) · [Deployment](docs/DEPLOYMENT.md) ·
[Atribusi open source](OPEN_SOURCE_ATTRIBUTIONS.md)

Bagian dari [portofolio 10 aplikasi web layanan publik](https://github.com/asammanis89/government-portfolio).
Foto beranda: Muhammad Syafi Al-adam / Unsplash.

## Lisensi

Belum ada lisensi. Lisensi pustaka pihak ketiga: lihat [OPEN_SOURCE_ATTRIBUTIONS.md](OPEN_SOURCE_ATTRIBUTIONS.md).
