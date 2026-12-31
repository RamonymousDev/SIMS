import { existsSync, readFileSync } from 'node:fs';
import { defineSeed } from 'void/seed';
import { hashPassword } from '../src/server/auth';
import type { batches, items, moves, users } from './schema';

type NewItem = typeof items.$inferInsert;
type NewUser = typeof users.$inferInsert;
type NewBatch = typeof batches.$inferInsert;
type NewMove = typeof moves.$inferInsert;
type SeedCategory = 'FG' | 'HW' | 'RM' | 'SP';
type SeedMoveType = 'masuk' | 'keluar' | 'opname';
type SeedLine = { itemId: number; mode: 'qty' | 'leave' | 'delta'; value: number };
type SeedEvent = {
  at: string;
  kind: SeedMoveType;
  user: string;
  note: string;
  lines: SeedLine[];
};

const SEED_CATEGORIES: SeedCategory[] = ['FG', 'HW', 'RM', 'SP'];
const LEADER_PASSWORD = 'sims-leader-2026';
const STAFF_PASSWORD = 'sims-staff-2026';

// Data contoh untuk pengembangan lokal: 5 item per kategori.
const sampleItems: NewItem[] = [
  // FG - Finished Goods
  { partNo: 'FG-001', name: 'Rak Besi 4 Tingkat', category: 'FG', unit: 'pcs', location: 'Gudang A-1', customer: 'PT Maju Bersama', supplier: 'PT Baja Nusantara', model: 'RK-4T', minQty: 5 },
  { partNo: 'FG-002', name: 'Pintu Panel Listrik', category: 'FG', unit: 'pcs', location: 'Gudang A-2', customer: 'PT Nusantara Energi', supplier: 'PT Panelindo Elektrik', model: 'PP-12', minQty: 3 },
  { partNo: 'FG-003', name: 'Box Panel Outdoor', category: 'FG', unit: 'pcs', location: 'Gudang A-3', customer: 'PT Nusantara Energi', supplier: 'PT Panelindo Elektrik', model: 'BPO-8', minQty: 10 },
  { partNo: 'FG-004', name: 'Meja Kerja Perakitan', category: 'FG', unit: 'pcs', location: 'Gudang B-1', customer: 'PT Global Manufaktur', supplier: 'PT Karya Logam', model: 'MK-2', minQty: 2 },
  { partNo: 'FG-005', name: 'Cable Tray Ladder 2 Meter', category: 'FG', unit: 'pcs', location: 'Gudang B-2', customer: 'PT Maju Bersama', supplier: 'PT Baja Nusantara', model: 'CT-2M', minQty: 20 },

  // HW - Hardware
  { partNo: 'HW-001', name: 'Baut Hex M8 x 30 mm', category: 'HW', unit: 'pcs', location: 'Rak C-1', customer: 'Internal', supplier: 'CV Sinar Teknik', model: 'HEX-M8', minQty: 200 },
  { partNo: 'HW-002', name: 'Mur Hex M8', category: 'HW', unit: 'pcs', location: 'Rak C-1', customer: 'Internal', supplier: 'CV Sinar Teknik', model: 'NUT-M8', minQty: 200 },
  { partNo: 'HW-003', name: 'Ring Plat M8', category: 'HW', unit: 'pcs', location: 'Rak C-2', customer: 'Internal', supplier: 'CV Sinar Teknik', model: 'WS-M8', minQty: 300 },
  { partNo: 'HW-004', name: 'Engsel Pintu Stainless 4 inci', category: 'HW', unit: 'pcs', location: 'Rak C-3', customer: 'CV Sinar Teknik', supplier: 'PT Mitra Hardware', model: 'HNG-4', minQty: 24 },
  { partNo: 'HW-005', name: 'Sekrup Self Drilling 6 x 25 mm', category: 'HW', unit: 'pcs', location: 'Rak C-4', customer: 'CV Sinar Teknik', supplier: 'PT Mitra Hardware', model: 'SDS-6', minQty: 500 },

  // RM - Raw Material
  { partNo: 'RM-001', name: 'Plat Besi Hitam 2 mm', category: 'RM', unit: 'sheet', location: 'Gudang D-1', customer: 'PT Global Manufaktur', supplier: 'PT Baja Nusantara', model: 'PLT-2', minQty: 10 },
  { partNo: 'RM-002', name: 'Plat Stainless 304 1,5 mm', category: 'RM', unit: 'sheet', location: 'Gudang D-2', customer: 'PT Maju Bersama', supplier: 'PT Stainless Jaya', model: 'SUS-15', minQty: 5 },
  { partNo: 'RM-003', name: 'Pipa Galvanis 1 inci', category: 'RM', unit: 'pcs', location: 'Gudang D-3', customer: 'CV Sinar Teknik', supplier: 'PT Baja Nusantara', model: 'PIPA-1', minQty: 30 },
  { partNo: 'RM-004', name: 'Besi Beton Polos 10 mm', category: 'RM', unit: 'kg', location: 'Gudang E-1', customer: 'PT Global Manufaktur', supplier: 'PT Baja Nusantara', model: 'BJ-10', minQty: 100 },
  { partNo: 'RM-005', name: 'Kawat Tembaga 1,5 mm', category: 'RM', unit: 'coil', location: 'Gudang E-2', customer: 'PT Nusantara Energi', supplier: 'PT Tembaga Prima', model: 'CU-15', minQty: 6 },

  // SP - Spare Part
  { partNo: 'SP-001', name: 'Bearing 6204 2RS', category: 'SP', unit: 'pcs', location: 'Rak F-1', customer: 'Internal', supplier: 'PT Sparepart Mesin', model: 'BRG-6204', minQty: 12 },
  { partNo: 'SP-002', name: 'V-Belt A-38', category: 'SP', unit: 'pcs', location: 'Rak F-2', customer: 'Internal', supplier: 'PT Sparepart Mesin', model: 'VB-A38', minQty: 8 },
  { partNo: 'SP-003', name: 'Filter Udara Kompresor', category: 'SP', unit: 'pcs', location: 'Rak F-3', customer: 'PT Nusantara Energi', supplier: 'CV Teknik Mandiri', model: 'FLT-KOM', minQty: 4 },
  { partNo: 'SP-004', name: 'Oli Mesin SAE 40', category: 'SP', unit: 'pcs', location: 'Rak F-4', customer: 'Internal', supplier: 'PT Pelumas Nusantara', model: 'OLI-40', minQty: 10 },
  { partNo: 'SP-005', name: 'Mata Bor HSS 8 mm', category: 'SP', unit: 'pcs', location: 'Rak F-5', customer: 'CV Sinar Teknik', supplier: 'CV Teknik Mandiri', model: 'DRL-8', minQty: 15 },
];

