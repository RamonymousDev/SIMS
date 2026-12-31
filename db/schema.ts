import { sql } from 'void/db';
import { sqliteTable, text, integer, real, index, check } from 'void/schema-d1';

export const items = sqliteTable('items', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  partNo: text('part_no').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  unit: text('unit').notNull().default('pcs'),
  location: text('location').notNull().default(''),
  customer: text('customer').notNull().default(''),
  supplier: text('supplier').notNull().default(''),
  model: text('model').notNull().default(''),
  minQty: real('min_qty').notNull().default(0),
  active: integer('active').notNull().default(1),
}, (t) => [
  check('items_category_valid', sql`${t.category} IN ('FG', 'HW', 'RM', 'SP')`),
  check('items_min_qty_non_negative', sql`${t.minQty} >= 0`),
  index('items_customer').on(t.customer),
  index('items_model').on(t.model),
]);

// Stok tidak disimpan sebagai angka: stok = jumlah semua mutasi.
// Query baca dan hitung saldo mutasi baru memakai moves.balance terakhir per item
// (lihat src/server/queries.ts); konsistensi balance vs SUM(qty) wajib dijaga.
export const moves = sqliteTable('moves', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  itemId: integer('item_id').notNull().references(() => items.id),
  type: text('type').notNull(),
  qty: real('qty').notNull(),
  note: text('note').notNull().default(''),
  balance: real('balance').notNull(),
  batchKey: text('batch_key').notNull().references(() => batches.key),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
}, (t) => [
  index('moves_item').on(t.itemId),
  index('moves_batch').on(t.batchKey),
  check('moves_type_valid', sql`${t.type} IN ('masuk', 'keluar', 'opname')`),
  check('moves_balance_non_negative', sql`${t.balance} >= 0`),
]);

export const users = sqliteTable('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  username: text('username').notNull().unique(),
  hash: text('hash').notNull(),
  role: text('role').notNull(),
  categories: text('categories').notNull().default(''),
  active: integer('active').notNull().default(1),
}, (t) => [
  check('users_role_valid', sql`${t.role} IN ('SuperAdmin', 'Manager', 'Leader', 'Staff')`),
  check('users_active_boolean', sql`${t.active} IN (0, 1)`),
]);

export const sessions = sqliteTable('sessions', {
  token: text('token').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id),
  expires: integer('expires').notNull(),
}, (t) => [
  index('sessions_user').on(t.userId),
  index('sessions_expires').on(t.expires),
]);

// Satu pengiriman form = satu batch. Key unik mencegah tercatat dua kali.
export const batches = sqliteTable('batches', {
  key: text('key').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id),
  payload: text('payload').notNull(),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
}, (t) => [
  index('batches_created').on(t.createdAt),
]);

// Jejak audit aktivitas penting (auth, item, mutasi, akun).
export const auditLogs = sqliteTable('audit_logs', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: integer('user_id'),
  username: text('username').notNull().default(''),
  role: text('role').notNull().default(''),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull().default(''),
  entityId: text('entity_id').notNull().default(''),
  summary: text('summary').notNull().default(''),
  detail: text('detail').notNull().default(''),
  createdAt: text('created_at').notNull().default(sql`(datetime('now'))`),
}, (t) => [
  index('audit_logs_created').on(t.createdAt),
  index('audit_logs_action').on(t.action),
  index('audit_logs_user').on(t.userId),
]);
