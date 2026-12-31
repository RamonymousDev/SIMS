import { getRequestEvent, httpHeader } from '@solidjs/web';
import { batches, items, moves, sessions, users } from '../db/schema';
import {
  CATEGORIES,
  ROLES,
  SESSION_TTL_MS,
  allowed,
  clearSessionCookie,
  hashPassword,
  safeEqual,
  sessionCookie,
  sessionTokenFromCookie,
  sha256,
  verifyPassword,
  type User,
} from '../lib/auth';
import { errorText } from '../lib/validation';
import { db, eq, lte, sql } from 'void/db';
import { env } from 'void/env';
import { z } from 'zod';

export type ServerResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; status: number };

type Category = typeof CATEGORIES[number];
type Role = typeof ROLES[number];
type MoveType = 'masuk' | 'keluar' | 'opname';

type ItemRow = {
  id: number;
  partNo: string;
  name: string;
  category: Category;
  unit: string;
  location: string;
  customer: string;
  supplier: string;
  model: string;
  minQty: number;
  stock: number;
};

type MoveRow = {
  id: number;
  itemId: number;
  partNo: string;
  name: string;
  category: Category;
  customer: string;
  model: string;
  type: MoveType;
  qty: number;
  balance: number;
  note: string;
  createdAt: string;
  username: string;
};

type RateLimitBinding = {
  limit(options: { key: string }): Promise<{ success: boolean }>;
};

const success = <T>(data: T): ServerResult<T> => ({ ok: true, data });
const failure = <T = never>(error: string, status: number): ServerResult<T> => ({ ok: false, error, status });
const firstIssue = (error: z.ZodError) => error.issues[0]?.message ?? 'Input tidak valid.';
const round = (n: number) => Math.round(n * 1000) / 1000;

function currentRequest(): Request {
  const event = getRequestEvent();
  if (!event) throw new Error('Request context tidak tersedia.');
  const request = event.request;
  if (!request) throw new Error('Request context tidak tersedia.');
  return request;
}

function isRateLimitBinding(value: unknown): value is RateLimitBinding {
  return typeof value === 'object'
    && value !== null
    && 'limit' in value
    && typeof value.limit === 'function';
}

function rateLimitBinding(value: unknown, name: string): RateLimitBinding {
  if (!isRateLimitBinding(value)) throw new Error(`Binding ${name} tidak tersedia.`);
  return value;
}

async function authenticatedUser(): Promise<ServerResult<User>> {
  const request = currentRequest();
  const token = sessionTokenFromCookie(request.headers.get('cookie') ?? undefined);
  const [user] = token
    ? await db.all<User>(sql`SELECT u.id, u.username, u.role, u.categories FROM sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.token = ${await sha256(token)} AND s.expires > ${Date.now()} AND u.active = 1`)
    : [];
  return user ? success(user) : failure('Silakan masuk.', 401);
}

const loginSchema = z.object({
  username: z.string({ error: 'Username wajib diisi.' }).trim().min(1, 'Username wajib diisi.').max(64, 'Username terlalu panjang.'),
  password: z.string({ error: 'Password wajib diisi.' }).min(1, 'Password wajib diisi.').max(200, 'Password terlalu panjang.'),
});

const itemSchema = z.object({
  partNo: z.string({ error: 'Part no wajib diisi.' }).trim().min(1, 'Part no wajib diisi.').max(80, 'Part no terlalu panjang.'),
  name: z.string({ error: 'Nama material wajib diisi.' }).trim().min(1, 'Nama material wajib diisi.').max(200, 'Nama material terlalu panjang.'),
  category: z.enum(CATEGORIES, { error: 'Kategori tidak valid.' }),
  unit: z.string().trim().min(1, 'Satuan wajib diisi.').max(20, 'Satuan terlalu panjang.').optional().default('pcs'),
  location: z.string().trim().max(120, 'Lokasi terlalu panjang.').optional().default(''),
  customer: z.string().trim().max(120, 'Customer terlalu panjang.').optional().default(''),
  supplier: z.string().trim().max(120, 'Supplier terlalu panjang.').optional().default(''),
  model: z.string().trim().max(80, 'Model terlalu panjang.').optional().default(''),
  minQty: z.coerce.number({ error: 'Stok minimum harus berupa angka.' }).finite('Stok minimum tidak valid.')
    .int('Stok minimum harus bilangan bulat.')
    .min(0, 'Stok minimum tidak boleh negatif.').max(1e9, 'Stok minimum terlalu besar.').optional().default(0),
});

