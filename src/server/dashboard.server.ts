import { db, sql } from 'void/db';
import type { ServerResult } from '../types/api';
import {
  CATEGORIES,
  type AttentionItem,
  type Dashboard,
  type Item,
  type Move,
  type RankItem,
} from '../types/domain';
import { allowed } from './auth';
import { authenticatedUser, success, round } from './http';
import { itemsWithStock } from './queries';
import { DAY_MS, SHIFT_CUTOFF_WIB_MS, WIB_OFFSET_MS, sqliteUtc } from './time';

export async function getDashboard(input?: unknown): Promise<ServerResult<Dashboard>> {
  'use server';
  const auth = await authenticatedUser();
  if (!auth.ok) return auth;
  const requestedDays = input && typeof input === 'object' && 'days' in input
    ? Number((input as { days?: unknown }).days)
    : 30;
  const days = requestedDays === 7 || requestedDays === 30 || requestedDays === 90 ? requestedDays : 30;

  const rows = await db.all<Item>(itemsWithStock);
  const visible = rows.filter((row) => row.active === 1 && allowed(auth.data, row.category));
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

  const recent = await db.all<Move>(sql`SELECT m.id, m.item_id AS itemId, i.part_no AS partNo, i.name, i.category,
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

  const attentionRows: AttentionItem[] = [];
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

  const topOut: RankItem[] = metrics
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
  const topIn: RankItem[] = metrics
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
