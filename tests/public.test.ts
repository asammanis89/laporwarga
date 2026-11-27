import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { DEMO_TRACKING_CODE } from '../src/server/db/seed';
import { closeTestDatabase, complaintForm, createTestApp, PDF } from './helpers';

afterAll(closeTestDatabase);

let t: Awaited<ReturnType<typeof createTestApp>>;
beforeEach(async () => {
  t = await createTestApp();
});

const submit = (form: FormData, cookie?: string, ip = '10.0.0.1') =>
  t.request('/public/complaints', { method: 'POST', body: form, cookie, headers: { 'x-forwarded-for': ip } });

describe('public complaint submission', () => {
  it('lets a guest submit and returns a ticket + one-time tracking code', async () => {
    const res = await submit(complaintForm());
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.ticket).toMatch(/^LW-\d{6}-[A-Z2-9]{5}$/);
    expect(body.tracking_code).toMatch(/^[A-HJKMNP-Z2-9]{8}$/);
    const row = await t.db.prepare('SELECT status, tracking_code_hash, due_date FROM complaints WHERE ticket = ?').bind(body.ticket).first<any>();
    expect(row.status).toBe('baru');
    expect(row.tracking_code_hash).not.toBe(body.tracking_code); // only the hash is stored
    expect(row.tracking_code_hash).toMatch(/^[a-f0-9]{64}$/);
    expect(String(row.due_date).slice(0, 10)).toBe(body.due_date);
  });

  it('validates fields, requires a name unless anonymous, and rejects unknown categories', async () => {
    const bad = await submit(complaintForm({ title: 'pendek', description: 'kurang', incident_date: '2099-01-01' }));
    expect(bad.status).toBe(422);
    const { errors } = await bad.json();
    expect(Object.keys(errors)).toEqual(expect.arrayContaining(['title', 'description', 'incident_date']));
    expect((await submit(complaintForm({ reporter_name: '' }))).status).toBe(422);
    expect((await submit(complaintForm({ reporter_name: '', is_anonymous: 'on' }))).status).toBe(201);
    expect((await submit(complaintForm({ category_id: '999' }))).status).toBe(422);
  });

  it('stores anonymous reports without identity', async () => {
    const res = await submit(complaintForm({ is_anonymous: 'on', reporter_name: 'Tidak Disimpan', reporter_email: 'x@contoh.test' }));
    const { ticket } = await res.json();
    const row = await t.db.prepare('SELECT reporter_name, reporter_email, is_anonymous FROM complaints WHERE ticket = ?').bind(ticket).first<any>();
    expect(row.reporter_name).toBeNull();
    expect(row.reporter_email).toBeNull();
    expect(Number(row.is_anonymous)).toBe(1);
  });

  it('rejects bots (honeypot) and rate-limits per IP', async () => {
    expect((await submit(complaintForm({ website: 'http://spam.example' }))).status).toBe(422);
    for (let i = 0; i < 5; i++) expect((await submit(complaintForm(), undefined, '10.9.9.9')).status).toBe(201);
    expect((await submit(complaintForm(), undefined, '10.9.9.9')).status).toBe(429);
    expect((await submit(complaintForm(), undefined, '10.9.9.10')).status).toBe(201);
  });

  it('accepts PDF evidence and rejects disguised or too many files', async () => {
    const ok = await submit(complaintForm({}, [new File([PDF], 'bukti.pdf', { type: 'application/pdf' })]));
    expect(ok.status).toBe(201);
    const html = new TextEncoder().encode('<html><script>x</script></html>') as Uint8Array<ArrayBuffer>;
    expect((await submit(complaintForm({}, [new File([html], 'foto.jpg', { type: 'image/jpeg' })]))).status).toBe(415);
    const four = Array.from({ length: 4 }, (_, i) => new File([PDF], `b${i}.pdf`, { type: 'application/pdf' }));
    expect((await submit(complaintForm({}, four))).status).toBe(422);
    // A rejected file must not leave a half-saved report behind.
    const count = await t.db.prepare("SELECT COUNT(*) AS n FROM complaints WHERE title = 'Lampu jalan mati di depan balai desa'").first<number>('n');
    expect(Number(count)).toBe(1);
  });

  it('links submissions of a signed-in citizen and refuses staff accounts', async () => {
    const citizen = await t.login('citizen');
    const res = await submit(complaintForm({ reporter_name: '' }), citizen);
    expect(res.status).toBe(201);
    const { ticket } = await res.json();
    const row = await t.db.prepare('SELECT reporter_name, reporter_user_id FROM complaints WHERE ticket = ?').bind(ticket).first<any>();
    expect(row.reporter_name).toBe('Warga Demo');
    expect(row.reporter_user_id).not.toBeNull();
    expect((await submit(complaintForm(), await t.login('operator'))).status).toBe(403);
  });
});