const moveSchema = z.object({
  key: z.string({ error: 'Kunci permintaan wajib ada.' }).regex(
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    'Kunci permintaan tidak valid.',
  ),
  type: z.enum(['masuk', 'keluar', 'opname'], { error: 'Jenis mutasi tidak valid.' }),
  note: z.string({ error: 'Keterangan tidak valid.' }).trim().max(200, 'Keterangan maksimal 200 karakter.').optional().default(''),
  lines: z.array(
    z.object({
      itemId: z.number({ error: 'Item tidak valid.' }).int('Item tidak valid.').positive('Item tidak valid.'),
      qty: z.number({ error: 'Jumlah harus berupa angka.' }).finite('Jumlah tidak valid.')
        .int('Jumlah harus bilangan bulat.')
        .min(0, 'Jumlah tidak boleh negatif.').max(1e9, 'Jumlah terlalu besar.'),
    }),
    { error: 'Daftar baris tidak valid.' },
  ).min(1, 'Isi minimal 1 baris.').max(50, 'Maksimal 50 baris dalam satu pengiriman.'),
});

const userSchema = z.object({
  username: z.string({ error: 'Username wajib diisi.' }).trim().min(1, 'Username wajib diisi.').max(64, 'Username terlalu panjang.'),
  password: z.string({ error: 'Password tidak valid.' }).max(200, 'Password terlalu panjang.').optional().default(''),
  role: z.enum(ROLES, { error: 'Role tidak valid.' }),
  categories: z.array(z.enum(CATEGORIES, { error: 'Kategori tidak valid.' }), { error: 'Kategori tidak valid.' })
    .optional().default([]),
  active: z.boolean({ error: 'Status aktif harus true atau false.' }),
}).superRefine((value, context) => {
  if (value.role === 'Staff') {
    if (value.categories.length < 1 || value.categories.length > 2) {
      context.addIssue({ code: 'custom', message: 'Staff harus punya 1 atau 2 kategori.' });
    } else if (new Set(value.categories).size !== value.categories.length) {
      context.addIssue({ code: 'custom', message: 'Kategori Staff tidak boleh ganda.' });
    }
    return;
  }
  if (value.role === 'Leader') {
    if (new Set(value.categories).size !== value.categories.length) {
      context.addIssue({ code: 'custom', message: 'Kategori Leader tidak boleh ganda.' });
    }
  }
});

const validDate = (value: string | undefined): value is string => {
  if (!value || !/^(\d{4})-(\d{2})-(\d{2})$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};

const toUtc = (date: string) => {
  const [year, month, day] = date.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
};
const sqliteUtc = (ms: number) => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_REPORT_DAYS = 92;
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
// Satu hari kerja pabrik berjalan 07.30 WIB sampai 07.30 WIB berikutnya.
const SHIFT_CUTOFF_WIB_MS = (7 * 60 + 30) * 60 * 1000;

// Tanggal D berarti [D 07.30 WIB, D+1 07.30 WIB) yang dikonversi ke UTC.
const shiftDayStartUtc = (date: string) =>
  sqliteUtc(toUtc(date) + SHIFT_CUTOFF_WIB_MS - WIB_OFFSET_MS);

// Stok = balance mutasi terakhir per item; index moves_item(item_id) membuat
// subquery ini berhenti setelah satu baris, tidak memindai seluruh riwayat.
const itemsWithStock = sql`SELECT i.id, i.part_no AS partNo, i.name, i.category, i.unit, i.location,
  i.customer, i.supplier, i.model, i.min_qty AS minQty,
  ROUND(COALESCE((
    SELECT m.balance FROM moves m
    WHERE m.item_id = i.id
    ORDER BY m.id DESC LIMIT 1
  ), 0), 3) AS stock
  FROM items i
  ORDER BY i.part_no`;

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
  if (!user || !user.active || !(await verifyPassword(password, user.hash)))
    return failure('Username atau password salah.', 401);

  const token = crypto.randomUUID();
  const now = Date.now();
  await db.batch([
    db.delete(sessions).where(lte(sessions.expires, now)),
    db.insert(sessions).values({ token: await sha256(token), userId: user.id, expires: now + SESSION_TTL_MS }),
  ]);
  const secure = new URL(request.url).protocol === 'https:';
  httpHeader('Set-Cookie', sessionCookie(token, secure));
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
  return success({ ok: true });
}

export async function getItems(): Promise<ServerResult<ItemRow[]>> {
  'use server';
  const auth = await authenticatedUser();
  if (!auth.ok) return auth;
  const rows = await db.all<ItemRow>(itemsWithStock);
  return success(rows.filter((row) => allowed(auth.data, row.category)));
}

