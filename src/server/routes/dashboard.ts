import { Hono } from 'hono';
import type { AppEnv } from '../context';
import { publicStats } from '../services/stats';

/** Role-aware dashboard computed from live data. */
export const dashboardRoutes = new Hono<AppEnv>();

dashboardRoutes.get('/', async (c) => {
  const { db } = c.get('bindings');
  const user = c.get('user');
  const today = new Date().toISOString().slice(0, 10);

  if (user.role === 'citizen') {
    const { results } = await db.prepare('SELECT status AS label, COUNT(*) AS total FROM complaints WHERE reporter_user_id = ? GROUP BY status').bind(user.id).all<{ label: string; total: number }>();
    const recent = await db
      .prepare(
        `SELECT c.id, c.ticket, c.title, c.status, c.updated_at, cat.name AS category_name
           FROM complaints c JOIN categories cat ON cat.id = c.category_id
          WHERE c.reporter_user_id = ? ORDER BY c.updated_at DESC LIMIT 5`,
      )
      .bind(user.id)
      .all();
    return c.json({ role: 'citizen', by_status: results.map((r) => ({ label: r.label, total: Number(r.total) })), recent: recent.results });
  }

  // Operators see their own queue; supervisors/admins see the whole service.
  const mine = user.role === 'operator';
  const scopeSql = mine ? 'AND c.assigned_to = ?' : '';
  const scopeParams = mine ? [user.id] : [];
  const [queue, overdue, newCount, workload, stats] = await Promise.all([
    db
      .prepare(
        `SELECT c.id, c.ticket, c.title, c.status, c.priority, c.due_date, cat.name AS category_name, r.name AS region_name
           FROM complaints c JOIN categories cat ON cat.id = c.category_id JOIN regions r ON r.id = c.region_id
          WHERE c.status IN ('baru', 'diverifikasi', 'diproses') ${scopeSql}
          ORDER BY CASE c.priority WHEN 'tinggi' THEN 0 WHEN 'sedang' THEN 1 ELSE 2 END, c.due_date LIMIT 8`,
      )
      .bind(...scopeParams)
      .all(),
    db.prepare(`SELECT COUNT(*) AS n FROM complaints c WHERE c.status IN ('baru', 'diverifikasi', 'diproses') AND c.due_date < ? ${scopeSql}`).bind(today, ...scopeParams).first<number>('n'),
    db.prepare("SELECT COUNT(*) AS n FROM complaints WHERE status = 'baru'").first<number>('n'),
    mine
      ? Promise.resolve({ results: [] })
      : db
          .prepare(
            `SELECT u.name AS label,
                    SUM(CASE WHEN c.status IN ('diverifikasi', 'diproses') THEN 1 ELSE 0 END) AS open,
                    SUM(CASE WHEN c.status = 'selesai' THEN 1 ELSE 0 END) AS resolved
               FROM users u LEFT JOIN complaints c ON c.assigned_to = u.id
              WHERE u.role = 'operator' GROUP BY u.id, u.name ORDER BY u.name`,
          )
          .all(),
    mine ? Promise.resolve(null) : publicStats(db),
  ]);
  const myOpen = mine
    ? Number((await db.prepare("SELECT COUNT(*) AS n FROM complaints WHERE assigned_to = ? AND status IN ('diverifikasi', 'diproses')").bind(user.id).first<number>('n')) ?? 0)
    : null;
  return c.json({
    role: user.role,
    today,
    queue: queue.results,
    overdue: Number(overdue ?? 0),
    awaiting_verification: Number(newCount ?? 0),
    my_open: myOpen,
    workload: workload.results.map((w: any) => ({ label: w.label, open: Number(w.open ?? 0), resolved: Number(w.resolved ?? 0) })),
    stats,
  });
});
