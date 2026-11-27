import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { closeTestDatabase, complaintForm, createTestApp, PDF } from './helpers';

afterAll(closeTestDatabase);

let t: Awaited<ReturnType<typeof createTestApp>>;
let admin: string, supervisor: string, operator: string, operator2: string, citizen: string;

beforeEach(async () => {
  t = await createTestApp();
  [admin, supervisor, operator, operator2, citizen] = await Promise.all([t.login('admin'), t.login('supervisor'), t.login('operator'), t.login('operator2'), t.login('citizen')]);
});

async function newComplaint(cookie?: string, files: File[] = []) {
  const res = await t.request('/public/complaints', { method: 'POST', body: complaintForm(cookie ? { reporter_name: '' } : {}, files), cookie });
  const { ticket } = await res.json();
  return Number((await t.db.prepare('SELECT id FROM complaints WHERE ticket = ?').bind(ticket).first<any>()).id);
}
const officerId = async (email: string) => Number((await t.db.prepare('SELECT id FROM users WHERE email = ?').bind(email).first<any>()).id);

describe('complaint workflow', () => {
  it('runs baru → diverifikasi → diproses → selesai with the right actors', async () => {
    const id = await newComplaint(citizen);
    const petugas = await officerId('petugas@laporwarga-demo.test');

    // Officers cannot verify; supervisor can (assign + priority in one transaction).
    expect((await t.request(`/complaints/${id}/verify`, { method: 'POST', cookie: operator, json: { assigned_to: petugas, priority: 'tinggi' } })).status).toBe(403);
    expect((await t.request(`/complaints/${id}/verify`, { method: 'POST', cookie: supervisor, json: { assigned_to: petugas, priority: 'tinggi' } })).status).toBe(200);

    // Another officer cannot see or act on it.
    expect((await t.request(`/complaints/${id}`, { cookie: operator2 })).status).toBe(403);
    // Resolve before start is not allowed.
    expect((await t.request(`/complaints/${id}/resolve`, { method: 'POST', cookie: operator, json: { message: 'Sudah diperbaiki semua.' } })).status).toBe(409);
    expect((await t.request(`/complaints/${id}/start`, { method: 'POST', cookie: operator })).status).toBe(200);
    expect((await t.request(`/complaints/${id}/notes`, { method: 'POST', cookie: operator, json: { message: 'Perlu material kabel baru.' } })).status).toBe(201);
    expect((await t.request(`/complaints/${id}/resolve`, { method: 'POST', cookie: operator, json: { message: 'Lampu sudah diganti dan menyala kembali.' } })).status).toBe(200);

    const row = await t.db.prepare('SELECT status, resolved_at, verified_at, priority FROM complaints WHERE id = ?').bind(id).first<any>();
    expect(row.status).toBe('selesai');
    expect(row.resolved_at).toBeTruthy();
    expect(row.verified_at).toBeTruthy();
    expect(row.priority).toBe('tinggi');
    // Final reports accept no further actions.
    expect((await t.request(`/complaints/${id}/responses`, { method: 'POST', cookie: supervisor, json: { message: 'Tambahan setelah selesai' } })).status).toBe(409);

    // Citizen sees public timeline only.
    const mine = await (await t.request(`/my/complaints/${id}`, { cookie: citizen })).json();
    const messages = mine.data.timeline.map((u: any) => u.message).join(' | ');
    expect(messages).toContain('Lampu sudah diganti');
    expect(messages).not.toContain('Perlu material kabel');
    expect(mine.data.assignee_name).toBeUndefined();
    expect(mine.can_comment).toBe(false);
  });

  it('lets a supervisor reject with a public reason, and validates the message', async () => {
    const id = await newComplaint();
    expect((await t.request(`/complaints/${id}/reject`, { method: 'POST', cookie: supervisor, json: { message: 'x' } })).status).toBe(422);
    expect((await t.request(`/complaints/${id}/reject`, { method: 'POST', cookie: supervisor, json: { message: 'Di luar kewenangan instansi daerah.' } })).status).toBe(200);
    expect((await t.request(`/complaints/${id}/verify`, { method: 'POST', cookie: supervisor, json: { assigned_to: await officerId('petugas@laporwarga-demo.test'), priority: 'rendah' } })).status).toBe(409);
  });

  it('refuses assigning to a non-officer and re-assigns open reports', async () => {
    const id = await newComplaint();
    const adminId = await officerId('admin@laporwarga-demo.test');
    expect((await t.request(`/complaints/${id}/verify`, { method: 'POST', cookie: supervisor, json: { assigned_to: adminId, priority: 'sedang' } })).status).toBe(422);
    await t.request(`/complaints/${id}/verify`, { method: 'POST', cookie: supervisor, json: { assigned_to: await officerId('petugas@laporwarga-demo.test'), priority: 'sedang' } });
    const p2 = await officerId('petugas2@laporwarga-demo.test');
    expect((await t.request(`/complaints/${id}/assign`, { method: 'POST', cookie: admin, json: { assigned_to: p2, priority: 'tinggi' } })).status).toBe(200);
    expect((await t.request(`/complaints/${id}`, { cookie: operator2 })).status).toBe(200);
    expect((await t.request(`/complaints/${id}`, { cookie: operator })).status).toBe(403);
  });

  it('hides the identity of anonymous reporters from staff', async () => {
    const res = await t.request('/public/complaints', { method: 'POST', body: complaintForm({ is_anonymous: 'on', reporter_name: 'Nama Rahasia' }) });
    const { ticket } = await res.json();
    const id = Number((await t.db.prepare('SELECT id FROM complaints WHERE ticket = ?').bind(ticket).first<any>()).id);
    const text = await (await t.request(`/complaints/${id}`, { cookie: admin })).text();
    expect(text).not.toContain('Nama Rahasia');
    expect(JSON.parse(text).data.reporter_name).toBe('Anonim');
  });

  it('lets citizens add follow-up comments only on their own open reports', async () => {
    const id = await newComplaint(citizen);
    expect((await t.request(`/my/complaints/${id}/comments`, { method: 'POST', cookie: citizen, json: { message: 'Lampu masih mati malam ini.' } })).status).toBe(201);
    const other = await newComplaint();
    expect((await t.request(`/my/complaints/${other}`, { cookie: citizen })).status).toBe(404);
    expect((await t.request(`/my/complaints/${other}/comments`, { method: 'POST', cookie: citizen, json: { message: 'bukan punya saya' } })).status).toBe(404);
  });
});

