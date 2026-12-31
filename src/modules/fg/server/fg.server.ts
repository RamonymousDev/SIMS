import { db, sql } from 'void/db';
import { authenticatedUser, round, success } from '../../../server/http';
import type { ServerResult } from '../../../types/api';
import type { Move } from '../../../types/domain';
import type { FgAttentionItem, FgOverview } from '../types';

type FgItemRow = {
  id: number;
  partNo: string;
  name: string;
  unit: string;
  minQty: number;
  active: number;
  stock: number;
};

export async function getFgOverview(): Promise<ServerResult<FgOverview>> {
  'use server';
  const auth = await authenticatedUser();
  if (!auth.ok) return auth;
  // Modul kategori boleh dilihat semua user login (read-only bagi yang tidak
  // punya akses kategori FG). Operasi write wajib memakai requireCategoryOperator('FG').
  const rows = await db.all<FgItemRow>(sql`SELECT i.id, i.part_no AS partNo, i.name, i.unit,
    i.min_qty AS minQty, i.active, ROUND(COALESCE((
      SELECT m.balance FROM moves m WHERE m.item_id = i.id ORDER BY m.id DESC LIMIT 1
    ), 0), 3) AS stock
    FROM items i WHERE i.category = 'FG' ORDER BY i.part_no`);

  const active = rows.filter((row) => row.active === 1);
  const out = active.filter((row) => row.stock <= 0);
  const low = active
    .filter((row) => row.stock > 0 && row.stock < row.minQty)
    .sort((a, b) => (b.minQty - b.stock) - (a.minQty - a.stock));
  const attention: FgAttentionItem[] = [
    ...out.map((row) => ({ ...row, status: 'habis' as const })),
    ...low.map((row) => ({ ...row, status: 'rendah' as const })),
  ].slice(0, 8).map(({ id, partNo, name, unit, stock, minQty, status }) => ({
    id, partNo, name, unit, stock, minQty, status,
  }));

  const recentMoves = await db.all<Move>(sql`SELECT m.id, m.item_id AS itemId, i.part_no AS partNo,
    i.name, i.category, i.customer, i.model, m.type, m.qty, m.balance, m.note,
    b.created_at AS createdAt, u.username
    FROM moves m JOIN items i ON i.id = m.item_id
    JOIN batches b ON b.key = m.batch_key JOIN users u ON u.id = b.user_id
    WHERE i.category = 'FG' ORDER BY m.id DESC LIMIT 8`);

  return success({
    category: 'FG',
    itemCount: rows.length,
    activeCount: active.length,
    inactiveCount: rows.length - active.length,
    totalStock: round(active.reduce((sum, item) => sum + item.stock, 0)),
    outCount: out.length,
    lowCount: low.length,
    safeCount: Math.max(0, active.length - out.length - low.length),
    attention,
    recentMoves,
  });
}
