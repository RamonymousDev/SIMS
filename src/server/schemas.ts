import { z } from 'zod';
import { CATEGORIES, ROLES } from '../types/domain';

export const loginSchema = z.object({
  username: z.string({ error: 'Username wajib diisi.' }).trim().min(1, 'Username wajib diisi.').max(64, 'Username terlalu panjang.'),
  password: z.string({ error: 'Password wajib diisi.' }).min(1, 'Password wajib diisi.').max(200, 'Password terlalu panjang.'),
});

export const itemSchema = z.object({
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

export const moveSchema = z.object({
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

export const userSchema = z.object({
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
    if (value.categories.length < 1) {
      context.addIssue({ code: 'custom', message: 'Leader harus punya minimal 1 kategori.' });
    } else if (new Set(value.categories).size !== value.categories.length) {
      context.addIssue({ code: 'custom', message: 'Kategori Leader tidak boleh ganda.' });
    }
  }
});

export const importItemsSchema = z.object({
  rows: z.array(itemSchema, { error: 'Daftar item tidak valid.' })
    .min(1, 'Isi minimal 1 item.')
    .max(300, 'Maksimal 300 item dalam satu impor.'),
});

export const updateItemSchema = itemSchema.extend({
  id: z.number({ error: 'Item tidak valid.' }).int('Item tidak valid.').positive('Item tidak valid.'),
});

export const itemActiveSchema = z.object({
  id: z.number({ error: 'Item tidak valid.' }).int('Item tidak valid.').positive('Item tidak valid.'),
  active: z.boolean({ error: 'Status item tidak valid.' }),
});

export const reportQuerySchema = z.object({
  start: z.string().optional().default(''),
  end: z.string().optional().default(''),
});

export const auditQuerySchema = z.object({
  q: z.string().trim().max(100, 'Kata kunci maksimal 100 karakter.').optional().default(''),
  action: z.string().trim().max(60, 'Aksi maksimal 60 karakter.').optional().default(''),
  limit: z.coerce.number().int('Limit tidak valid.').min(1, 'Limit tidak valid.').max(200, 'Limit maksimal 200.').optional().default(50),
  offset: z.coerce.number().int('Offset tidak valid.').min(0, 'Offset tidak valid.').optional().default(0),
});