export async function createItem(input: unknown): Promise<ServerResult<ItemRow>> {
  'use server';
  const auth = await authenticatedUser();
  if (!auth.ok) return auth;
  if (!['SuperAdmin', 'Manager'].includes(auth.data.role))
    return failure('Hanya Manager atau SuperAdmin yang bisa menambah item.', 403);
  const parsed = itemSchema.safeParse(input);
  if (!parsed.success) return failure(firstIssue(parsed.error), 400);
  const value = parsed.data;
  const partNo = value.partNo.toUpperCase();
  const added = await db.insert(items).values({
    partNo,
    name: value.name,
    category: value.category,
    minQty: value.minQty,
    unit: value.unit,
    location: value.location,
    customer: value.customer,
    supplier: value.supplier,
    model: value.model,
  }).onConflictDoNothing().returning();
  if (!added.length) return failure(`Part no ${partNo} sudah terdaftar.`, 409);
  const [item] = added;
  if (!item) return failure('Item gagal disimpan.', 500);
  return success({ ...item, category: z.enum(CATEGORIES).parse(item.category), stock: 0 });
}

type DashboardAttentionRow = ItemRow & {
  avgDailyOut: number;
  coverageDays: number | null;
  status: 'habis' | 'rendah' | 'kritis';
};

type DashboardRankRow = {
  itemId: number;
  partNo: string;
  name: string;
  category: Category;
  unit: string;
  qty: number;
};

const importItemsSchema = z.object({
  rows: z.array(itemSchema, { error: 'Daftar item tidak valid.' })
    .min(1, 'Isi minimal 1 item.')
    .max(300, 'Maksimal 300 item dalam satu impor.'),
});

export async function importItems(input: unknown): Promise<ServerResult<{ ok: true; imported: number }>> {
  'use server';
  const auth = await authenticatedUser();
  if (!auth.ok) return auth;
  if (!['SuperAdmin', 'Manager'].includes(auth.data.role))
    return failure('Hanya Manager atau SuperAdmin yang bisa mengimpor item.', 403);
  const parsed = importItemsSchema.safeParse(input);
  if (!parsed.success) return failure(firstIssue(parsed.error), 400);
  const normalized = parsed.data.rows.map((value) => ({ ...value, partNo: value.partNo.toUpperCase() }));
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const row of normalized) {
    if (seen.has(row.partNo)) duplicates.add(row.partNo);
    seen.add(row.partNo);
  }
  if (duplicates.size) {
    const list = [...duplicates];
    return failure(`Part no ganda dalam file: ${list.slice(0, 5).join(', ')}${list.length > 5 ? ', ...' : ''}`, 400);
  }
  const existingRows = await db.select({ partNo: items.partNo }).from(items);
  const existing = new Set(existingRows.map((row) => row.partNo));
  const conflicts = normalized.map((row) => row.partNo).filter((partNo) => existing.has(partNo));
  if (conflicts.length) {
    return failure(`Part no sudah terdaftar: ${conflicts.slice(0, 5).join(', ')}${conflicts.length > 5 ? ', ...' : ''}`, 409);
  }
  const values = normalized.map((row) => ({
    partNo: row.partNo,
    name: row.name,
    category: row.category,
    minQty: row.minQty,
    unit: row.unit,
    location: row.location,
    customer: row.customer,
    supplier: row.supplier,
    model: row.model,
  }));
  const inserts = [];
  for (let index = 0; index < values.length; index += 8) inserts.push(db.insert(items).values(values.slice(index, index + 8)));
  try {
    const first = inserts[0];
    if (!first) return failure('Daftar item kosong.', 400);
    await db.batch([first, ...inserts.slice(1)]);
  } catch (error) {
    const text = errorText(error);
    if (text.includes('items.part_no') || text.includes('UNIQUE')) {
      return failure('Ada part no yang sudah terdaftar. Muat ulang halaman lalu coba lagi.', 409);
    }
    console.error(error);
    return failure('Gagal mengimpor item. Coba lagi.', 500);
  }
  return success({ ok: true, imported: values.length });
}

