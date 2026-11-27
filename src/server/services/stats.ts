import { STATUSES } from '../../shared/constants';
import { nowSql } from '../db/migrations';
import type { Db } from '../db/types';

/**
 * Aggregates computed from live data. Only portable SQL is used (COUNT/GROUP BY/SUBSTR), so the same
 * queries run on MySQL (Spacefast) and SQLite (local/tests). Durations are computed in JS.
 */
const daysBetween = (a: string, b: string) =>
  (new Date(`${b.replace(' ', 'T').slice(0, 19)}Z`).getTime() - new Date(`${a.replace(' ', 'T').slice(0, 19)}Z`).getTime()) / 86400000;

export function lastTwelveMonths(now = new Date()): string[] {
  const months: string[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    months.push(d.toISOString().slice(0, 7));
  }
  return months;
}

export async function publicStats(db: Db, now = new Date()) {
  const months = lastTwelveMonths(now);
  const since = `${months[0]}-01 00:00:00`;
  const [byStatus, byCategory, byRegion, monthly, resolved] = await Promise.all([
    db.prepare('SELECT status AS label, COUNT(*) AS total FROM complaints GROUP BY status').all<{ label: string; total: number }>(),
    db
      .prepare(
        `SELECT cat.name AS label, COUNT(c.id) AS total,
                SUM(CASE WHEN c.status = 'selesai' THEN 1 ELSE 0 END) AS resolved
           FROM categories cat LEFT JOIN complaints c ON c.category_id = cat.id
          GROUP BY cat.id, cat.name ORDER BY total DESC, cat.name`,
      )
      .all<{ label: string; total: number; resolved: number }>(),
    db
      .prepare(
        `SELECT r.name AS label, COUNT(c.id) AS total,
                SUM(CASE WHEN c.status IN ('baru', 'diverifikasi', 'diproses') THEN 1 ELSE 0 END) AS open
           FROM regions r LEFT JOIN complaints c ON c.region_id = r.id
          GROUP BY r.id, r.name ORDER BY total DESC, r.name`,
      )
      .all<{ label: string; total: number; open: number }>(),
    db
      .prepare(
        `SELECT SUBSTR(created_at, 1, 7) AS ym, COUNT(*) AS created,
                SUM(CASE WHEN status = 'selesai' THEN 1 ELSE 0 END) AS resolved
           FROM complaints WHERE created_at >= ? GROUP BY SUBSTR(created_at, 1, 7)`,
      )
      .bind(since)
      .all<{ ym: string; created: number; resolved: number }>(),
    db
      .prepare("SELECT created_at, resolved_at, due_date FROM complaints WHERE status = 'selesai' AND resolved_at IS NOT NULL AND created_at >= ?")
      .bind(since)
      .all<{ created_at: string; resolved_at: string; due_date: string }>(),
  ]);

  const statusMap = Object.fromEntries(byStatus.results.map((r) => [r.label, Number(r.total)]));
  const total = Object.values(statusMap).reduce((a, b) => a + b, 0);
  const monthMap = new Map(monthly.results.map((r) => [String(r.ym), r]));
  const durations = resolved.results.map((r) => daysBetween(String(r.created_at), String(r.resolved_at)));
  const onTime = resolved.results.filter((r) => String(r.resolved_at).slice(0, 10) <= String(r.due_date).slice(0, 10)).length;

  return {
    generated_at: nowSql(now),
    totals: {
      total,
      open: (statusMap.baru ?? 0) + (statusMap.diverifikasi ?? 0) + (statusMap.diproses ?? 0),
      resolved: statusMap.selesai ?? 0,
      rejected: statusMap.ditolak ?? 0,
      avg_resolution_days: durations.length ? Math.round((durations.reduce((a, b) => a + b, 0) / durations.length) * 10) / 10 : null,
      sla_compliance_pct: resolved.results.length ? Math.round((onTime / resolved.results.length) * 1000) / 10 : null,
    },
    by_status: STATUSES.map((s) => ({ label: s, total: statusMap[s] ?? 0 })),
    by_category: byCategory.results.map((r) => ({ label: r.label, total: Number(r.total), resolved: Number(r.resolved ?? 0) })),
    by_region: byRegion.results.map((r) => ({ label: r.label, total: Number(r.total), open: Number(r.open ?? 0) })),
    monthly: months.map((m) => ({ month: m, created: Number(monthMap.get(m)?.created ?? 0), resolved: Number(monthMap.get(m)?.resolved ?? 0) })),
  };
}
