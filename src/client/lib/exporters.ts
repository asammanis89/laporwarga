/** Excel export generated in the browser (loaded on demand) from API rows. */
import writeXlsxFile from 'write-excel-file/browser';
import { PRIORITY_LABELS, STATUS_LABELS, type Priority, type Status } from '../../shared/constants';

const DISCLAIMER = 'DEMO PORTOFOLIO — data sintetis, bukan data resmi instansi mana pun.';

export async function exportComplaintsExcel(rows: Record<string, any>[], generatedAt: string) {
  const header = ['No', 'Tiket', 'Judul', 'Kategori', 'Kecamatan', 'Lokasi', 'Status', 'Prioritas', 'Petugas', 'Dibuat', 'Batas waktu', 'Selesai'];
  const data = [
    [{ value: `Daftar Laporan — LaporWarga (${DISCLAIMER})`, fontWeight: 'bold' as const, span: header.length }],
    [{ value: `Dibuat: ${new Date(generatedAt).toLocaleString('id-ID')}`, span: header.length }],
    header.map((value) => ({ value, fontWeight: 'bold' as const, backgroundColor: '#E0F4F1' })),
    ...rows.map((r, i) =>
      [
        i + 1, r.ticket, r.title, r.category_name, r.region_name, r.location_detail,
        STATUS_LABELS[r.status as Status] ?? r.status, r.priority ? PRIORITY_LABELS[r.priority as Priority] : '',
        r.assignee_name ?? '', String(r.created_at).slice(0, 16), String(r.due_date).slice(0, 10), r.resolved_at ? String(r.resolved_at).slice(0, 16) : '',
      ].map((value) => ({ value })),
    ),
  ];
  const stamp = generatedAt.slice(0, 16).replace(/[-:T]/g, '');
  await writeXlsxFile(data as any, {
    sheet: 'Laporan',
    stickyRowsCount: 3,
    columns: [6, 20, 40, 22, 24, 32, 14, 10, 22, 18, 14, 18].map((width) => ({ width })),
  }).toFile(`laporan-${stamp}.xlsx`);
}
