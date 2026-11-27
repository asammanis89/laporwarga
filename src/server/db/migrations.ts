import type { Db, Dialect } from './types';

/**
 * Versioned schema migrations.
 *
 * Spacefast only migrates schemas for its "Zero" runtime, so a Functions worker owns its tables.
 * Each migration is written once and rendered for MySQL (production on Spacefast) or SQLite
 * (local development + tests) through the small column-type helper below.
 */
interface ColumnTypes {
  pk: string;
  fk: string;
  str: (length: number) => string;
  text: string;
  longText: string;
  date: string;
  dateTime: string;
  int: string;
  bool: string;
  tableSuffix: string;
}

function columnTypes(dialect: Dialect): ColumnTypes {
  if (dialect === 'mysql') {
    return {
      pk: 'INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY',
      fk: 'INT UNSIGNED',
      str: (length) => `VARCHAR(${length})`,
      text: 'TEXT',
      longText: 'LONGTEXT',
      date: 'DATE',
      dateTime: 'DATETIME',
      int: 'INT',
      bool: 'TINYINT(1)',
      tableSuffix: ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci',
    };
  }
  return {
    pk: 'INTEGER PRIMARY KEY AUTOINCREMENT',
    fk: 'INTEGER',
    str: () => 'TEXT',
    text: 'TEXT',
    longText: 'TEXT',
    date: 'TEXT',
    dateTime: 'TEXT',
    int: 'INTEGER',
    bool: 'INTEGER',
    tableSuffix: '',
  };
}

export interface Migration {
  version: string;
  statements: (t: ColumnTypes) => string[];
}

