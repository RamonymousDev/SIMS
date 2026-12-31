import { db, eq, sql } from 'void/db';
import { z } from 'zod';
import { items } from '../../db/schema';
import type { ServerResult } from '../types/api';
import { CATEGORIES, type Item } from '../types/domain';
import { writeAudit } from './audit';
import { allowed } from './auth';
import { authenticatedUser, failure, firstIssue, success } from './http';
import { itemsWithStock } from './queries';
import { importItemsSchema, itemActiveSchema, itemSchema, updateItemSchema } from './schemas';
import { errorText } from './validation';

const ITEM_FIELD_LABELS: Record<string, string> = {
  partNo: 'Part no',
  name: 'Nama',
  category: 'Kategori',
  unit: 'Satuan',
  location: 'Lokasi',
  customer: 'Customer',
  supplier: 'Supplier',
  model: 'Model',
  minQty: 'Stok minimum',
};

export async function getItems(): Promise<ServerResult<Item[]>> {
  'use server';
  const auth = await authenticatedUser();
  if (!auth.ok) return auth;
  const rows = await db.all<Item>(itemsWithStock);
  return success(rows.filter((row) => allowed(auth.data, row.category)));
}

export async function createItem(input: unknown): Promise<ServerResult<Item>> {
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
  await writeAudit({
    actor: auth.data,
    action: 'item_create',
    entityType: 'item',
    entityId: item.id,
    summary: `Tambah item ${item.partNo} — ${item.name}`,
    detail: {
      partNo: item.partNo,
      name: item.name,
      category: item.category,
      unit: item.unit,
      location: item.location,
      customer: item.customer,
      supplier: item.supplier,
      model: item.model,
      minQty: item.minQty,
    },
  });
  return success({ ...item, category: z.enum(CATEGORIES).parse(item.category), stock: 0 });
}

export async function updateItem(input: unknown): Promise<ServerResult<{ ok: true }>> {
  'use server';
  const auth = await authenticatedUser();
  if (!auth.ok) return auth;
  if (!['SuperAdmin', 'Manager'].includes(auth.data.role))
    return failure('Hanya Manager atau SuperAdmin yang bisa mengubah item.', 403);
  const parsed = updateItemSchema.safeParse(input);
  if (!parsed.success) return failure(firstIssue(parsed.error), 400);
  const value = parsed.data;
  const partNo = value.partNo.toUpperCase();
  const [current] = await db.select().from(items).where(eq(items.id, value.id));
  if (!current) return failure('Item tidak ditemukan.', 404);
  const [duplicate] = await db.select({ id: items.id }).from(items).where(eq(items.partNo, partNo));
  if (duplicate && duplicate.id !== value.id) return failure(`Part no ${partNo} sudah terdaftar.`, 409);

  const next = {
    partNo,
    name: value.name,
    category: value.category,
    unit: value.unit,
    location: value.location,
    customer: value.customer,
    supplier: value.supplier,
    model: value.model,
    minQty: value.minQty,
  };
  const changes: Record<string, { from: unknown; to: unknown }> = {};
  for (const field of Object.keys(next) as (keyof typeof next)[]) {
    if (current[field] !== next[field]) changes[field] = { from: current[field], to: next[field] };
  }
  try {
    await db.update(items).set(next).where(eq(items.id, value.id));
  } catch (error) {
    const text = errorText(error);
    if (text.includes('items.part_no') || text.includes('UNIQUE')) {
      return failure(`Part no ${partNo} sudah terdaftar.`, 409);
    }
    console.error(error);
    return failure('Item gagal diperbarui. Coba lagi.', 500);
  }
  const changedFields = Object.keys(changes).map((field) => ITEM_FIELD_LABELS[field] ?? field);
  await writeAudit({
    actor: auth.data,
    action: 'item_update',
    entityType: 'item',
    entityId: value.id,
    summary: `Ubah item ${partNo}${changedFields.length ? `: ${changedFields.join(', ')}` : ' (tanpa perubahan)'}`,
    detail: { before: { partNo: current.partNo }, changes },
  });
  return success({ ok: true });
}

export async function setItemActive(input: unknown): Promise<ServerResult<{ ok: true }>> {
  'use server';
  const auth = await authenticatedUser();
  if (!auth.ok) return auth;
  if (!['SuperAdmin', 'Manager'].includes(auth.data.role))
    return failure('Hanya Manager atau SuperAdmin yang bisa mengubah status item.', 403);
  const parsed = itemActiveSchema.safeParse(input);
  if (!parsed.success) return failure(firstIssue(parsed.error), 400);
  const { id, active } = parsed.data;
  const [current] = await db.select({
    id: items.id,
    partNo: items.partNo,
    name: items.name,
    active: items.active,
  }).from(items).where(eq(items.id, id));
  if (!current) return failure('Item tidak ditemukan.', 404);
  if (!active) {
    const [stockRow] = await db.all<{ stock: number }>(sql`SELECT ROUND(COALESCE((
      SELECT balance FROM moves WHERE item_id = ${id} ORDER BY id DESC LIMIT 1
    ), 0), 3) AS stock`);
    const stock = Number(stockRow?.stock ?? 0);
    if (stock > 0) {
      return failure(`Item masih memiliki stok ${stock.toLocaleString('id-ID')}. Kosongkan stok terlebih dahulu sebelum menonaktifkan.`, 409);
    }
  }
  await db.update(items).set({ active: active ? 1 : 0 }).where(eq(items.id, id));
  await writeAudit({
    actor: auth.data,
    action: 'item_toggle_active',
    entityType: 'item',
    entityId: id,
    summary: `${active ? 'Aktifkan' : 'Nonaktifkan'} item ${current.partNo} — ${current.name}`,
    detail: { active, previousActive: current.active === 1 },
  });
  return success({ ok: true });
}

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
  await writeAudit({
    actor: auth.data,
    action: 'item_import',
    entityType: 'item',
    summary: `Import ${values.length} item`,
    detail: { count: values.length, partNos: values.map((row) => row.partNo) },
  });
  return success({ ok: true, imported: values.length });
}