describe('lists, filters, scope and export', () => {
  it('scopes operators to their own assignments and supports filters', async () => {
    const all = await (await t.request('/complaints', { cookie: supervisor })).json();
    expect(all.meta.total).toBeGreaterThan(0);
    const mine = await (await t.request('/complaints', { cookie: operator })).json();
    const petugas = await officerId('petugas@laporwarga-demo.test');
    const assigned = await t.db.prepare('SELECT COUNT(*) AS n FROM complaints WHERE assigned_to = ?').bind(petugas).first<number>('n');
    expect(mine.meta.total).toBe(Number(assigned));
    const baru = await (await t.request('/complaints?status=baru', { cookie: supervisor })).json();
    expect(baru.data.every((r: any) => r.status === 'baru')).toBe(true);
    const unassigned = await (await t.request('/complaints?assigned=unassigned', { cookie: supervisor })).json();
    expect(unassigned.data.every((r: any) => r.assignee_name === null)).toBe(true);
    expect((await t.request('/complaints?status=hacked&sort=DROP', { cookie: supervisor })).status).toBe(200);
  });

  it('exports filtered rows for staff and logs it; citizens get 403', async () => {
    const res = await (await t.request('/complaints/export?status=selesai', { cookie: supervisor })).json();
    expect(res.data.every((r: any) => r.status === 'selesai')).toBe(true);
    expect((await t.request('/complaints', { cookie: citizen })).status).toBe(403);
    expect((await t.request('/complaints/export', { cookie: citizen })).status).toBe(403);
  });
});

