import { Hono } from 'hono';
import { STATUS_LABELS, SUBMISSIONS_PER_HOUR, TRACK_ATTEMPTS_PER_MINUTE, type Status } from '../../shared/constants';
import { complaintSubmitSchema, trackSchema } from '../../shared/schemas';
import { sha256Hex } from '../auth/password';
import { optionalAuth, recordAttempt, tooManyAttempts } from '../auth/session';
import type { AppEnv } from '../context';
import { nowSql } from '../db/migrations';
import { HttpError, readJson, validate } from '../http';
import { clientIp, logActivity } from '../services/activity';
import { filesFrom, prepareFiles, storeFiles } from '../services/attachments';
import { demoTickets } from '../db/seed';
import { addDays, newTicket, newTrackingCode } from '../services/complaints';
import { publicStats } from '../services/stats';

/** Endpoints for anyone (guests and citizens): form options, submission, tracking, transparency statistics. */
export const publicRoutes = new Hono<AppEnv>();

publicRoutes.get('/options', async (c) => {
  const { db } = c.get('bindings');
  const [categories, regions] = await Promise.all([
    db.prepare('SELECT id, name, description, sla_days FROM categories WHERE is_active = 1 ORDER BY name').all(),
    db.prepare('SELECT id, code, name FROM regions ORDER BY name').all(),
  ]);
  return c.json({ categories: categories.results, regions: regions.results });
});

publicRoutes.post('/complaints', optionalAuth, async (c) => {
  const { db } = c.get('bindings');
  const user = c.get('user');
  if (user && user.role !== 'citizen') throw new HttpError(403, 'Akun petugas tidak dapat membuat laporan warga.');

  const limitKey = `submit|${clientIp(c) ?? 'unknown'}`;
  if (await tooManyAttempts(c, limitKey, SUBMISSIONS_PER_HOUR, 60 * 60 * 1000)) {
    throw new HttpError(429, 'Batas pengiriman laporan dari jaringan ini tercapai. Coba lagi dalam 1 jam.');
  }
  const length = Number(c.req.header('content-length') ?? 0);
  if (length > 7 * 1024 * 1024) throw new HttpError(413, 'Ukuran total lampiran terlalu besar.');

  let body: Record<string, string | File | (string | File)[]>;
  try {
    body = await c.req.parseBody({ all: true });
  } catch {
    throw new HttpError(400, 'Form laporan tidak valid.');
  }
  const fields = Object.fromEntries(Object.entries(body).filter(([, v]) => typeof v === 'string'));
  const input = validate(complaintSubmitSchema, fields);
  if (!user && !input.is_anonymous && !input.reporter_name) {
    throw new HttpError(422, 'Isi nama pelapor atau pilih kirim sebagai anonim.', { reporter_name: ['Wajib diisi jika tidak anonim.'] });
  }

  const [category, region] = await Promise.all([
    db.prepare('SELECT id, name, sla_days FROM categories WHERE id = ? AND is_active = 1').bind(input.category_id).first<{ id: number; name: string; sla_days: number }>(),
    db.prepare('SELECT id FROM regions WHERE id = ?').bind(input.region_id).first(),
  ]);
  const errors: Record<string, string[]> = {};
  if (!category) errors.category_id = ['Kategori tidak ditemukan.'];
  if (!region) errors.region_id = ['Wilayah tidak ditemukan.'];
  if (Object.keys(errors).length) throw new HttpError(422, 'Data yang dikirim belum valid.', errors);

  const files = await prepareFiles(filesFrom(body));
  await recordAttempt(c, limitKey);

  const now = new Date();
  const stamp = nowSql(now);
  const { code, hash } = await newTrackingCode();
  let ticket = '';
  let complaintId = 0;
  for (let attempt = 0; attempt < 5 && !complaintId; attempt++) {
    ticket = newTicket(now);
    try {
      const r = await db
        .prepare(
          `INSERT INTO complaints (ticket, tracking_code_hash, title, description, category_id, region_id, location_detail, incident_date,
             reporter_user_id, reporter_name, reporter_email, is_anonymous, status, priority, assigned_to, due_date, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'baru', NULL, NULL, ?, ?, ?)`,
        )
        .bind(
          ticket, hash, input.title, input.description, input.category_id, input.region_id, input.location_detail, input.incident_date,
          user?.id ?? null,
          input.is_anonymous ? null : (user?.name ?? input.reporter_name),
          input.is_anonymous ? null : user ? null : input.reporter_email,
          input.is_anonymous ? 1 : 0,
          addDays(stamp, Number(category!.sla_days)), stamp, stamp,
        )
        .run();
      complaintId = Number(r.meta.last_row_id);
    } catch (error) {
      if (!/UNIQUE|Duplicate/i.test(String((error as Error).message))) throw error; // ticket collision → retry
    }
  }
  if (!complaintId) throw new Error('Could not allocate a unique ticket');

  await storeFiles(c, complaintId, files, user?.id ?? null);
  await db
    .prepare("INSERT INTO complaint_updates (complaint_id, user_id, kind, visibility, from_status, to_status, message, created_at) VALUES (?, ?, 'status', 'public', NULL, 'baru', ?, ?)")
    .bind(complaintId, user?.id ?? null, 'Laporan diterima sistem.', stamp)
    .run();
  await logActivity(c, {
    action: 'submitted',
    description: `Laporan baru ${ticket} (${category!.name})${input.is_anonymous ? ' — anonim' : ''}`,
    subjectType: 'complaint',
    subjectId: complaintId,
    user: user ? { id: user.id, name: user.name } : null,
  });
  return c.json({ message: 'Laporan berhasil dikirim.', ticket, tracking_code: code, due_date: addDays(stamp, Number(category!.sla_days)) }, 201);
});

