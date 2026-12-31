import { db, sql } from 'void/db';
import type { ServerResult } from '../types/api';
import type { Category, Move, Report, StockRecap, StockRecapRow } from '../types/domain';
import { allowed } from './auth';
import { authenticatedUser, failure, firstIssue, round, success } from './http';
import { reportQuerySchema } from './schemas';
import {
  DAY_MS,
  MAX_REPORT_DAYS,
  SHIFT_CUTOFF_WIB_MS,
  WIB_OFFSET_MS,
  shiftDayStartUtc,
  sqliteUtc,
  toUtc,
  validDate,
} from './time';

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

export async function getReport(input: unknown): Promise<ServerResult<Report>> {
  'use server';
  const auth = await authenticatedUser();
  if (!auth.ok) return auth;
  const range = parseReportRange(input);
  if ('error' in range) return failure(range.error, 400);
  const { start, end, startUtc, endUtcExclusive } = range;
  const rows = await db.all<Move>(sql`SELECT m.id, m.item_id AS itemId, i.part_no AS partNo, i.name, i.category,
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

export async function getStockRecap(input: unknown): Promise<ServerResult<StockRecap>> {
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
