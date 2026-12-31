import { CATEGORIES, type Category, type Item, type ItemImportRow, type MoveLine, type MoveType } from '../types/domain';
import { MAX_ITEM_IMPORT_ROWS, MAX_MOVE_LINES } from './constants';
import { nextLineId } from './ids';

const MOVE_IMPORT_HEADERS = {
  part: ['part no', 'partno', 'part number', 'no part', 'nomor part', 'kode', 'kode item', 'kode barang', 'sku'],
  qty: ['qty', 'quantity', 'jumlah', 'kuantitas'],
  opnameQty: ['stok fisik', 'stok aktual', 'stok'],
};

const ITEM_IMPORT_HEADERS = {
  part: ['part no', 'partno', 'part number', 'no part', 'nomor part', 'kode', 'kode item', 'kode barang', 'sku'],
  name: ['nama', 'nama material', 'nama item', 'name', 'material'],
  category: ['kategori', 'category', 'cat'],
  unit: ['satuan', 'unit', 'uom'],
  location: ['lokasi', 'lokasi rak', 'location'],
  customer: ['customer', 'pelanggan'],
  supplier: ['supplier', 'pemasok', 'vendor'],
  model: ['model'],
  minQty: ['stok minimum', 'minimum', 'min qty', 'minqty', 'min'],
};

const normalHeader = (value: string) => value.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function parseCsvRows(text: string): string[][] {
  const input = text.replace(/^\uFEFF/, '');
  const firstLine = input.split(/\r?\n/).find((line) => line.trim() !== '') ?? '';
  let delimiter = ';';
  let best = 0;
  for (const candidate of [';', ',', '\t']) {
    const count = [...firstLine].filter((char) => char === candidate).length;
    if (count > best) {
      best = count;
      delimiter = candidate;
    }
  }
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < input.length; index++) {
    const char = input[index];
    if (quoted) {
      if (char === '"') {
        if (input[index + 1] === '"') {
          cell += '"';
          index++;
        } else {
          quoted = false;
        }
      } else {
        cell += char;
      }
    } else if (char === '"' && cell === '') {
      quoted = true;
    } else if (char === delimiter) {
      row.push(cell);
      cell = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[index + 1] === '\n') index++;
      row.push(cell);
      cell = '';
      if (row.some((value) => value.trim() !== '')) rows.push(row);
      row = [];
    } else {
      cell += char;
    }
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    if (row.some((value) => value.trim() !== '')) rows.push(row);
  }
  return rows;
}

export function parseMoveImport(text: string, type: MoveType, available: Item[]): { lines: MoveLine[] } | { error: string } {
  const rows = parseCsvRows(text);
  if (!rows.length) return { error: 'File CSV kosong.' };
  const header = rows[0].map(normalHeader);
  const qtyHeaders = type === 'opname'
    ? [...MOVE_IMPORT_HEADERS.qty, ...MOVE_IMPORT_HEADERS.opnameQty]
    : MOVE_IMPORT_HEADERS.qty;
  const partIndex = header.findIndex((value) => MOVE_IMPORT_HEADERS.part.includes(value));
  const qtyIndex = header.findIndex((value) => qtyHeaders.includes(value));
  if (partIndex < 0 || qtyIndex < 0) {
    return {
      error: type === 'opname'
        ? 'Header CSV harus memuat kolom Part no dan Stok fisik (atau Qty).'
        : 'Header CSV harus memuat kolom Part no dan Qty.',
    };
  }
  const data = rows.slice(1);
  if (!data.length) return { error: 'Tidak ada baris data di CSV.' };
  if (data.length > MAX_MOVE_LINES)
    return { error: `Maksimal ${MAX_MOVE_LINES} baris per mutasi. Pecah file menjadi beberapa batch.` };
  const byPart = new Map(available.map((item) => [item.partNo.toUpperCase(), item]));
  const seen = new Map<number, number>();
  const lines: MoveLine[] = [];
  const errors: string[] = [];
  data.forEach((row, index) => {
    const rowNumber = index + 2;
    const partNo = (row[partIndex] ?? '').trim().toUpperCase();
    const qtyText = (row[qtyIndex] ?? '').trim();
    if (!partNo) {
      errors.push(`Baris ${rowNumber}: Part no kosong.`);
      return;
    }
    const item = byPart.get(partNo);
    if (!item) {
      errors.push(`Baris ${rowNumber}: Part no ${partNo} tidak ditemukan atau di luar akses.`);
      return;
    }
    if (seen.has(item.id)) {
      errors.push(`Baris ${rowNumber}: Part no ${partNo} ganda dengan baris ${seen.get(item.id)}.`);
      return;
    }
    seen.set(item.id, rowNumber);
    if (!/^\d+$/.test(qtyText)) {
      errors.push(`Baris ${rowNumber}: Qty "${qtyText}" harus bilangan bulat 0 atau lebih (tanpa desimal).`);
      return;
    }
    const qty = Number(qtyText);
    if (!Number.isInteger(qty) || qty > 1e9) {
      errors.push(`Baris ${rowNumber}: Qty terlalu besar.`);
      return;
    }
    if (type !== 'opname' && qty <= 0) {
      errors.push(`Baris ${rowNumber}: Qty harus lebih dari 0.`);
      return;
    }
    lines.push({ id: nextLineId(), itemId: item.id, qty: String(qty) });
  });
  if (errors.length) {
    const extra = errors.length > 5 ? ` (+${errors.length - 5} kesalahan lain)` : '';
    return { error: `${errors.slice(0, 5).join(' ')}${extra}` };
  }
  return { lines };
}