/** Ticket + tracking code → public view only (no reporter identity, no internal notes). */
publicRoutes.post('/track', async (c) => {
  const { db } = c.get('bindings');
  const key = `track|${clientIp(c) ?? 'unknown'}`;
  if (await tooManyAttempts(c, key, TRACK_ATTEMPTS_PER_MINUTE, 60 * 1000)) {
    throw new HttpError(429, 'Terlalu banyak percobaan pelacakan. Coba lagi dalam 1 menit.');
  }
  await recordAttempt(c, key);
  const input = validate(trackSchema, await readJson(c));
  const complaint = await db
    .prepare(
      `SELECT c.id, c.ticket, c.tracking_code_hash, c.title, c.status, c.priority, c.due_date, c.created_at, c.resolved_at,
              cat.name AS category_name, r.name AS region_name,
              (SELECT COUNT(*) FROM attachments a WHERE a.complaint_id = c.id) AS attachment_count
         FROM complaints c JOIN categories cat ON cat.id = c.category_id JOIN regions r ON r.id = c.region_id
        WHERE c.ticket = ?`,
    )
    .bind(input.ticket)
    .first<Record<string, unknown> & { id: number; tracking_code_hash: string }>();
  // Same answer for "unknown ticket" and "wrong code" so tickets cannot be enumerated.
  if (!complaint || complaint.tracking_code_hash !== (await sha256Hex(input.code))) {
    throw new HttpError(404, 'Tiket atau kode pelacakan tidak cocok.');
  }
  const { results } = await db
    .prepare("SELECT kind, to_status, message, created_at FROM complaint_updates WHERE complaint_id = ? AND visibility = 'public' ORDER BY created_at, id")
    .bind(complaint.id)
    .all();
  const { id: _id, tracking_code_hash: _h, ...view } = complaint;
  return c.json({ data: { ...view, status_label: STATUS_LABELS[complaint.status as Status], timeline: results } });
});

publicRoutes.get('/stats', async (c) => c.json(await publicStats(c.get('bindings').db)));

/** Demo mode only: two seeded tickets the landing page offers for the tracking demo. */
publicRoutes.get('/demo-tickets', async (c) => {
  const { db, demoMode } = c.get('bindings');
  if (!demoMode) throw new HttpError(404, 'Endpoint tidak ditemukan.');
  return c.json({ data: await demoTickets(db) });
});