export async function getDashboard(input?: unknown): Promise<ServerResult<{
  days: number;
  itemCount: number;
  totalStock: number;
  stockoutCount: number;
  lowCount: number;
  safeCount: number;
  attentionCount: number;
  slowMovingCount: number;
  todayMoveCount: number;
  categories: { category: Category; items: number; low: number; out: number; stock: number }[];
  lowItems: ItemRow[];
  attentionItems: DashboardAttentionRow[];
  slowMoving: ItemRow[];
  topOut: DashboardRankRow[];
  topIn: DashboardRankRow[];
  trend: { date: string; masuk: number; keluar: number }[];
  opname: { count: number; exact: number; abs: number; net: number; accuracy: number | null; lastAt: string | null };
  periodTotals: { masuk: number; keluar: number };
  recentMoves: MoveRow[];
}>> {
  'use server';
  const auth = await authenticatedUser();
  if (!auth.ok) return auth;
  const requestedDays = input && typeof input === 'object' && 'days' in input
    ? Number((input as { days?: unknown }).days)
    : 30;
  const days = requestedDays === 7 || requestedDays === 30 || requestedDays === 90 ? requestedDays : 30;

  const rows = await db.all<ItemRow>(itemsWithStock);
  const visible = rows.filter((row) => allowed(auth.data, row.category));
  const visibleIds = new Set(visible.map((item) => item.id));

  // Hari kerja pabrik 07.30 WIB s.d. 07.30 WIB berikutnya.
  const businessDay = Math.floor((Date.now() + WIB_OFFSET_MS - SHIFT_CUTOFF_WIB_MS) / DAY_MS) * DAY_MS;
  const todayStartUtc = sqliteUtc(businessDay + SHIFT_CUTOFF_WIB_MS - WIB_OFFSET_MS);
  const todayEndUtc = sqliteUtc(businessDay + DAY_MS + SHIFT_CUTOFF_WIB_MS - WIB_OFFSET_MS);
  const periodStartUtc = sqliteUtc(businessDay - (days - 1) * DAY_MS + SHIFT_CUTOFF_WIB_MS - WIB_OFFSET_MS);

  const byCategory = await db.all<{ category: string; count: number }>(
    sql`SELECT i.category, COUNT(*) AS count
      FROM batches b
      JOIN moves m ON m.batch_key = b.key
      JOIN items i ON i.id = m.item_id
      WHERE b.created_at >= ${todayStartUtc} AND b.created_at < ${todayEndUtc}
      GROUP BY i.category`,
  );
  const todayMoveCount = byCategory.filter((row) => allowed(auth.data, row.category))
    .reduce((sum, row) => sum + row.count, 0);

  const periodRows = await db.all<{
    itemId: number;
    masuk: number;
    keluar: number;
    opname: number;
    opnameCount: number;
    opnameExact: number;
    opnameAbs: number;
    lastOpnameAt: string | null;
  }>(sql`SELECT m.item_id AS itemId,
      ROUND(COALESCE(SUM(CASE WHEN m.type = 'masuk' THEN m.qty ELSE 0 END), 0), 3) AS masuk,
      ROUND(COALESCE(SUM(CASE WHEN m.type = 'keluar' THEN ABS(m.qty) ELSE 0 END), 0), 3) AS keluar,
      ROUND(COALESCE(SUM(CASE WHEN m.type = 'opname' THEN m.qty ELSE 0 END), 0), 3) AS opname,
      SUM(CASE WHEN m.type = 'opname' THEN 1 ELSE 0 END) AS opnameCount,
      SUM(CASE WHEN m.type = 'opname' AND m.qty = 0 THEN 1 ELSE 0 END) AS opnameExact,
      ROUND(COALESCE(SUM(CASE WHEN m.type = 'opname' THEN ABS(m.qty) ELSE 0 END), 0), 3) AS opnameAbs,
      MAX(CASE WHEN m.type = 'opname' THEN b.created_at END) AS lastOpnameAt
    FROM moves m JOIN batches b ON b.key = m.batch_key
    WHERE b.created_at >= ${periodStartUtc} AND b.created_at < ${todayEndUtc}
    GROUP BY m.item_id`);

  const trendRows = await db.all<{ day: string; category: string; masuk: number; keluar: number }>(
    sql`SELECT date(b.created_at, '-30 minutes') AS day, i.category,
      ROUND(COALESCE(SUM(CASE WHEN m.type = 'masuk' THEN m.qty ELSE 0 END), 0), 3) AS masuk,
      ROUND(COALESCE(SUM(CASE WHEN m.type = 'keluar' THEN ABS(m.qty) ELSE 0 END), 0), 3) AS keluar
    FROM moves m JOIN batches b ON b.key = m.batch_key JOIN items i ON i.id = m.item_id
    WHERE b.created_at >= ${periodStartUtc} AND b.created_at < ${todayEndUtc}
    GROUP BY day, i.category
    ORDER BY day`,
  );

  const recent = await db.all<MoveRow>(sql`SELECT m.id, m.item_id AS itemId, i.part_no AS partNo, i.name, i.category,
    i.customer, i.model, m.type, m.qty, m.balance, m.note, b.created_at AS createdAt, u.username
    FROM moves m JOIN items i ON i.id = m.item_id JOIN batches b ON b.key = m.batch_key JOIN users u ON u.id = b.user_id
    ORDER BY m.id DESC LIMIT 50`);

  const periodByItem = new Map(periodRows.map((row) => [row.itemId, row]));
  const metrics = visible.map((item) => {
    const period = periodByItem.get(item.id);
    const masuk = round(period?.masuk ?? 0);
    const keluar = round(period?.keluar ?? 0);
    const avgDailyOut = round(keluar / days);
    const coverageDays = avgDailyOut > 0 ? Math.floor(item.stock / avgDailyOut) : null;
    let status: 'habis' | 'rendah' | 'kritis' | null = null;
    if (item.stock <= 0) status = 'habis';
    else if (item.stock < item.minQty) status = 'rendah';
    else if (coverageDays !== null && coverageDays <= 7) status = 'kritis';
    return { item, masuk, keluar, avgDailyOut, coverageDays, status };
  });

  const attentionRows: DashboardAttentionRow[] = [];
  for (const metric of metrics) {
    if (!metric.status) continue;
    attentionRows.push({
      ...metric.item,
      avgDailyOut: metric.avgDailyOut,
      coverageDays: metric.coverageDays,
      status: metric.status,
    });
  }
  const statusOrder = { habis: 0, rendah: 1, kritis: 2 } as const;
  attentionRows.sort((a, b) => {
    const byStatus = statusOrder[a.status] - statusOrder[b.status];
    if (byStatus !== 0) return byStatus;
    if (a.coverageDays !== null && b.coverageDays !== null && a.coverageDays !== b.coverageDays)
      return a.coverageDays - b.coverageDays;
    return a.partNo.localeCompare(b.partNo);
  });

  const slowMoving = metrics
    .filter((metric) => metric.item.stock > 0 && metric.keluar === 0)
    .sort((a, b) => b.item.stock - a.item.stock)
    .map((metric) => metric.item);

  const stockoutCount = visible.filter((item) => item.stock <= 0).length;
  const lowItems = visible
    .filter((item) => item.stock > 0 && item.stock < item.minQty)
    .sort((a, b) => b.minQty - b.stock - (a.minQty - a.stock));
  const safeCount = Math.max(0, visible.length - stockoutCount - lowItems.length);

  const categories = CATEGORIES.filter((category) => visible.some((item) => item.category === category))
    .map((category) => {
      const list = visible.filter((item) => item.category === category);
      return {
        category,
        items: list.length,
        low: list.filter((item) => item.stock > 0 && item.stock < item.minQty).length,
        out: list.filter((item) => item.stock <= 0).length,
        stock: round(list.reduce((sum, item) => sum + item.stock, 0)),
      };
    });

  const topOut: DashboardRankRow[] = metrics
    .filter((metric) => metric.keluar > 0)
    .sort((a, b) => b.keluar - a.keluar)
    .slice(0, 5)
    .map((metric) => ({
      itemId: metric.item.id,
      partNo: metric.item.partNo,
      name: metric.item.name,
      category: metric.item.category,
      unit: metric.item.unit,
      qty: metric.keluar,
    }));
  const topIn: DashboardRankRow[] = metrics
    .filter((metric) => metric.masuk > 0)
    .sort((a, b) => b.masuk - a.masuk)
    .slice(0, 5)
    .map((metric) => ({
      itemId: metric.item.id,
      partNo: metric.item.partNo,
      name: metric.item.name,
      category: metric.item.category,
      unit: metric.item.unit,
      qty: metric.masuk,
    }));

  const trendMap = new Map<string, { masuk: number; keluar: number }>();
  for (const row of trendRows) {
    if (!allowed(auth.data, row.category)) continue;
    const point = trendMap.get(row.day) ?? { masuk: 0, keluar: 0 };
    point.masuk += row.masuk;
    point.keluar += row.keluar;
    trendMap.set(row.day, point);
  }
  const trend: { date: string; masuk: number; keluar: number }[] = [];
  for (let offset = days - 1; offset >= 0; offset--) {
    const date = new Date(businessDay - offset * DAY_MS).toISOString().slice(0, 10);
    const point = trendMap.get(date);
    trend.push({ date, masuk: round(point?.masuk ?? 0), keluar: round(point?.keluar ?? 0) });
  }
  const periodTotals = {
    masuk: round(metrics.reduce((sum, metric) => sum + metric.masuk, 0)),
    keluar: round(metrics.reduce((sum, metric) => sum + metric.keluar, 0)),
  };

  let opnameCount = 0;
  let opnameExact = 0;
  let opnameAbs = 0;
  let opnameNet = 0;
  let lastOpnameAt: string | null = null;
  for (const row of periodRows) {
    if (!visibleIds.has(row.itemId)) continue;
    opnameCount += row.opnameCount;
    opnameExact += row.opnameExact;
    opnameAbs += row.opnameAbs;
    opnameNet += row.opname;
    if (row.lastOpnameAt && (!lastOpnameAt || row.lastOpnameAt > lastOpnameAt)) lastOpnameAt = row.lastOpnameAt;
  }
  const opname = {
    count: opnameCount,
    exact: opnameExact,
    abs: round(opnameAbs),
    net: round(opnameNet),
    accuracy: opnameCount > 0 ? Math.round((opnameExact / opnameCount) * 1000) / 10 : null,
    lastAt: lastOpnameAt,
  };

  return success({
    days,
    itemCount: visible.length,
    totalStock: round(visible.reduce((sum, item) => sum + item.stock, 0)),
    stockoutCount,
    lowCount: lowItems.length,
    safeCount,
    attentionCount: attentionRows.length,
    slowMovingCount: slowMoving.length,
    todayMoveCount,
    categories,
    lowItems: lowItems.slice(0, 6),
    attentionItems: attentionRows.slice(0, 8),
    slowMoving: slowMoving.slice(0, 6),
    topOut,
    topIn,
    trend,
    opname,
    periodTotals,
    recentMoves: recent.filter((row) => allowed(auth.data, row.category)).slice(0, 8),
  });
}

