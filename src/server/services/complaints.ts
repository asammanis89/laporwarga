import { FINAL_STATUSES, TRACKING_ALPHABET, type Role, type Status } from '../../shared/constants';
import { sha256Hex } from '../auth/password';

/** Uniform random string from an unambiguous alphabet (rejection sampling avoids modulo bias). */
export function randomCode(length: number, alphabet = TRACKING_ALPHABET): string {
  const limit = 256 - (256 % alphabet.length);
  let out = '';
  while (out.length < length) {
    for (const b of crypto.getRandomValues(new Uint8Array(length * 2))) {
      if (b < limit && out.length < length) out += alphabet[b % alphabet.length];
    }
  }
  return out;
}

/** Ticket: LW-YYMMDD-XXXXX (date of submission, UTC). */
export function newTicket(now = new Date()): string {
  const d = now.toISOString().slice(2, 10).replace(/-/g, '');
  return `LW-${d}-${randomCode(5)}`;
}

/** The tracking code is shown once to the reporter; only its SHA-256 is stored. */
export async function newTrackingCode(): Promise<{ code: string; hash: string }> {
  const code = randomCode(8);
  return { code, hash: await sha256Hex(code) };
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export type Action = 'verify' | 'assign' | 'reject' | 'start' | 'resolve' | 'respond' | 'note';

/**
 * Workflow rules in one place (used by the API and mirrored by the UI to show buttons).
 *   verify : baru → diverifikasi      (supervisor/admin, assigns an officer + priority)
 *   assign : any open status            (supervisor/admin, re-assign / change priority)
 *   reject : baru|diverifikasi → ditolak (supervisor/admin, public reason required)
 *   start  : diverifikasi → diproses   (assigned officer or supervisor/admin)
 *   resolve: diproses → selesai        (assigned officer or supervisor/admin, public answer required)
 *   respond/note: any open status       (staff with access)
 */
export function canPerform(action: Action, status: Status, role: Role, isAssignee: boolean): boolean {
  const lead = role === 'supervisor' || role === 'admin';
  const open = !FINAL_STATUSES.includes(status);
  switch (action) {
    case 'verify':
      return lead && status === 'baru';
    case 'assign':
      return lead && open && status !== 'baru';
    case 'reject':
      return lead && (status === 'baru' || status === 'diverifikasi');
    case 'start':
      return (lead || isAssignee) && status === 'diverifikasi';
    case 'resolve':
      return (lead || isAssignee) && status === 'diproses';
    case 'respond':
    case 'note':
      return (lead || isAssignee) && open;
  }
}

export function allowedActions(status: Status, role: Role, isAssignee: boolean): Action[] {
  return (['verify', 'assign', 'reject', 'start', 'resolve', 'respond', 'note'] as Action[]).filter((a) => canPerform(a, status, role, isAssignee));
}
