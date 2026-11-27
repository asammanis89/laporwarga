import type { Context } from 'hono';
import { ATTACHMENT_MAX_BYTES, ATTACHMENT_MAX_FILES } from '../../shared/constants';
import { sha256Hex } from '../auth/password';
import type { AppEnv } from '../context';
import { nowSql } from '../db/migrations';
import { HttpError } from '../http';

/**
 * Evidence files. Spacefast Functions have no storage binding, so bytes are kept base64-encoded in
 * `attachment_files` (≤ 2 MB each, ≤ 3 per report). File type is decided by the first bytes, never by name or header.
 */
const SIGNATURES = [
  { mime: 'application/pdf', ext: 'pdf', bytes: [0x25, 0x50, 0x44, 0x46, 0x2d] },
  { mime: 'image/png', ext: 'png', bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { mime: 'image/jpeg', ext: 'jpg', bytes: [0xff, 0xd8, 0xff] },
];

export function detectFileType(bytes: Uint8Array) {
  return SIGNATURES.find((sig) => sig.bytes.every((b, i) => bytes[i] === b)) ?? null;
}

export function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

export function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function safeFilename(name: string, ext: string): string {
  const base = name.replace(/\.[^.]*$/, '').replace(/[^\p{L}\p{N}._ -]/gu, '_').trim().slice(0, 100) || 'lampiran';
  return `${base}.${ext}`;
}

/** Validates every file before anything is written, so a bad file never leaves a half-saved report. */
export async function prepareFiles(files: File[]) {
  if (files.length > ATTACHMENT_MAX_FILES) {
    throw new HttpError(422, `Maksimal ${ATTACHMENT_MAX_FILES} lampiran.`, { files: [`Maksimal ${ATTACHMENT_MAX_FILES} lampiran.`] });
  }
  const prepared = [];
  for (const file of files) {
    if (file.size > ATTACHMENT_MAX_BYTES) throw new HttpError(413, `"${file.name}" melebihi 2 MB.`, { files: [`"${file.name}" melebihi 2 MB.`] });
    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = detectFileType(bytes);
    if (!type) throw new HttpError(415, `"${file.name}" bukan PDF/JPG/PNG.`, { files: [`"${file.name}" bukan PDF/JPG/PNG.`] });
    prepared.push({ bytes, type, name: safeFilename(file.name, type.ext), sha256: await sha256Hex(bytes) });
  }
  return prepared;
}

export async function storeFiles(c: Context<AppEnv>, complaintId: number, files: Awaited<ReturnType<typeof prepareFiles>>, userId: number | null) {
  const { db } = c.get('bindings');
  for (const f of files) {
    const r = await db
      .prepare('INSERT INTO attachments (complaint_id, original_name, mime_type, size_bytes, sha256, uploaded_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(complaintId, f.name, f.type.mime, f.bytes.length, f.sha256, userId, nowSql())
      .run();
    const id = Number(r.meta.last_row_id);
    try {
      await db.prepare('INSERT INTO attachment_files (attachment_id, content_base64) VALUES (?, ?)').bind(id, toBase64(f.bytes)).run();
    } catch (error) {
      await db.prepare('DELETE FROM attachments WHERE id = ?').bind(id).run();
      throw error;
    }
  }
}

/** Collects `files` entries from a parsed multipart body (one or many). */
export function filesFrom(body: Record<string, string | File | (string | File)[]>): File[] {
  const raw = body['files'] ?? body['files[]'];
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  return list.filter((f): f is File => f instanceof File && f.size > 0);
}
