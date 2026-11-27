import { Hono, type Context } from 'hono';
import { FINAL_STATUSES, PAGE_SIZE, STAFF_ROLES, type Status } from '../../shared/constants';
import { assignSchema, commentSchema, complaintFilterSchema, messageSchema, verifySchema, type ComplaintFilter } from '../../shared/schemas';
import { requireRole } from '../auth/session';
import type { AppEnv, SessionUser } from '../context';
import { nowSql } from '../db/migrations';
import { atomic } from '../db/transaction';
import { HttpError, likeTerm, parseId, readJson, validate } from '../http';
import { logActivity } from '../services/activity';
import { fromBase64 } from '../services/attachments';
import { allowedActions, canPerform, type Action } from '../services/complaints';

export const complaintRoutes = new Hono<AppEnv>();
export const myRoutes = new Hono<AppEnv>();
export const attachmentRoutes = new Hono<AppEnv>();

const LIST_COLUMNS = `c.id, c.ticket, c.title, c.status, c.priority, c.due_date, c.created_at, c.updated_at, c.is_anonymous,
  cat.name AS category_name, r.name AS region_name, a.name AS assignee_name`;
const FROM = `FROM complaints c
  JOIN categories cat ON cat.id = c.category_id
  JOIN regions r ON r.id = c.region_id
  LEFT JOIN users a ON a.id = c.assigned_to`;

const SORTS: Record<ComplaintFilter['sort'], string> = {
  newest: 'c.created_at DESC, c.id DESC',
  oldest: 'c.created_at ASC, c.id ASC',
  due: 'c.due_date ASC, c.id ASC',
};

/** Operators only ever see reports assigned to them; supervisors and admins see everything. */
function scope(user: SessionUser) {
  return user.role === 'operator' ? { sql: 'c.assigned_to = ?', params: [user.id] } : { sql: '1 = 1', params: [] as unknown[] };
}

function buildFilter(f: ComplaintFilter, user: SessionUser) {
  const s = scope(user);
  const where = [s.sql];
  const params: unknown[] = [...s.params];
  if (f.q) {
    where.push("(c.ticket LIKE ? ESCAPE '!' OR c.title LIKE ? ESCAPE '!')");
    params.push(likeTerm(f.q), likeTerm(f.q));
  }
  if (f.status) (where.push('c.status = ?'), params.push(f.status));
  if (f.category_id) (where.push('c.category_id = ?'), params.push(f.category_id));
  if (f.region_id) (where.push('c.region_id = ?'), params.push(f.region_id));
  if (f.priority) (where.push('c.priority = ?'), params.push(f.priority));
  if (f.assigned === 'me') (where.push('c.assigned_to = ?'), params.push(user.id));
  if (f.assigned === 'unassigned') where.push('c.assigned_to IS NULL');
  if (f.overdue) {
    where.push("c.status IN ('baru', 'diverifikasi', 'diproses') AND c.due_date < ?");
    params.push(new Date().toISOString().slice(0, 10));
  }
  return { sql: `WHERE ${where.join(' AND ')}`, params };
}

async function loadComplaint(c: Context<AppEnv>, id: number) {
  const { db } = c.get('bindings');
  const row = await db
    .prepare(
      `SELECT c.*, cat.name AS category_name, cat.sla_days, r.name AS region_name, a.name AS assignee_name
         ${FROM} WHERE c.id = ?`,
    )
    .bind(id)
    .first<Record<string, unknown> & { id: number; status: Status; assigned_to: number | null; reporter_user_id: number | null; is_anonymous: number; ticket: string }>();
  if (!row) throw new HttpError(404, 'Laporan tidak ditemukan.');
  return row;
}

function assertStaffAccess(user: SessionUser, complaint: { assigned_to: number | null }) {
  if (user.role === 'operator' && Number(complaint.assigned_to) !== user.id) {
    throw new HttpError(403, 'Laporan ini tidak ditugaskan kepada Anda.');
  }
}