export async function getRecentMoves(limit: number): Promise<ServerResult<MoveRow[]>> {
  'use server';
  const auth = await authenticatedUser();
  if (!auth.ok) return auth;
  const safeLimit = Number.isInteger(limit) && limit > 0 ? Math.min(limit, 50) : 10;
  const rows = await db.all<MoveRow>(sql`SELECT m.id, m.item_id AS itemId, i.part_no AS partNo, i.name,
    i.category, i.customer, i.model, m.type, m.qty, m.balance, m.note, b.created_at AS createdAt, u.username
    FROM moves m JOIN items i ON i.id = m.item_id JOIN batches b ON b.key = m.batch_key JOIN users u ON u.id = b.user_id
    ORDER BY m.id DESC LIMIT ${safeLimit}`);
  return success(rows.filter((row) => allowed(auth.data, row.category)));
}

export async function getItemHistory(itemId: number): Promise<ServerResult<MoveRow[]>> {
  'use server';
  const auth = await authenticatedUser();
  if (!auth.ok) return auth;
  const id = Number(itemId);
  if (!Number.isInteger(id) || id <= 0) return failure('Item tidak valid.', 400);
  const [item] = await db.all<{ category: string }>(sql`SELECT category FROM items WHERE id = ${id}`);
  if (!item || !allowed(auth.data, item.category)) return failure('Tidak punya akses.', 403);
  const rows = await db.all<MoveRow>(sql`SELECT m.id, m.item_id AS itemId, i.part_no AS partNo, i.name, i.category,
    i.customer, i.model, m.type, m.qty, m.balance, m.note, b.created_at AS createdAt, u.username
    FROM moves m JOIN items i ON i.id = m.item_id JOIN batches b ON b.key = m.batch_key JOIN users u ON u.id = b.user_id
    WHERE m.item_id = ${id} ORDER BY m.id DESC LIMIT 50`);
  return success(rows);
}

