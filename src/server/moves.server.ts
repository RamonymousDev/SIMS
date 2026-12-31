import { db, sql } from 'void/db';
import { batches, moves } from '../../db/schema';
import type { ServerResult } from '../types/api';
import type { Move } from '../types/domain';
import { writeAudit } from './audit';
import { allowed } from './auth';
import { authenticatedUser, failure, firstIssue, success } from './http';
import { moveSchema } from './schemas';
import { errorText } from './validation';

export async function getRecentMoves(limit: number): Promise<ServerResult<Move[]>> {
  'use server';
  const auth = await authenticatedUser();
  if (!auth.ok) return auth;
  const safeLimit = Number.isInteger(limit) && limit > 0 ? Math.min(limit, 50) : 10;
  const rows = await db.all<Move>(sql`SELECT m.id, m.item_id AS itemId, i.part_no AS partNo, i.name,
    i.category, i.customer, i.model, m.type, m.qty, m.balance, m.note, b.created_at AS createdAt, u.username
    FROM moves m JOIN items i ON i.id = m.item_id JOIN batches b ON b.key = m.batch_key JOIN users u ON u.id = b.user_id
    ORDER BY m.id DESC LIMIT ${safeLimit}`);
  return success(rows.filter((row) => allowed(auth.data, row.category)));
}

export async function getItemHistory(itemId: number): Promise<ServerResult<Move[]>> {
  'use server';
  const auth = await authenticatedUser();
  if (!auth.ok) return auth;
  const id = Number(itemId);
  if (!Number.isInteger(id) || id <= 0) return failure('Item tidak valid.', 400);
  const [item] = await db.all<{ category: string }>(sql`SELECT category FROM items WHERE id = ${id}`);
  if (!item || !allowed(auth.data, item.category)) return failure('Tidak punya akses.', 403);
  const rows = await db.all<Move>(sql`SELECT m.id, m.item_id AS itemId, i.part_no AS partNo, i.name, i.category,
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
  const partNos = new Map<number, string>();
  for (const line of normalized) {
    const [item] = await db.all<{ category: string; partNo: string; active: number }>(
      sql`SELECT category, part_no AS partNo, active FROM items WHERE id = ${line.itemId}`,
    );
    if (!item || !allowed(auth.data, item.category)) return failure('Ada item di luar aksesmu.', 403);
    if (item.active !== 1) return failure('Item nonaktif tidak bisa dimutasi.', 409);
    partNos.set(line.itemId, item.partNo);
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
  const typeName = type === 'masuk' ? 'Barang masuk' : type === 'keluar' ? 'Barang keluar' : 'Opname';
  await writeAudit({
    actor: auth.data,
    action: 'move_create',
    entityType: 'batch',
    entityId: key,
    summary: `${typeName} — ${normalized.length} baris`,
    detail: {
      key,
      type,
      note,
      lines: normalized.map(({ itemId, qty }) => ({ partNo: partNos.get(itemId) ?? String(itemId), qty })),
    },
  });
  return success({ ok: true });
}
