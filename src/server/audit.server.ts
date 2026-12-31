import { and, count, desc, eq, like, or, type SQL } from 'void/db';
import { db } from 'void/db';
import { auditLogs } from '../../db/schema';
import type { ServerResult } from '../types/api';
import type { AuditLogResult } from '../types/domain';
import { authenticatedUser, failure, firstIssue, success } from './http';
import { auditQuerySchema } from './schemas';

export async function getAuditLogs(input?: unknown): Promise<ServerResult<AuditLogResult>> {
  'use server';
  const auth = await authenticatedUser();
  if (!auth.ok) return auth;
  if (auth.data.role !== 'SuperAdmin') return failure('Hanya SuperAdmin.', 403);
  const parsed = auditQuerySchema.safeParse(input ?? {});
  if (!parsed.success) return failure(firstIssue(parsed.error), 400);
  const { q, action, limit, offset } = parsed.data;

  const conditions: SQL[] = [];
  if (action) conditions.push(eq(auditLogs.action, action));
  if (q) {
    const pattern = `%${q}%`;
    const search = or(
      like(auditLogs.username, pattern),
      like(auditLogs.summary, pattern),
      like(auditLogs.entityId, pattern),
      like(auditLogs.detail, pattern),
      like(auditLogs.action, pattern),
    );
    if (search) conditions.push(search);
  }
  const where = conditions.length ? and(...conditions) : undefined;

  const rows = await db.select({
    id: auditLogs.id,
    userId: auditLogs.userId,
    username: auditLogs.username,
    role: auditLogs.role,
    action: auditLogs.action,
    entityType: auditLogs.entityType,
    entityId: auditLogs.entityId,
    summary: auditLogs.summary,
    detail: auditLogs.detail,
    createdAt: auditLogs.createdAt,
  }).from(auditLogs).where(where).orderBy(desc(auditLogs.id)).limit(limit).offset(offset);
  const [totalRow] = await db.select({ value: count() }).from(auditLogs).where(where);
  const actionRows = await db.selectDistinct({ action: auditLogs.action }).from(auditLogs).orderBy(auditLogs.action);

  return success({
    rows,
    total: Number(totalRow?.value ?? 0),
    limit,
    offset,
    actions: actionRows.map((row) => row.action),
  });
}