export const migrations: Migration[] = [
  {
    version: '2026_11_27_000001_create_master_tables',
    statements: (t) => [
      `CREATE TABLE categories (
        id ${t.pk},
        name ${t.str(100)} NOT NULL,
        description ${t.str(500)},
        sla_days ${t.int} NOT NULL,
        is_active ${t.bool} NOT NULL DEFAULT 1,
        created_at ${t.dateTime} NOT NULL,
        updated_at ${t.dateTime} NOT NULL,
        CONSTRAINT uq_categories_name UNIQUE (name)
      )${t.tableSuffix}`,
      `CREATE TABLE regions (
        id ${t.pk},
        code ${t.str(10)} NOT NULL,
        name ${t.str(100)} NOT NULL,
        created_at ${t.dateTime} NOT NULL,
        updated_at ${t.dateTime} NOT NULL,
        CONSTRAINT uq_regions_code UNIQUE (code),
        CONSTRAINT uq_regions_name UNIQUE (name)
      )${t.tableSuffix}`,
    ],
  },
  {
    version: '2026_11_27_000002_create_users_sessions_rate_limits',
    statements: (t) => [
      `CREATE TABLE users (
        id ${t.pk},
        name ${t.str(100)} NOT NULL,
        email ${t.str(150)} NOT NULL,
        password_hash ${t.str(255)} NOT NULL,
        role ${t.str(20)} NOT NULL,
        is_active ${t.bool} NOT NULL DEFAULT 1,
        last_login_at ${t.dateTime},
        created_at ${t.dateTime} NOT NULL,
        updated_at ${t.dateTime} NOT NULL,
        CONSTRAINT uq_users_email UNIQUE (email)
      )${t.tableSuffix}`,
      `CREATE INDEX idx_users_role ON users (role)`,
      `CREATE TABLE sessions (
        id ${t.str(64)} NOT NULL PRIMARY KEY,
        user_id ${t.fk} NOT NULL,
        expires_at ${t.dateTime} NOT NULL,
        ip_address ${t.str(45)},
        user_agent ${t.str(255)},
        created_at ${t.dateTime} NOT NULL,
        CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )${t.tableSuffix}`,
      `CREATE INDEX idx_sessions_user ON sessions (user_id)`,
      `CREATE TABLE rate_limits (
        id ${t.pk},
        throttle_key ${t.str(191)} NOT NULL,
        attempted_at ${t.dateTime} NOT NULL
      )${t.tableSuffix}`,
      `CREATE INDEX idx_rate_limits_key ON rate_limits (throttle_key, attempted_at)`,
    ],
  },
  {
    version: '2026_11_27_000003_create_complaints',
    statements: (t) => [
      `CREATE TABLE complaints (
        id ${t.pk},
        ticket ${t.str(20)} NOT NULL,
        tracking_code_hash ${t.str(64)} NOT NULL,
        title ${t.str(150)} NOT NULL,
        description ${t.text} NOT NULL,
        category_id ${t.fk} NOT NULL,
        region_id ${t.fk} NOT NULL,
        location_detail ${t.str(255)} NOT NULL,
        incident_date ${t.date} NOT NULL,
        reporter_user_id ${t.fk},
        reporter_name ${t.str(100)},
        reporter_email ${t.str(150)},
        is_anonymous ${t.bool} NOT NULL DEFAULT 0,
        status ${t.str(20)} NOT NULL,
        priority ${t.str(10)},
        assigned_to ${t.fk},
        due_date ${t.date} NOT NULL,
        verified_at ${t.dateTime},
        resolved_at ${t.dateTime},
        created_at ${t.dateTime} NOT NULL,
        updated_at ${t.dateTime} NOT NULL,
        CONSTRAINT uq_complaints_ticket UNIQUE (ticket),
        CONSTRAINT fk_complaints_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT,
        CONSTRAINT fk_complaints_region FOREIGN KEY (region_id) REFERENCES regions(id) ON DELETE RESTRICT,
        CONSTRAINT fk_complaints_reporter FOREIGN KEY (reporter_user_id) REFERENCES users(id) ON DELETE SET NULL,
        CONSTRAINT fk_complaints_assignee FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL
      )${t.tableSuffix}`,
      `CREATE INDEX idx_complaints_status ON complaints (status, created_at)`,
      `CREATE INDEX idx_complaints_category ON complaints (category_id)`,
      `CREATE INDEX idx_complaints_region ON complaints (region_id)`,
      `CREATE INDEX idx_complaints_assignee ON complaints (assigned_to, status)`,
      `CREATE INDEX idx_complaints_reporter ON complaints (reporter_user_id)`,
      `CREATE INDEX idx_complaints_due ON complaints (due_date)`,
      `CREATE TABLE complaint_updates (
        id ${t.pk},
        complaint_id ${t.fk} NOT NULL,
        user_id ${t.fk},
        kind ${t.str(20)} NOT NULL,
        visibility ${t.str(10)} NOT NULL,
        from_status ${t.str(20)},
        to_status ${t.str(20)},
        message ${t.text},
        created_at ${t.dateTime} NOT NULL,
        CONSTRAINT fk_updates_complaint FOREIGN KEY (complaint_id) REFERENCES complaints(id) ON DELETE CASCADE,
        CONSTRAINT fk_updates_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
      )${t.tableSuffix}`,
      `CREATE INDEX idx_updates_complaint ON complaint_updates (complaint_id, created_at)`,
      `CREATE TABLE attachments (
        id ${t.pk},
        complaint_id ${t.fk} NOT NULL,
        original_name ${t.str(255)} NOT NULL,
        mime_type ${t.str(100)} NOT NULL,
        size_bytes ${t.int} NOT NULL,
        sha256 ${t.str(64)} NOT NULL,
        uploaded_by ${t.fk},
        created_at ${t.dateTime} NOT NULL,
        CONSTRAINT fk_attachments_complaint FOREIGN KEY (complaint_id) REFERENCES complaints(id) ON DELETE CASCADE,
        CONSTRAINT fk_attachments_user FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL
      )${t.tableSuffix}`,
      `CREATE INDEX idx_attachments_complaint ON attachments (complaint_id)`,
      `CREATE TABLE attachment_files (
        attachment_id ${t.fk} NOT NULL PRIMARY KEY,
        content_base64 ${t.longText} NOT NULL,
        CONSTRAINT fk_attachment_files FOREIGN KEY (attachment_id) REFERENCES attachments(id) ON DELETE CASCADE
      )${t.tableSuffix}`,
    ],
  },
  {
    version: '2026_11_27_000004_create_activity_logs',
    statements: (t) => [
      `CREATE TABLE activity_logs (
        id ${t.pk},
        user_id ${t.fk},
        user_name ${t.str(150)},
        action ${t.str(30)} NOT NULL,
        subject_type ${t.str(50)},
        subject_id ${t.fk},
        description ${t.str(255)} NOT NULL,
        properties ${t.text},
        ip_address ${t.str(45)},
        user_agent ${t.str(255)},
        created_at ${t.dateTime} NOT NULL,
        CONSTRAINT fk_activity_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
      )${t.tableSuffix}`,
      `CREATE INDEX idx_activity_created ON activity_logs (created_at)`,
      `CREATE INDEX idx_activity_subject ON activity_logs (subject_type, subject_id)`,
      `CREATE INDEX idx_activity_user ON activity_logs (user_id)`,
    ],
  },
];

const MIGRATIONS_TABLE = 'schema_migrations';

/** Applies every migration that has not run yet. Returns the versions applied in this call. */
export async function migrate(db: Db, dialect: Dialect): Promise<string[]> {
  const t = columnTypes(dialect);
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS ${MIGRATIONS_TABLE} (version ${t.str(191)} NOT NULL PRIMARY KEY, applied_at ${t.dateTime} NOT NULL)${t.tableSuffix}`,
    )
    .run();
  const { results } = await db.prepare(`SELECT version FROM ${MIGRATIONS_TABLE}`).all<{ version: string }>();
  const applied = new Set(results.map((row) => row.version));
  const done: string[] = [];
  for (const migration of migrations) {
    if (applied.has(migration.version)) continue;
    for (const sql of migration.statements(t)) {
      await db.prepare(sql).run();
    }
    await db
      .prepare(`INSERT INTO ${MIGRATIONS_TABLE} (version, applied_at) VALUES (?, ?)`)
      .bind(migration.version, nowSql())
      .run();
    done.push(migration.version);
  }
  return done;
}

/** Current UTC time as `YYYY-MM-DD HH:MM:SS`, accepted by both MySQL DATETIME and SQLite TEXT. */
export function nowSql(date = new Date()): string {
  return date.toISOString().slice(0, 19).replace('T', ' ');
}
