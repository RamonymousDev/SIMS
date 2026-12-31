import { sql } from 'void/db';

// Stok = balance mutasi terakhir per item; index moves_item(item_id) membuat
// subquery ini berhenti setelah satu baris, tidak memindai seluruh riwayat.
export const itemsWithStock = sql`SELECT i.id, i.part_no AS partNo, i.name, i.category, i.unit, i.location,
  i.customer, i.supplier, i.model, i.min_qty AS minQty, i.active AS active,
  ROUND(COALESCE((
    SELECT m.balance FROM moves m
    WHERE m.item_id = i.id
    ORDER BY m.id DESC LIMIT 1
  ), 0), 3) AS stock
  FROM items i
  ORDER BY i.part_no`;
