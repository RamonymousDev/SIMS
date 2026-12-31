import type {
  AttentionItem,
  Category,
  DraftUser,
  Filters,
  Item,
  ItemColumnKey,
  MoveType,
  PageId,
  Role,
} from '../types/domain';

export type AppPage = {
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
};

export const ITEM_COLUMNS: { key: ItemColumnKey; label: string; className: string; width: number; locked?: boolean }[] = [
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

export const DASHBOARD_PERIODS = [
  { days: 7, label: 'Harian' },
  { days: 30, label: 'Mingguan' },
  { days: 90, label: 'Bulanan' },
] as const;

export const periodLabel = (days: number) => DASHBOARD_PERIODS.find((period) => period.days === days)?.label ?? `${days} hari`;

export const CATEGORY_CHART_CLASS: Record<Category, string> = {
  FG: 'cat-chart-fg',
  HW: 'cat-chart-hw',
  RM: 'cat-chart-rm',
  SP: 'cat-chart-sp',
};

export const TYPE_LABEL: Record<MoveType, string> = { masuk: 'Masuk', keluar: 'Keluar', opname: 'Opname' };
export const TYPE_TONE: Record<MoveType, string> = { masuk: 'success', keluar: '', opname: 'info' };

export const PAGES: AppPage[] = [
  { id: 'dashboard', label: 'Dashboard', short: 'Dashboard', title: 'Dashboard', icon: 'grid' },
  { id: 'items', label: 'Stok', short: 'Stok', title: 'Stok', icon: 'archive', badge: true },
  { id: 'moves', label: 'Mutasi', short: 'Mutasi', title: 'Mutasi', icon: 'arrows' },
  { id: 'master', label: 'Master Item', short: 'Master', title: 'Master Item', icon: 'archive', manager: true, hideTab: true },
  { id: 'import', label: 'Import Item', short: 'Import', title: 'Import Item', icon: 'upload', manager: true, hideTab: true, hiddenNav: true },
  { id: 'reports', label: 'Laporan', short: 'Laporan', title: 'Laporan', icon: 'chart' },
  { id: 'users', label: 'Pengguna', short: 'Pengguna', title: 'Pengguna', icon: 'users', admin: true },
  { id: 'audit', label: 'Audit Log', short: 'Audit', title: 'Audit Log', icon: 'shield', admin: true, hideTab: true },
];

export const USER_ROLE_OPTIONS: Role[] = ['Staff', 'Leader', 'Manager', 'SuperAdmin'];

export const MAX_REPORT_DAYS = 92;
export const MAX_MOVE_LINES = 50;
export const MAX_IMPORT_BYTES = 256 * 1024;
export const MAX_ITEM_IMPORT_ROWS = 300;

export const canManageItems = (role: Role | undefined) => role === 'SuperAdmin' || role === 'Manager';

export const isLow = (item: Item) => item.stock < item.minQty;
export const typeLabel = (type: MoveType) => TYPE_LABEL[type] ?? type;
export const attentionStatusLabel = (status: AttentionItem['status']) =>
  status === 'habis' ? 'Habis' : status === 'rendah' ? 'Rendah' : 'Segera habis';

export const isPageActive = (current: PageId, entryId: PageId) =>
  current === entryId || (entryId === 'master' && current === 'import');

export const emptyFilters = (): Filters => ({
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

export const blankUser = (): DraftUser => ({ username: '', password: '', role: 'Staff', categories: [], active: true });
