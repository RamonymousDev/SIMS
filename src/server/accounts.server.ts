import { db, sql } from 'void/db';
import { z } from 'zod';
import { users } from '../../db/schema';
import type { ServerResult } from '../types/api';
import type { Account, Role } from '../types/domain';
import { writeAudit } from './audit';
import { ROLES, hashPassword } from './auth';
import { authenticatedUser, failure, firstIssue, success } from './http';
import { userSchema } from './schemas';

export async function getAccounts(): Promise<ServerResult<Account[]>> {
  'use server';
  const auth = await authenticatedUser();
  if (!auth.ok) return auth;
  if (auth.data.role !== 'SuperAdmin') return failure('Hanya SuperAdmin.', 403);
  const accounts = await db.select({
    username: users.username,
    role: users.role,
    categories: users.categories,
    active: users.active,
  }).from(users);
  return success(accounts.map((account) => ({ ...account, role: z.enum(ROLES).parse(account.role) })));
}

export async function saveAccount(input: unknown): Promise<ServerResult<{ ok: true }>> {
  'use server';
  const auth = await authenticatedUser();
  if (!auth.ok) return auth;
  const actor = auth.data;
  if (actor.role !== 'SuperAdmin') return failure('Hanya SuperAdmin.', 403);
  const parsed = userSchema.safeParse(input);
  if (!parsed.success) return failure(firstIssue(parsed.error), 400);
  const value = parsed.data;
  if (value.password && value.password.length < 8) return failure('Password minimal 8 karakter.', 400);
  if (value.username === actor.username && (value.role !== 'SuperAdmin' || !value.active))
    return failure('Akunmu sendiri tidak bisa diturunkan atau dinonaktifkan.', 400);
  const [old] = await db.all<{ hash: string }>(sql`SELECT hash FROM users WHERE username = ${value.username}`);
  let hash: string;
  if (value.password) hash = await hashPassword(value.password);
  else if (old) hash = old.hash;
  else return failure('Password wajib diisi untuk akun baru (min. 8 karakter).', 400);
  const categories = value.role === 'Staff' || value.role === 'Leader' ? value.categories : [];
  const data = {
    role: value.role as Role,
    categories: categories.join(','),
    active: value.active ? 1 : 0,
    hash,
  };
  await db.insert(users).values({ username: value.username, ...data })
    .onConflictDoUpdate({ target: users.username, set: data });
  if (value.password || !value.active)
    await db.run(sql`DELETE FROM sessions WHERE user_id = (SELECT id FROM users WHERE username = ${value.username})`);
  await writeAudit({
    actor,
    action: 'account_save',
    entityType: 'user',
    entityId: value.username,
    summary: `${old ? 'Perbarui' : 'Tambah'} akun ${value.username} (${value.role})`,
    detail: {
      username: value.username,
      role: value.role,
      categories,
      active: value.active,
      passwordChanged: Boolean(value.password),
    },
  });
  return success({ ok: true });
}