export async function submitMove(input: unknown): Promise<ServerResult<{ ok: true; replay?: true }>> {
  'use server';
  const auth = await authenticatedUser();
  if (!auth.ok) return auth;
  const parsed = moveSchema.safeParse(input);
  if (!parsed.success) return failure(firstIssue(parsed.error), 400);
  const { key, type, note, lines } = parsed.data;
  if (type === 'opname' && auth.data.role === 'Staff')
    return failure('Opname hanya untuk Leader ke atas.', 403);
  if (new Set(lines.map((line) => line.itemId)).size !== lines.length)
    return failure('Item tidak boleh ganda dalam satu pengiriman.', 400);

  const toMilli = (qty: number) => (Number.isInteger(qty) ? qty * 1000 : null);
  const normalized: { itemId: number; qty: number; qtyMilli: number }[] = [];
  for (const line of lines) {
    const qtyMilli = toMilli(line.qty);
    if (qtyMilli === null) return failure('Jumlah harus bilangan bulat.', 400);
    if (type !== 'opname' && qtyMilli <= 0) return failure('Jumlah harus lebih dari 0.', 400);
    normalized.push({ itemId: line.itemId, qty: line.qty, qtyMilli });
  }
  for (const line of normalized) {
    const [item] = await db.all<{ category: string }>(sql`SELECT category FROM items WHERE id = ${line.itemId}`);
    if (!item || !allowed(auth.data, item.category)) return failure('Ada item di luar aksesmu.', 403);
  }

  const payload = JSON.stringify([type, note, normalized.map(({ itemId, qty }) => ({ itemId, qty }))]);
  const findBatch = async () => (await db.all<{ userId: number; payload: string }>(
    sql`SELECT user_id AS userId, payload FROM batches WHERE key = ${key}`,
  ))[0];
  const existing = await findBatch();
  if (existing) {
    if (existing.userId === auth.data.id && existing.payload === payload) return success({ ok: true, replay: true });
    return failure('Kunci permintaan sudah dipakai untuk transaksi lain.', 409);
  }

  const inserts = normalized.map((line) => {
    // Ambil saldo mutasi terakhir lewat index moves_item; tetap di dalam INSERT
    // agar atomik bersama db.batch dan mengikuti rantai balance.
    const stockMilli = sql`CAST(ROUND(COALESCE((SELECT balance FROM moves WHERE item_id = ${line.itemId} ORDER BY id DESC LIMIT 1), 0) * 1000) AS INTEGER)`;
    const signed = type === 'keluar' ? -line.qtyMilli : line.qtyMilli;
    const deltaMilli = type === 'opname' ? sql`(${line.qtyMilli} - ${stockMilli})` : sql`${signed}`;
    const newBalanceMilli = sql`(${stockMilli} + ${deltaMilli})`;
    return db.insert(moves).values({
      itemId: line.itemId,
      type,
      qty: sql`ROUND(${deltaMilli} / 1000.0, 3)`,
      note,
      balance: sql`CASE WHEN ${newBalanceMilli} >= 0 THEN ROUND(${newBalanceMilli} / 1000.0, 3) END`,
      batchKey: key,
    });
  });
  try {
    await db.batch([db.insert(batches).values({ key, userId: auth.data.id, payload }), ...inserts]);
  } catch (error) {
    const text = errorText(error);
    if (text.includes('batches.key')) {
      const old = await findBatch();
      if (old && old.userId === auth.data.id && old.payload === payload) return success({ ok: true, replay: true });
      return failure('Kunci permintaan sudah dipakai untuk transaksi lain.', 409);
    }
    if (text.includes('moves.balance') || text.includes('moves_balance_non_negative'))
      return failure('Tidak ada yang disimpan. Cek apakah stok cukup untuk semua baris.', 409);
    console.error(error);
    return failure('Gagal menyimpan mutasi. Coba lagi.', 500);
  }
  return success({ ok: true });
}