/** Removes the reporter's identity when the report was filed anonymously; never exposes the tracking hash. */
function staffView(row: Record<string, unknown>) {
  const { tracking_code_hash: _h, ...rest } = row;
  if (Number(row.is_anonymous)) return { ...rest, reporter_name: 'Anonim', reporter_email: null, reporter_user_id: null };
  return rest;
}

// ---------------- Staff ----------------
complaintRoutes.use('*', requireRole(...STAFF_ROLES));

complaintRoutes.get('/', async (c) => {
  const { db } = c.get('bindings');
  const user = c.get('user');
  const f = validate(complaintFilterSchema, c.req.query());
  const where = buildFilter(f, user);
  const total = Number((await db.prepare(`SELECT COUNT(*) AS n ${FROM} ${where.sql}`).bind(...where.params).first<number>('n')) ?? 0);
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(f.page, lastPage);
  const { results } = await db
    .prepare(`SELECT ${LIST_COLUMNS} ${FROM} ${where.sql} ORDER BY ${SORTS[f.sort]} LIMIT ? OFFSET ?`)
    .bind(...where.params, PAGE_SIZE, (page - 1) * PAGE_SIZE)
    .all();
  return c.json({ data: results, meta: { total, page, per_page: PAGE_SIZE, last_page: lastPage }, today: new Date().toISOString().slice(0, 10) });
});

complaintRoutes.get('/export', async (c) => {
  const { db } = c.get('bindings');
  const user = c.get('user');
  const f = validate(complaintFilterSchema, c.req.query());
  const where = buildFilter(f, user);
  const { results } = await db
    .prepare(
      `SELECT c.ticket, c.title, cat.name AS category_name, r.name AS region_name, c.location_detail, c.status, c.priority,
              a.name AS assignee_name, c.created_at, c.due_date, c.resolved_at ${FROM} ${where.sql} ORDER BY ${SORTS[f.sort]} LIMIT 5000`,
    )
    .bind(...where.params)
    .all();
  await logActivity(c, { action: 'exported', description: `Ekspor ${results.length} laporan (Excel)`, subjectType: 'complaint', properties: { filter: f } });
  return c.json({ data: results, generated_at: new Date().toISOString() });
});

/** Officers available for assignment (supervisor/admin). */
complaintRoutes.get('/officers', requireRole('supervisor', 'admin'), async (c) => {
  const { db } = c.get('bindings');
  const { results } = await db
    .prepare(
      `SELECT u.id, u.name,
              (SELECT COUNT(*) FROM complaints c WHERE c.assigned_to = u.id AND c.status IN ('diverifikasi', 'diproses')) AS open_count
         FROM users u WHERE u.role = 'operator' AND u.is_active = 1 ORDER BY u.name`,
    )
    .all();
  return c.json({ data: results });
});

complaintRoutes.get('/:id', async (c) => {
  const { db } = c.get('bindings');
  const user = c.get('user');
  const complaint = await loadComplaint(c, parseId(c.req.param('id')));
  assertStaffAccess(user, complaint);
  const [updates, attachments] = await Promise.all([
    db
      .prepare(
        `SELECT u.id, u.kind, u.visibility, u.from_status, u.to_status, u.message, u.created_at, usr.name AS user_name, usr.role AS user_role
           FROM complaint_updates u LEFT JOIN users usr ON usr.id = u.user_id
          WHERE u.complaint_id = ? ORDER BY u.created_at, u.id`,
      )
      .bind(complaint.id)
      .all<Record<string, unknown>>(),
    db.prepare('SELECT id, original_name, mime_type, size_bytes, created_at FROM attachments WHERE complaint_id = ? ORDER BY id').bind(complaint.id).all(),
  ]);
  // Hide the reporter's own entries' author name on anonymous reports.
  const timeline = updates.results.map((u) => (Number(complaint.is_anonymous) && u.user_role === 'citizen' ? { ...u, user_name: 'Anonim' } : u));
  const isAssignee = Number(complaint.assigned_to) === user.id;
  return c.json({
    data: { ...staffView(complaint), timeline, attachments: attachments.results },
    actions: allowedActions(complaint.status, user.role, isAssignee),
    today: new Date().toISOString().slice(0, 10),
  });
});

