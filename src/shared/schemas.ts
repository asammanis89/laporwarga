import { z } from 'zod';
import { PRIORITIES, ROLES, STATUSES, TICKET_PATTERN, TRACKING_CODE_PATTERN } from './constants';

/** Validation rules shared by the API (authoritative) and the browser (early feedback). */

const trimmed = (min: number, max: number) =>
  z.string().trim().min(min, min > 1 ? `Minimal ${min} karakter.` : 'Wajib diisi.').max(max, `Maksimal ${max} karakter.`);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Maksimal ${max} karakter.`)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));
const bool = z.union([z.boolean(), z.literal('true'), z.literal('false'), z.literal('on'), z.literal('1'), z.literal('0'), z.literal('')]).optional()
  .transform((v) => v === true || v === 'true' || v === 'on' || v === '1');

export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal YYYY-MM-DD.')
  .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v), 'Tanggal tidak valid.');

const id = z.coerce.number().int().positive('Wajib dipilih.');
const email = z.string().trim().toLowerCase().email('Format email tidak valid.').max(150);

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Wajib diisi.').max(200),
});

const passwordRule = z
  .string()
  .min(8, 'Minimal 8 karakter.')
  .max(100)
  .regex(/[A-Za-z]/, 'Harus mengandung huruf.')
  .regex(/[0-9]/, 'Harus mengandung angka.');

export const registerSchema = z
  .object({
    name: trimmed(3, 100),
    email,
    password: passwordRule,
    password_confirmation: z.string(),
    website: z.string().max(0, 'Permintaan ditolak.').optional().default(''), // honeypot
  })
  .refine((v) => v.password === v.password_confirmation, { path: ['password_confirmation'], message: 'Konfirmasi tidak sama.' });

/** Public complaint form (multipart fields). */
export const complaintSubmitSchema = z
  .object({
    title: trimmed(10, 150),
    description: trimmed(30, 4000),
    category_id: id,
    region_id: id,
    location_detail: trimmed(5, 255),
    incident_date: isoDate,
    is_anonymous: bool,
    reporter_name: optionalText(100),
    reporter_email: z
      .union([email, z.literal(''), z.null()])
      .optional()
      .transform((v) => (v ? v : null)),
    website: z.string().max(0, 'Permintaan ditolak.').optional().default(''), // honeypot: real users never fill it
  })
  .refine((v) => v.incident_date <= new Date().toISOString().slice(0, 10), { path: ['incident_date'], message: 'Tanggal kejadian tidak boleh di masa depan.' })
  .refine((v) => v.incident_date >= '2000-01-01', { path: ['incident_date'], message: 'Tanggal kejadian tidak wajar.' });

export const trackSchema = z.object({
  ticket: z.string().trim().toUpperCase().regex(TICKET_PATTERN, 'Format tiket: LW-YYMMDD-XXXXX.'),
  code: z.string().trim().toUpperCase().regex(TRACKING_CODE_PATTERN, 'Kode pelacakan 8 karakter.'),
});

export const messageSchema = z.object({ message: trimmed(5, 2000) });
export const commentSchema = z.object({ message: trimmed(3, 2000) });

export const verifySchema = z.object({
  assigned_to: id,
  priority: z.enum(PRIORITIES, { message: 'Pilih prioritas.' }),
  message: optionalText(2000),
});

export const assignSchema = z.object({
  assigned_to: id,
  priority: z.enum(PRIORITIES, { message: 'Pilih prioritas.' }),
});

export const complaintFilterSchema = z.object({
  q: z.string().trim().max(100).optional().default(''),
  status: z.enum(STATUSES).optional().catch(undefined),
  category_id: z.coerce.number().int().positive().optional().catch(undefined),
  region_id: z.coerce.number().int().positive().optional().catch(undefined),
  priority: z.enum(PRIORITIES).optional().catch(undefined),
  assigned: z.enum(['me', 'unassigned']).optional().catch(undefined),
  overdue: z.enum(['1']).optional().catch(undefined),
  page: z.coerce.number().int().min(1).optional().default(1).catch(1),
  sort: z.enum(['newest', 'oldest', 'due']).optional().default('newest').catch('newest'),
});
export type ComplaintFilter = z.infer<typeof complaintFilterSchema>;

export const categorySchema = z.object({
  name: trimmed(3, 100),
  description: optionalText(500),
  sla_days: z.coerce.number().int().min(1, 'Minimal 1 hari.').max(90, 'Maksimal 90 hari.'),
  is_active: bool,
});

export const regionSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{2,10}$/, 'Huruf besar/angka/tanda hubung, 2–10 karakter.'),
  name: trimmed(3, 100),
});

export const userCreateSchema = z.object({
  name: trimmed(3, 100),
  email,
  role: z.enum(ROLES, { message: 'Pilih peran.' }),
  is_active: bool,
  password: passwordRule,
});

export const userUpdateSchema = userCreateSchema.extend({
  password: z
    .union([passwordRule, z.literal('')])
    .optional()
    .transform((v) => (v ? v : null)),
});

export const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, 'Wajib diisi.'),
    password: passwordRule,
    password_confirmation: z.string(),
  })
  .refine((v) => v.password === v.password_confirmation, { path: ['password_confirmation'], message: 'Konfirmasi tidak sama.' });