describe('attachments', () => {
  it('lets the reporter, the assigned officer and supervisors download; others get 403', async () => {
    const id = await newComplaint(citizen, [new File([PDF], 'bukti.pdf', { type: 'application/pdf' })]);
    const attachment = await t.db.prepare('SELECT id FROM attachments WHERE complaint_id = ?').bind(id).first<any>();
    expect((await t.request(`/attachments/${attachment.id}/download`, { cookie: citizen })).status).toBe(200);
    expect((await t.request(`/attachments/${attachment.id}/download`, { cookie: supervisor })).status).toBe(200);
    expect((await t.request(`/attachments/${attachment.id}/download`, { cookie: operator })).status).toBe(403);
    const dl = await t.request(`/attachments/${attachment.id}/download`, { cookie: citizen });
    expect(dl.headers.get('content-disposition')).toContain('attachment');
    expect(new Uint8Array(await dl.arrayBuffer())).toEqual(PDF);
    expect((await t.request(`/attachments/${attachment.id}/download`)).status).toBe(401);
  });
});

describe('dashboard, master data, users, audit', () => {
  it('returns role-specific dashboards', async () => {
    const sup = await (await t.request('/dashboard', { cookie: supervisor })).json();
    expect(sup.stats.totals.total).toBe(40);
    expect(sup.workload.length).toBe(3);
    const op = await (await t.request('/dashboard', { cookie: operator })).json();
    expect(op.stats).toBeNull();
    expect(typeof op.my_open).toBe('number');
    const cit = await (await t.request('/dashboard', { cookie: citizen })).json();
    expect(cit.role).toBe('citizen');
  });

  it('restricts master data writes and accounts to admins', async () => {
    expect((await t.request('/categories', { method: 'POST', cookie: supervisor, json: { name: 'Baru', sla_days: 3, is_active: true } })).status).toBe(403);
    expect((await t.request('/categories', { method: 'POST', cookie: admin, json: { name: 'Air Bersih', sla_days: 3, is_active: true } })).status).toBe(201);
    expect((await t.request('/categories', { method: 'POST', cookie: admin, json: { name: 'Air Bersih', sla_days: 3, is_active: true } })).status).toBe(409);
    expect((await t.request('/categories/1', { method: 'DELETE', cookie: admin })).status).toBe(409); // in use
    expect((await t.request('/regions', { method: 'POST', cookie: admin, json: { code: 'nw-1', name: 'Kecamatan Baru' } })).status).toBe(201);
    expect((await t.request('/users', { cookie: supervisor })).status).toBe(403);
    expect((await t.request('/users', { method: 'POST', cookie: admin, json: { name: 'Petugas Empat', email: 'p4@laporwarga-demo.test', role: 'operator', is_active: true, password: 'Rahasia123' } })).status).toBe(201);
    expect((await t.request('/activity-logs', { cookie: supervisor })).status).toBe(403);
  });

  it('records workflow actions in the audit log without tracking codes', async () => {
    const id = await newComplaint();
    await t.request(`/complaints/${id}/verify`, { method: 'POST', cookie: supervisor, json: { assigned_to: await officerId('petugas@laporwarga-demo.test'), priority: 'sedang' } });
    const log = await (await t.request('/activity-logs?action=verified', { cookie: admin })).json();
    expect(log.data.length).toBe(1);
    const all = await t.db.prepare('SELECT properties, description FROM activity_logs').all<any>();
    const codes = await t.db.prepare('SELECT tracking_code_hash FROM complaints WHERE id = ?').bind(id).first<any>();
    expect(JSON.stringify(all.results)).not.toContain(codes.tracking_code_hash);
  });
});

describe('demo mode protections', () => {
  it('keeps the shared demo accounts usable for every visitor', async () => {
    t = await createTestApp({ demoMode: true });
    const [demoAdmin, demoCitizen] = await Promise.all([t.login('admin'), t.login('citizen')]);
    const pw = await t.request('/auth/password', { method: 'POST', cookie: demoCitizen, json: { current_password: 'Demo12345', password: 'BaruSekali123', password_confirmation: 'BaruSekali123' } });
    expect(pw.status).toBe(403);
    const sup = (await (await t.request('/users?role=supervisor', { cookie: demoAdmin })).json()).data[0];
    expect((await t.request(`/users/${sup.id}`, { method: 'PUT', cookie: demoAdmin, json: { name: sup.name, email: sup.email, role: 'supervisor', is_active: false } })).status).toBe(403);
    expect((await t.request(`/users/${sup.id}`, { method: 'DELETE', cookie: demoAdmin })).status).toBe(403);
  });
});
