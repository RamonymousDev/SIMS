import { For, Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import { callServer } from './api';
import LoginView from './LoginView';
import {
  createItem as createItemServer,
  getAccounts,
  getCurrentUser,
  getDashboard,
  getItemHistory,
  getItems,
  getRecentMoves,
  getReport,
  getStockRecap,
  importItems as importItemsServer,
  login as loginUser,
  logout as logoutUser,
  saveAccount,
  submitMove as submitMoveServer,
} from './api.server';
import '@fontsource-variable/inter';
import './style.css';

type Role = 'SuperAdmin' | 'Manager' | 'Leader' | 'Staff';
type Category = 'FG' | 'HW' | 'RM' | 'SP';
type PageId = 'dashboard' | 'items' | 'moves' | 'reports' | 'users' | 'master' | 'import';
type MoveType = 'masuk' | 'keluar' | 'opname';
type ToastTone = 'success' | 'danger' | 'info';

type User = { id: number; username: string; role: Role; categories: string };
type Item = {
  id: number;
  partNo: string;
  name: string;
  category: Category;
  unit: string;
  location: string;
  customer: string;
  supplier: string;
  model: string;
  minQty: number;
  stock: number;
};
type Move = {
  id?: number;
  itemId?: number;
  partNo: string;
  name: string;
  category?: Category;
  customer?: string;
  model?: string;
  type: MoveType;
  qty: number;
  balance: number;
  note: string;
  createdAt: string;
  username: string;
};
type AttentionItem = Item & {
  avgDailyOut: number;
  coverageDays: number | null;
  status: 'habis' | 'rendah' | 'kritis';
};
type RankItem = {
  itemId: number;
  partNo: string;
  name: string;
  category: Category;
  unit: string;
  qty: number;
};
type Dashboard = {
  days: number;
  itemCount: number;
  totalStock: number;
  stockoutCount: number;
  lowCount: number;
  safeCount: number;
  attentionCount: number;
  slowMovingCount: number;
  todayMoveCount: number;
  categories: { category: Category; items: number; low: number; out: number; stock: number }[];
  lowItems: Item[];
  attentionItems: AttentionItem[];
  slowMoving: Item[];
  topOut: RankItem[];
  topIn: RankItem[];
  trend: { date: string; masuk: number; keluar: number }[];
  opname: { count: number; exact: number; abs: number; net: number; accuracy: number | null; lastAt: string | null };
  periodTotals: { masuk: number; keluar: number };
  recentMoves: Move[];
};
type Report = {
  start: string;
  end: string;
  rows: Move[];
  summary: { count: number; masuk: number; keluar: number; opname: number };
};
type StockRecapRow = {
  itemId: number;
  partNo: string;
  name: string;
  category: Category;
  unit: string;
  opening: number;
  masuk: number;
  keluar: number;
  opname: number;
  ending: number;
};
type StockRecap = {
  start: string;
  end: string;
  rows: StockRecapRow[];
  summary: { itemCount: number; opening: number; masuk: number; keluar: number; opname: number; ending: number };
};
type Account = { username: string; role: Role; categories: string; active: number };
type Filters = Record<'partNo' | 'category' | 'name' | 'customer' | 'supplier' | 'model' | 'location' | 'stockMin' | 'stockMax' | 'status', string>;
type DraftUser = { username: string; password: string; role: Role; categories: Category[]; active: boolean };
type MoveLine = { itemId: number | ''; qty: string; id: number };
type ItemImportRow = {
  partNo: string;
  name: string;
  category: Category;
  unit: string;
  location: string;
  customer: string;
  supplier: string;
  model: string;
  minQty: number;
};
type ItemColumnKey = 'partNo' | 'category' | 'name' | 'customer' | 'supplier' | 'model' | 'location' | 'stock' | 'minQty' | 'position' | 'status';

const CATEGORIES: Category[] = ['FG', 'HW', 'RM', 'SP'];
const ITEM_COLUMNS: { key: ItemColumnKey; label: string; className: string; width: number; locked?: boolean }[] = [
  { key: 'partNo', label: 'Part No', className: 'col-part', width: 7.25, locked: true },
  { key: 'category', label: 'Kategori', className: 'col-cat', width: 6 },
  { key: 'name', label: 'Nama', className: 'col-name', width: 9.5 },
  { key: 'customer', label: 'Customer', className: 'col-cust', width: 8 },
  { key: 'supplier', label: 'Supplier', className: 'col-supplier', width: 8 },
  { key: 'model', label: 'Model', className: 'col-model', width: 5.75 },
  { key: 'location', label: 'Lokasi', className: 'col-loc', width: 6.5 },
  { key: 'stock', label: 'Stok', className: 'col-stock', width: 7.75 },
  { key: 'minQty', label: 'Minimum', className: 'col-min', width: 4.25 },
  { key: 'position', label: 'Posisi', className: 'col-pos', width: 5.5 },
  { key: 'status', label: 'Status', className: 'col-status', width: 6.25 },
];
const DASHBOARD_PERIODS = [
  { days: 7, label: 'Harian' },
  { days: 30, label: 'Mingguan' },
  { days: 90, label: 'Bulanan' },
] as const;
const periodLabel = (days: number) => DASHBOARD_PERIODS.find((period) => period.days === days)?.label ?? `${days} hari`;
const CATEGORY_CHART_CLASS: Record<Category, string> = {
  FG: 'cat-chart-fg',
  HW: 'cat-chart-hw',
  RM: 'cat-chart-rm',
  SP: 'cat-chart-sp',
};
const TYPE_LABEL: Record<MoveType, string> = { masuk: 'Masuk', keluar: 'Keluar', opname: 'Opname' };
const TYPE_TONE: Record<MoveType, string> = { masuk: 'success', keluar: '', opname: 'info' };
const PAGES: {
  id: PageId;
  label: string;
  short: string;
  title: string;
  icon: string;
  badge?: boolean;
  admin?: boolean;
  manager?: boolean;
  hideTab?: boolean;
  hiddenNav?: boolean;
}[] = [
  { id: 'dashboard', label: 'Dashboard', short: 'Dashboard', title: 'Dashboard', icon: 'grid' },
  { id: 'items', label: 'Stok', short: 'Stok', title: 'Stok', icon: 'archive', badge: true },
  { id: 'moves', label: 'Mutasi', short: 'Mutasi', title: 'Mutasi', icon: 'arrows' },
  { id: 'master', label: 'Master Item', short: 'Master', title: 'Master Item', icon: 'archive', manager: true, hideTab: true },
  { id: 'import', label: 'Import Item', short: 'Import', title: 'Import Item', icon: 'upload', manager: true, hideTab: true, hiddenNav: true },
  { id: 'reports', label: 'Laporan', short: 'Laporan', title: 'Laporan', icon: 'chart' },
  { id: 'users', label: 'Pengguna', short: 'Pengguna', title: 'Pengguna', icon: 'users', admin: true },
];
const canManageItems = (role: Role | undefined) => role === 'SuperAdmin' || role === 'Manager';

const paths: Record<string, string[]> = {
  grid: [
    'M3.75 6C3.75 4.757 4.757 3.75 6 3.75h2.25c1.243 0 2.25 1.007 2.25 2.25v2.25c0 1.243-1.007 2.25-2.25 2.25H6c-1.243 0-2.25-1.007-2.25-2.25V6Z',
    'M13.5 6c0-1.243 1.007-2.25 2.25-2.25H18c1.243 0 2.25 1.007 2.25 2.25v2.25c0 1.243-1.007 2.25-2.25 2.25h-2.25c-1.243 0-2.25-1.007-2.25-2.25V6Z',
    'M3.75 15.75c0-1.243 1.007-2.25 2.25-2.25h2.25c1.243 0 2.25 1.007 2.25 2.25V18c0 1.243-1.007 2.25-2.25 2.25H6c-1.243 0-2.25-1.007-2.25-2.25v-2.25Z',
    'M13.5 15.75c0-1.243 1.007-2.25 2.25-2.25H18c1.243 0 2.25 1.007 2.25 2.25V18c0 1.243-1.007 2.25-2.25 2.25h-2.25c-1.243 0-2.25-1.007-2.25-2.25v-2.25Z',
  ],
  archive: ['M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125V4.875c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125ZM4.5 7.5l.625 10.632c.07 1.19 1.055 2.118 2.247 2.118h9.256c1.192 0 2.177-.929 2.247-2.118L19.5 7.5M10 11.25h4'],
  arrows: ['M7.5 21 3 16.5l4.5-4.5M3 16.5h13.5M16.5 3 21 7.5 16.5 12M21 7.5H7.5'],
  chart: ['M3 13.125c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25C3.504 21 3 20.496 3 19.875v-6.75ZM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25c-.621 0-1.125-.504-1.125-1.125V8.625ZM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25c-.621 0-1.125-.504-1.125-1.125V4.125Z'],
  users: ['M15 19.128c.833.242 1.714.372 2.625.372 1.479 0 2.878-.342 4.121-.952a2.1 2.1 0 0 0 .004-.173 3.375 3.375 0 0 0-7.161-2.32M15 19.128a8.6 8.6 0 0 1-1.036-3.073M15 19.128A12.7 12.7 0 0 1 8.625 21c-2.332 0-4.513-.645-6.374-1.766A3.375 3.375 0 0 1 8.625 12.75c2.408 0 4.504 1.335 5.589 3.305M12 6.375a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0Zm8.25 2.25a2.625 2.625 0 1 1-5.25 0 2.625 2.625 0 0 1 5.25 0Z'],
  plus: ['M12 4.5v15M19.5 12h-15'],
  close: ['M6 18 18 6M6 6l12 12'],
  menu: ['M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5'],
  chevron: ['m19.5 8.25-7.5 7.5-7.5-7.5'],
  check: ['m9 12.75 2.25 2.25L15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z'],
  warning: ['M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.375 1.949 3.375h14.708c1.732 0 2.815-1.875 1.949-3.375L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.008v.008H12v-.008Z'],
  search: ['m21 21-5.197-5.197m1.447-5.303a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z'],
  upload: ['M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 7.5 7.5 12M12 7.5V18'],
  info: ['M11.25 11.25l.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z'],
  columns: ['M3.75 6A2.25 2.25 0 0 1 6 3.75h2.25A2.25 2.25 0 0 1 10.5 6v2.25a2.25 2.25 0 0 1-2.25 2.25H6a2.25 2.25 0 0 1-2.25-2.25V6ZM3.75 15.75A2.25 2.25 0 0 1 6 13.5h2.25a2.25 2.25 0 0 1 2.25 2.25V18a2.25 2.25 0 0 1-2.25 2.25H6A2.25 2.25 0 0 1 3.75 18v-2.25ZM13.5 6a2.25 2.25 0 0 1 2.25-2.25H18A2.25 2.25 0 0 1 20.25 6v2.25A2.25 2.25 0 0 1 18 10.5h-2.25a2.25 2.25 0 0 1-2.25-2.25V6ZM13.5 15.75a2.25 2.25 0 0 1 2.25-2.25H18a2.25 2.25 0 0 1 2.25 2.25V18A2.25 2.25 0 0 1 18 20.25h-2.25A2.25 2.25 0 0 1 13.5 18v-2.25Z'],
};

function Icon(props: { name: string; class?: string }) {
  return (
    <svg class={props.class ?? 'icon'} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <For each={paths[props.name] ?? []}>{(d) => <path d={d} />}</For>
    </svg>
  );
}

const fmt = (n: number) => Number(n).toLocaleString('id-ID', { maximumFractionDigits: 0 });
const fmtWhen = (value: string) =>
  new Date(value.replace(' ', 'T') + 'Z').toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
const fmtDate = (value: string) =>
  new Date(`${value}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
const fmtShortDate = (value: string) =>
  new Date(`${value}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
const todayStr = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
const MAX_REPORT_DAYS = 92;
const MAX_MOVE_LINES = 50;
const MAX_IMPORT_BYTES = 256 * 1024;
const MAX_ITEM_IMPORT_ROWS = 300;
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
const reportDayCount = (start: string, end: string) => {
  const [sy, sm, sd] = start.split('-').map(Number);
  const [ey, em, ed] = end.split('-').map(Number);
  return Math.round((Date.UTC(ey, em - 1, ed) - Date.UTC(sy, sm - 1, sd)) / 86400000) + 1;
};

let lineCounter = 0;
const nextLineId = () => Date.now() * 1000 + (lineCounter++ % 1000);
const normalHeader = (value: string) => value.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

function parseCsvRows(text: string): string[][] {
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

function parseMoveImport(text: string, type: MoveType, available: Item[]): { lines: MoveLine[] } | { error: string } {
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
function parseItemImport(text: string): { rows: ItemImportRow[] } | { error: string } {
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
const isLow = (item: Item) => item.stock < item.minQty;
const typeLabel = (type: MoveType) => TYPE_LABEL[type] ?? type;
const attentionStatusLabel = (status: AttentionItem['status']) =>
  status === 'habis' ? 'Habis' : status === 'rendah' ? 'Rendah' : 'Segera habis';

const emptyFilters = (): Filters => ({
  partNo: '',
  category: '',
  name: '',
  customer: '',
  supplier: '',
  model: '',
  location: '',
  stockMin: '',
  stockMax: '',
  status: '',
});
const blankUser = (): DraftUser => ({ username: '', password: '', role: 'Staff', categories: [], active: true });

export default function App() {
  const [sessionLoading, setSessionLoading] = createSignal(true);
  const [me, setMe] = createSignal<User | null>(null);
  const [page, setPage] = createSignal<PageId>('dashboard');
  const [items, setItems] = createSignal<Item[]>([]);
  const [dashboard, setDashboard] = createSignal<Dashboard | null>(null);
  const [dashboardDays, setDashboardDays] = createSignal<7 | 30 | 90>(30);
  const [dashboardLoading, setDashboardLoading] = createSignal(false);
  const [recentMoves, setRecentMoves] = createSignal<Move[]>([]);
  const [accounts, setAccounts] = createSignal<Account[]>([]);
  const [filters, setFilters] = createSignal<Filters>(emptyFilters());
  const [hiddenColumns, setHiddenColumns] = createSignal<ItemColumnKey[]>([]);
  const [columnPanelOpen, setColumnPanelOpen] = createSignal(false);
  const [loginError, setLoginError] = createSignal('');
  const [itemError, setItemError] = createSignal('');
  const [masterSearch, setMasterSearch] = createSignal('');
  const [itemImportRows, setItemImportRows] = createSignal<ItemImportRow[]>([]);
  const [itemImportFileName, setItemImportFileName] = createSignal('');
  const [itemImportError, setItemImportError] = createSignal('');
  const [itemImporting, setItemImporting] = createSignal(false);
  const [moveError, setMoveError] = createSignal('');
  const [userError, setUserError] = createSignal('');
  const [userErrorOk, setUserErrorOk] = createSignal(false);
  const [toast, setToast] = createSignal<{ text: string; tone: ToastTone } | null>(null);
  const [theme, setTheme] = createSignal<'light' | 'dark'>('light');
  const [collapsed, setCollapsed] = createSignal(false);
  const [navOpen, setNavOpen] = createSignal(false);
  const [compactNav, setCompactNav] = createSignal(false);
  const [selectedItem, setSelectedItem] = createSignal<Item | null>(null);
  const [history, setHistory] = createSignal<Move[]>([]);
  const [historyLoading, setHistoryLoading] = createSignal(false);
  const [moveType, setMoveType] = createSignal<MoveType>('masuk');
  const [moveNote, setMoveNote] = createSignal('');
  const [lines, setLines] = createSignal<MoveLine[]>([]);
  const [batchKey, setBatchKey] = createSignal<string | null>(null);
  const [savingMove, setSavingMove] = createSignal(false);
  const [savingItem, setSavingItem] = createSignal(false);
  const [savingUser, setSavingUser] = createSignal(false);
  const [reportMode, setReportMode] = createSignal<'recap' | 'moves'>('recap');
  const [reportStart, setReportStart] = createSignal(todayStr());
  const [reportEnd, setReportEnd] = createSignal('');
  const [report, setReport] = createSignal<Report | null>(null);
  const [reportError, setReportError] = createSignal('');
  const [reportLoading, setReportLoading] = createSignal(false);
  const [recap, setRecap] = createSignal<StockRecap | null>(null);
  const [recapError, setRecapError] = createSignal('');
  const [recapLoading, setRecapLoading] = createSignal(false);
  const [userDraft, setUserDraft] = createSignal<DraftUser>(blankUser());
  const [itemDialogOpen, setItemDialogOpen] = createSignal(false);
  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  let itemDialog!: HTMLDialogElement;
  let sidebarRef: HTMLElement | undefined;
  let sheetRef: HTMLElement | undefined;
  let navToggle: HTMLButtonElement | undefined;
  let moveImportInput: HTMLInputElement | undefined;
  let itemImportInput: HTMLInputElement | undefined;
  let sheetTrigger: HTMLElement | null = null;

  const sheetOpen = () => selectedItem() !== null;
  const sidebarInert = () => sheetOpen() || (compactNav() && !navOpen());
  const contentInert = () => sheetOpen() || (compactNav() && navOpen());
  const visiblePages = createMemo(() => PAGES.filter((entry) =>
    !entry.hiddenNav &&
    (!entry.admin || me()?.role === 'SuperAdmin') &&
    (!entry.manager || canManageItems(me()?.role))));
  const masterItems = createMemo(() => {
    const query = masterSearch().trim().toLowerCase();
    if (!query) return items();
    return items().filter((item) =>
      [item.partNo, item.name, item.category, item.supplier, item.customer, item.model, item.location]
        .some((value) => value.toLowerCase().includes(query)));
  });
  const allowedCategories = createMemo(() => {
    const user = me();
    if (!user) return CATEGORIES;
    const scoped = user.categories.split(',').filter(Boolean);
    if (user.role === 'Staff') return CATEGORIES.filter((category) => scoped.includes(category));
    if (user.role === 'Leader' && scoped.length) return CATEGORIES.filter((category) => scoped.includes(category));
    return CATEGORIES;
  });
  const visibleItems = createMemo(() => {
    const f = filters();
    const norm = (value: string) => value.trim().toLowerCase();
    return items().filter((item) => {
      if (f.partNo && !norm(item.partNo).includes(norm(f.partNo))) return false;
      if (f.category && item.category !== f.category) return false;
      if (f.name && !norm(item.name).includes(norm(f.name))) return false;
      if (f.customer && !norm(item.customer).includes(norm(f.customer))) return false;
      if (f.supplier && !norm(item.supplier).includes(norm(f.supplier))) return false;
      if (f.model && !norm(item.model).includes(norm(f.model))) return false;
      if (f.location && !norm(item.location).includes(norm(f.location))) return false;
      const min = f.stockMin.trim() === '' ? null : Number(f.stockMin);
      const max = f.stockMax.trim() === '' ? null : Number(f.stockMax);
      if (min !== null && Number.isFinite(min) && item.stock < min) return false;
      if (max !== null && Number.isFinite(max) && item.stock > max) return false;
      if (f.status === 'low' && !isLow(item)) return false;
      if (f.status === 'safe' && isLow(item)) return false;
      return true;
    });
  });
  const hiddenColumnSet = createMemo(() => new Set(hiddenColumns()));
  const isColumnVisible = (key: ItemColumnKey) => !hiddenColumnSet().has(key);
  const visibleColumnCount = createMemo(() => ITEM_COLUMNS.filter((column) => isColumnVisible(column.key)).length);
  const visibleTableMinWidth = createMemo(() =>
    ITEM_COLUMNS.filter((column) => isColumnVisible(column.key)).reduce((sum, column) => sum + column.width, 0),
  );

  function persistHiddenColumns(next: ItemColumnKey[]) {
    setHiddenColumns(next);
    try {
      localStorage.setItem('sims-stock-columns', JSON.stringify(next));
    } catch {
      // abaikan jika penyimpanan browser tidak tersedia
    }
  }

  function toggleColumn(key: ItemColumnKey, visible: boolean) {
    if (key === 'partNo') return;
    setHiddenColumns((current) => {
      const next = visible
        ? current.filter((entry) => entry !== key)
        : current.includes(key) ? current : [...current, key];
      try {
        localStorage.setItem('sims-stock-columns', JSON.stringify(next));
      } catch {
        // abaikan jika penyimpanan browser tidak tersedia
      }
      return next;
    });
  }

  function showAllColumns() {
    persistHiddenColumns([]);
  }

  function dismissToast() {
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = undefined;
    setToast(null);
  }

  function notify(text: string, tone: ToastTone = 'success') {
    setToast({ text, tone });
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastTimer = undefined;
      setToast(null);
    }, tone === 'danger' ? 6500 : 5000);
  }

  function setThemeMode(next: 'light' | 'dark', persist = true) {
    setTheme(next);
    document.documentElement.dataset.theme = next;
    if (persist) {
      try {
        localStorage.setItem('lg-theme', next);
      } catch {
        notify('Tema tidak dapat disimpan di browser ini.', 'danger');
      }
    }
  }

  async function loadItems() {
    const result = await callServer(getItems());
    setItems(result);
    return result;
  }

  let dashboardRequest = 0;

  async function loadDashboard(days: 7 | 30 | 90 = dashboardDays()) {
    const request = ++dashboardRequest;
    setDashboardLoading(true);
    try {
      const result = await callServer(getDashboard({ days }));
      if (request === dashboardRequest) setDashboard(result);
    } finally {
      if (request === dashboardRequest) setDashboardLoading(false);
    }
  }

  function changeDashboardDays(days: 7 | 30 | 90) {
    if (dashboardDays() === days) return;
    setDashboardDays(days);
    void loadDashboard(days);
  }

  async function loadRecentMoves() {
    setRecentMoves(await callServer(getRecentMoves(12)));
  }

  async function loadAccounts() {
    setAccounts(await callServer(getAccounts()));
  }

  function canOpenPage(entry: (typeof PAGES)[number] | undefined) {
    if (!entry) return false;
    if (entry.admin && me()?.role !== 'SuperAdmin') return false;
    if (entry.manager && !canManageItems(me()?.role)) return false;
    return true;
  }

  function go(next: PageId) {
    if (!canOpenPage(PAGES.find((entry) => entry.id === next))) next = 'dashboard';
    setNavOpen(false);
    setPage(next);
    if (window.location.hash !== `#${next}`) window.location.hash = next;
  }

  function routeFromHash(): PageId {
    const candidate = window.location.hash.slice(1) as PageId;
    const next = canOpenPage(PAGES.find((entry) => entry.id === candidate)) ? candidate : 'dashboard';
    setPage(next);
    if (next !== candidate && window.location.hash) window.history.replaceState(null, '', '#dashboard');
    return next;
  }

  function closeNav(restoreFocus = false) {
    if (!navOpen()) return;
    setNavOpen(false);
    if (restoreFocus) requestAnimationFrame(() => navToggle?.focus());
  }

  async function refreshPageData(next = page()) {
    if (!me()) return;
    if (next === 'dashboard') {
      await loadDashboard();
    } else if (next === 'items' || next === 'master') {
      await loadItems();
    } else if (next === 'moves') {
      await Promise.all([loadItems(), loadRecentMoves()]);
      if (!lines().length && items().length) setLines([{ id: nextLineId(), itemId: items()[0].id, qty: '' }]);
    } else if (next === 'reports') {
      if (!reportStart()) setReportStart(todayStr());
      if (reportMode() === 'recap') await runStockRecap();
      else await runReport();
    } else if (next === 'users' && me()?.role === 'SuperAdmin') {
      await loadAccounts();
    }
  }

  async function openItem(item: Item, trigger?: HTMLElement) {
    sheetTrigger = trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    setSelectedItem(item);
    requestAnimationFrame(() => sheetRef?.focus());
    setHistory([]);
    setHistoryLoading(true);
    try {
      setHistory(await callServer(getItemHistory(item.id)));
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Riwayat mutasi gagal dimuat.', 'danger');
    } finally {
      setHistoryLoading(false);
    }
  }

  function closeItem() {
    if (!selectedItem()) return;
    const trigger = sheetTrigger;
    sheetTrigger = null;
    setSelectedItem(null);
    if (trigger?.isConnected) requestAnimationFrame(() => trigger.focus());
  }

  function openItemForm() {
    setItemError('');
    setItemDialogOpen(true);
    requestAnimationFrame(() => itemDialog?.showModal());
  }

  function closeItemForm() {
    setItemDialogOpen(false);
    if (itemDialog?.open) itemDialog.close();
  }

  function resetMoveForm() {
    setMoveType('masuk');
    setMoveNote('');
    setBatchKey(null);
    setMoveError('');
    setLines(items().length ? [{ id: nextLineId(), itemId: items()[0].id, qty: '' }] : []);
  }

  function addMoveLine() {
    if (!items().length) return notify('Tambahkan item terlebih dahulu.', 'danger');
    if (lines().length >= MAX_MOVE_LINES) return notify(`Maksimal ${MAX_MOVE_LINES} baris per mutasi.`, 'danger');
    setLines((current) => [...current, { id: nextLineId(), itemId: items()[0].id, qty: '' }]);
    setBatchKey(null);
  }

  async function handleMoveImport(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      const message = 'Ukuran file CSV maksimal 256 KB.';
      setMoveError(message);
      notify(message, 'danger');
      return;
    }
    try {
      const result = parseMoveImport(await file.text(), moveType(), items());
      if ('error' in result) {
        setMoveError(result.error);
        notify(result.error, 'danger');
        return;
      }
      setLines(result.lines);
      setBatchKey(null);
      setMoveError('');
      notify(`${result.lines.length} baris diimpor dari ${file.name}. Periksa lalu simpan.`, 'info');
    } catch {
      const message = 'File tidak dapat dibaca. Pastikan formatnya CSV.';
      setMoveError(message);
      notify(message, 'danger');
    }
  }

  function downloadMoveTemplate() {
    const header = moveType() === 'opname' ? ['Part no', 'Stok fisik'] : ['Part no', 'Qty'];
    downloadCsv(`template-mutasi-${moveType()}.csv`, [header]);
    notify('Template CSV diunduh.');
  }

  function downloadItemTemplate() {
    downloadCsv('template-import-item.csv', [[
      'Part no', 'Nama', 'Kategori', 'Satuan', 'Customer', 'Supplier', 'Model', 'Lokasi', 'Stok minimum',
    ]]);
    notify('Template import item diunduh.');
  }

  function clearItemImport() {
    setItemImportRows([]);
    setItemImportFileName('');
    setItemImportError('');
  }

  async function handleItemImport(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      const message = 'Ukuran file CSV maksimal 256 KB.';
      clearItemImport();
      setItemImportError(message);
      notify(message, 'danger');
      return;
    }
    try {
      const result = parseItemImport(await file.text());
      if ('error' in result) {
        clearItemImport();
        setItemImportError(result.error);
        notify(result.error, 'danger');
        return;
      }
      setItemImportRows(result.rows);
      setItemImportFileName(file.name);
      setItemImportError('');
      notify(`${result.rows.length} item siap diimpor. Periksa pratinjau lalu klik Import.`, 'info');
    } catch {
      const message = 'File tidak dapat dibaca. Pastikan formatnya CSV.';
      clearItemImport();
      setItemImportError(message);
      notify(message, 'danger');
    }
  }

  async function submitItemImport() {
    const rows = itemImportRows();
    if (!rows.length) return notify('Pilih file CSV berisi daftar item terlebih dahulu.', 'danger');
    if (itemImporting()) return;
    setItemImporting(true);
    setItemImportError('');
    try {
      const result = await callServer(importItemsServer({ rows }));
      clearItemImport();
      await Promise.all([loadItems(), loadDashboard()]);
      notify(`${result.imported} item berhasil diimpor.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Item gagal diimpor.';
      setItemImportError(message);
      notify(message, 'danger');
    } finally {
      setItemImporting(false);
    }
  }

  function reportRangeError(): string | null {
    const start = reportStart();
    const end = reportEnd() || start;
    if (!start) return 'Tanggal mulai wajib diisi.';
    if (end < start) return 'Tanggal akhir tidak boleh sebelum tanggal mulai.';
    if (reportDayCount(start, end) > MAX_REPORT_DAYS) return `Rentang laporan maksimal ${MAX_REPORT_DAYS} hari.`;
    return null;
  }

  async function runReport() {
    const start = reportStart();
    const end = reportEnd() || start;
    setReportError('');
    const validation = reportRangeError();
    if (validation) return setReportError(validation);
    setReportLoading(true);
    try {
      setReport(await callServer(getReport({ start, end })));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Laporan gagal dimuat.';
      setReport(null);
      setReportError(message);
      notify(message, 'danger');
    } finally {
      setReportLoading(false);
    }
  }

  async function runStockRecap() {
    const start = reportStart();
    const end = reportEnd() || start;
    setRecapError('');
    const validation = reportRangeError();
    if (validation) return setRecapError(validation);
    setRecapLoading(true);
    try {
      setRecap(await callServer(getStockRecap({ start, end })));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Rekap stok gagal dimuat.';
      setRecap(null);
      setRecapError(message);
      notify(message, 'danger');
    } finally {
      setRecapLoading(false);
    }
  }

  function switchReportMode(mode: 'recap' | 'moves') {
    setReportMode(mode);
    if (mode === 'recap') void runStockRecap();
    else void runReport();
  }

  function downloadCsv(filename: string, rows: (string | number | null | undefined)[][]) {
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

  function exportItemsCsv() {
    downloadCsv('stok.csv', [
      ['Part no', 'Nama', 'Kategori', 'Customer', 'Supplier', 'Model', 'Lokasi', 'Satuan', 'Stok', 'Minimum', 'Status'],
      ...visibleItems().map((item) => [
        item.partNo, item.name, item.category, item.customer, item.supplier, item.model, item.location,
        item.unit, item.stock, item.minQty, isLow(item) ? 'Rendah' : 'Aman',
      ]),
    ]);
    notify('CSV stok diunduh.');
  }

  function exportReportCsv() {
    const data = report();
    if (!data) return notify('Tampilkan laporan terlebih dahulu.', 'danger');
    const range = data.end !== data.start ? `${data.start}_${data.end}` : data.start;
    downloadCsv(`laporan-${range}.csv`, [
      ['Waktu', 'Part no', 'Nama', 'Kategori', 'Customer', 'Model', 'Jenis', 'Qty', 'Saldo', 'Keterangan', 'User'],
      ...data.rows.map((row) => [
        fmtWhen(row.createdAt), row.partNo, row.name, row.category ?? '', row.customer ?? '',
        row.model ?? '', typeLabel(row.type), row.qty, row.balance, row.note, row.username,
      ]),
    ]);
    notify('CSV laporan diunduh.');
  }

  function exportStockRecapCsv() {
    const data = recap();
    if (!data) return notify('Tampilkan rekap stok terlebih dahulu.', 'danger');
    const range = data.end !== data.start ? `${data.start}_${data.end}` : data.start;
    downloadCsv(`rekap-stok-${range}.csv`, [
      ['Part no', 'Nama', 'Kategori', 'Satuan', 'Stock Awal', 'Masuk', 'Keluar', 'Opname', 'Stock Akhir'],
      ...data.rows.map((row) => [
        row.partNo, row.name, row.category, row.unit,
        row.opening, row.masuk, row.keluar, row.opname, row.ending,
      ]),
      ['TOTAL', '', '', '', data.summary.opening, data.summary.masuk, data.summary.keluar, data.summary.opname, data.summary.ending],
    ]);
    notify('CSV rekap stok diunduh.');
  }

  function exportActiveReportCsv() {
    if (reportMode() === 'recap') exportStockRecapCsv();
    else exportReportCsv();
  }

  async function submitLogin(event: SubmitEvent) {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    const values = new FormData(form);
    setLoginError('');
    try {
      await callServer(loginUser({ username: values.get('username'), password: values.get('password') }));
      const current = await callServer(getCurrentUser());
      setMe(current);
      const initialPage = window.location.hash.slice(1) as PageId;
      const initialEntry = PAGES.find((entry) => entry.id === initialPage);
      const next = initialEntry
        && (!initialEntry.admin || current.role === 'SuperAdmin')
        && (!initialEntry.manager || canManageItems(current.role))
        ? initialPage : 'dashboard';
      setPage(next);
      await Promise.all([loadItems(), loadDashboard()]);
      if (next === 'users' && current.role === 'SuperAdmin') await loadAccounts();
      if (next === 'moves') await loadRecentMoves();
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : 'Gagal masuk.');
    }
  }

  async function logout() {
    try {
      await callServer(logoutUser());
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Gagal keluar.', 'danger');
    } finally {
      setMe(null);
      setDashboard(null);
      setItems([]);
      setAccounts([]);
      setPage('dashboard');
      setNavOpen(false);
      setSelectedItem(null);
      window.history.replaceState(null, '', window.location.pathname);
    }
  }

  async function submitItem(event: SubmitEvent) {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    const values = new FormData(form);
    setSavingItem(true);
    setItemError('');
    try {
      await callServer(createItemServer({
        partNo: values.get('partNo'),
        name: values.get('name'),
        category: values.get('category'),
        customer: values.get('customer'),
        supplier: values.get('supplier'),
        model: values.get('model'),
        unit: values.get('unit'),
        location: values.get('location'),
        minQty: Number(values.get('minQty') || 0),
      }));
      form.reset();
      closeItemForm();
      await Promise.all([loadItems(), loadDashboard()]);
      notify('Item ditambahkan.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Item gagal disimpan.';
      setItemError(message);
      notify(message, 'danger');
    } finally {
      setSavingItem(false);
    }
  }

  async function submitMove(event: SubmitEvent) {
    event.preventDefault();
    setMoveError('');
    const currentLines = lines();
    if (!currentLines.length || currentLines.some((line) => line.itemId === '' || line.qty === '')) {
      return setMoveError('Lengkapi minimal 1 baris item dan jumlahnya.');
    }
    const invalidQty = currentLines.some((line) => {
      const qty = Number(line.qty);
      return !Number.isInteger(qty) || qty < 0 || (moveType() !== 'opname' && qty <= 0);
    });
    if (invalidQty) {
      return setMoveError('Qty harus bilangan bulat (tanpa desimal). Masuk/keluar minimal 1, opname minimal 0.');
    }
    const key = batchKey() ?? crypto.randomUUID();
    setBatchKey(key);
    setSavingMove(true);
    try {
      await callServer(submitMoveServer({
        key,
        type: moveType(),
        note: moveNote(),
        lines: currentLines.map((line) => ({ itemId: Number(line.itemId), qty: Number(line.qty) })),
      }));
      resetMoveForm();
      await Promise.all([loadItems(), loadRecentMoves()]);
      notify(`${currentLines.length} baris tercatat.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Mutasi gagal disimpan.';
      setMoveError(message);
      notify(message, 'danger');
    } finally {
      setSavingMove(false);
    }
  }

  function selectAccount(account: Account) {
    setUserDraft({
      username: account.username,
      password: '',
      role: account.role,
      categories: account.categories ? account.categories.split(',') as Category[] : [],
      active: Boolean(account.active),
    });
    setUserError('');
  }

  function resetUserDraft() {
    setUserDraft(blankUser());
    setUserError('');
  }

  async function submitUser(event: SubmitEvent) {
    event.preventDefault();
    const draft = userDraft();
    setSavingUser(true);
    setUserError('');
    setUserErrorOk(false);
    try {
      await callServer(saveAccount({
        ...draft,
        categories: draft.role === 'Staff' || draft.role === 'Leader' ? draft.categories : [],
      }));
      resetUserDraft();
      setUserError('Akun tersimpan.');
      setUserErrorOk(true);
      notify('Akun tersimpan.');
      await loadAccounts();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Akun gagal disimpan.';
      setUserError(message);
      notify(message, 'danger');
    } finally {
      setSavingUser(false);
    }
  }

  onSettled(() => {
    let savedTheme: string | null = null;
    try {
      savedTheme = localStorage.getItem('lg-theme');
    } catch {
      savedTheme = null;
    }
    setThemeMode(savedTheme === 'dark' || (!savedTheme && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light', false);
    try {
      const savedColumns = JSON.parse(localStorage.getItem('sims-stock-columns') ?? '[]');
      if (Array.isArray(savedColumns)) {
        const validKeys = new Set(ITEM_COLUMNS.filter((column) => !column.locked).map((column) => column.key));
        setHiddenColumns(savedColumns.filter((key): key is ItemColumnKey => typeof key === 'string' && validKeys.has(key as ItemColumnKey)));
      }
    } catch {
      setHiddenColumns([]);
    }

    const navQuery = matchMedia('(max-width: 1023px)');
    const syncNavQuery = () => {
      setCompactNav(navQuery.matches);
      if (!navQuery.matches) setNavOpen(false);
    };
    syncNavQuery();
    navQuery.addEventListener('change', syncNavQuery);
    const handleHash = () => {
      const next = routeFromHash();
      void refreshPageData(next);
    };
    window.addEventListener('hashchange', handleHash);
    void (async () => {
      try {
        const current = await callServer(getCurrentUser());
        setMe(current);
        const next = routeFromHash();
        await Promise.all([loadItems(), loadDashboard()]);
        if (next === 'users' && current.role === 'SuperAdmin') await loadAccounts();
        if (next === 'moves') await loadRecentMoves();
      } catch (error) {
        const status = (error as Error & { status?: number }).status;
        if (status !== 401) notify(error instanceof Error ? error.message : 'Gagal memuat sesi.', 'danger');
        setMe(null);
      } finally {
        setSessionLoading(false);
      }
    })();
    return () => {
      window.removeEventListener('hashchange', handleHash);
      navQuery.removeEventListener('change', syncNavQuery);
    };
  });

  createEffect(
    () => compactNav() && navOpen(),
    (open) => {
      if (!open) return;
      requestAnimationFrame(() => sidebarRef?.querySelector<HTMLElement>('button')?.focus());
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape' && !event.defaultPrevented) {
          event.preventDefault();
          closeNav(true);
        }
      };
      document.addEventListener('keydown', onKeyDown);
      return () => document.removeEventListener('keydown', onKeyDown);
    },
  );

  createEffect(
    () => sheetOpen(),
    (open) => {
      if (!open) return;
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          closeItem();
          return;
        }
        if (event.key !== 'Tab' || !sheetRef) return;
        const focusable = [...sheetRef.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
          .filter((element) => !element.hasAttribute('disabled') && !element.hidden);
        if (!focusable.length) {
          event.preventDefault();
          sheetRef.focus();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement;
        if (event.shiftKey) {
          if (active === first || active === sheetRef || !sheetRef.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (active === last || active === sheetRef || !sheetRef.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      };
      document.addEventListener('keydown', onKeyDown);
      return () => document.removeEventListener('keydown', onKeyDown);
    },
  );

  const recentForDashboard = createMemo(() => dashboard()?.recentMoves ?? []);
  const userRoleOptions: Role[] = ['Staff', 'Leader', 'Manager', 'SuperAdmin'];

  return (
    <Show when={!sessionLoading()} fallback={<main class="login-view"><p class="text-ui-callout text-ink-2">Memuat SIMS…</p></main>}>
      <Show
        when={me()}
        fallback={<LoginView error={loginError()} onSubmit={submitLogin} />}
      >
        <div
          class="lg-root lg-app"
          data-density="product"
          data-sidebar={collapsed() ? 'collapsed' : 'expanded'}
          data-sidebar-open={navOpen() ? '' : undefined}
        >
          <aside class="lg-glass lg-glass--thick lg-app__sidebar" id="sidebar" aria-label="Navigasi utama" ref={sidebarRef} inert={sidebarInert()}>
            <div class="sidebar-head">
              <div class="brand">
                <Icon name="archive" class="icon brand-icon" />
                <span class="brand-name lg-sidebar__label">SIMS</span>
              </div>
              <button type="button" class="lg-toolbar__btn lg-hit lg-press only-mobile" aria-label="Tutup navigasi" onClick={() => closeNav(true)}>
                <Icon name="close" />
              </button>
            </div>
            <nav class="sidebar-nav" aria-label="Navigasi halaman">
              <div class="lg-sidebar__section-title">Menu</div>
              <ul class="sidebar-list">
                <For each={visiblePages()}>
                  {(entry) => (
                    <li>
                      <button type="button" class="lg-sidebar__item nav-item" data-page={entry.id} aria-current={page() === entry.id || (entry.id === 'master' && page() === 'import') ? 'page' : undefined} onClick={() => go(entry.id)}>
                        <Icon name={entry.icon} />
                        <span class="lg-sidebar__label nav-label">{entry.label}</span>
                        <Show when={entry.badge}><span class="lg-sidebar__badge text-ui-subhead tabular text-ink-2">{items().length}</span></Show>
                      </button>
                    </li>
                  )}
                </For>
              </ul>
            </nav>
            <div class="sidebar-footer">
              <div class="account">
                <span class="avatar" aria-hidden="true">{me()?.username.slice(0, 1).toUpperCase()}</span>
                <div class="account-text lg-sidebar__label">
                  <span class="text-ui-headline truncate">{me()?.username}</span>
                  <span class="text-ui-caption text-ink-2 truncate">{me()?.role}{me()?.categories ? ` · ${me()?.categories.replace(/,/g, ', ')}` : ''}</span>
                </div>
              </div>
              <button type="button" class="btn btn-ghost btn-sm logout-btn" onClick={logout}>
                <span aria-hidden="true">↪</span><span class="lg-sidebar__label">Keluar</span>
              </button>
            </div>
          </aside>
          <div class="lg-app__scrim" hidden={!navOpen()} onClick={() => closeNav(true)} />

          <div class="lg-app__main" inert={contentInert()}>
            <header class="lg-toolbar" id="toolbar">
              <button type="button" class="lg-toolbar__btn lg-hit lg-press only-mobile" ref={navToggle} aria-label="Buka navigasi" aria-expanded={navOpen() ? 'true' : 'false'} onClick={() => { setNavOpen(true); }}>
                <Icon name="menu" />
              </button>
              <button type="button" class="lg-toolbar__btn lg-hit lg-press only-desktop" aria-label={collapsed() ? 'Perluas sidebar' : 'Ciutkan sidebar'} aria-pressed={collapsed() ? 'true' : 'false'} onClick={() => { setCollapsed((value) => !value); }}>
                <span aria-hidden="true">☷</span>
              </button>
              <h1 class="text-ui-title-2 toolbar-title">{PAGES.find((entry) => entry.id === page())?.title}</h1>
              <div class="toolbar-actions">
                <div class="lg-toolbar__group lg-glass" role="group" aria-label="Tampilan dan data">
                  <button type="button" class="lg-toolbar__btn lg-hit lg-press theme-btn" aria-label={theme() === 'dark' ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'} title="Ganti tema" onClick={() => setThemeMode(theme() === 'dark' ? 'light' : 'dark')}>
                    <span class="icon icon-sun" aria-hidden="true">☼</span><span class="icon icon-moon" aria-hidden="true">◐</span>
                  </button>
                  <Show when={page() === 'items' || page() === 'reports'}>
                    <button type="button" class="lg-toolbar__btn lg-hit lg-press" aria-label={page() === 'reports' ? (reportMode() === 'recap' ? 'Unduh CSV rekap stok' : 'Unduh CSV laporan') : 'Unduh CSV stok'} title="Unduh CSV" onClick={() => { if (page() === 'reports') exportActiveReportCsv(); else exportItemsCsv(); }}>
                      <span aria-hidden="true">↓</span>
                    </button>
                  </Show>
                </div>
                <Show when={page() !== 'moves' && page() !== 'users'}>
                  <button type="button" class="btn btn-accent" onClick={() => go('moves')}><Icon name="arrows" class="icon icon-sm" /> Catat mutasi</button>
                </Show>
              </div>
            </header>

            <main class="app-content">
              <section class="page" aria-label="Dashboard" hidden={page() !== 'dashboard'}>
                <div class="page-heading dash-heading">
                  <div class="dash-heading-text">
                    <p class="text-ui-callout text-ink-2">Ringkasan stok, pergerakan, dan tindak lanjut PPIC.</p>
                    <p class="text-ui-caption text-ink-3">Cut-off 07.30 WIB · analisis {periodLabel(dashboardDays()).toLowerCase()} · {dashboardDays()} hari terakhir</p>
                  </div>
                  <div class="dash-periods" role="group" aria-label="Periode analisis">
                    <For each={DASHBOARD_PERIODS}>{(period) => (
                      <button
                        type="button"
                        class={dashboardDays() === period.days ? 'btn btn-accent btn-sm' : 'btn btn-secondary btn-sm'}
                        aria-pressed={dashboardDays() === period.days ? 'true' : 'false'}
                        disabled={dashboardLoading()}
                        onClick={() => changeDashboardDays(period.days)}
                      >
                        {period.label}
                      </button>
                    )}</For>
                  </div>
                </div>
                <Show when={dashboard()} fallback={<p class="empty-inline text-ui-callout text-ink-2">Memuat ringkasan…</p>}>
                  {(data) => <>
                    <section class="kpi-grid kpi-grid--dash" aria-label="Ringkasan stok">
                      <article class="lg-ui-card kpi"><span class="text-ui-callout text-ink-2">Total item</span><strong class="text-ui-metric tabular">{fmt(data().itemCount)}</strong><span class="kpi-hint">{data().categories.length} kategori</span></article>
                      <article class="lg-ui-card kpi"><span class="text-ui-callout text-ink-2">Total unit stok</span><strong class="text-ui-metric tabular">{fmt(data().totalStock)}</strong><span class="kpi-hint">gabungan semua item</span></article>
                      <article class="lg-ui-card kpi" data-tone="danger"><span class="text-ui-callout text-ink-2">Stok habis</span><strong class="text-ui-metric tabular">{fmt(data().stockoutCount)}</strong><span class="kpi-hint">qty 0</span></article>
                      <article class="lg-ui-card kpi" data-tone={data().lowCount > 0 ? 'warning' : 'neutral'}><span class="text-ui-callout text-ink-2">Stok rendah</span><strong class="text-ui-metric tabular">{fmt(data().lowCount)}</strong><span class="kpi-hint">di bawah minimum</span></article>
                      <article class="lg-ui-card kpi" data-tone={data().attentionCount > 0 ? 'danger' : 'success'}><span class="text-ui-callout text-ink-2">Perlu tindakan</span><strong class="text-ui-metric tabular">{fmt(data().attentionCount)}</strong><span class="kpi-hint">prioritas PPIC</span></article>
                      <article class="lg-ui-card kpi" data-tone="accent"><span class="text-ui-callout text-ink-2">Mutasi hari ini</span><strong class="text-ui-metric tabular">{fmt(data().todayMoveCount)}</strong><span class="kpi-hint">sejak 07.30 WIB</span></article>
                    </section>

                    <div class="dash-charts-row">
                      <section class="lg-ui-card dash-card dash-trend" aria-labelledby="trendTitle">
                        <div class="card-head">
                          <div><h3 class="text-ui-title-3" id="trendTitle">Tren mutasi</h3><p class="text-ui-caption text-ink-2">{periodLabel(data().days)} · {data().days} hari terakhir · qty masuk vs keluar</p></div>
                          <div class="chart-legend" aria-label="Legenda grafik tren">
                            <span><i class="legend-dot legend-masuk" aria-hidden="true" />Masuk</span>
                            <span><i class="legend-dot legend-keluar" aria-hidden="true" />Keluar</span>
                          </div>
                        </div>
                        <div class="chart-stats">
                          <div class="chart-stat"><span class="text-ui-caption text-ink-2">Total masuk</span><strong class="chart-stat-in tabular">{data().periodTotals.masuk > 0 ? `+${fmt(data().periodTotals.masuk)}` : '0'}</strong></div>
                          <div class="chart-stat"><span class="text-ui-caption text-ink-2">Total keluar</span><strong class="chart-stat-out tabular">{data().periodTotals.keluar > 0 ? `-${fmt(data().periodTotals.keluar)}` : '0'}</strong></div>
                          <div class="chart-stat"><span class="text-ui-caption text-ink-2">Net mutasi</span><strong class="tabular">{data().periodTotals.masuk - data().periodTotals.keluar > 0 ? '+' : ''}{fmt(data().periodTotals.masuk - data().periodTotals.keluar)}</strong></div>
                        </div>
                        <TrendChart data={data().trend} />
                      </section>

                      <section class="lg-ui-card dash-card dash-health" aria-labelledby="healthTitle">
                        <div class="card-head"><div><h3 class="text-ui-title-3" id="healthTitle">Kesehatan stok</h3><p class="text-ui-caption text-ink-2">Berdasarkan stok vs minimum</p></div></div>
                        <div class="health-donut-wrap">
                          <HealthDonut safe={data().safeCount} low={data().lowCount} out={data().stockoutCount} total={data().itemCount} />
                          <ul class="health-legend">
                            <li><i class="legend-dot legend-aman" aria-hidden="true" /><span>Aman</span><strong class="tabular">{fmt(data().safeCount)}</strong></li>
                            <li><i class="legend-dot legend-rendah" aria-hidden="true" /><span>Rendah</span><strong class="tabular">{fmt(data().lowCount)}</strong></li>
                            <li><i class="legend-dot legend-habis" aria-hidden="true" /><span>Habis</span><strong class="tabular">{fmt(data().stockoutCount)}</strong></li>
                          </ul>
                        </div>
                        <div class="health-foot">
                          <div class="health-foot-row"><span class="text-ui-caption text-ink-2">Slow moving ({data().days} hari)</span><strong class="text-ui-callout tabular">{fmt(data().slowMovingCount)} item</strong></div>
                          <div class="health-foot-row"><span class="text-ui-caption text-ink-2">Opname terakhir</span><strong class="text-ui-caption">{data().opname.lastAt ? fmtWhen(data().opname.lastAt!) : '—'}</strong></div>
                        </div>
                      </section>
                    </div>

                    <div class="dash-main-grid">
                      <section class="lg-ui-card dash-card" aria-labelledby="attentionTitle">
                        <div class="card-head">
                          <div><h3 class="text-ui-title-3" id="attentionTitle">Perlu tindakan</h3><p class="text-ui-caption text-ink-2">Prioritas: habis, di bawah minimum, estimasi habis ≤ 7 hari</p></div>
                          <button type="button" class="btn btn-ghost btn-sm" onClick={() => { setFilters((f) => ({ ...f, status: 'low' })); go('items'); }}>Lihat stok</button>
                        </div>
                        <Show when={data().attentionItems.length} fallback={<p class="empty-inline text-ui-callout text-ink-2">Semua stok dalam kondisi aman.</p>}>
                          <ul class="attention-list">
                            <For each={data().attentionItems}>{(item) => (
                              <li class="attention-row">
                                <div class="attention-main">
                                  <div class="attention-title">
                                    <button type="button" class="part" onClick={(event) => void openItem(item, event.currentTarget)}>{item.partNo}</button>
                                    <span class="cat-badge">{item.category}</span>
                                    <span class="lg-badge" data-tone={item.status === 'kritis' ? 'warning' : 'danger'} data-dot="false">{attentionStatusLabel(item.status)}</span>
                                  </div>
                                  <span class="text-ui-caption text-ink-2 truncate">{item.name}</span>
                                  <span class="text-ui-caption text-ink-3">Rata² keluar {fmt(item.avgDailyOut)} {item.unit}/hari</span>
                                </div>
                                <div class="attention-metric"><span class="text-ui-caption text-ink-3">Stok</span><strong class="tabular">{fmt(item.stock)} {item.unit}</strong></div>
                                <div class="attention-metric"><span class="text-ui-caption text-ink-3">Min</span><strong class="tabular">{fmt(item.minQty)}</strong></div>
                                <div class="attention-metric"><span class="text-ui-caption text-ink-3">Estimasi habis</span><strong class="tabular">{item.coverageDays === null ? '—' : `${fmt(item.coverageDays)} hari`}</strong></div>
                              </li>
                            )}</For>
                          </ul>
                        </Show>
                        <Show when={data().attentionCount > data().attentionItems.length}>
                          <p class="text-ui-caption text-ink-3 dash-more">Menampilkan {data().attentionItems.length} dari {fmt(data().attentionCount)} item.</p>
                        </Show>
                      </section>

                      <section class="lg-ui-card dash-card" aria-labelledby="catTitle">
                        <div class="card-head"><div><h3 class="text-ui-title-3" id="catTitle">Sebaran kategori</h3><p class="text-ui-caption text-ink-2">Jumlah item dan unit stok</p></div></div>
                        <ul class="cat-bars">
                          <For each={data().categories}>{(category) => (
                            <li class="cat-bar">
                              <div class="cat-bar-head"><span class="cat-badge">{category.category}</span><span class="text-ui-caption text-ink-2 tabular">{fmt(category.items)} item · {fmt(category.stock)} unit</span></div>
                              <span class="bar" aria-hidden="true"><i class={CATEGORY_CHART_CLASS[category.category]} style={{ width: `${Math.max(6, Math.round((category.items / Math.max(...data().categories.map((c) => c.items), 1)) * 100))}%` }} /></span>
                              <div class="cat-bar-foot"><span class="text-ui-caption text-ink-3">{category.out > 0 ? `${fmt(category.out)} habis` : 'Tidak ada yang habis'}</span>{category.low > 0 ? <span class="text-ui-caption text-ink-3"> · {fmt(category.low)} rendah</span> : null}</div>
                            </li>
                          )}</For>
                        </ul>
                      </section>
                    </div>

                    <div class="dash-rank-grid">
                      <section class="lg-ui-card dash-card" aria-labelledby="topOutTitle">
                        <div class="card-head"><div><h3 class="text-ui-title-3" id="topOutTitle">Top keluar</h3><p class="text-ui-caption text-ink-2">{data().days} hari · qty keluar terbesar</p></div></div>
                        <Show when={data().topOut.length} fallback={<p class="empty-inline text-ui-callout text-ink-2">Belum ada barang keluar pada periode ini.</p>}>
                          <RankBars items={data().topOut} tone="out" />
                        </Show>
                      </section>

                      <section class="lg-ui-card dash-card" aria-labelledby="topInTitle">
                        <div class="card-head"><div><h3 class="text-ui-title-3" id="topInTitle">Top masuk</h3><p class="text-ui-caption text-ink-2">{data().days} hari · qty masuk terbesar</p></div></div>
                        <Show when={data().topIn.length} fallback={<p class="empty-inline text-ui-callout text-ink-2">Belum ada barang masuk pada periode ini.</p>}>
                          <RankBars items={data().topIn} tone="in" />
                        </Show>
                      </section>

                      <section class="lg-ui-card dash-card" aria-labelledby="slowTitle">
                        <div class="card-head"><div><h3 class="text-ui-title-3" id="slowTitle">Slow moving</h3><p class="text-ui-caption text-ink-2">{data().days} hari · stok ada tanpa keluar</p></div></div>
                        <Show when={data().slowMoving.length} fallback={<p class="empty-inline text-ui-callout text-ink-2">Semua item bergerak dalam periode ini.</p>}>
                          <ul class="slow-list">
                            <For each={data().slowMoving}>{(item) => (
                              <li class="slow-row">
                                <div class="dash-row-main">
                                  <button type="button" class="part" onClick={(event) => void openItem(item, event.currentTarget)}>{item.partNo}</button>
                                  <span class="text-ui-caption text-ink-2 truncate">{item.name}</span>
                                </div>
                                <span class="dash-nums tabular"><strong>{fmt(item.stock)}</strong><span class="text-ui-caption text-ink-3">{item.unit}</span></span>
                              </li>
                            )}</For>
                          </ul>
                        </Show>
                        <Show when={data().slowMovingCount > data().slowMoving.length}>
                          <p class="text-ui-caption text-ink-3 dash-more">Menampilkan {data().slowMoving.length} dari {fmt(data().slowMovingCount)} item.</p>
                        </Show>
                      </section>
                    </div>

                    <div class="dash-bottom-grid">
                      <section class="lg-ui-card dash-card dash-opname" aria-labelledby="opnameTitle">
                        <div class="card-head"><div><h3 class="text-ui-title-3" id="opnameTitle">Opname {data().days} hari</h3><p class="text-ui-caption text-ink-2">Akurasi baris opname tanpa selisih</p></div></div>
                        <div class="opname-hero">
                          <strong class="text-ui-large-title tabular">{data().opname.accuracy === null ? '—' : `${fmt(data().opname.accuracy!)}%`}</strong>
                          <span class="text-ui-caption text-ink-2">{data().opname.count > 0 ? `${fmt(data().opname.exact)} dari ${fmt(data().opname.count)} baris sesuai` : 'Belum ada opname pada periode ini'}</span>
                        </div>
                        <div class="opname-stats">
                          <div class="stat-tile"><span class="text-ui-caption text-ink-2">Total selisih</span><strong class="text-ui-title-3 tabular">{fmt(data().opname.abs)}</strong></div>
                          <div class="stat-tile"><span class="text-ui-caption text-ink-2">Net selisih</span><strong class="text-ui-title-3 tabular">{data().opname.net > 0 ? '+' : ''}{fmt(data().opname.net)}</strong></div>
                          <div class="stat-tile"><span class="text-ui-caption text-ink-2">Opname terakhir</span><strong class="text-ui-callout">{data().opname.lastAt ? fmtWhen(data().opname.lastAt!) : '—'}</strong></div>
                        </div>
                      </section>

                      <section class="lg-ui-card dash-card dash-activity" aria-labelledby="recentTitle">
                        <div class="card-head"><div><h3 class="text-ui-title-3" id="recentTitle">Aktivitas terbaru</h3><p class="text-ui-caption text-ink-2">Mutasi terakhir yang tercatat</p></div><button type="button" class="btn btn-ghost btn-sm" onClick={() => go('moves')}>Catat mutasi</button></div>
                        <Show when={recentForDashboard().length} fallback={<p class="empty-inline text-ui-callout text-ink-2">Belum ada mutasi tercatat.</p>}><ul class="moves"><For each={recentForDashboard()}>{(move) => <MoveRow move={move} />}</For></ul></Show>
                      </section>
                    </div>
                  </>}
                </Show>
              </section>

              <section class="page" aria-label="Master Item" hidden={page() !== 'master' || !canManageItems(me()?.role)}>
                <div class="page-heading"><p class="text-ui-callout text-ink-2">Kelola master data item: tambah item baru atau impor daftar item dari CSV.</p></div>
                <div class="report-tabs" role="group" aria-label="Menu master item">
                  <button type="button" class="btn btn-accent btn-sm" aria-pressed="true">Daftar Item</button>
                  <button type="button" class="btn btn-secondary btn-sm" aria-pressed="false" onClick={() => go('import')}><Icon name="upload" class="icon icon-sm" /> Import Item</button>
                </div>
                <section class="lg-ui-card table-card" aria-labelledby="masterTitle">
                  <div class="table-head">
                    <div><h3 class="text-ui-title-3" id="masterTitle">Master Item</h3><p class="text-ui-caption text-ink-2">{masterItems().length} dari {items().length} item</p></div>
                    <div class="table-tools master-tools">
                      <div class="lg-ui-input master-search"><Icon name="search" class="icon icon-sm" /><input type="search" aria-label="Cari item master" placeholder="Cari part no, nama, supplier..." value={masterSearch()} onInput={(event) => setMasterSearch(event.currentTarget.value)} /></div>
                      <button type="button" class="btn btn-accent" onClick={openItemForm}><Icon name="plus" class="icon icon-sm" /> Tambah item</button>
                    </div>
                  </div>
                  <div class="lg-table__scroll"><table class="lg-table master-table">
                    <thead><tr><th>Part No</th><th>Nama</th><th>Kategori</th><th>Satuan</th><th>Customer</th><th>Supplier</th><th>Model</th><th>Lokasi</th><th data-align="end">Stok minimum</th></tr></thead>
                    <tbody>
                      <Show when={masterItems().length} fallback={<tr><td colspan="9" class="empty-cell"><div class="empty"><Icon name="search" class="empty-icon" /><h3 class="text-ui-title-3">{items().length ? 'Tidak ada item yang cocok' : 'Belum ada item'}</h3><p class="text-ui-callout text-ink-2">{items().length ? 'Ubah kata kunci pencarian.' : 'Tambahkan item pertama atau impor daftar item dari CSV.'}</p><Show when={!items().length}><div class="master-empty-actions"><button type="button" class="btn btn-secondary" onClick={() => go('import')}><Icon name="upload" class="icon icon-sm" /> Import Item</button><button type="button" class="btn btn-accent" onClick={openItemForm}>Tambah item</button></div></Show></div></td></tr>}>
                        <For each={masterItems()}>{(item) => <tr>
                          <td><strong>{item.partNo}</strong></td>
                          <td class="name-cell" title={item.name}>{item.name}</td>
                          <td><span class="cat-badge">{item.category}</span></td>
                          <td>{item.unit}</td>
                          <td title={item.customer}>{item.customer || '—'}</td>
                          <td title={item.supplier}>{item.supplier || '—'}</td>
                          <td title={item.model}>{item.model || '—'}</td>
                          <td title={item.location}>{item.location || '—'}</td>
                          <td class="tabular" data-align="end">{fmt(item.minQty)}</td>
                        </tr>}</For>
                      </Show>
                    </tbody>
                  </table></div>
                </section>
              </section>

              <section class="page" aria-label="Stok" hidden={page() !== 'items'}>
                <div class="page-heading"><p class="text-ui-callout text-ink-2">{visibleItems().length} dari {items().length} item</p></div>
                <section class="lg-ui-card table-card" aria-labelledby="itemsTitle">
                  <div class="table-head">
                    <div><h3 class="text-ui-title-3" id="itemsTitle">Daftar item</h3><p class="text-ui-caption text-ink-2">Filter per kolom di header tabel.</p></div>
                    <div class="table-tools">
                      <Show when={Object.values(filters()).some(Boolean)}><button type="button" class="btn btn-secondary btn-sm" onClick={() => setFilters(emptyFilters())}>Reset filter</button></Show>
                      <button type="button" class="btn btn-secondary btn-sm" aria-expanded={columnPanelOpen() ? 'true' : 'false'} aria-controls="stockColumns" onClick={() => setColumnPanelOpen((open) => !open)}><Icon name="columns" class="icon icon-sm" /> Kolom</button>
                    </div>
                  </div>
                  <Show when={columnPanelOpen()}>
                    <div class="column-panel" id="stockColumns" role="group" aria-label="Pilih kolom tabel stok">
                      <span class="text-ui-caption text-ink-2">Tampilkan kolom:</span>
                      <For each={ITEM_COLUMNS}>{(column) => (
                        <label class="check-row column-check" title={column.locked ? 'Part No selalu ditampilkan' : undefined}>
                          <input type="checkbox" checked={isColumnVisible(column.key)} disabled={column.locked} onChange={(event) => toggleColumn(column.key, event.currentTarget.checked)} />
                          <span>{column.label}</span>
                        </label>
                      )}</For>
                      <button type="button" class="btn btn-ghost btn-sm" onClick={showAllColumns} disabled={hiddenColumns().length === 0}>Tampilkan semua</button>
                    </div>
                  </Show>
                  <div class="lg-table__scroll"><table class="lg-table items-table" style={{ 'min-width': `${visibleTableMinWidth()}rem` }}><thead><tr class="head-row">
                    <th class="col-part">Part No</th>
                    <Show when={isColumnVisible('category')}><th class="col-cat">Kategori</th></Show>
                    <Show when={isColumnVisible('name')}><th class="col-name">Nama</th></Show>
                    <Show when={isColumnVisible('customer')}><th class="col-cust">Customer</th></Show>
                    <Show when={isColumnVisible('supplier')}><th class="col-supplier">Supplier</th></Show>
                    <Show when={isColumnVisible('model')}><th class="col-model">Model</th></Show>
                    <Show when={isColumnVisible('location')}><th class="col-loc">Lokasi</th></Show>
                    <Show when={isColumnVisible('stock')}><th class="col-stock" data-align="end">Stok</th></Show>
                    <Show when={isColumnVisible('minQty')}><th class="col-min" data-align="end">Minimum</th></Show>
                    <Show when={isColumnVisible('position')}><th class="col-pos">Posisi</th></Show>
                    <Show when={isColumnVisible('status')}><th class="col-status">Status</th></Show>
                  </tr>
                    <tr class="filter-row">
                      <FilterInput aria="Filter part no" field="partNo" value={filters().partNo} onInput={updateFilter} className="col-part" />
                      <Show when={isColumnVisible('category')}><th class="col-cat"><div class="select-wrap"><select class="col-filter" aria-label="Filter kategori" value={filters().category} onChange={(event) => updateFilter('category', event.currentTarget.value)}><option value="">Semua</option><For each={allowedCategories()}>{(category) => <option value={category}>{category}</option>}</For></select><Icon name="chevron" class="icon icon-sm chevron" /></div></th></Show>
                      <Show when={isColumnVisible('name')}><FilterInput aria="Filter nama" field="name" value={filters().name} onInput={updateFilter} className="col-name" /></Show>
                      <Show when={isColumnVisible('customer')}><FilterInput aria="Filter customer" field="customer" value={filters().customer} onInput={updateFilter} className="col-cust" /></Show>
                      <Show when={isColumnVisible('supplier')}><FilterInput aria="Filter supplier" field="supplier" value={filters().supplier} onInput={updateFilter} className="col-supplier" /></Show>
                      <Show when={isColumnVisible('model')}><FilterInput aria="Filter model" field="model" value={filters().model} onInput={updateFilter} className="col-model" /></Show>
                      <Show when={isColumnVisible('location')}><FilterInput aria="Filter lokasi" field="location" value={filters().location} onInput={updateFilter} className="col-loc" /></Show>
                      <Show when={isColumnVisible('stock')}><th class="col-stock" data-align="end"><div class="range-filter"><input class="col-filter" type="number" step="1" min="0" inputmode="numeric" placeholder="Min" aria-label="Stok minimum" value={filters().stockMin} onInput={(event) => updateFilter('stockMin', event.currentTarget.value)} /><span class="range-sep" aria-hidden="true">-</span><input class="col-filter" type="number" step="1" min="0" inputmode="numeric" placeholder="Maks" aria-label="Stok maksimum" value={filters().stockMax} onInput={(event) => updateFilter('stockMax', event.currentTarget.value)} /></div></th></Show>
                      <Show when={isColumnVisible('minQty')}><th class="col-min" /></Show>
                      <Show when={isColumnVisible('position')}><th class="col-pos" /></Show>
                      <Show when={isColumnVisible('status')}><th class="col-status"><div class="select-wrap"><select class="col-filter" aria-label="Filter status stok" value={filters().status} onChange={(event) => updateFilter('status', event.currentTarget.value)}><option value="">Semua</option><option value="low">Rendah</option><option value="safe">Aman</option></select><Icon name="chevron" class="icon icon-sm chevron" /></div></th></Show>
                    </tr>
                  </thead><tbody>
                    <Show when={visibleItems().length} fallback={<tr><td colspan={visibleColumnCount()} class="empty-cell"><div class="empty"><Icon name="search" class="empty-icon" /><h3 class="text-ui-title-3">{items().length ? 'Tidak ada item yang cocok' : 'Belum ada item'}</h3><p class="text-ui-callout text-ink-2">{items().length ? 'Ubah atau hapus filter untuk melihat item lain.' : canManageItems(me()?.role) ? 'Tambahkan item melalui menu Master Item.' : 'Hubungi Manager atau SuperAdmin untuk menambahkan item.'}</p></div></td></tr>}>
                      <For each={visibleItems()}>{(item) => <tr class={isLow(item) ? 'low' : ''}>
                        <td class="col-part"><button type="button" class="part" onClick={(event) => void openItem(item, event.currentTarget)}>{item.partNo}</button></td>
                        <Show when={isColumnVisible('category')}><td class="col-cat"><span class="cat-badge">{item.category}</span></td></Show>
                        <Show when={isColumnVisible('name')}><td class="name-cell col-name" title={item.name}>{item.name}</td></Show>
                        <Show when={isColumnVisible('customer')}><td class="col-cust" title={item.customer}>{item.customer || '—'}</td></Show>
                        <Show when={isColumnVisible('supplier')}><td class="col-supplier" title={item.supplier}>{item.supplier || '—'}</td></Show>
                        <Show when={isColumnVisible('model')}><td class="col-model" title={item.model}>{item.model || '—'}</td></Show>
                        <Show when={isColumnVisible('location')}><td class="col-loc" title={item.location}>{item.location || '—'}</td></Show>
                        <Show when={isColumnVisible('stock')}><td class="stock-cell col-stock tabular" data-align="end">{fmt(item.stock)} {item.unit}</td></Show>
                        <Show when={isColumnVisible('minQty')}><td class="col-min tabular" data-align="end">{fmt(item.minQty)}</td></Show>
                        <Show when={isColumnVisible('position')}><td class="col-pos"><StockGauge item={item} /></td></Show>
                        <Show when={isColumnVisible('status')}><td class="status-cell col-status"><StatusBadge item={item} /></td></Show>
                      </tr>}</For>
                    </Show>
                  </tbody></table></div>
                </section>
              </section>

              <section class="page" aria-label="Mutasi" hidden={page() !== 'moves'}>
                <div class="page-heading"><p class="text-ui-callout text-ink-2">Catat barang masuk, keluar, atau opname dalam satu batch atomik.</p></div>
                <div class="moves-grid">
                  <section class="lg-ui-card form-card" aria-labelledby="moveFormTitle"><div class="card-head"><div><h3 class="text-ui-title-3" id="moveFormTitle">Form mutasi</h3><p class="text-ui-caption text-ink-2">Semua baris disimpan sekaligus atau dibatalkan semua.</p></div></div>
                    <form class="form-card-body" onSubmit={submitMove}>
                      <div class="form-grid">
                        <div class="field"><label class="field-label" for="moveType">Jenis mutasi</label><div class="lg-ui-input select-wrap"><select id="moveType" value={moveType()} onChange={(event) => { setMoveType(event.currentTarget.value as MoveType); setBatchKey(null); }}><option value="masuk">Barang masuk</option><option value="keluar">Barang keluar</option><option value="opname" disabled={me()?.role === 'Staff'}>Hasil opname (stok fisik)</option></select><Icon name="chevron" class="icon icon-sm chevron" /></div></div>
                        <div class="field"><label class="field-label" for="moveNote">Keterangan</label><div class="lg-ui-input"><input id="moveNote" maxlength="200" placeholder="Keterangan / no. surat jalan" value={moveNote()} onInput={(event) => { setMoveNote(event.currentTarget.value); setBatchKey(null); }} /></div></div>
                      </div>
                      <div class="field"><div class="field-row"><span class="field-label">Baris item</span><span class="text-ui-caption text-ink-2">Maks. {MAX_MOVE_LINES} baris</span></div>
                        <div class="move-import">
                          <div class="move-import-actions">
                            <button type="button" class="btn btn-secondary btn-sm" onClick={() => moveImportInput?.click()}><Icon name="upload" class="icon icon-sm" /> Import CSV</button>
                            <button type="button" class="btn btn-ghost btn-sm" onClick={downloadMoveTemplate}>Unduh template</button>
                            <input ref={moveImportInput} class="visually-hidden" type="file" accept=".csv,text/csv" aria-label="Pilih file CSV mutasi" tabindex="-1" onChange={(event) => void handleMoveImport(event)} />
                          </div>
                          <p class="move-import-hint text-ui-caption text-ink-2">Format: kolom <strong>Part no</strong> dan <strong>{moveType() === 'opname' ? 'Stok fisik' : 'Qty'}</strong>, pemisah koma, titik koma, atau tab. Hanya bilangan bulat (tanpa desimal).</p>
                        </div>
                        <div id="lines"><For each={lines()}>{(line) => <div class="line"><div class="lg-ui-input select-wrap"><select aria-label="Item" value={line.itemId} onChange={(event) => { const itemId = Number(event.currentTarget.value); setLines((current) => current.map((entry) => entry.id === line.id ? { ...entry, itemId } : entry)); setBatchKey(null); }}><For each={items()}>{(item) => <option value={item.id}>{item.partNo}, {item.name} ({fmt(item.stock)} {item.unit})</option>}</For></select><Icon name="chevron" class="icon icon-sm chevron" /></div><div class="lg-ui-input"><input type="number" step="1" min={moveType() === 'opname' ? '0' : '1'} inputmode="numeric" placeholder="Qty" aria-label="Jumlah" required value={line.qty} onInput={(event) => { const qty = event.currentTarget.value; setLines((current) => current.map((entry) => entry.id === line.id ? { ...entry, qty } : entry)); setBatchKey(null); }} /></div><button type="button" class="icon-btn line-remove" aria-label="Hapus baris" onClick={() => { setLines((current) => current.length <= 1 ? current : current.filter((entry) => entry.id !== line.id)); setBatchKey(null); }}><Icon name="close" class="icon icon-sm" /></button></div>}</For></div>
                        <button type="button" class="btn btn-ghost btn-sm add-line-btn" onClick={addMoveLine}><Icon name="plus" class="icon icon-sm" /> Tambah baris</button>
                      </div>
                      <p class="error" role="alert">{moveError()}</p>
                      <div class="form-actions"><button type="button" class="btn btn-secondary" onClick={resetMoveForm}>Bersihkan</button><button class="btn btn-accent" type="submit" disabled={savingMove()}>{savingMove() ? 'Menyimpan…' : 'Simpan mutasi'}</button></div>
                    </form>
                  </section>
                  <section class="lg-ui-card form-card" aria-labelledby="recentMovesTitle"><div class="card-head"><div><h3 class="text-ui-title-3" id="recentMovesTitle">Mutasi terbaru</h3><p class="text-ui-caption text-ink-2">12 transaksi terakhir</p></div></div><div class="form-card-body"><Show when={recentMoves().length} fallback={<p class="empty-inline text-ui-callout text-ink-2">Belum ada mutasi tercatat.</p>}><ul class="moves"><For each={recentMoves()}>{(move) => <MoveRow move={move} />}</For></ul></Show></div></section>
                </div>
              </section>

              <section class="page" aria-label="Laporan" hidden={page() !== 'reports'}>
                <div class="page-heading"><p class="text-ui-callout text-ink-2">Rekap stok per item dan riwayat mutasi berdasarkan hari kerja pabrik (cut-off 07.30 WIB).</p></div>
                <div class="report-tabs" role="group" aria-label="Jenis laporan">
                  <button type="button" class={reportMode() === 'recap' ? 'btn btn-accent btn-sm' : 'btn btn-secondary btn-sm'} aria-pressed={reportMode() === 'recap' ? 'true' : 'false'} onClick={() => switchReportMode('recap')}>Rekap Stok</button>
                  <button type="button" class={reportMode() === 'moves' ? 'btn btn-accent btn-sm' : 'btn btn-secondary btn-sm'} aria-pressed={reportMode() === 'moves' ? 'true' : 'false'} onClick={() => switchReportMode('moves')}>Mutasi</button>
                </div>
                <section class="lg-ui-card report-card" aria-label={reportMode() === 'recap' ? 'Rekap stok' : 'Laporan mutasi'}>
                  <form class="report-bar" onSubmit={(event) => { event.preventDefault(); if (reportMode() === 'recap') void runStockRecap(); else void runReport(); }}>
                    <div class="field"><label class="field-label" for="reportStart">Tanggal mulai</label><div class="lg-ui-input"><input id="reportStart" type="date" required value={reportStart()} onInput={(event) => setReportStart(event.currentTarget.value)} /></div></div>
                    <div class="field"><label class="field-label" for="reportEnd">Tanggal akhir <span class="text-ink-3">(opsional)</span></label><div class="lg-ui-input"><input id="reportEnd" type="date" value={reportEnd()} onInput={(event) => setReportEnd(event.currentTarget.value)} /></div></div>
                    <button type="submit" class="btn btn-accent" disabled={reportMode() === 'recap' ? recapLoading() : reportLoading()}>{reportMode() === 'recap' ? (recapLoading() ? 'Memuat…' : 'Tampilkan rekap') : (reportLoading() ? 'Memuat…' : 'Tampilkan laporan')}</button>
                    <button type="button" class="btn btn-secondary" disabled={reportMode() === 'recap' ? !recap() : !report()} onClick={exportActiveReportCsv}>Unduh CSV</button>
                  </form>
                  <p class="report-hint text-ui-caption text-ink-2">Cut-off 07.30 WIB: tanggal D mencakup D 07.30 WIB sampai D+1 07.30 WIB. Jika tanggal akhir dikosongkan, dipakai tanggal mulai. Maksimal {MAX_REPORT_DAYS} hari.</p>
                  <Show when={reportMode() === 'recap'} fallback={<>
                    <p class="error report-error" role="alert">{reportError()}</p>
                    <Show when={report()} fallback={<div class="empty report-empty"><Icon name="chart" class="empty-icon" /><h3 class="text-ui-title-3">Belum ada laporan</h3><p class="text-ui-callout text-ink-2">Pilih rentang tanggal lalu pilih Tampilkan laporan.</p></div>}>
                      {(data) => <div class="report-body">
                        <div class="report-summary">
                          <div class="stat-tile"><span class="text-ui-caption text-ink-2">Baris mutasi</span><strong class="text-ui-title-3 tabular">{fmt(data().summary.count)}</strong></div>
                          <div class="stat-tile"><span class="text-ui-caption text-ink-2">Masuk</span><strong class="text-ui-title-3 tabular">+{fmt(data().summary.masuk)}</strong></div>
                          <div class="stat-tile"><span class="text-ui-caption text-ink-2">Keluar</span><strong class="text-ui-title-3 tabular">-{fmt(data().summary.keluar)}</strong></div>
                          <div class="stat-tile"><span class="text-ui-caption text-ink-2">Opname</span><strong class="text-ui-title-3 tabular">{fmt(data().summary.opname)}</strong></div>
                        </div>
                        <p class="report-meta text-ui-callout text-ink-2">{fmtDate(data().start)}{data().end !== data().start ? ` – ${fmtDate(data().end)}` : ''} · {fmt(data().rows.length)} mutasi</p>
                        <div class="lg-table__scroll"><table class="lg-table report-table"><thead><tr><th>Waktu</th><th>Part No</th><th>Nama</th><th>Kategori</th><th>Customer</th><th>Model</th><th>Jenis</th><th data-align="end">Qty</th><th data-align="end">Saldo</th><th>Keterangan</th><th>User</th></tr></thead><tbody>
                          <Show when={data().rows.length} fallback={<tr><td colspan="11" class="empty-cell">Tidak ada mutasi pada rentang tanggal ini.</td></tr>}>
                            <For each={data().rows}>{(row) => <tr><td>{fmtWhen(row.createdAt)}</td><td><strong>{row.partNo}</strong></td><td class="name-cell">{row.name}</td><td><span class="cat-badge">{row.category}</span></td><td>{row.customer || '—'}</td><td>{row.model || '—'}</td><td><span class="lg-badge" data-tone={TYPE_TONE[row.type]} data-dot="false">{typeLabel(row.type)}</span></td><td class="tabular" data-align="end">{row.qty > 0 ? '+' : ''}{fmt(row.qty)}</td><td class="tabular" data-align="end">{fmt(row.balance)}</td><td class="report-note">{row.note || '—'}</td><td>{row.username}</td></tr>}</For>
                          </Show>
                        </tbody></table></div>
                      </div>}
                    </Show>
                  </>}>
                    <p class="error report-error" role="alert">{recapError()}</p>
                    <Show when={recap()} fallback={<div class="empty report-empty"><Icon name="chart" class="empty-icon" /><h3 class="text-ui-title-3">Belum ada rekap stok</h3><p class="text-ui-callout text-ink-2">Pilih rentang tanggal lalu pilih Tampilkan rekap.</p></div>}>
                      {(data) => <div class="report-body">
                        <div class="report-summary report-summary--5">
                          <div class="stat-tile"><span class="text-ui-caption text-ink-2">Stock Awal</span><strong class="text-ui-title-3 tabular">{fmt(data().summary.opening)}</strong></div>
                          <div class="stat-tile"><span class="text-ui-caption text-ink-2">Masuk</span><strong class="text-ui-title-3 tabular">{data().summary.masuk > 0 ? `+${fmt(data().summary.masuk)}` : '0'}</strong></div>
                          <div class="stat-tile"><span class="text-ui-caption text-ink-2">Keluar</span><strong class="text-ui-title-3 tabular">{data().summary.keluar > 0 ? `-${fmt(data().summary.keluar)}` : '0'}</strong></div>
                          <div class="stat-tile"><span class="text-ui-caption text-ink-2">Opname</span><strong class="text-ui-title-3 tabular">{data().summary.opname > 0 ? '+' : ''}{fmt(data().summary.opname)}</strong></div>
                          <div class="stat-tile"><span class="text-ui-caption text-ink-2">Stock Akhir</span><strong class="text-ui-title-3 tabular">{fmt(data().summary.ending)}</strong></div>
                        </div>
                        <p class="report-meta text-ui-callout text-ink-2">{fmtDate(data().start)}{data().end !== data().start ? ` – ${fmtDate(data().end)}` : ''} · cut-off 07.30 WIB · {fmt(data().rows.length)} item · Stock Akhir = Stock Awal + Masuk − Keluar + Opname</p>
                        <div class="lg-table__scroll"><table class="lg-table report-table recap-table"><thead><tr><th>Part No</th><th>Nama</th><th>Kategori</th><th>Satuan</th><th data-align="end">Stock Awal</th><th data-align="end">Masuk</th><th data-align="end">Keluar</th><th data-align="end">Opname</th><th data-align="end">Stock Akhir</th></tr></thead><tbody>
                          <Show when={data().rows.length} fallback={<tr><td colspan="9" class="empty-cell">Belum ada item.</td></tr>}>
                            <For each={data().rows}>{(row) => <tr>
                              <td><strong>{row.partNo}</strong></td>
                              <td class="name-cell">{row.name}</td>
                              <td><span class="cat-badge">{row.category}</span></td>
                              <td>{row.unit}</td>
                              <td class="tabular" data-align="end">{fmt(row.opening)}</td>
                              <td class="tabular" data-align="end">{row.masuk > 0 ? `+${fmt(row.masuk)}` : '0'}</td>
                              <td class="tabular" data-align="end">{row.keluar > 0 ? `-${fmt(row.keluar)}` : '0'}</td>
                              <td class="tabular" data-align="end">{row.opname > 0 ? '+' : ''}{fmt(row.opname)}</td>
                              <td class="tabular" data-align="end"><strong>{fmt(row.ending)}</strong></td>
                            </tr>}</For>
                          </Show>
                        </tbody>
                        <tfoot><tr class="recap-total">
                          <td colspan="4"><strong>Total</strong></td>
                          <td class="tabular" data-align="end">{fmt(data().summary.opening)}</td>
                          <td class="tabular" data-align="end">{data().summary.masuk > 0 ? `+${fmt(data().summary.masuk)}` : '0'}</td>
                          <td class="tabular" data-align="end">{data().summary.keluar > 0 ? `-${fmt(data().summary.keluar)}` : '0'}</td>
                          <td class="tabular" data-align="end">{data().summary.opname > 0 ? '+' : ''}{fmt(data().summary.opname)}</td>
                          <td class="tabular" data-align="end"><strong>{fmt(data().summary.ending)}</strong></td>
                        </tr></tfoot>
                        </table></div>
                      </div>}
                    </Show>
                  </Show>
                </section>
              </section>

              <section class="page" aria-label="Import Item" hidden={page() !== 'import' || !canManageItems(me()?.role)}>
                <div class="page-heading"><p class="text-ui-callout text-ink-2">Impor daftar item baru dari file CSV sebelum mulai mencatat stok.</p></div>
                <div class="report-tabs" role="group" aria-label="Menu master item">
                  <button type="button" class="btn btn-secondary btn-sm" aria-pressed="false" onClick={() => go('master')}>Daftar Item</button>
                  <button type="button" class="btn btn-accent btn-sm" aria-pressed="true"><Icon name="upload" class="icon icon-sm" /> Import Item</button>
                </div>
                <section class="lg-ui-card form-card item-import-card" aria-labelledby="itemImportTitle">
                  <div class="card-head"><div><h3 class="text-ui-title-3" id="itemImportTitle">Import daftar item</h3><p class="text-ui-caption text-ink-2">Unggah CSV, periksa pratinjau, lalu impor sekaligus.</p></div><button type="button" class="btn btn-secondary btn-sm" onClick={downloadItemTemplate}><Icon name="upload" class="icon icon-sm" /> Unduh template</button></div>
                  <div class="form-card-body">
                    <div class="move-import">
                      <div class="move-import-actions">
                        <button type="button" class="btn btn-secondary" onClick={() => itemImportInput?.click()} disabled={itemImporting()}><Icon name="upload" class="icon icon-sm" /> Pilih file CSV</button>
                        <Show when={itemImportFileName()}><span class="text-ui-caption text-ink-2 truncate">{itemImportFileName()}</span></Show>
                        <input ref={itemImportInput} class="visually-hidden" type="file" accept=".csv,text/csv" aria-label="Pilih file CSV daftar item" tabindex="-1" onChange={(event) => void handleItemImport(event)} />
                      </div>
                      <p class="move-import-hint text-ui-caption text-ink-2">Kolom wajib: <strong>Part no</strong>, <strong>Nama</strong>, <strong>Kategori</strong> (FG/HW/RM/SP). Opsional: Satuan, Customer, Supplier, Model, Lokasi, Stok minimum. Maks. {MAX_ITEM_IMPORT_ROWS} baris.</p>
                    </div>
                    <Show when={itemImportError()}><p class="error" role="alert">{itemImportError()}</p></Show>
                    <Show when={itemImportRows().length > 0} fallback={<p class="empty-inline text-ui-callout text-ink-2">Belum ada file yang dipilih. Unduh template untuk melihat format kolom.</p>}>
                      <div class="item-import-preview">
                        <div class="item-import-preview-head">
                          <span class="text-ui-callout"><strong>{itemImportRows().length}</strong> item siap diimpor</span>
                          <div class="item-import-preview-actions">
                            <button type="button" class="btn btn-secondary btn-sm" onClick={clearItemImport} disabled={itemImporting()}>Batal</button>
                            <button type="button" class="btn btn-accent" onClick={() => void submitItemImport()} disabled={itemImporting()}>{itemImporting() ? 'Mengimpor…' : `Import ${itemImportRows().length} item`}</button>
                          </div>
                        </div>
                        <div class="lg-table__scroll item-import-table-scroll">
                          <table class="lg-table item-import-table">
                            <thead><tr><th>Part No</th><th>Nama</th><th>Kategori</th><th>Satuan</th><th>Customer</th><th>Supplier</th><th>Model</th><th>Lokasi</th><th data-align="end">Stok minimum</th></tr></thead>
                            <tbody><For each={itemImportRows()}>{(row) => <tr><td><strong>{row.partNo}</strong></td><td class="name-cell">{row.name}</td><td><span class="cat-badge">{row.category}</span></td><td>{row.unit}</td><td>{row.customer || '—'}</td><td>{row.supplier || '—'}</td><td>{row.model || '—'}</td><td>{row.location || '—'}</td><td class="tabular" data-align="end">{fmt(row.minQty)}</td></tr>}</For></tbody>
                          </table>
                        </div>
                      </div>
                    </Show>
                  </div>
                </section>
              </section>

              <section class="page" aria-label="Pengguna" hidden={page() !== 'users' || me()?.role !== 'SuperAdmin'}>
                <div class="page-heading"><p class="text-ui-callout text-ink-2">Kelola akun, role, status, dan kategori akses pengguna.</p></div>
                <div class="users-grid">
                  <section class="lg-ui-card users-list-card" aria-labelledby="usersListTitle"><div class="card-head"><div><h3 class="text-ui-title-3" id="usersListTitle">Daftar akun</h3><p class="text-ui-caption text-ink-2">Pilih akun untuk mengubah aksesnya.</p></div></div>
                    <ul class="user-list"><Show when={accounts().length} fallback={<li class="user-row"><span class="text-ui-callout text-ink-2">Belum ada akun.</span></li>}><For each={accounts()}>{(account) => <li><button type="button" class="user-row" onClick={() => selectAccount(account)}><span class="avatar avatar-sm" aria-hidden="true">{account.username.slice(0, 1).toUpperCase()}</span><span class="user-info"><span class="text-ui-body truncate">{account.username}</span><span class="text-ui-caption text-ink-2 truncate">{account.role}{account.categories ? ` · ${account.categories.replace(/,/g, ', ')}` : ''}</span></span><span class="lg-badge" data-tone={account.active ? 'success' : ''}>{account.active ? 'Aktif' : 'Nonaktif'}</span></button></li>}</For></Show></ul>
                  </section>
                  <section class="lg-ui-card users-form-card" aria-labelledby="userFormTitle"><div class="card-head"><div><h3 class="text-ui-title-3" id="userFormTitle">{userDraft().username ? 'Perbarui akun' : 'Tambah akun'}</h3><p class="text-ui-caption text-ink-2">Username yang sudah ada akan diperbarui.</p></div></div>
                    <form class="users-form" onSubmit={submitUser}>
                      <div class="form-grid">
                        <div class="field"><label class="field-label" for="userUsername">Username</label><div class="lg-ui-input"><input id="userUsername" maxlength="64" autocomplete="off" placeholder="Nama pengguna" required value={userDraft().username} onInput={(event) => setUserDraft((draft) => ({ ...draft, username: event.currentTarget.value }))} /></div></div>
                        <div class="field"><label class="field-label" for="userPassword">Password baru</label><div class="lg-ui-input"><input id="userPassword" type="password" minlength="8" maxlength="200" autocomplete="new-password" placeholder="Kosongkan jika tetap" value={userDraft().password} onInput={(event) => setUserDraft((draft) => ({ ...draft, password: event.currentTarget.value }))} /></div></div>
                      </div>
                      <div class="form-grid">
                        <div class="field"><label class="field-label" for="userRole">Role</label><div class="lg-ui-input select-wrap"><select id="userRole" value={userDraft().role} onChange={(event) => setUserDraft((draft) => ({ ...draft, role: event.currentTarget.value as Role }))}><For each={userRoleOptions}>{(role) => <option value={role}>{role}</option>}</For></select><Icon name="chevron" class="icon icon-sm chevron" /></div></div>
                        <div class="field"><span class="field-label">Status akun</span><label class="check-row active-row"><input type="checkbox" checked={userDraft().active} onChange={(event) => setUserDraft((draft) => ({ ...draft, active: event.currentTarget.checked }))} /> <span>Aktif</span></label></div>
                      </div>
                      <Show when={userDraft().role === 'Staff' || userDraft().role === 'Leader'}><fieldset class="field"><legend class="field-label">{userDraft().role === 'Staff' ? 'Kategori Staff (pilih 1 atau 2)' : 'Kategori Leader (opsional; kosong = semua kategori)'}</legend><div class="check-group"><For each={CATEGORIES}>{(category) => <label class="check-row"><input type="checkbox" value={category} checked={userDraft().categories.includes(category)} onChange={(event) => setUserDraft((draft) => ({ ...draft, categories: event.currentTarget.checked ? [...draft.categories, category] : draft.categories.filter((entry) => entry !== category) }))} /> <span>{category}</span></label>}</For></div></fieldset></Show>
                      <p class="error" data-ok={userErrorOk() ? 'true' : 'false'} role="alert">{userError()}</p>
                      <div class="users-form-actions"><button type="button" class="btn btn-secondary" onClick={resetUserDraft}>Bersihkan</button><button class="btn btn-accent" type="submit" disabled={savingUser()}>{savingUser() ? 'Menyimpan…' : 'Simpan akun'}</button></div>
                    </form>
                  </section>
                </div>
              </section>
            </main>
          </div>

          <nav class="lg-tabbar lg-glass" aria-label="Navigasi halaman" inert={contentInert()}><For each={visiblePages().filter((entry) => !entry.hideTab)}>{(entry) => <button type="button" class="lg-tabbar__tab lg-press" aria-current={page() === entry.id || (entry.id === 'master' && page() === 'import') ? 'page' : undefined} onClick={() => go(entry.id)}><Icon name={entry.icon} /><span>{entry.short}</span></button>}</For></nav>

          <Show when={selectedItem()}>
            {(item) => <>
              <div class="sheet-scrim" onClick={closeItem} />
              <aside class="sheet lg-glass lg-glass--thick" ref={sheetRef} tabindex="-1" data-open="true" role="dialog" aria-modal="true" aria-labelledby="cardTitle">
                <header class="sheet-head"><div class="sheet-heading"><h2 class="text-ui-title-2 truncate" id="cardTitle">{item().partNo}</h2><p class="text-ui-caption text-ink-2 truncate">{item().name} · {item().category}</p></div><button type="button" class="icon-btn lg-hit lg-press" aria-label="Tutup detail" onClick={closeItem}><Icon name="close" /></button></header>
                <div class="sheet-body">
                  <div class="sheet-meta"><For each={([['Customer', item().customer], ['Supplier', item().supplier], ['Model', item().model], ['Lokasi', item().location]] as [string, string][]).filter(([, value]) => Boolean(value))}>{([label, value]) => <div class="meta-chip"><span class="text-ui-caption text-ink-2">{label}</span><span class="text-ui-body truncate">{value}</span></div>}</For></div>
                  <div class="sheet-stats"><div class="stat-tile"><span class="text-ui-caption text-ink-2">Stok</span><strong class="text-ui-title-3 tabular">{fmt(item().stock)} {item().unit}</strong></div><div class="stat-tile"><span class="text-ui-caption text-ink-2">Minimum</span><strong class="text-ui-title-3 tabular">{fmt(item().minQty)} {item().unit}</strong></div><div class="stat-tile"><span class="text-ui-caption text-ink-2">Status</span><StatusBadge item={item()} /></div></div>
                  <section aria-labelledby="historyTitle"><h3 class="text-ui-title-3 sheet-section-title" id="historyTitle">Riwayat mutasi</h3><Show when={!historyLoading()} fallback={<p class="empty-inline text-ui-callout text-ink-2">Memuat riwayat…</p>}><Show when={history().length} fallback={<p class="empty-inline text-ui-callout text-ink-2">Belum ada mutasi untuk item ini.</p>}><ul class="moves"><For each={history()}>{(move) => <MoveRow move={move} />}</For></ul></Show></Show></section>
                </div>
              </aside>
            </>}
          </Show>

          <dialog class="dialog" ref={itemDialog} onClose={() => setItemDialogOpen(false)}>
            <form class="dialog-form" onSubmit={submitItem}>
              <div class="dialog-head"><div><h2 class="text-ui-title-2">Tambah item</h2><p class="text-ui-callout text-ink-2">Lengkapi data material baru.</p></div><button type="button" class="icon-btn lg-hit lg-press" aria-label="Tutup" onClick={closeItemForm}><Icon name="close" /></button></div>
              <div class="form-grid"><div class="field"><label class="field-label" for="itemPartNo">Part no</label><div class="lg-ui-input"><input id="itemPartNo" name="partNo" maxlength="80" required /></div></div><div class="field"><label class="field-label" for="itemCategory">Kategori</label><div class="lg-ui-input select-wrap"><select id="itemCategory" name="category"><For each={CATEGORIES}>{(category) => <option value={category}>{category}</option>}</For></select><Icon name="chevron" class="icon icon-sm chevron" /></div></div></div>
              <div class="field"><label class="field-label" for="itemName">Nama material</label><div class="lg-ui-input"><input id="itemName" name="name" maxlength="200" required /></div></div>
              <div class="form-grid"><div class="field"><label class="field-label" for="itemCustomer">Customer</label><div class="lg-ui-input"><input id="itemCustomer" name="customer" maxlength="120" placeholder="Nama customer" /></div></div><div class="field"><label class="field-label" for="itemSupplier">Supplier</label><div class="lg-ui-input"><input id="itemSupplier" name="supplier" maxlength="120" placeholder="Nama supplier" /></div></div></div>
              <div class="form-grid"><div class="field"><label class="field-label" for="itemModel">Model</label><div class="lg-ui-input"><input id="itemModel" name="model" maxlength="80" placeholder="Kode / nama model" /></div></div><div class="field"><label class="field-label" for="itemLocation">Lokasi rak</label><div class="lg-ui-input"><input id="itemLocation" name="location" maxlength="120" /></div></div></div>
              <div class="form-grid"><div class="field"><label class="field-label" for="itemUnit">Satuan</label><div class="lg-ui-input select-wrap"><select id="itemUnit" name="unit"><option>pcs</option><option>sheet</option><option>kg</option><option>coil</option></select><Icon name="chevron" class="icon icon-sm chevron" /></div></div><div class="field"><label class="field-label" for="itemMinQty">Stok minimum</label><div class="lg-ui-input"><input id="itemMinQty" name="minQty" type="number" min="0" step="1" inputmode="numeric" value="0" /></div></div></div>
              <p class="error" role="alert">{itemError()}</p>
              <div class="dialog-actions"><button type="button" class="btn btn-secondary" onClick={closeItemForm}>Batal</button><button class="btn btn-accent" type="submit" disabled={savingItem()}>{savingItem() ? 'Menyimpan…' : 'Simpan item'}</button></div>
            </form>
          </dialog>

          <Show when={toast()}>{(message) => <div class="toast lg-glass lg-glass--thick" role={message().tone === 'danger' ? 'alert' : 'status'} aria-live={message().tone === 'danger' ? 'assertive' : 'polite'} data-tone={message().tone}><span class="toast-icon"><Icon name={message().tone === 'danger' ? 'warning' : message().tone === 'info' ? 'info' : 'check'} class="icon icon-sm" /></span><span class="toast-text">{message().text}</span><button type="button" class="toast-close" aria-label="Tutup notifikasi" onClick={dismissToast}><Icon name="close" class="icon icon-sm" /></button></div>}</Show>
        </div>
      </Show>
    </Show>
  );

  function updateFilter(key: keyof Filters, value: string) {
    setFilters((current) => ({ ...current, [key]: value }));
  }
}

function FilterInput(props: { aria: string; field: keyof Filters; value: string; onInput: (key: keyof Filters, value: string) => void; className?: string }) {
  return <th class={props.className}><input class="col-filter" type="search" placeholder={props.aria.replace('Filter ', '')} aria-label={props.aria} autocomplete="off" size="1" value={props.value} onInput={(event) => props.onInput(props.field, event.currentTarget.value)} /></th>;
}

function StockGauge(props: { item: Item }) {
  const max = Math.max(props.item.stock, props.item.minQty * 2, 1);
  const fill = Math.max(0, Math.min(100, (props.item.stock / max) * 100));
  const mark = Math.max(0, Math.min(100, (props.item.minQty / max) * 100));
  return <span class="gauge" title={`Stok ${fmt(props.item.stock)}, minimum ${fmt(props.item.minQty)}`}><i style={{ width: `${fill}%` }} /><b style={{ left: `${mark}%` }} /></span>;
}

function StatusBadge(props: { item: Item }) {
  return <span class="lg-badge" data-tone={isLow(props.item) ? 'danger' : 'success'}>{isLow(props.item) ? 'Rendah' : 'Aman'}</span>;
}

function RankBars(props: { items: RankItem[]; tone: 'in' | 'out' }) {
  const max = () => Math.max(...props.items.map((item) => item.qty), 1);
  return (
    <ul class="rank-list">
      <For each={props.items}>{(item) => (
        <li class="rank-row">
          <div class="rank-head">
            <div class="rank-title">
              <strong>{item.partNo}</strong>
              <span class="cat-badge">{item.category}</span>
            </div>
            <span class={props.tone === 'in' ? 'rank-qty rank-qty--in tabular' : 'rank-qty rank-qty--out tabular'}>
              {props.tone === 'in' ? '+' : '-'}{fmt(item.qty)} {item.unit}
            </span>
          </div>
          <span class="text-ui-caption text-ink-2 truncate">{item.name}</span>
          <span class="rank-bar" aria-hidden="true">
            <i class={props.tone === 'in' ? 'rank-fill rank-fill--in' : 'rank-fill rank-fill--out'} style={{ width: `${Math.max(4, Math.round((item.qty / max()) * 100))}%` }} />
          </span>
        </li>
      )}</For>
    </ul>
  );
}

function HealthDonut(props: { safe: number; low: number; out: number; total: number }) {
  const r = 52;
  const circumference = 2 * Math.PI * r;
  const segments = createMemo(() => {
    const total = Math.max(1, props.total);
    const defs = [
      { key: 'safe', value: props.safe, cls: 'donut-seg donut-seg--safe' },
      { key: 'low', value: props.low, cls: 'donut-seg donut-seg--low' },
      { key: 'out', value: props.out, cls: 'donut-seg donut-seg--out' },
    ];
    let offset = 0;
    return defs.map((def) => {
      const len = (def.value / total) * circumference;
      const segment = { ...def, len, offset };
      offset += len;
      return segment;
    });
  });
  return (
    <svg class="donut" viewBox="0 0 140 140" role="img" aria-label={`Kesehatan stok: ${props.safe} aman, ${props.low} rendah, ${props.out} habis`}>
      <circle class="donut-track" cx="70" cy="70" r={r} />
      <For each={segments()}>{(segment) => (
        <Show when={segment.len > 0}>
          <circle
            class={segment.cls}
            cx="70"
            cy="70"
            r={r}
            stroke-dasharray={`${segment.len} ${circumference - segment.len}`}
            stroke-dashoffset={-segment.offset}
            transform="rotate(-90 70 70)"
          />
        </Show>
      )}</For>
      <text class="donut-value" x="70" y="68" text-anchor="middle">{fmt(props.total)}</text>
      <text class="donut-label" x="70" y="86" text-anchor="middle">item</text>
    </svg>
  );
}

function TrendChart(props: { data: { date: string; masuk: number; keluar: number }[] }) {
  const W = 640;
  const H = 230;
  const L = 44;
  const R = 14;
  const T = 16;
  const B = 30;
  const model = createMemo(() => {
    const data = props.data;
    const maxVal = Math.max(1, ...data.map((point) => Math.max(point.masuk, point.keluar)));
    const yMax = Math.max(4, Math.ceil(maxVal / 4) * 4);
    const plotW = W - L - R;
    const plotH = H - T - B;
    const x = (index: number) => (data.length <= 1 ? L + plotW / 2 : L + (index / (data.length - 1)) * plotW);
    const y = (value: number) => T + plotH - (value / yMax) * plotH;
    const pointsIn = data.map((point, index) => [x(index), y(point.masuk)] as const);
    const pointsOut = data.map((point, index) => [x(index), y(point.keluar)] as const);
    const line = (points: readonly (readonly [number, number])[]) =>
      points.map(([px, py], index) => `${index === 0 ? 'M' : 'L'}${px.toFixed(1)} ${py.toFixed(1)}`).join(' ');
    const area = (points: readonly (readonly [number, number])[]) => points.length
      ? `${line(points)} L${x(points.length - 1).toFixed(1)} ${(T + plotH).toFixed(1)} L${x(0).toFixed(1)} ${(T + plotH).toFixed(1)} Z`
      : '';
    const yTicks = [0, 1, 2, 3, 4].map((step) => ({ value: (yMax * step) / 4, y: y((yMax * step) / 4) }));
    const labelStep = Math.max(1, Math.ceil(data.length / 6));
    const xLabels = data
      .map((point, index) => ({ date: point.date, index }))
      .filter(({ index }) => index === 0 || index === data.length - 1 || (index % labelStep === 0 && index < data.length - 2));
    return {
      data,
      plotW,
      plotH,
      yMax,
      x,
      y,
      pointsIn,
      pointsOut,
      lineIn: line(pointsIn),
      lineOut: line(pointsOut),
      areaIn: area(pointsIn),
      areaOut: area(pointsOut),
      yTicks,
      xLabels,
      bottom: T + plotH,
      dotRadius: data.length > 45 ? 1.6 : 2.6,
    };
  });
  return (
    <div class="trend-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Grafik tren qty masuk dan keluar" preserveAspectRatio="xMidYMid meet">
        <For each={model().yTicks}>{(tick) => (
          <>
            <line class="trend-grid" x1={L} x2={W - R} y1={tick.y} y2={tick.y} />
            <text class="trend-label" x={L - 8} y={tick.y + 4} text-anchor="end">{fmt(tick.value)}</text>
          </>
        )}</For>
        <path class="trend-area trend-area--in" d={model().areaIn} />
        <path class="trend-area trend-area--out" d={model().areaOut} />
        <path class="trend-line trend-line--in" d={model().lineIn} />
        <path class="trend-line trend-line--out" d={model().lineOut} />
        <For each={model().pointsIn}>{(point, index) => (
          <circle class="trend-dot trend-dot--in" cx={point[0]} cy={point[1]} r={model().dotRadius}>
            <title>{`${fmtDate(model().data[index()].date)} · Masuk ${fmt(model().data[index()].masuk)}`}</title>
          </circle>
        )}</For>
        <For each={model().pointsOut}>{(point, index) => (
          <circle class="trend-dot trend-dot--out" cx={point[0]} cy={point[1]} r={model().dotRadius}>
            <title>{`${fmtDate(model().data[index()].date)} · Keluar ${fmt(model().data[index()].keluar)}`}</title>
          </circle>
        )}</For>
        <For each={model().xLabels}>{({ index, date }) => (
          <text class="trend-label" x={model().x(index)} y={H - 8} text-anchor={index === 0 ? 'start' : index === model().data.length - 1 ? 'end' : 'middle'}>
            {fmtShortDate(date)}
          </text>
        )}</For>
      </svg>
    </div>
  );
}

function MoveRow(props: { move: Move }) {
  return <li class="move"><div class="move-main"><span class="lg-badge" data-tone={TYPE_TONE[props.move.type]} data-dot="false">{typeLabel(props.move.type)}</span><span class="move-note text-ui-body"><strong>{props.move.partNo}</strong> · {props.move.name}</span><span class="text-ui-caption text-ink-2">{fmtWhen(props.move.createdAt)} · {props.move.username}{props.move.note ? ` · ${props.move.note}` : ''}</span></div><div class="move-nums tabular"><span class="move-qty">{props.move.qty > 0 ? '+' : ''}{fmt(props.move.qty)}</span><span class="text-ui-caption text-ink-2">Saldo {fmt(props.move.balance)}</span></div></li>;
}

