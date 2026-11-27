/** Domain vocabulary shared by the API (validation, workflow) and the browser (labels, filters). */

export const ROLES = ['admin', 'supervisor', 'operator', 'citizen'] as const;
export type Role = (typeof ROLES)[number];
export const STAFF_ROLES: Role[] = ['admin', 'supervisor', 'operator'];
export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Administrator',
  supervisor: 'Supervisor',
  operator: 'Petugas (Operator)',
  citizen: 'Warga',
};

/**
 * Complaint workflow:
 *   baru ──verify(+assign)──▶ diverifikasi ──start──▶ diproses ──resolve──▶ selesai
 *     └──────────reject──────────┴──────────reject─────────────▶ ditolak
 */
export const STATUSES = ['baru', 'diverifikasi', 'diproses', 'selesai', 'ditolak'] as const;
export type Status = (typeof STATUSES)[number];
export const STATUS_LABELS: Record<Status, string> = {
  baru: 'Baru',
  diverifikasi: 'Diverifikasi',
  diproses: 'Diproses',
  selesai: 'Selesai',
  ditolak: 'Ditolak',
};
export const FINAL_STATUSES: Status[] = ['selesai', 'ditolak'];

export const PRIORITIES = ['rendah', 'sedang', 'tinggi'] as const;
export type Priority = (typeof PRIORITIES)[number];
export const PRIORITY_LABELS: Record<Priority, string> = { rendah: 'Rendah', sedang: 'Sedang', tinggi: 'Tinggi' };

export const UPDATE_KINDS = ['status', 'response', 'note', 'assignment', 'comment'] as const;
export type UpdateKind = (typeof UPDATE_KINDS)[number];

/** Evidence uploads (server enforces; browser mirrors). */
export const ATTACHMENT_MAX_BYTES = 2 * 1024 * 1024;
export const ATTACHMENT_MAX_FILES = 3;

/** Ticket format: LW-YYMMDD-XXXXX. Tracking code: 8 characters without look-alikes (0/O, 1/I/L). */
export const TICKET_PATTERN = /^LW-\d{6}-[A-Z2-9]{5}$/;
export const TRACKING_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const TRACKING_CODE_PATTERN = /^[A-HJKMNP-Z2-9]{8}$/;

/** Abuse limits for public endpoints. */
export const SUBMISSIONS_PER_HOUR = 5;
export const REGISTRATIONS_PER_HOUR = 5;
export const TRACK_ATTEMPTS_PER_MINUTE = 10;

export const PAGE_SIZE = 15;