export function parseItemImport(text: string): { rows: ItemImportRow[] } | { error: string } {
  const rows = parseCsvRows(text);
  if (!rows.length) return { error: 'File CSV kosong.' };
  const header = rows[0].map(normalHeader);
  const findIndex = (aliases: string[]) => header.findIndex((value) => aliases.includes(value));
  const partIndex = findIndex(ITEM_IMPORT_HEADERS.part);
  const nameIndex = findIndex(ITEM_IMPORT_HEADERS.name);
  const categoryIndex = findIndex(ITEM_IMPORT_HEADERS.category);
  if (partIndex < 0 || nameIndex < 0 || categoryIndex < 0) {
    return { error: 'Header CSV harus memuat kolom Part no, Nama, dan Kategori.' };
  }
  const optionalIndex = (aliases: string[]) => findIndex(aliases);
  const unitIndex = optionalIndex(ITEM_IMPORT_HEADERS.unit);
  const locationIndex = optionalIndex(ITEM_IMPORT_HEADERS.location);
  const customerIndex = optionalIndex(ITEM_IMPORT_HEADERS.customer);
  const supplierIndex = optionalIndex(ITEM_IMPORT_HEADERS.supplier);
  const modelIndex = optionalIndex(ITEM_IMPORT_HEADERS.model);
  const minQtyIndex = optionalIndex(ITEM_IMPORT_HEADERS.minQty);
  const data = rows.slice(1);
  if (!data.length) return { error: 'Tidak ada baris data di CSV.' };
  if (data.length > MAX_ITEM_IMPORT_ROWS)
    return { error: `Maksimal ${MAX_ITEM_IMPORT_ROWS} item per impor. Pecah file menjadi beberapa batch.` };
  const seen = new Map<string, number>();
  const errors: string[] = [];
  const result: ItemImportRow[] = [];
  data.forEach((row, index) => {
    const rowNumber = index + 2;
    const cell = (columnIndex: number) => columnIndex >= 0 ? (row[columnIndex] ?? '').trim() : '';
    const partNo = cell(partIndex).toUpperCase();
    const name = cell(nameIndex);
    const categoryText = cell(categoryIndex).toUpperCase();
    const unit = cell(unitIndex) || 'pcs';
    const location = cell(locationIndex);
    const customer = cell(customerIndex);
    const supplier = cell(supplierIndex);
    const model = cell(modelIndex);
    const minQtyText = cell(minQtyIndex);
    if (!partNo) return errors.push(`Baris ${rowNumber}: Part no kosong.`);
    if (partNo.length > 80) return errors.push(`Baris ${rowNumber}: Part no maksimal 80 karakter.`);
    if (!name) return errors.push(`Baris ${rowNumber}: Nama kosong.`);
    if (name.length > 200) return errors.push(`Baris ${rowNumber}: Nama maksimal 200 karakter.`);
    if (!CATEGORIES.includes(categoryText as Category)) {
      return errors.push(`Baris ${rowNumber}: Kategori "${cell(categoryIndex)}" tidak valid (gunakan FG, HW, RM, atau SP).`);
    }
    if (unit.length > 20) return errors.push(`Baris ${rowNumber}: Satuan maksimal 20 karakter.`);
    if (location.length > 120 || customer.length > 120 || supplier.length > 120) {
      return errors.push(`Baris ${rowNumber}: Customer, Supplier, atau Lokasi maksimal 120 karakter.`);
    }
    if (model.length > 80) return errors.push(`Baris ${rowNumber}: Model maksimal 80 karakter.`);
    if (minQtyText !== '' && !/^\d+$/.test(minQtyText)) {
      return errors.push(`Baris ${rowNumber}: Stok minimum harus bilangan bulat 0 atau lebih.`);
    }
    const minQty = minQtyText === '' ? 0 : Number(minQtyText);
    if (!Number.isInteger(minQty) || minQty > 1e9) return errors.push(`Baris ${rowNumber}: Stok minimum terlalu besar.`);
    if (seen.has(partNo)) return errors.push(`Baris ${rowNumber}: Part no ${partNo} ganda dengan baris ${seen.get(partNo)}.`);
    seen.set(partNo, rowNumber);
    result.push({ partNo, name, category: categoryText as Category, unit, location, customer, supplier, model, minQty });
  });
  if (errors.length) {
    const extra = errors.length > 5 ? ` (+${errors.length - 5} kesalahan lain)` : '';
    return { error: `${errors.slice(0, 5).join(' ')}${extra}` };
  }
  return { rows: result };
}

export function downloadCsv(filename: string, rows: (string | number | null | undefined)[][]) {
  const cell = (value: string | number | null | undefined) => {
    if (typeof value === 'number') return String(value);
    let text = String(value ?? '');
    if (/^\s*[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  };
  const blob = new Blob(['\ufeff' + rows.map((row) => row.map(cell).join(';')).join('\r\n')], {
    type: 'text/csv;charset=utf-8',
  });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