describe('public tracking', () => {
  it('shows status + public timeline for the right code, never internal notes or identity', async () => {
    const { ticket, tracking_code } = await (await submit(complaintForm())).json();
    const id = (await t.db.prepare('SELECT id FROM complaints WHERE ticket = ?').bind(ticket).first<any>()).id;
    await t.db.prepare("INSERT INTO complaint_updates (complaint_id, kind, visibility, message, created_at) VALUES (?, 'note', 'internal', 'RAHASIA INTERNAL', '2026-11-27 00:00:00')").bind(id).run();
    const res = await t.request('/public/track', { method: 'POST', json: { ticket, code: tracking_code.toLowerCase() } });
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).not.toContain('RAHASIA INTERNAL');
    expect(text).not.toContain('Pelapor Uji');
    expect(text).not.toContain('tracking_code_hash');
    expect(JSON.parse(text).data.status).toBe('baru');
  });

  it('answers wrong code and unknown ticket identically, and throttles guessing', async () => {
    const { ticket } = await (await submit(complaintForm())).json();
    const wrong = await t.request('/public/track', { method: 'POST', json: { ticket, code: 'ZZZZZZZZ' } });
    const unknown = await t.request('/public/track', { method: 'POST', json: { ticket: 'LW-261127-ABCDE', code: 'ZZZZZZZZ' } });
    expect(wrong.status).toBe(404);
    expect(unknown.status).toBe(404);
    expect((await wrong.json()).message).toBe((await unknown.json()).message);
    let last = 0;
    for (let i = 0; i < 10; i++) last = (await t.request('/public/track', { method: 'POST', json: { ticket, code: 'ZZZZZZZZ' } })).status;
    expect(last).toBe(429);
  });

  it('tracks seeded demo tickets with the published demo code', async () => {
    const row = await t.db.prepare('SELECT ticket FROM complaints LIMIT 1').first<any>();
    expect((await t.request('/public/track', { method: 'POST', json: { ticket: row.ticket, code: DEMO_TRACKING_CODE } })).status).toBe(200);
  });
});

describe('public statistics', () => {
  it('computes totals that match the database', async () => {
    const stats = await (await t.request('/public/stats')).json();
    expect(stats.totals.total).toBe(40);
    expect(stats.by_status.reduce((s: number, r: any) => s + r.total, 0)).toBe(40);
    expect(stats.by_category.reduce((s: number, r: any) => s + r.total, 0)).toBe(40);
    expect(stats.by_region.reduce((s: number, r: any) => s + r.total, 0)).toBe(40);
    expect(stats.monthly).toHaveLength(12);
    expect(stats.totals.sla_compliance_pct === null || (stats.totals.sla_compliance_pct >= 0 && stats.totals.sla_compliance_pct <= 100)).toBe(true);
  });
});

describe('citizen registration', () => {
  it('registers a citizen, signs them in, and refuses duplicates', async () => {
    const body = { name: 'Warga Baru', email: 'baru@contoh.test', password: 'Rahasia123', password_confirmation: 'Rahasia123' };
    const res = await t.request('/auth/register', { method: 'POST', json: body });
    expect(res.status).toBe(201);
    const cookie = res.headers.get('set-cookie')!.split(';')[0]!;
    expect((await (await t.request('/auth/me', { cookie })).json()).user.role).toBe('citizen');
    expect((await t.request('/auth/register', { method: 'POST', json: body })).status).toBe(409);
    expect((await t.request('/auth/register', { method: 'POST', json: { ...body, email: 'lain@contoh.test', role: 'admin' } })).status).toBe(201);
    const role = await t.db.prepare("SELECT role FROM users WHERE email = 'lain@contoh.test'").first<string>('role');
    expect(role).toBe('citizen'); // a client cannot pick its own role
  });
});
