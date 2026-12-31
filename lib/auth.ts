export const CATEGORIES = ['FG', 'HW', 'RM', 'SP'] as const;
export const ROLES = ['SuperAdmin', 'Manager', 'Leader', 'Staff'] as const;
export const FULL_ACCESS_ROLES: readonly string[] = ['SuperAdmin', 'Manager', 'Leader'];
export type User = { id: number; username: string; role: typeof ROLES[number]; categories: string };

export const SESSION_COOKIE = 'sid';
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export const allowed = (u: User, category: string) => {
  if (!(CATEGORIES as readonly string[]).includes(category)) return false;
  const cats = u.categories.split(',').filter(Boolean);
  if (u.role === 'Staff') {
    return cats.length >= 1 && cats.length <= 2 && cats.includes(category);
  }
  if (u.role === 'Leader') {
    // Leader tanpa kategori = akses penuh; jika diisi, dibatasi ke kategori tersebut.
    return cats.length === 0 ? FULL_ACCESS_ROLES.includes(u.role) : cats.includes(category);
  }
  return FULL_ACCESS_ROLES.includes(u.role);
};

const hex = (b: ArrayBuffer | Uint8Array) =>
  [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

export const sha256 = async (s: string) =>
  hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));

export async function hashPassword(password: string, salt = hex(crypto.getRandomValues(new Uint8Array(16)))) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 100000 }, key, 256);
  return `${salt}:${hex(bits)}`;
}

export const safeEqual = (a: string, b: string) => {
  const ab = new TextEncoder().encode(a);
  const bb = new TextEncoder().encode(b);
  let diff = ab.length ^ bb.length;
  for (let i = 0; i < Math.max(ab.length, bb.length); i++) diff |= (ab[i] ?? 0) ^ (bb[i] ?? 0);
  return diff === 0;
};

export async function verifyPassword(password: string, stored: string) {
  const salt = stored.split(':')[0];
  if (!salt) return false;
  return safeEqual(await hashPassword(password, salt), stored);
}

export const sessionTokenFromCookie = (cookie: string | undefined) =>
  new RegExp(`(?:^|; )${SESSION_COOKIE}=([a-f0-9-]+)`).exec(cookie ?? '')?.[1];

export const sessionCookie = (token: string, secure: boolean, maxAge = Math.floor(SESSION_TTL_MS / 1000)) =>
  `${SESSION_COOKIE}=${token}; HttpOnly;${secure ? ' Secure;' : ''} SameSite=Strict; Path=/; Max-Age=${maxAge}`;

export const clearSessionCookie = (secure: boolean) => sessionCookie('', secure, 0);
