import type { Status } from '../../shared/constants';
import { hashPassword, sha256Hex } from '../auth/password';
import { addDays } from '../services/complaints';
import { nowSql } from './migrations';
import type { Db } from './types';

/**
 * Synthetic demo data for a fictional regency ("Kabupaten Contoh"). Region names, people and reports are invented.
 * Emails use the reserved `.test` TLD. Deterministic generator: every reset yields the same dataset.
 */
export const DEMO_PASSWORD = 'Demo12345';
export const DEMO_ACCOUNTS = [
  { name: 'Admin Demo', email: 'admin@laporwarga-demo.test', role: 'admin' },
  { name: 'Supervisor Demo', email: 'supervisor@laporwarga-demo.test', role: 'supervisor' },
  { name: 'Petugas Demo', email: 'petugas@laporwarga-demo.test', role: 'operator' },
  { name: 'Warga Demo', email: 'warga@laporwarga-demo.test', role: 'citizen' },
] as const;

/** Public demo: these tickets can be tracked with this code (documented in the README). */
export const DEMO_TRACKING_CODE = 'WARGA234';

export function isProtectedDemoAccount(demoMode: boolean, email: string | null | undefined): boolean {
  return demoMode && DEMO_ACCOUNTS.some((a) => a.email === email);
}

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const SEED_CATEGORIES: [string, string, number][] = [
  ['Jalan & Jembatan', 'Jalan rusak, berlubang, jembatan bermasalah.', 14],
  ['Kebersihan & Sampah', 'Sampah menumpuk, jadwal angkut, TPS liar.', 5],
  ['Penerangan Jalan Umum', 'Lampu jalan mati atau rusak.', 7],
  ['Drainase & Banjir', 'Saluran tersumbat, genangan, banjir lokal.', 10],
  ['Pelayanan Administrasi', 'Antrean, persyaratan, sikap petugas layanan.', 7],
  ['Kesehatan', 'Layanan puskesmas, sanitasi, jentik nyamuk.', 7],
  ['Pendidikan', 'Fasilitas sekolah, bantuan pendidikan.', 14],
  ['Ketertiban Umum', 'Parkir liar, kebisingan, pedagang di trotoar.', 5],
];

export const SEED_REGIONS: [string, string][] = [
  ['SKM', 'Kecamatan Sukamaju'],
  ['SKK', 'Kecamatan Sukamakmur'],
  ['MKS', 'Kecamatan Mekarsari'],
  ['HRJ', 'Kecamatan Harapan Jaya'],
  ['TJS', 'Kecamatan Tanjung Sari'],
  ['BKI', 'Kecamatan Bukit Indah'],
  ['KRB', 'Kecamatan Karya Bakti'],
  ['SBR', 'Kecamatan Sumber Rejeki'],
];

