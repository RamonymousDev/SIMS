import { getRequestEvent } from '@solidjs/web';
import type { ZodError } from 'zod';
import { db, sql } from 'void/db';
import type { ServerResult } from '../types/api';
import type { User } from '../types/domain';
import { sha256, sessionTokenFromCookie } from './auth';

export const success = <T>(data: T): ServerResult<T> => ({ ok: true, data });
export const failure = <T = never>(error: string, status: number): ServerResult<T> => ({ ok: false, error, status });
export const firstIssue = (error: ZodError) => error.issues[0]?.message ?? 'Input tidak valid.';
export const round = (n: number) => Math.round(n * 1000) / 1000;

export function currentRequest(): Request {
  const event = getRequestEvent();
  if (!event) throw new Error('Request context tidak tersedia.');
  const request = event.request;
  if (!request) throw new Error('Request context tidak tersedia.');
  return request;
}

type RateLimitBinding = {
  limit(options: { key: string }): Promise<{ success: boolean }>;
};

function isRateLimitBinding(value: unknown): value is RateLimitBinding {
  return typeof value === 'object'
    && value !== null
    && 'limit' in value
    && typeof value.limit === 'function';
}

export function rateLimitBinding(value: unknown, name: string): RateLimitBinding {
  if (!isRateLimitBinding(value)) throw new Error(`Binding ${name} tidak tersedia.`);
  return value;
}

export async function authenticatedUser(): Promise<ServerResult<User>> {
  const request = currentRequest();
  const token = sessionTokenFromCookie(request.headers.get('cookie') ?? undefined);
  const [user] = token
    ? await db.all<User>(sql`SELECT u.id, u.username, u.role, u.categories FROM sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.token = ${await sha256(token)} AND s.expires > ${Date.now()} AND u.active = 1`)
    : [];
  return user ? success(user) : failure('Silakan masuk.', 401);
}
