import { db } from 'void/db';
import { auditLogs } from '../../db/schema';

export type AuditActor = {
  id?: number | null;
  username: string;
  role?: string;
};

export type AuditEntry = {
  actor: AuditActor;
  action: string;
  entityType?: string;
  entityId?: string | number | null;
  summary: string;
  detail?: unknown;
};

/** Tulis audit log tanpa pernah menggagalkan aksi utama. */
export async function writeAudit(entry: AuditEntry) {
  try {
    const detail = entry.detail === undefined ? '' : JSON.stringify(entry.detail);
    await db.insert(auditLogs).values({
      userId: entry.actor.id ?? null,
      username: entry.actor.username.slice(0, 100),
      role: entry.actor.role ?? '',
      action: entry.action,
      entityType: entry.entityType ?? '',
      entityId: entry.entityId == null ? '' : String(entry.entityId).slice(0, 120),
      summary: entry.summary.slice(0, 500),
      detail: detail.slice(0, 8000),
    });
  } catch (error) {
    console.error('Gagal menulis audit log:', error);
  }
}