/** [title, description] templates per category index. */
const TEMPLATES: [string, string][][] = [
  [
    ['Jalan berlubang di depan pasar', 'Terdapat lubang cukup dalam di badan jalan depan pasar. Sudah beberapa pengendara motor terjatuh terutama saat hujan.'],
    ['Jembatan kayu desa mulai lapuk', 'Papan jembatan penghubung dua dusun mulai lapuk dan beberapa bagian berlubang, berbahaya bagi anak sekolah.'],
    ['Aspal jalan mengelupas sepanjang 200 meter', 'Permukaan aspal mengelupas dan berbatu sehingga kendaraan sulit melintas dan debu tinggi saat kemarau.'],
  ],
  [
    ['Sampah menumpuk di TPS dekat sekolah', 'Sampah di TPS belum diangkut lebih dari seminggu, menimbulkan bau dan lalat di sekitar sekolah dasar.'],
    ['Pembuangan sampah liar di tepi sungai', 'Warga membuang sampah di tepi sungai karena tidak ada tempat sampah terdekat. Mohon disediakan dan diawasi.'],
  ],
  [
    ['Lampu jalan mati di tikungan tajam', 'Tiga lampu penerangan jalan di tikungan mati sehingga jalan gelap total pada malam hari dan rawan kecelakaan.'],
    ['Tiang lampu miring hampir roboh', 'Tiang lampu jalan miring setelah tertabrak kendaraan dan dikhawatirkan roboh menimpa pengguna jalan.'],
  ],
  [
    ['Saluran air tersumbat menyebabkan genangan', 'Saluran drainase tersumbat lumpur dan sampah sehingga setiap hujan air menggenangi jalan dan rumah warga.'],
    ['Banjir setinggi lutut setelah hujan deras', 'Permukiman tergenang setinggi lutut setiap hujan deras lebih dari satu jam. Mohon normalisasi saluran.'],
  ],
  [
    ['Antrean layanan terlalu lama', 'Antrean layanan administrasi kependudukan sangat panjang dan nomor antrean habis sebelum siang hari.'],
    ['Informasi persyaratan tidak jelas', 'Persyaratan layanan yang diumumkan berbeda dengan yang diminta petugas sehingga warga harus bolak-balik.'],
  ],
  [
    ['Banyak jentik nyamuk di permukiman', 'Kasus demam meningkat dan banyak genangan berisi jentik. Mohon dilakukan fogging dan pemeriksaan jentik.'],
    ['Jam layanan puskesmas pembantu tidak sesuai', 'Puskesmas pembantu sering tutup lebih awal dari jam layanan yang tertera di papan informasi.'],
  ],
  [
    ['Atap ruang kelas bocor', 'Atap dua ruang kelas bocor sehingga kegiatan belajar terganggu ketika hujan turun.'],
    ['Toilet sekolah tidak berfungsi', 'Toilet siswa rusak dan tidak ada air bersih sehingga siswa harus pulang ke rumah.'],
  ],
  [
    ['Parkir liar menutup jalan', 'Kendaraan parkir di kedua sisi jalan sehingga ambulans dan pemadam kebakaran sulit melintas.'],
    ['Kebisingan hingga larut malam', 'Kegiatan usaha menimbulkan kebisingan hingga lewat tengah malam setiap hari dan mengganggu istirahat warga.'],
  ],
];

const RESPONSES = [
  'Terima kasih atas laporannya. Tim lapangan telah melakukan pengecekan dan perbaikan sudah selesai dilaksanakan.',
  'Laporan telah ditindaklanjuti bersama perangkat kecamatan. Kondisi di lokasi sudah kembali normal.',
  'Petugas telah menangani permasalahan dan akan melakukan pemantauan berkala di lokasi tersebut.',
];
const NOTES = [
  'Koordinasi dengan UPT terkait, jadwal penanganan minggu ini.',
  'Sudah cek lokasi, perlu material tambahan.',
  'Menunggu konfirmasi anggaran pemeliharaan (simulasi).',
];
const CITIZEN_NAMES = ['Rina Lestari', 'Budi Santoso', 'Siti Rahmawati', 'Agus Pratama', 'Dewi Kurniawan', 'Hendra Wijaya', 'Maya Puspita', 'Joko Saputra', 'Lina Handayani', 'Fajar Nugroho'];

const MAX_BOUND_PARAMS = 256;
async function bulkInsert(db: Db, table: string, columns: string[], rows: unknown[][]) {
  const chunkSize = Math.max(1, Math.floor(MAX_BOUND_PARAMS / columns.length));
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    const placeholders = chunk.map(() => `(${columns.map(() => '?').join(', ')})`).join(', ');
    await db.prepare(`INSERT INTO ${table} (${columns.join(', ')}) VALUES ${placeholders}`).bind(...chunk.flat()).run();
  }
}

const WIPE_ORDER = ['activity_logs', 'sessions', 'rate_limits', 'attachment_files', 'attachments', 'complaint_updates', 'complaints', 'users', 'regions', 'categories'];

export async function wipe(db: Db) {
  for (const table of WIPE_ORDER) await db.prepare(`DELETE FROM ${table}`).run();
}

const sqlTime = (d: Date) => nowSql(d);