const reportQuerySchema = z.object({
  start: z.string().optional().default(''),
  end: z.string().optional().default(''),
});

const parseReportRange = (input: unknown): { error: string } | {
  start: string;
  end: string;
  startUtc: string;
  endUtcExclusive: string;
} => {
  const parsed = reportQuerySchema.safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const start = parsed.data.start.trim();
  const end = parsed.data.end.trim() || start;
  if (!validDate(start)) return { error: 'Tanggal mulai wajib diisi dengan format YYYY-MM-DD.' };
  if (!validDate(end)) return { error: 'Tanggal akhir tidak valid. Gunakan format YYYY-MM-DD.' };
  if (end < start) return { error: 'Tanggal akhir tidak boleh sebelum tanggal mulai.' };
  const days = Math.round((toUtc(end) - toUtc(start)) / DAY_MS) + 1;
  if (days > MAX_REPORT_DAYS) return { error: `Rentang laporan maksimal ${MAX_REPORT_DAYS} hari.` };
  return {
    start,
    end,
    startUtc: shiftDayStartUtc(start),
    endUtcExclusive: sqliteUtc(toUtc(end) + DAY_MS + SHIFT_CUTOFF_WIB_MS - WIB_OFFSET_MS),
  };
};

export async function getReport(input: unknown): Promise<ServerResult<{
  start: string;
  end: string;
  rows: MoveRow[];
  summary: { count: number; masuk: number; keluar: number; opname: number };
}>> {
  'use server';
  const auth = await authenticatedUser();
  if (!auth.ok) return auth;
  const range = parseReportRange(input);
  if ('error' in range) return failure(range.error, 400);
  const { start, end, startUtc, endUtcExclusive } = range;
  const rows = await db.all<MoveRow>(sql`SELECT m.id, m.item_id AS itemId, i.part_no AS partNo, i.name, i.category,
    i.customer, i.model, m.type, m.qty, m.balance, m.note, b.created_at AS createdAt, u.username
    FROM moves m JOIN items i ON i.id = m.item_id JOIN batches b ON b.key = m.batch_key JOIN users u ON u.id = b.user_id
    WHERE b.created_at >= ${startUtc} AND b.created_at < ${endUtcExclusive}
    ORDER BY b.created_at DESC, m.id DESC`);
  const visible = rows.filter((row) => allowed(auth.data, row.category));
  const summary = { count: visible.length, masuk: 0, keluar: 0, opname: 0 };
  for (const row of visible) {
    if (row.type === 'masuk') summary.masuk += row.qty;
    else if (row.type === 'keluar') summary.keluar += Math.abs(row.qty);
    else if (row.type === 'opname') summary.opname += 1;
  }
  summary.masuk = round(summary.masuk);
  summary.keluar = round(summary.keluar);
  return success({ start, end, rows: visible, summary });
}

