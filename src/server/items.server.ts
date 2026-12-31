import { db } from 'void/db';
import { z } from 'zod';
import { items } from '../../db/schema';
import type { ServerResult } from '../types/api';
import { CATEGORIES, type Item } from '../types/domain';
import { allowed } from './auth';
import { authenticatedUser, failure, firstIssue, success } from './http';
import { itemsWithStock } from './queries';
import { importItemsSchema, itemSchema } from './schemas';
import { errorText } from './validation';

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
  return success({ ...item, category: z.enum(CATEGORIES).parse(item.category), stock: 0 });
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
  return success({ ok: true, imported: values.length });
}
