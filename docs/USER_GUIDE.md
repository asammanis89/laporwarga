# LaporWarga — Panduan Pengguna

> Demo portofolio independen, bukan SP4N-LAPOR! atau sistem resmi. Semua data sintetis — jangan kirim data pribadi asli.

Akun demo (sandi `Demo12345`): `warga@`, `petugas@`, `supervisor@`, `admin@laporwarga-demo.test`.

## Warga / tamu
1. **Buat Laporan**: pilih kategori (batas waktu layanan tampil di bawahnya), kecamatan, judul, uraian, lokasi, tanggal kejadian,
   lampiran bukti opsional (maks. 3 berkas PDF/JPG/PNG @2 MB). Isi nama, atau aktifkan **anonim** agar identitas tidak disimpan.
2. Setelah terkirim, **catat nomor tiket dan kode pelacakan** — kode hanya ditampilkan sekali.
3. **Lacak**: masukkan tiket + kode untuk melihat status dan tanggapan petugas.
4. Dengan akun warga (menu **Daftar**), laporan tersimpan di **Laporan Saya**; Anda bisa menambah informasi selama laporan masih terbuka.
5. **Statistik** menampilkan data layanan secara terbuka.

## Supervisor
- **Dasbor**: laporan menunggu verifikasi, laporan lewat batas waktu, antrean prioritas, beban kerja petugas, statistik.
- **Daftar Laporan** → buka laporan berstatus *Baru* → **Verifikasi & tugaskan** (pilih petugas + prioritas) atau **Tolak** dengan alasan.
- **Ubah penugasan** jika petugas perlu diganti. Filter *Lewat batas waktu* / *Belum ditugaskan* membantu pemantauan.
- **Ekspor Excel** mengikuti filter yang aktif.

## Petugas
- Hanya melihat laporan yang ditugaskan kepadanya.
- **Mulai tangani** → status *Diproses*. Gunakan **Catatan internal** untuk koordinasi (tidak terlihat warga) dan **Tanggapan publik** untuk pelapor.
- **Selesaikan** dengan menjelaskan tindakan yang dilakukan.

## Administrator
Semua fitur supervisor + **Kategori & SLA**, **Wilayah**, **Manajemen Akun**, **Log Aktivitas**, dan **Pulihkan data demo** di dasbor.
Di mode demo, akun demo bersama dikunci (sandi/peran/status tidak bisa diubah).

## Tampilan Situs (khusus administrator)
Menu **Tampilan Situs** dipakai untuk mengganti foto dan teks utama di beranda.
1. Pilih atau seret foto ke kotak **Foto beranda**. Format JPG, PNG, atau WebP, maksimal 2 MB.
2. Ubah **Judul** dan **Keterangan**, lalu tekan **Simpan**. Kolom yang dikosongkan kembali ke teks bawaan.
3. Tekan **Lihat hasil** untuk membuka beranda.
4. **Kembalikan ke bawaan** menghapus semua perubahan.

Karena ini demo publik, perubahan hanya tersimpan di browser yang Anda pakai (IndexedDB/localStorage).
Pengunjung lain tetap melihat tampilan bawaan, dan perubahan hilang bila data situs di browser dihapus.

## Tema terang dan gelap
Tombol bulan/matahari di bagian atas mengganti tema. Pilihan disimpan di browser; kunjungan pertama mengikuti pengaturan perangkat.