type StockRecapRow = {
  itemId: number;
  partNo: string;
  name: string;
  category: Category;
  unit: string;
  opening: number;
  masuk: number;
  keluar: number;
  opname: number;
  ending: number;
};

export async function getStockRecap(input: unknown): Promise<ServerResult<{
  start: string;
  end: string;
  rows: StockRecapRow[];
  summary: { itemCount: number; opening: number; masuk: number; keluar: number; opname: number; ending: number };
}>> {
  'use server';
  const auth = await authenticatedUser();
  if (!auth.ok) return auth;
  const range = parseReportRange(input);
  if ('error' in range) return failure(range.error, 400);
  const { start, end, startUtc, endUtcExclusive } = range;

  const itemRows = await db.all<Omit<StockRecapRow, 'masuk' | 'keluar' | 'opname' | 'ending'>>(sql`
    SELECT i.id AS itemId, i.part_no AS partNo, i.name, i.category, i.unit,
      ROUND(COALESCE((
        SELECT m.balance FROM moves m JOIN batches b ON b.key = m.batch_key
        WHERE m.item_id = i.id AND b.created_at < ${startUtc}
        ORDER BY m.id DESC LIMIT 1
      ), 0), 3) AS opening
    FROM items i
    ORDER BY i.part_no`);
  const periodRows = await db.all<{ itemId: number; masuk: number; keluar: number; opname: number }>(sql`
    SELECT m.item_id AS itemId,
      ROUND(COALESCE(SUM(CASE WHEN m.type = 'masuk' THEN m.qty ELSE 0 END), 0), 3) AS masuk,
      ROUND(COALESCE(SUM(CASE WHEN m.type = 'keluar' THEN ABS(m.qty) ELSE 0 END), 0), 3) AS keluar,
      ROUND(COALESCE(SUM(CASE WHEN m.type = 'opname' THEN m.qty ELSE 0 END), 0), 3) AS opname
    FROM moves m JOIN batches b ON b.key = m.batch_key
    WHERE b.created_at >= ${startUtc} AND b.created_at < ${endUtcExclusive}
    GROUP BY m.item_id`);

  const periodByItem = new Map(periodRows.map((row) => [row.itemId, row]));
  const visible = itemRows.filter((row) => allowed(auth.data, row.category));
  const rows: StockRecapRow[] = visible.map((item) => {
    const period = periodByItem.get(item.itemId);
    const opening = round(item.opening);
    const masuk = round(period?.masuk ?? 0);
    const keluar = round(period?.keluar ?? 0);
    const opname = round(period?.opname ?? 0);
    return {
      ...item,
      category: item.category as Category,
      opening,
      masuk,
      keluar,
      opname,
      ending: round(opening + masuk - keluar + opname),
    };
  });
  const summary = {
    itemCount: rows.length,
    opening: round(rows.reduce((sum, row) => sum + row.opening, 0)),
    masuk: round(rows.reduce((sum, row) => sum + row.masuk, 0)),
    keluar: round(rows.reduce((sum, row) => sum + row.keluar, 0)),
    opname: round(rows.reduce((sum, row) => sum + row.opname, 0)),
    ending: round(rows.reduce((sum, row) => sum + row.ending, 0)),
  };
  return success({ start, end, rows, summary });
}

export async function getAccounts(): Promise<ServerResult<{
  username: string;
  role: Role;
  categories: string;
  active: number;
}[]>> {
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
    role: value.role,
    categories: categories.join(','),
    active: value.active ? 1 : 0,
    hash,
  };
  await db.insert(users).values({ username: value.username, ...data })
    .onConflictDoUpdate({ target: users.username, set: data });
  if (value.password || !value.active)
    await db.run(sql`DELETE FROM sessions WHERE user_id = (SELECT id FROM users WHERE username = ${value.username})`);
  return success({ ok: true });
}