/** Shared guard + update writer for every workflow action. */
async function act(c: Context<AppEnv>, action: Action) {
  const user = c.get('user');
  const complaint = await loadComplaint(c, parseId(c.req.param('id')));
  assertStaffAccess(user, complaint);
  if (!canPerform(action, complaint.status, user.role, Number(complaint.assigned_to) === user.id)) {
    throw new HttpError(409, 'Aksi ini tidak tersedia untuk status laporan saat ini atau peran Anda.');
  }
  return { user, complaint };
}

const update = (c: Context<AppEnv>, complaintId: number, kind: string, visibility: 'public' | 'internal', from: string | null, to: string | null, message: string | null, at: string) =>
  c
    .get('bindings')
    .db.prepare('INSERT INTO complaint_updates (complaint_id, user_id, kind, visibility, from_status, to_status, message, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(complaintId, c.get('user').id, kind, visibility, from, to, message, at);

async function assertOfficer(c: Context<AppEnv>, id: number) {
  const officer = await c.get('bindings').db.prepare("SELECT id, name FROM users WHERE id = ? AND role = 'operator' AND is_active = 1").bind(id).first<{ id: number; name: string }>();
  if (!officer) throw new HttpError(422, 'Petugas tidak ditemukan atau nonaktif.', { assigned_to: ['Pilih petugas yang aktif.'] });
  return officer;
}

complaintRoutes.post('/:id/verify', async (c) => {
  const { db } = c.get('bindings');
  const { complaint } = await act(c, 'verify');
  const input = validate(verifySchema, await readJson(c));
  const officer = await assertOfficer(c, input.assigned_to);
  const now = nowSql();
  await atomic(db, [
    db.prepare("UPDATE complaints SET status = 'diverifikasi', assigned_to = ?, priority = ?, verified_at = ?, updated_at = ? WHERE id = ? AND status = 'baru'").bind(officer.id, input.priority, now, now, complaint.id),
    update(c, complaint.id, 'status', 'public', 'baru', 'diverifikasi', input.message ?? 'Laporan diverifikasi dan diteruskan ke petugas.', now),
    update(c, complaint.id, 'assignment', 'internal', null, null, `Ditugaskan ke ${officer.name} (prioritas ${input.priority}).`, now),
  ]);
  await logActivity(c, { action: 'verified', description: `Verifikasi ${complaint.ticket}, ditugaskan ke ${officer.name}`, subjectType: 'complaint', subjectId: complaint.id });
  return c.json({ message: 'Laporan diverifikasi dan ditugaskan.' });
});

complaintRoutes.post('/:id/assign', async (c) => {
  const { db } = c.get('bindings');
  const { complaint } = await act(c, 'assign');
  const input = validate(assignSchema, await readJson(c));
  const officer = await assertOfficer(c, input.assigned_to);
  const now = nowSql();
  await atomic(db, [
    db.prepare('UPDATE complaints SET assigned_to = ?, priority = ?, updated_at = ? WHERE id = ?').bind(officer.id, input.priority, now, complaint.id),
    update(c, complaint.id, 'assignment', 'internal', null, null, `Penugasan diubah ke ${officer.name} (prioritas ${input.priority}).`, now),
  ]);
  await logActivity(c, { action: 'assigned', description: `Penugasan ${complaint.ticket} ke ${officer.name}`, subjectType: 'complaint', subjectId: complaint.id });
  return c.json({ message: 'Penugasan diperbarui.' });
});

complaintRoutes.post('/:id/reject', async (c) => {
  const { db } = c.get('bindings');
  const { complaint } = await act(c, 'reject');
  const input = validate(messageSchema, await readJson(c));
  const now = nowSql();
  await atomic(db, [
    db.prepare("UPDATE complaints SET status = 'ditolak', resolved_at = ?, updated_at = ? WHERE id = ?").bind(now, now, complaint.id),
    update(c, complaint.id, 'status', 'public', complaint.status, 'ditolak', input.message, now),
  ]);
  await logActivity(c, { action: 'rejected', description: `Menolak ${complaint.ticket}`, subjectType: 'complaint', subjectId: complaint.id });
  return c.json({ message: 'Laporan ditolak dan alasan dikirim ke pelapor.' });
});

complaintRoutes.post('/:id/start', async (c) => {
  const { db } = c.get('bindings');
  const { complaint } = await act(c, 'start');
  const now = nowSql();
  await atomic(db, [
    db.prepare("UPDATE complaints SET status = 'diproses', updated_at = ? WHERE id = ?").bind(now, complaint.id),
    update(c, complaint.id, 'status', 'public', 'diverifikasi', 'diproses', 'Laporan sedang ditangani petugas.', now),
  ]);
  await logActivity(c, { action: 'started', description: `Mulai menangani ${complaint.ticket}`, subjectType: 'complaint', subjectId: complaint.id });
  return c.json({ message: 'Status diubah menjadi Diproses.' });
});

complaintRoutes.post('/:id/resolve', async (c) => {
  const { db } = c.get('bindings');
  const { complaint } = await act(c, 'resolve');
  const input = validate(messageSchema, await readJson(c));
  const now = nowSql();
  await atomic(db, [
    db.prepare("UPDATE complaints SET status = 'selesai', resolved_at = ?, updated_at = ? WHERE id = ?").bind(now, now, complaint.id),
    update(c, complaint.id, 'status', 'public', 'diproses', 'selesai', input.message, now),
  ]);
  await logActivity(c, { action: 'resolved', description: `Menyelesaikan ${complaint.ticket}`, subjectType: 'complaint', subjectId: complaint.id });
  return c.json({ message: 'Laporan diselesaikan.' });
});

complaintRoutes.post('/:id/responses', async (c) => {
  const { db } = c.get('bindings');
  const { complaint } = await act(c, 'respond');
  const input = validate(messageSchema, await readJson(c));
  const now = nowSql();
  await atomic(db, [
    update(c, complaint.id, 'response', 'public', null, null, input.message, now),
    db.prepare('UPDATE complaints SET updated_at = ? WHERE id = ?').bind(now, complaint.id),
  ]);
  await logActivity(c, { action: 'responded', description: `Tanggapan publik pada ${complaint.ticket}`, subjectType: 'complaint', subjectId: complaint.id });
  return c.json({ message: 'Tanggapan dikirim ke pelapor.' }, 201);
});

complaintRoutes.post('/:id/notes', async (c) => {
  const { complaint } = await act(c, 'note');
  const input = validate(messageSchema, await readJson(c));
  await update(c, complaint.id, 'note', 'internal', null, null, input.message, nowSql()).run();
  await logActivity(c, { action: 'noted', description: `Catatan internal pada ${complaint.ticket}`, subjectType: 'complaint', subjectId: complaint.id });
  return c.json({ message: 'Catatan internal disimpan.' }, 201);
});

// ---------------- Citizen: own reports ----------------
myRoutes.use('*', requireRole('citizen'));

myRoutes.get('/complaints', async (c) => {
  const { db } = c.get('bindings');
  const page = Math.max(1, Number(c.req.query('page')) || 1);
  const userId = c.get('user').id;
  const total = Number((await db.prepare('SELECT COUNT(*) AS n FROM complaints WHERE reporter_user_id = ?').bind(userId).first<number>('n')) ?? 0);
  const { results } = await db
    .prepare(`SELECT ${LIST_COLUMNS} ${FROM} WHERE c.reporter_user_id = ? ORDER BY c.created_at DESC, c.id DESC LIMIT ? OFFSET ?`)
    .bind(userId, PAGE_SIZE, (page - 1) * PAGE_SIZE)
    .all();
  return c.json({ data: results, meta: { total, page, per_page: PAGE_SIZE, last_page: Math.max(1, Math.ceil(total / PAGE_SIZE)) } });
});

async function ownComplaint(c: Context<AppEnv>) {
  const complaint = await loadComplaint(c, parseId(c.req.param('id')));
  if (Number(complaint.reporter_user_id) !== c.get('user').id) throw new HttpError(404, 'Laporan tidak ditemukan.');
  return complaint;
}

myRoutes.get('/complaints/:id', async (c) => {
  const { db } = c.get('bindings');
  const complaint = await ownComplaint(c);
  const [updates, attachments] = await Promise.all([
    db
      .prepare(
        `SELECT u.kind, u.to_status, u.message, u.created_at, usr.role AS user_role
           FROM complaint_updates u LEFT JOIN users usr ON usr.id = u.user_id
          WHERE u.complaint_id = ? AND u.visibility = 'public' ORDER BY u.created_at, u.id`,
      )
      .bind(complaint.id)
      .all(),
    db.prepare('SELECT id, original_name, mime_type, size_bytes, created_at FROM attachments WHERE complaint_id = ? ORDER BY id').bind(complaint.id).all(),
  ]);
  const { tracking_code_hash: _h, assigned_to: _a, assignee_name: _n, ...view } = complaint;
  return c.json({ data: { ...view, timeline: updates.results, attachments: attachments.results }, can_comment: !FINAL_STATUSES.includes(complaint.status) });
});

/** Citizens can add follow-up information while the report is open. */
myRoutes.post('/complaints/:id/comments', async (c) => {
  const { db } = c.get('bindings');
  const complaint = await ownComplaint(c);
  if (FINAL_STATUSES.includes(complaint.status)) throw new HttpError(409, 'Laporan sudah ditutup.');
  const input = validate(commentSchema, await readJson(c));
  const now = nowSql();
  await atomic(db, [
    update(c, complaint.id, 'comment', 'public', null, null, input.message, now),
    db.prepare('UPDATE complaints SET updated_at = ? WHERE id = ?').bind(now, complaint.id),
  ]);
  return c.json({ message: 'Tambahan informasi terkirim.' }, 201);
});

// ---------------- Attachments ----------------
attachmentRoutes.get('/:id/download', async (c) => {
  const { db } = c.get('bindings');
  const user = c.get('user');
  const file = await db
    .prepare(
      `SELECT a.id, a.original_name, a.mime_type, f.content_base64, c.assigned_to, c.reporter_user_id, c.ticket, c.id AS complaint_id
         FROM attachments a JOIN attachment_files f ON f.attachment_id = a.id JOIN complaints c ON c.id = a.complaint_id
        WHERE a.id = ?`,
    )
    .bind(parseId(c.req.param('id')))
    .first<{ id: number; original_name: string; mime_type: string; content_base64: string; assigned_to: number | null; reporter_user_id: number | null; ticket: string; complaint_id: number }>();
  if (!file) throw new HttpError(404, 'Lampiran tidak ditemukan.');
  const allowed =
    user.role === 'admin' || user.role === 'supervisor' ||
    (user.role === 'operator' && Number(file.assigned_to) === user.id) ||
    (user.role === 'citizen' && Number(file.reporter_user_id) === user.id);
  if (!allowed) throw new HttpError(403, 'Anda tidak berhak mengunduh lampiran ini.');
  await logActivity(c, { action: 'downloaded', description: `Mengunduh lampiran ${file.ticket}`, subjectType: 'complaint', subjectId: Number(file.complaint_id) });
  const bytes = fromBase64(file.content_base64);
  return new Response(bytes, {
    headers: {
      'Content-Type': file.mime_type,
      'Content-Length': String(bytes.length),
      'Content-Disposition': `attachment; filename="${file.original_name.replace(/"/g, '')}"; filename*=UTF-8''${encodeURIComponent(file.original_name)}`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  });
});
