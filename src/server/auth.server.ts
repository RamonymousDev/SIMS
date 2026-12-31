import { httpHeader } from '@solidjs/web';
import { db, eq, lte, sql } from 'void/db';
import { env } from 'void/env';
import { sessions, users } from '../../db/schema';
import type { ServerResult } from '../types/api';
import type { User } from '../types/domain';
import {
  SESSION_TTL_MS,
  clearSessionCookie,
  hashPassword,
  safeEqual,
  sessionCookie,
  sessionTokenFromCookie,
  sha256,
  verifyPassword,
} from './auth';
import { writeAudit } from './audit';
import { authenticatedUser, currentRequest, failure, firstIssue, rateLimitBinding, success } from './http';
import { loginSchema } from './schemas';

export async function getCurrentUser(): Promise<ServerResult<User>> {
  'use server';
  return authenticatedUser();
}

export async function login(input: unknown): Promise<ServerResult<{ ok: true }>> {
  'use server';
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return failure(firstIssue(parsed.error), 400);
  const { username, password } = parsed.data;
  const request = currentRequest();
  const clientIp = request.headers.get('cf-connecting-ip')
    ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    ?? 'lokal';
  const ipLimiter = rateLimitBinding(env.LOGIN_IP_LIMITER, 'LOGIN_IP_LIMITER');
  const userLimiter = rateLimitBinding(env.LOGIN_USER_LIMITER, 'LOGIN_USER_LIMITER');
  const [ipLimit, userLimit] = await Promise.all([
    ipLimiter.limit({ key: `ip:${clientIp}` }),
    userLimiter.limit({ key: `user:${username.toLowerCase()}` }),
  ]);
  if (!ipLimit.success || !userLimit.success) {
    await writeAudit({
      actor: { username, role: '' },
      action: 'login_failed',
      entityType: 'auth',
      summary: 'Login ditolak: terlalu banyak percobaan',
      detail: { reason: 'rate_limit', ip: clientIp },
    });
    httpHeader('Retry-After', '60');
    return failure('Terlalu banyak percobaan masuk. Coba lagi sebentar.', 429);
  }

  let [user] = await db.select().from(users).where(eq(users.username, username));
  if (!user && safeEqual(username, env.APP_USER) && safeEqual(password, env.APP_PASSWORD)) {
    const [existing] = await db.select({ id: users.id }).from(users).limit(1);
    if (!existing) {
      const created = await db.insert(users)
        .values({ username, hash: await hashPassword(password), role: 'SuperAdmin' })
        .onConflictDoNothing().returning();
      const [createdUser] = created;
      if (createdUser) user = createdUser;
      else [user] = await db.select().from(users).where(eq(users.username, username));
    }
  }
  if (!user || !user.active || !(await verifyPassword(password, user.hash))) {
    await writeAudit({
      actor: { id: user?.id ?? null, username, role: user?.role ?? '' },
      action: 'login_failed',
      entityType: 'auth',
      summary: 'Login gagal: kredensial tidak valid',
      detail: { reason: !user ? 'user_not_found' : !user.active ? 'inactive' : 'wrong_password', ip: clientIp },
    });
    return failure('Username atau password salah.', 401);
  }

  const token = crypto.randomUUID();
  const now = Date.now();
  await db.batch([
    db.delete(sessions).where(lte(sessions.expires, now)),
    db.insert(sessions).values({ token: await sha256(token), userId: user.id, expires: now + SESSION_TTL_MS }),
  ]);
  const secure = new URL(request.url).protocol === 'https:';
  httpHeader('Set-Cookie', sessionCookie(token, secure));
  await writeAudit({
    actor: user,
    action: 'login',
    entityType: 'auth',
    summary: 'Login berhasil',
    detail: { ip: clientIp },
  });
  return success({ ok: true });
}

export async function logout(): Promise<ServerResult<{ ok: true }>> {
  'use server';
  const auth = await authenticatedUser();
  if (!auth.ok) return auth;
  const request = currentRequest();
  const token = sessionTokenFromCookie(request.headers.get('cookie') ?? undefined);
  if (token) await db.run(sql`DELETE FROM sessions WHERE token = ${await sha256(token)}`);
  const secure = new URL(request.url).protocol === 'https:';
  httpHeader('Set-Cookie', clearSessionCookie(secure));
  await writeAudit({
    actor: auth.data,
    action: 'logout',
    entityType: 'auth',
    summary: 'Logout',
    detail: {},
  });
  return success({ ok: true });
}
