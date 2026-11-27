import { Hono } from 'hono';
import { categorySchema, regionSchema } from '../../shared/schemas';
import { requireRole } from '../auth/session';
import type { AppEnv } from '../context';
import { nowSql } from '../db/migrations';
import { HttpError, isForeignKeyViolation, parseId, readJson, uniqueViolation, validate } from '../http';
import { diff, logActivity } from '../services/activity';

/** Complaint categories (with SLA days) and regions. Read: staff. Write: admin. */
export const masterRoutes = new Hono<AppEnv>();

masterRoutes.get('/categories', requireRole('admin', 'supervisor', 'operator'), async (c) => {
  const { results } = await c
    .get('bindings')
    .db.prepare(
      `SELECT cat.id, cat.name, cat.description, cat.sla_days, cat.is_active,
              (SELECT COUNT(*) FROM complaints c WHERE c.category_id = cat.id) AS complaint_count
         FROM categories cat ORDER BY cat.name`,
    )
    .all();
  return c.json({ data: results });
});

const CAT_UNIQUE = { name: ['name', 'Nama kategori sudah ada.'] as [string, string] };

masterRoutes.post('/categories', requireRole('admin'), async (c) => {
  const input = validate(categorySchema, await readJson(c));
  const now = nowSql();
  try {
    const r = await c
      .get('bindings')
      .db.prepare('INSERT INTO categories (name, description, sla_days, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(input.name, input.description, input.sla_days, input.is_active ? 1 : 0, now, now)
      .run();
    await logActivity(c, { action: 'created', description: `Menambah kategori ${input.name}`, subjectType: 'category', subjectId: Number(r.meta.last_row_id) });
  } catch (error) {
    throw uniqueViolation(error, CAT_UNIQUE) ?? error;
  }
  return c.json({ message: 'Kategori ditambahkan.' }, 201);
});

masterRoutes.put('/categories/:id', requireRole('admin'), async (c) => {
  const { db } = c.get('bindings');
  const id = parseId(c.req.param('id'));
  const before = await db.prepare('SELECT * FROM categories WHERE id = ?').bind(id).first<Record<string, unknown>>();
  if (!before) throw new HttpError(404, 'Kategori tidak ditemukan.');
  const input = validate(categorySchema, await readJson(c));
  try {
    await db
      .prepare('UPDATE categories SET name = ?, description = ?, sla_days = ?, is_active = ?, updated_at = ? WHERE id = ?')
      .bind(input.name, input.description, input.sla_days, input.is_active ? 1 : 0, nowSql(), id)
      .run();
  } catch (error) {
    throw uniqueViolation(error, CAT_UNIQUE) ?? error;
  }
  await logActivity(c, { action: 'updated', description: `Mengubah kategori ${input.name}`, subjectType: 'category', subjectId: id, properties: { changes: diff(before, { ...input, is_active: input.is_active ? 1 : 0 }) } });
  return c.json({ message: 'Kategori diperbarui.' });
});

masterRoutes.delete('/categories/:id', requireRole('admin'), async (c) => {
  const { db } = c.get('bindings');
  const id = parseId(c.req.param('id'));
  const row = await db.prepare('SELECT name FROM categories WHERE id = ?').bind(id).first<{ name: string }>();
  if (!row) throw new HttpError(404, 'Kategori tidak ditemukan.');
  try {
    await db.prepare('DELETE FROM categories WHERE id = ?').bind(id).run();
  } catch (error) {
    if (isForeignKeyViolation(error)) throw new HttpError(409, 'Kategori masih dipakai laporan. Nonaktifkan saja agar tidak muncul di formulir.');
    throw error;
  }
  await logActivity(c, { action: 'deleted', description: `Menghapus kategori ${row.name}`, subjectType: 'category', subjectId: id });
  return c.json({ message: 'Kategori dihapus.' });
});

masterRoutes.get('/regions', requireRole('admin', 'supervisor', 'operator'), async (c) => {
  const { results } = await c
    .get('bindings')
    .db.prepare('SELECT r.id, r.code, r.name, (SELECT COUNT(*) FROM complaints c WHERE c.region_id = r.id) AS complaint_count FROM regions r ORDER BY r.name')
    .all();
  return c.json({ data: results });
});

const REGION_UNIQUE = {
  code: ['code', 'Kode wilayah sudah dipakai.'] as [string, string],
  name: ['name', 'Nama wilayah sudah ada.'] as [string, string],
};

masterRoutes.post('/regions', requireRole('admin'), async (c) => {
  const input = validate(regionSchema, await readJson(c));
  const now = nowSql();
  try {
    const r = await c.get('bindings').db.prepare('INSERT INTO regions (code, name, created_at, updated_at) VALUES (?, ?, ?, ?)').bind(input.code, input.name, now, now).run();
    await logActivity(c, { action: 'created', description: `Menambah wilayah ${input.name}`, subjectType: 'region', subjectId: Number(r.meta.last_row_id) });
  } catch (error) {
    throw uniqueViolation(error, REGION_UNIQUE) ?? error;
  }
  return c.json({ message: 'Wilayah ditambahkan.' }, 201);
});

masterRoutes.put('/regions/:id', requireRole('admin'), async (c) => {
  const { db } = c.get('bindings');
  const id = parseId(c.req.param('id'));
  if (!(await db.prepare('SELECT id FROM regions WHERE id = ?').bind(id).first())) throw new HttpError(404, 'Wilayah tidak ditemukan.');
  const input = validate(regionSchema, await readJson(c));
  try {
    await db.prepare('UPDATE regions SET code = ?, name = ?, updated_at = ? WHERE id = ?').bind(input.code, input.name, nowSql(), id).run();
  } catch (error) {
    throw uniqueViolation(error, REGION_UNIQUE) ?? error;
  }
  await logActivity(c, { action: 'updated', description: `Mengubah wilayah ${input.name}`, subjectType: 'region', subjectId: id });
  return c.json({ message: 'Wilayah diperbarui.' });
});

masterRoutes.delete('/regions/:id', requireRole('admin'), async (c) => {
  const { db } = c.get('bindings');
  const id = parseId(c.req.param('id'));
  const row = await db.prepare('SELECT name FROM regions WHERE id = ?').bind(id).first<{ name: string }>();
  if (!row) throw new HttpError(404, 'Wilayah tidak ditemukan.');
  try {
    await db.prepare('DELETE FROM regions WHERE id = ?').bind(id).run();
  } catch (error) {
    if (isForeignKeyViolation(error)) throw new HttpError(409, 'Wilayah masih dipakai laporan.');
    throw error;
  }
  await logActivity(c, { action: 'deleted', description: `Menghapus wilayah ${row.name}`, subjectType: 'region', subjectId: id });
  return c.json({ message: 'Wilayah dihapus.' });
});