function envValue(key: string): string | undefined {
  const fromProcess = process.env[key];
  if (fromProcess) return fromProcess;
  try {
    if (!existsSync('.env')) return undefined;
    const line = readFileSync('.env', 'utf8').split(/\r?\n/).find((entry) => entry.startsWith(`${key}=`));
    if (!line) return undefined;
    return line.slice(key.length + 1).trim().replace(/^['"]|['"]$/g, '');
  } catch {
    return undefined;
  }
}

function mulberry32(seed: number) {
  let value = seed;
  return () => {
    value |= 0;
    value = (value + 0x6d2b79f5) | 0;
    let t = Math.imul(value ^ (value >>> 15), 1 | value);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const randInt = (min: number, max: number, rand: () => number) =>
  min + Math.floor(rand() * (max - min + 1));

const pickOne = <T,>(list: T[], rand: () => number) => list[Math.floor(rand() * list.length)]!;

function buildSeedEvents(
  itemsByCategory: Map<SeedCategory, { id: number; partNo: string; minQty: number }[]>,
): SeedEvent[] {
  const events: SeedEvent[] = [];
  const outgoingTimes = ['03:10:00', '06:45:00', '09:30:00', '15:40:00', '18:15:00'];
  const incomingTimes = ['02:30:00', '04:15:00', '08:20:00', '15:25:00'];
  const opnamePlan: Record<SeedCategory, { day: number; delta: number }[]> = {
    FG: [{ day: 7, delta: 0 }, { day: 15, delta: 0 }, { day: 23, delta: -1 }],
    HW: [{ day: 9, delta: 0 }, { day: 16, delta: 0 }, { day: 24, delta: -2 }],
    RM: [{ day: 8, delta: 0 }, { day: 18, delta: 0 }, { day: 26, delta: 2 }],
    SP: [{ day: 11, delta: 0 }, { day: 19, delta: 0 }, { day: 27, delta: -1 }],
  };
  const slowParts = new Set(['HW-005', 'SP-004']);
  const incomingNotes = ['Restock supplier', 'Penerimaan gudang', 'Retur produksi'];
  const outgoingNotes = ['Pemakaian produksi', 'Pengiriman customer', 'Permintaan line'];

  for (const [catIndex, category] of SEED_CATEGORIES.entries()) {
    const categoryItems = itemsByCategory.get(category) ?? [];
    if (!categoryItems.length) continue;
    const rand = mulberry32(20261201 + catIndex * 7919);
    const pickItem = (allowSlow: boolean) => {
      const pool = allowSlow ? categoryItems : categoryItems.filter((item) => !slowParts.has(item.partNo));
      const usable = pool.length ? pool : categoryItems;
      return rand() < 0.45 ? usable[0]! : pickOne(usable, rand);
    };

    for (let day = 1; day <= 30; day++) {
      const date = `2026-12-${String(day).padStart(2, '0')}`;
      if (rand() < 0.78) {
        const lines = new Map<number, SeedLine>();
        const count = randInt(1, 2, rand);
        for (let n = 0; n < count; n++) {
          const item = pickItem(true);
          if (lines.has(item.id)) continue;
          const qty = randInt(1, Math.max(1, Math.round(item.minQty * 0.25)), rand);
          lines.set(item.id, { itemId: item.id, mode: 'qty', value: qty });
        }
        events.push({
          at: `${date} ${pickOne(incomingTimes, rand)}`,
          kind: 'masuk',
          user: `staff_${category.toLowerCase()}`,
          note: pickOne(incomingNotes, rand),
          lines: [...lines.values()],
        });
      }
      if (rand() < 0.72) {
        const lines = new Map<number, SeedLine>();
        const count = randInt(1, 2, rand);
        for (let n = 0; n < count; n++) {
          const item = pickItem(false);
          if (lines.has(item.id)) continue;
          const qty = randInt(1, Math.max(1, Math.round(item.minQty * 0.18)), rand);
          lines.set(item.id, { itemId: item.id, mode: 'qty', value: qty });
        }
        events.push({
          at: `${date} ${pickOne(outgoingTimes, rand)}`,
          kind: 'keluar',
          user: `staff_${category.toLowerCase()}`,
          note: pickOne(outgoingNotes, rand),
          lines: [...lines.values()],
        });
      }
    }

    for (const opname of opnamePlan[category]) {
      const item = categoryItems[0]!;
      events.push({
        at: `2026-12-${String(opname.day).padStart(2, '0')} 04:00:00`,
        kind: 'opname',
        user: `leader_${category.toLowerCase()}`,
        note: 'Opname gudang',
        lines: [{ itemId: item.id, mode: 'delta', value: opname.delta }],
      });
    }
  }

  const find = (partNo: string) => {
    for (const list of itemsByCategory.values()) {
      const found = list.find((item) => item.partNo === partNo);
      if (found) return found;
    }
    return undefined;
  };
  const fg002 = find('FG-002');
  const fg003 = find('FG-003');
  const fg001 = find('FG-001');
  const hw001 = find('HW-001');

  // Event yang dikunci agar dashboard/rekap punya variasi status.
  if (fg002) {
    events.push({
      at: '2026-12-30 19:00:00',
      kind: 'keluar',
      user: 'staff_fg',
      note: 'Pengiriman customer',
      lines: [{ itemId: fg002.id, mode: 'leave', value: 0 }],
    });
  }
  if (fg003) {
    events.push({
      at: '2026-12-30 19:05:00',
      kind: 'keluar',
      user: 'staff_fg',
      note: 'Pengiriman customer',
      lines: [{ itemId: fg003.id, mode: 'leave', value: Math.max(0, fg003.minQty - 3) }],
    });
  }
  if (hw001) {
    events.push({
      at: '2026-12-30 19:10:00',
      kind: 'keluar',
      user: 'staff_hw',
      note: 'Pemakaian produksi',
      lines: [{ itemId: hw001.id, mode: 'leave', value: Math.max(0, Math.floor(hw001.minQty * 0.75)) }],
    });
  }
  if (fg001) {
    events.push({
      at: '2026-12-31 00:35:00',
      kind: 'masuk',
      user: 'staff_fg',
      note: 'Restock pagi',
      lines: [{ itemId: fg001.id, mode: 'qty', value: 5 }],
    });
  }

  return events.sort((a, b) => a.at.localeCompare(b.at));
}

export default defineSeed<typeof import('./schema')>(async ({ db, schema }) => {
  const adminUser = envValue('APP_USER') ?? 'admin';
  const adminPassword = envValue('APP_PASSWORD') ?? 'admin12345';

  const itemRows: NewItem[] = sampleItems;
  await db.insert(schema.items).values(itemRows);
  const insertedItems = await db.select().from(schema.items);
  const itemsByCategory = new Map<SeedCategory, { id: number; partNo: string; minQty: number }[]>();
  for (const category of SEED_CATEGORIES) {
    itemsByCategory.set(
      category,
      insertedItems
        .filter((item) => item.category === category)
        .sort((a, b) => a.partNo.localeCompare(b.partNo)),
    );
  }

  const userSeeds: { username: string; password: string; role: string; categories: string }[] = [
    { username: adminUser, password: adminPassword, role: 'SuperAdmin', categories: '' },
  ];
  for (const category of SEED_CATEGORIES) {
    const suffix = category.toLowerCase();
    userSeeds.push({ username: `leader_${suffix}`, password: LEADER_PASSWORD, role: 'Leader', categories: category });
    userSeeds.push({ username: `staff_${suffix}`, password: STAFF_PASSWORD, role: 'Staff', categories: category });
  }
  const userRows: NewUser[] = [];
  for (const seed of userSeeds) {
    userRows.push({
      username: seed.username,
      hash: await hashPassword(seed.password),
      role: seed.role,
      categories: seed.categories,
      active: 1,
    });
  }
  await db.insert(schema.users).values(userRows);
  const insertedUsers = await db.select().from(schema.users);
  const userIdByUsername = new Map(insertedUsers.map((user) => [user.username, user.id]));

  const stockByItem = new Map<number, number>();
  const events: SeedEvent[] = [];
  for (const category of SEED_CATEGORIES) {
    const categoryItems = itemsByCategory.get(category) ?? [];
    const initialLines: SeedLine[] = [];
    for (const item of categoryItems) {
      const initial = Math.max(item.minQty * 5, 50);
      stockByItem.set(item.id, 0);
      initialLines.push({ itemId: item.id, mode: 'qty', value: initial });
    }
    events.push({
      at: '2026-11-30 03:00:00',
      kind: 'masuk',
      user: adminUser,
      note: 'Saldo awal November',
      lines: initialLines,
    });
  }
  events.push(...buildSeedEvents(itemsByCategory));
  events.sort((a, b) => a.at.localeCompare(b.at));

  const batchRows: NewBatch[] = [];
  const moveRows: NewMove[] = [];
  let batchSequence = 0;
  for (const event of events) {
    const prepared: { itemId: number; qty: number; balance: number }[] = [];
    for (const line of event.lines) {
      const stock = stockByItem.get(line.itemId) ?? 0;
      let storedQty: number;
      let nextStock: number;
      if (event.kind === 'masuk') {
        storedQty = line.value;
        nextStock = stock + line.value;
      } else if (event.kind === 'keluar') {
        const qty = line.mode === 'leave'
          ? Math.max(0, stock - line.value)
          : Math.min(line.value, stock);
        if (qty <= 0) continue;
        storedQty = -qty;
        nextStock = stock - qty;
      } else {
        nextStock = Math.max(0, stock + line.value);
        storedQty = nextStock - stock;
      }
      prepared.push({ itemId: line.itemId, qty: storedQty, balance: nextStock });
    }
    if (!prepared.length) continue;
    const key = `00000000-0000-4000-8000-${String(++batchSequence).padStart(12, '0')}`;
    const userId = userIdByUsername.get(event.user) ?? userIdByUsername.get(adminUser) ?? insertedUsers[0]!.id;
    for (const line of prepared) stockByItem.set(line.itemId, line.balance);
    batchRows.push({
      key,
      userId,
      payload: JSON.stringify([event.kind, event.note, prepared.map(({ itemId, qty }) => ({ itemId, qty }))]),
      createdAt: event.at,
    });
    for (const line of prepared) {
      moveRows.push({
        itemId: line.itemId,
        type: event.kind,
        qty: line.qty,
        note: event.note,
        balance: line.balance,
        batchKey: key,
        createdAt: event.at,
      });
    }
  }

  const chunkSize = 50;
  for (let index = 0; index < batchRows.length; index += chunkSize) {
    await db.insert(schema.batches).values(batchRows.slice(index, index + chunkSize));
  }
  for (let index = 0; index < moveRows.length; index += chunkSize) {
    await db.insert(schema.moves).values(moveRows.slice(index, index + chunkSize));
  }
});