export async function seed(db: Db, options: { complaints?: number; now?: Date } = {}) {
  const total = options.complaints ?? 220;
  const now = options.now ?? new Date();
  const rand = mulberry32(20261127);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rand() * list.length)]!;
  const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
  const stamp = nowSql(now);

  await bulkInsert(db, 'categories', ['name', 'description', 'sla_days', 'is_active', 'created_at', 'updated_at'], SEED_CATEGORIES.map(([n, d, s]) => [n, d, s, 1, stamp, stamp]));
  await bulkInsert(db, 'regions', ['code', 'name', 'created_at', 'updated_at'], SEED_REGIONS.map(([c, n]) => [c, n, stamp, stamp]));

  const hash = await hashPassword(DEMO_PASSWORD);
  const userRows: unknown[][] = DEMO_ACCOUNTS.map((a) => [a.name, a.email, hash, a.role, 1, stamp, stamp]);
  userRows.push(['Petugas Lapangan Dua', 'petugas2@laporwarga-demo.test', hash, 'operator', 1, stamp, stamp]);
  userRows.push(['Petugas Lapangan Tiga', 'petugas3@laporwarga-demo.test', hash, 'operator', 1, stamp, stamp]);
  CITIZEN_NAMES.forEach((n, i) => userRows.push([n, `warga${i + 1}@laporwarga-demo.test`, hash, 'citizen', 1, stamp, stamp]));
  await bulkInsert(db, 'users', ['name', 'email', 'password_hash', 'role', 'is_active', 'created_at', 'updated_at'], userRows);

  const users = (await db.prepare('SELECT id, email, role, name FROM users ORDER BY id').all<{ id: number; email: string; role: string; name: string }>()).results;
  const operators = users.filter((u) => u.role === 'operator').map((u) => Number(u.id));
  const supervisor = Number(users.find((u) => u.role === 'supervisor')!.id);
  const citizens = users.filter((u) => u.role === 'citizen');
  const demoCitizen = citizens.find((u) => u.email === 'warga@laporwarga-demo.test')!;
  const categoryRows = (await db.prepare('SELECT id, sla_days FROM categories ORDER BY id').all<{ id: number; sla_days: number }>()).results;
  const regionIds = (await db.prepare('SELECT id FROM regions ORDER BY id').all<{ id: number }>()).results.map((r) => Number(r.id));

  const demoHash = await sha256Hex(DEMO_TRACKING_CODE);
  const complaints: unknown[][] = [];
  const plans: { ticket: string; created: Date; status: Status; assignee: number | null; resolvedAt: Date | null; verifiedAt: Date | null; reporter: number | null }[] = [];
  const usedTickets = new Set<string>();

  for (let i = 0; i < total; i++) {
    const catIndex = Math.floor(rand() * categoryRows.length);
    const cat = categoryRows[catIndex]!;
    // Older reports are more likely to be finished; volume grows slightly towards the present.
    const daysAgo = Math.floor(Math.pow(rand(), 1.3) * 360);
    const created = new Date(now.getTime() - daysAgo * 86400000 - int(0, 36000) * 1000);
    const incident = new Date(created.getTime() - int(0, 5) * 86400000);
    const roll = rand();
    let status: Status;
    if (daysAgo > 45) status = roll < 0.82 ? 'selesai' : roll < 0.95 ? 'ditolak' : 'diproses';
    else if (daysAgo > 10) status = roll < 0.45 ? 'selesai' : roll < 0.55 ? 'ditolak' : roll < 0.85 ? 'diproses' : 'diverifikasi';
    else status = roll < 0.4 ? 'baru' : roll < 0.65 ? 'diverifikasi' : roll < 0.9 ? 'diproses' : 'selesai';

    const assignee = status === 'baru' || (status === 'ditolak' && rand() < 0.6) ? null : pick(operators);
    const verifiedAt = status === 'baru' || (status === 'ditolak' && !assignee) ? null : new Date(created.getTime() + int(2, 30) * 3600000);
    const slaDays = Number(cat.sla_days);
    const resolveDays = rand() < 0.78 ? int(1, slaDays) : int(slaDays + 1, slaDays * 2); // ~22% breach SLA
    const resolvedAt = status === 'selesai' || status === 'ditolak' ? new Date(Math.min(now.getTime() - 3600000, created.getTime() + resolveDays * 86400000)) : null;

    let ticket = '';
    do {
      const d = created.toISOString().slice(2, 10).replace(/-/g, '');
      ticket = `LW-${d}-${Array.from({ length: 5 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[int(0, 30)]).join('')}`;
    } while (usedTickets.has(ticket));
    usedTickets.add(ticket);

    const reporterRoll = rand();
    const reporter = i % 9 === 0 ? demoCitizen : reporterRoll < 0.55 ? pick(citizens) : null;
    const anonymous = !reporter && rand() < 0.3;
    const [title, description] = pick(TEMPLATES[catIndex]!);
    const region = pick(regionIds);
    complaints.push([
      ticket, demoHash, title, `${description} (Laporan sintetis untuk demo.)`, Number(cat.id), region,
      `RT ${String(int(1, 12)).padStart(2, '0')}/RW ${String(int(1, 8)).padStart(2, '0')}, dekat ${pick(['masjid', 'balai desa', 'pasar', 'sekolah', 'pertigaan', 'lapangan'])}`,
      incident.toISOString().slice(0, 10),
      reporter ? Number(reporter.id) : null,
      anonymous ? null : reporter ? reporter.name : pick(CITIZEN_NAMES),
      null, anonymous ? 1 : 0, status,
      status === 'baru' ? null : pick(['rendah', 'sedang', 'sedang', 'tinggi']),
      assignee, addDays(created.toISOString(), slaDays),
      verifiedAt ? sqlTime(verifiedAt) : null, resolvedAt ? sqlTime(resolvedAt) : null,
      sqlTime(created), sqlTime(resolvedAt ?? verifiedAt ?? created),
    ]);
    plans.push({ ticket, created, status, assignee, resolvedAt, verifiedAt, reporter: reporter ? Number(reporter.id) : null });
  }
  await bulkInsert(
    db,
    'complaints',
    ['ticket', 'tracking_code_hash', 'title', 'description', 'category_id', 'region_id', 'location_detail', 'incident_date', 'reporter_user_id', 'reporter_name', 'reporter_email', 'is_anonymous', 'status', 'priority', 'assigned_to', 'due_date', 'verified_at', 'resolved_at', 'created_at', 'updated_at'],
    complaints,
  );

  const idByTicket = new Map((await db.prepare('SELECT id, ticket FROM complaints').all<{ id: number; ticket: string }>()).results.map((r) => [r.ticket, Number(r.id)]));
  const updates: unknown[][] = [];
  for (const p of plans) {
    const id = idByTicket.get(p.ticket)!;
    const at = (d: Date, plusMinutes = 0) => sqlTime(new Date(d.getTime() + plusMinutes * 60000));
    updates.push([id, p.reporter, 'status', 'public', null, 'baru', 'Laporan diterima sistem.', at(p.created)]);
    if (p.verifiedAt && p.status !== 'baru') {
      updates.push([id, supervisor, 'status', 'public', 'baru', 'diverifikasi', 'Laporan diverifikasi dan diteruskan ke petugas.', at(p.verifiedAt)]);
      if (p.assignee) updates.push([id, supervisor, 'assignment', 'internal', null, null, 'Ditugaskan ke petugas lapangan.', at(p.verifiedAt, 1)]);
    }
    if (p.status === 'diproses' || p.status === 'selesai') {
      const startAt = new Date((p.verifiedAt ?? p.created).getTime() + 6 * 3600000);
      updates.push([id, p.assignee, 'status', 'public', 'diverifikasi', 'diproses', 'Laporan sedang ditangani petugas.', at(startAt)]);
      if (rand() < 0.5) updates.push([id, p.assignee, 'note', 'internal', null, null, pick(NOTES), at(startAt, 90)]);
    }
    if (p.status === 'selesai' && p.resolvedAt) {
      updates.push([id, p.assignee, 'status', 'public', 'diproses', 'selesai', pick(RESPONSES), at(p.resolvedAt)]);
    }
    if (p.status === 'ditolak' && p.resolvedAt) {
      updates.push([id, supervisor, 'status', 'public', p.verifiedAt ? 'diverifikasi' : 'baru', 'ditolak', 'Laporan tidak dapat ditindaklanjuti karena di luar kewenangan instansi atau informasi tidak lengkap (simulasi).', at(p.resolvedAt)]);
    }
  }
  await bulkInsert(db, 'complaint_updates', ['complaint_id', 'user_id', 'kind', 'visibility', 'from_status', 'to_status', 'message', 'created_at'], updates);

  return { categories: SEED_CATEGORIES.length, regions: SEED_REGIONS.length, users: userRows.length, complaints: total, updates: updates.length };
}

/** Two tickets the README publishes for the public tracking demo (both use DEMO_TRACKING_CODE). */
export async function demoTickets(db: Db): Promise<string[]> {
  const { results } = await db
    .prepare("SELECT ticket FROM complaints WHERE status IN ('diproses', 'selesai') ORDER BY created_at DESC LIMIT 2")
    .all<{ ticket: string }>();
  return results.map((r) => r.ticket);
}
