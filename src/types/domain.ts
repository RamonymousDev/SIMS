export const CATEGORIES = ['FG', 'HW', 'RM', 'SP'] as const;
export const ROLES = ['SuperAdmin', 'Manager', 'Leader', 'Staff'] as const;

export type Category = typeof CATEGORIES[number];
export type Role = typeof ROLES[number];
export type MoveType = 'masuk' | 'keluar' | 'opname';
export type PageId = 'dashboard' | 'items' | 'moves' | 'reports' | 'users' | 'master' | 'import' | 'audit' | 'module';
export type ToastTone = 'success' | 'danger' | 'info';
export type ThemeMode = 'light' | 'dark';
export type DashboardPeriod = 7 | 30 | 90;
export type ReportMode = 'recap' | 'moves';

export type User = {
  id: number;
  username: string;
  role: Role;
  categories: string;
};

export type Item = {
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
  active: number;
  stock: number;
};

export type AuditLog = {
  id: number;
  userId: number | null;
  username: string;
  role: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  detail: string;
  createdAt: string;
};

export type AuditLogResult = {
  rows: AuditLog[];
  total: number;
  limit: number;
  offset: number;
  actions: string[];
};

export type Move = {
  id: number;
  itemId: number;
  partNo: string;
  name: string;
  category: Category;
  customer: string;
  model: string;
  type: MoveType;
  qty: number;
  balance: number;
  note: string;
  createdAt: string;
  username: string;
};

export type AttentionItem = Item & {
  avgDailyOut: number;
  coverageDays: number | null;
  status: 'habis' | 'rendah' | 'kritis';
};

export type RankItem = {
  itemId: number;
  partNo: string;
  name: string;
  category: Category;
  unit: string;
  qty: number;
};

export type Dashboard = {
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

export type Report = {
  start: string;
  end: string;
  rows: Move[];
  summary: { count: number; masuk: number; keluar: number; opname: number };
};

export type StockRecapRow = {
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

export type StockRecap = {
  start: string;
  end: string;
  rows: StockRecapRow[];
  summary: { itemCount: number; opening: number; masuk: number; keluar: number; opname: number; ending: number };
};

export type Account = {
  username: string;
  role: Role;
  categories: string;
  active: number;
};

export type Filters = Record<
  'partNo' | 'category' | 'name' | 'customer' | 'supplier' | 'model' | 'location' | 'stockMin' | 'stockMax' | 'status',
  string
>;

export type DraftUser = {
  username: string;
  password: string;
  role: Role;
  categories: Category[];
  active: boolean;
};

export type MoveLine = {
  itemId: number | '';
  qty: string;
  id: number;
};

export type ItemImportRow = {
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

export type ItemColumnKey =
  | 'partNo'
  | 'category'
  | 'name'
  | 'customer'
  | 'supplier'
  | 'model'
  | 'location'
  | 'stock'
  | 'minQty'
  | 'position'
  | 'status';
