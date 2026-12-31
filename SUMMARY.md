# SUMMARY.md — Kartu Stok (SIMS)

Dokumen ini adalah ringkasan lengkap proyek **Kartu Stok / SIMS** agar manusia maupun AI/agent berikutnya dapat langsung memahami arsitektur, aturan bisnis, kontrak data, UI, keamanan, dan konvensi pengembangan tanpa harus membaca seluruh kode terlebih dahulu.

Dokumen terkait:
- `AGENTS.md` — aturan utama & Definition of Done.
- `.github/copilot-instructions.md` — panduan ringkas untuk coding agent.
- `docs/DESIGN.md` — kontrak sistem desain **UI Design Minimal** (token & aturan visual; wajib dibaca sebelum mengubah UI).

---

## 1. Ringkasan Aplikasi

Kartu Stok (judul aplikasi: **SIMS**) adalah aplikasi web inventaris satu halaman (SPA) untuk mencatat stok material dengan 4 kategori:

| Kode | Arti (dari seed) |
|---|---|
| `FG` | Finished Goods |
| `HW` | Hardware |
| `RM` | Raw Material |
| `SP` | Spare Part |

Fitur utama:
- Login/logout berbasis sesi cookie (`sid`).
- **Dashboard PPIC**: KPI stok (total item, total unit, stok habis, stok rendah, perlu tindakan, mutasi hari ini), tren mutasi masuk vs keluar (7/30/90 hari), kesehatan stok (donut aman/rendah/habis), daftar perlu tindakan + estimasi stok habis, sebaran kategori, top keluar/masuk, slow moving, ringkasan opname, dan aktivitas terbaru.
- **Stok (`items`)**: monitoring tabel item dengan filter per kolom, column toggle, ekspor CSV, dan panel detail (sheet) berisi riwayat mutasi item. Tidak ada aksi tambah item di halaman ini.
- **Master Item (`master`, khusus SuperAdmin/Manager)**: tab **Daftar Item** (pencarian + tabel master + tombol Tambah item) dan **Import Item** (`#import`: upload CSV, pratinjau, impor atomik).
- **Mutasi**: form multi-baris untuk `masuk`, `keluar`, atau `opname` (stok fisik), tersimpan atomik dan idempoten; daftar 12 mutasi terakhir. Import CSV mutasi dan template tersedia di form.
- **Laporan**: dua mode dalam satu halaman — **Rekap Stok** per item (Stock Awal, Masuk, Keluar, Opname, Stock Akhir; semua item tampil) dan **Mutasi** (riwayat) — berdasarkan rentang tanggal dengan cut-off hari kerja pabrik 07.30 WIB, maksimal 92 hari, ekspor CSV.
- **Pengguna** (khusus SuperAdmin): daftar akun, tambah/perbarui akun, role, status aktif, kategori akses Staff.
- Tema terang/gelap, layout responsif (sidebar desktop, sheet navigasi mobile, tab bar bawah), dan dukungan aksesibilitas (fokus, `inert`, focus trap, Escape).

Aplikasi berjalan sepenuhnya di server function (tidak ada REST API terpisah). Semua aturan keamanan/otorisasi ditegakkan di server (`src/server/*.server.ts`); UI hanya menyembunyikan kontrol.

Stok tidak disimpan di tabel `items`: definisi logisnya jumlah seluruh `moves.qty`, tetapi query baca mengambil `moves.balance` dari mutasi terakhir tiap item agar tidak memindai seluruh riwayat (lihat §7 dan §18).

---

## 2. Stack & Versi

Dari `package.json`:
- **Void** `^1.22.0` (framework full-stack, target Cloudflare Workers + D1).
- **Vite** `^8.4.6` + `@solidjs/vite-plugin` `^3.0.1`.
- **Solid 2** (`solid-js` `^2.0.6`, `@solidjs/web` `^2.0.6`) dengan **SSR start mode** (`ssr: true`, `serverFunctions: true`).
- **TypeScript** `^7.1.2` (strict).
- **Zod** `^4.6.7` untuk validasi input server function.
- **Inter Variable** via `@fontsource-variable/inter` (font di-bundle sendiri, bukan Google Fonts).
- Tidak ada Tailwind runtime/PostCSS di proyek ini: kelas seperti `lg-ui-card`, `lg-glass`, `text-ui-*` didefinisikan sebagai CSS biasa di `src/styles/app.css` (entry) + `src/styles/lg-tokens.css`, `src/styles/lg-product.css`, dan `src/styles/app/*.css`.
- Tidak ada test runner / script `test` (belum ada unit/integration/e2e test).

Konfigurasi build:
- `vite.config.ts`: `voidPlugin()` + `solid({ start: { middleware: './src/start-middleware.ts' }, ssr: true, serverFunctions: true, env: false })`.
- `void.config.ts`: inference SolidStart, nama Worker (`kartu-stok`), dan rate limit login (Cloudflare rate-limit bindings). Header keamanan/CSP/Cache-Control dipasang di `src/start-middleware.ts` (bukan `routing.headers` Void karena handler solid-start menolak routing headers saat deploy native Cloudflare).
- `tsconfig.json`: extend `.void/tsconfig.json`, `jsxImportSource: "@solidjs/web"`, `skipLibCheck: true` (jangan dihapus), include `types.d.ts` (jangan dihapus), `env.ts`, `db`, `src`, `vite.config.ts`, `void.config.ts`.

---

## 3. Struktur Proyek

Struktur mengikuti konvensi Void (root: `db/`, `env.ts`, `vite.config.ts`, `void.config.ts`, `tsconfig.json`, `types.d.ts`) dan SolidStart (entry `src/App.tsx` + `src/Document.tsx` + `src/start-middleware.ts`), dengan kode aplikasi berlapis di `src/`:

```
.
├─ AGENTS.md                  # aturan & perintah utama proyek
├─ SUMMARY.md                 # dokumen ini
├─ README.md                  # panduan singkat lokal/deploy
├─ docs/
│  ├─ DESIGN.md               # kontrak UI Design Minimal (token + aturan)
│  ├─ screenshots/            # screenshot referensi UI (tidak di-deploy)
│  └─ sims-*.mp4/png          # video & preview tutorial (tidak di-deploy)
├─ env.ts                     # skema env APP_USER / APP_PASSWORD (Void defineEnv)
├─ void.config.ts             # inference + worker name + rate limit login
├─ vite.config.ts             # plugin Void + Solid SSR + middleware
├─ tsconfig.json, types.d.ts  # TypeScript + deklarasi CloudContextVariables
├─ db/
│  ├─ schema.ts               # skema Drizzle/D1 (items, moves, users, sessions, batches)
│  ├─ seed.ts                 # data demo lokal Desember 2026
│  └─ migrations/             # SQL migrasi Drizzle
├─ scripts/lg-audit.mjs       # audit statis aturan UI Design Minimal
├─ src/
│  ├─ App.tsx                 # root UI: orkestrasi state, routing hash, komposisi shell + halaman
│  ├─ Document.tsx            # shell SSR (<html lang="id" data-theme="light">, <title>SIMS</title>)
│  ├─ start-middleware.ts     # nonce CSP + header keamanan + no-store /_server/*
│  ├─ pages/                  # satu file per halaman (Dashboard, Stok, Mutasi, MasterItem, ImportItem, Laporan, Pengguna, Audit, Login)
│  ├─ modules/                # registry modul kategori + ModuleHost + fg/ (FgModule, types, server/fg.server.ts)
│  ├─ components/
│  │  ├─ layout/              # AppSidebar, AppToolbar, AppTabbar, ItemDetailSheet, ItemFormDialog, Toast
│  │  ├─ ui/                  # Icon, FilterInput, ItemCombobox, Select, MoveRow, StatusBadge, StockGauge
│  │  └─ charts/              # TrendChart, HealthDonut, RankBars
│  ├─ hooks/                  # useToast, useTheme, useStockColumns, useItemDetail, useItemManagement, useMoveForm, useReports, useAccounts, useAuditLogs
│  ├─ lib/                    # constants (PAGES, ITEM_COLUMNS, dll.), access (allowed/canOperateCategory), format, csv, ids, popover (posisi panel dropdown)
│  ├─ types/                  # domain.ts (tipe + CATEGORIES/ROLES) dan api.ts (ServerResult)
│  ├─ api/client.ts           # callServer(): unwrap ServerResult / throw Error(status)
│  ├─ server/
│  │  ├─ auth.server.ts       # getCurrentUser, login, logout ('use server')
│  │  ├─ items.server.ts      # getItems, createItem, updateItem, setItemActive, importItems
│  │  ├─ dashboard.server.ts  # getDashboard
│  │  ├─ moves.server.ts      # getRecentMoves, getItemHistory, submitMove
│  │  ├─ reports.server.ts    # getReport, getStockRecap
│  │  ├─ accounts.server.ts   # getAccounts, saveAccount
│  │  ├─ audit.server.ts      # getAuditLogs
│  │  ├─ auth.ts, validation.ts, http.ts, time.ts, queries.ts, schemas.ts, audit.ts # helper server-only
│  ├─ styles/
│  │  ├─ app.css              # entry CSS → impor token + product + bagian aplikasi
│  │  ├─ lg-tokens.css        # token desain (warna, tipografi, radius, spacing, glass)
│  │  ├─ lg-product.css       # komponen produk (lg-app, lg-ui-card, lg-toolbar, lg-table, dll.)
│  │  └─ app/                 # base, buttons, login, forms, layout, tables, dashboard, moves, reports, overlays, toast, combobox, select, audit
├─ dist/, .cloudflare/, .void/, .wrangler/ # hasil generate/build/lokal — jangan diedit manual
└─ login-state.yml, mobile-*.yml, .playwright-mcp/ # artefak alat bantu lokal (gitignored)
```

---

## 4. Menjalankan & Perintah

```sh
npm install
npm run db:migrate      # terapkan migrasi ke D1 lokal
npm run typecheck       # void prepare && tsc --noEmit
npm run dev             # http://localhost:5173 (dev server mendengarkan ::1 / localhost)
npm run build           # build client + SSR (output ke dist/ dan .cloudflare/)
npm run audit           # audit UI Design Minimal (scripts/lg-audit.mjs)
npm run audit -- src --legacy   # tampilkan juga file di luar cakupan audit
npm run db:generate     # hanya setelah mengubah db/schema.ts (buat SQL migrasi)
npm run db:seed         # isi ulang D1 lokal dengan 20 item contoh
npx void db reset --yes # reset D1 lokal + terapkan ulang migrasi
npm run deploy          # void deploy --platform cloudflare
npx void secret put APP_USER
npx void secret put APP_PASSWORD
npx void env check      # validasi env
```

Catatan:
- Setelah mengubah `db/schema.ts`: `npm run db:generate` → tinjau SQL di `db/migrations/` → `npm run db:migrate`.
- Commit `db/migrations/` dan `void.lock.json` bila memakai Git.
- Jika `secret put` menolak karena Worker belum ada, ikuti petunjuk terminal.
- Di Windows, dev server Vite mendengarkan `[::1]:5173`; `http://localhost:5173` bisa diakses browser.
- Saat mengedit `App.tsx` dengan dev server + HMR, error runtime pada effect dapat menyebabkan `[REACTIVITY_HALTED]`; lakukan reload penuh setelah memperbaiki kode (listener HMR bisa menumpuk jika tidak reload).

Validasi yang tersedia saat ini: `npm run typecheck`, `npm run build`, `npm run audit`, dan pengecekan manual/API ke aplikasi lokal. Tidak ada `npm test`.

---

## 5. Environment & Bootstrap Akun

`env.ts` (Void `defineEnv` + Zod):
- `APP_USER`: string wajib, di-trim, 1–64 karakter.
- `APP_PASSWORD`: string wajib, 12–200 karakter, tidak boleh salah satu placeholder (case-insensitive): `ganti-password-ini`, `changeme`, `change-me`, `password`, `password123`.
- Lokal: `.env` (jangan commit, jangan cetak isinya). Produksi: `npx void secret put APP_USER` / `APP_PASSWORD`.

Bootstrap login pertama (`login()` di `src/server/auth.server.ts`):
- Jika username belum ada di tabel `users` **dan** username+password cocok (constant-time `safeEqual`) dengan `APP_USER`/`APP_PASSWORD` **dan** tabel `users` masih kosong (belum ada user sama sekali), akun baru dibuat sebagai `SuperAdmin` dengan username yang diketik dan hash password tersebut.
- Jika sudah ada minimal 1 user, bootstrap tidak berjalan; login mengikuti data `users`.
- `npm run db:seed` mereset D1 lokal lalu mengisi 20 item, user demo (SuperAdmin dari `APP_USER`/`APP_PASSWORD` `.env`, `leader_<kategori>` role Leader, `staff_<kategori>` role Staff dengan kategori tunggal), dan data mutasi Desember 2026. Akun demo: leader `leader_fg`/`leader_hw`/`leader_rm`/`leader_sp` (password `sims-leader-2026`), staff `staff_fg`/`staff_hw`/`staff_rm`/`staff_sp` (password `sims-staff-2026`). Seed hanya untuk lokal.

---

## 6. Arsitektur & Alur Data

```
Browser (Solid 2 SPA: src/App.tsx + src/pages/* + src/hooks/*)
   │  memanggil server function via import dari src/server/*.server.ts
   ▼
src/server/{auth,items,dashboard,moves,reports,accounts}.server.ts ── 'use server' ──► POST /_server/data/<namaFunction>-<hash>
   │  1. currentRequest() → getRequestEvent().request (cookie, URL, header IP)
   │  2. authenticatedUser() → baca cookie "sid" → SHA-256 → JOIN sessions+users
   │  3. cek role/kategori via src/server/auth.ts allowed()
   │  4. validasi input dengan Zod (src/server/schemas.ts; pesan error bahasa Indonesia)
   │  5. query/mutasi D1 (db.all / db.select / db.insert / db.batch)
   ▼
Cloudflare D1 (SQLite) — primary read untuk memastikan sesi yang dicabut langsung ditolak
   │
   ▼
ServerResult<T> = { ok: true, data } | { ok: false, error, status }
   │  src/api/client.ts callServer() membongkar hasil; jika !ok, throw Error(error) dengan .status
   ▼
State Solid (signals/memos di src/hooks/* dan App) → render UI (src/pages/*, src/components/*)
```

- `src/Document.tsx` hanya shell SSR (`<html>`, `<head>`, `<HydrationScript />`); UI utama dirender oleh `App` di client.
- `src/api/client.ts`:
  ```ts
  export async function callServer<T>(promise: Promise<ServerResult<T>>): Promise<T> {
    const result = await promise;
    if (!result.ok) {
      const error = new Error(result.error) as Error & { status: number };
      error.status = result.status;
      throw error;
    }
    return result.data;
  }
  ```
- Error dari server selalu `{ ok: false, error: string, status: number }`; UI menampilkan `error.message`.
- `src/start-middleware.ts` membungkus respons: membuat `nonce` per request, set `event.nonce`, lalu menimpa header keamanan + CSP ber-nonce (`connect-src 'self'` di produksi; `ws://localhost:*`/`ws://127.0.0.1:*` hanya saat `import.meta.env.DEV` untuk HMR) dan menandai path `/_server/*` dengan `Cache-Control: private, no-store`.

---

## 7. Database (Skema, Invariant, Migrasi)

Sumber: `db/schema.ts` (Drizzle + `void/schema-d1`). Semua stok **tidak disimpan** di `items`.

### `items`
| Kolom | Tipe | Catatan |
|---|---|---|
| `id` | integer PK autoincrement | |
| `part_no` | text NOT NULL UNIQUE | disimpan UPPERCASE saat dibuat (`createItem`) |
| `name` | text NOT NULL | |
| `category` | text NOT NULL | CHECK `IN ('FG','HW','RM','SP')` |
| `unit` | text NOT NULL default `'pcs'` | UI menawarkan pcs/sheet/kg/coil |
| `location` | text NOT NULL default `''` | |
| `customer` | text NOT NULL default `''` | ditambah migrasi kedua, ada index |
| `supplier` | text NOT NULL default `''` | ditambah migrasi keempat (`20261231023021_condemned_franklin_richards.sql`) |
| `model` | text NOT NULL default `''` | ditambah migrasi kedua, ada index |
| `min_qty` | real NOT NULL default 0 | CHECK `>= 0`; API/UI mewajibkan bilangan bulat |
| `active` | integer NOT NULL default 1 | `1` aktif / `0` nonaktif; migrasi kelima `20261231062038_motionless_wendigo.sql`. Item nonaktif wajib stok 0 (dicek server), tidak bisa dimutasi, tidak dihitung di dashboard, tetap tampil di Stok/Master/Laporan |

Stok item secara logis adalah `ROUND(COALESCE(SUM(moves.qty),0), 3)`, tetapi **query baca** (`getItems`, `getDashboard`) dan **perhitungan saldo di `submitMove`** mengambil `moves.balance` dari mutasi terakhir tiap item:

```sql
ROUND(COALESCE((
  SELECT m.balance FROM moves m
  WHERE m.item_id = i.id
  ORDER BY m.id DESC LIMIT 1
), 0), 3) AS stock
```

Dengan index `moves_item`, subquery berhenti setelah satu baris. Item berstatus **rendah** jika `stock < minQty`. `SUM(qty)` tetap merupakan definisi logis stok, tetapi `submitMove` kini juga membaca `balance` mutasi terakhir (di dalam statement `INSERT` pada `db.batch`) sehingga rantai `balance` vs `SUM(qty)` wajib konsisten di produksi.

### `moves`
| Kolom | Tipe | Catatan |
|---|---|---|
| `id` | integer PK autoincrement | |
| `item_id` | integer NOT NULL FK → items.id | index `moves_item` (dipakai untuk mengambil saldo terakhir per item) |
| `type` | text NOT NULL | CHECK `IN ('masuk','keluar','opname')` |
| `qty` | real NOT NULL | **delta** bertanda: `masuk` positif, `keluar` negatif, `opname` selisih (bisa negatif/nol/positif); masukan wajib bilangan bulat |
| `note` | text NOT NULL default `''` | max 200 karakter |
| `balance` | real NOT NULL | saldo stok setelah mutasi; CHECK `balance >= 0` |
| `batch_key` | text NOT NULL FK → batches.key | index `moves_batch` (join laporan/hari ini) |
| `created_at` | text NOT NULL default `datetime('now')` | **tidak dipakai di query baca**; semua tampilan/laporan memakai `batches.created_at` |

Invariant:
1. Stok = jumlah semua `moves.qty` per item; nilai ini sama dengan `moves.balance` mutasi terakhir.
2. Stok tidak boleh minus (dijaga di SQL + CHECK `moves_balance_non_negative`).
3. Semua baris dalam satu pengiriman mutasi disimpan atomik lewat `db.batch`.
4. Semua qty masukan wajib **bilangan bulat** (integer); internal dihitung dalam **milliunit** (`qty * 1000`) sebelum disimpan untuk menghindari drift floating point.
5. `batches` dan `moves` memakai `batch_key` yang sama.
6. Query baca stok bergantung pada konsistensi rantai `balance` (NOT NULL + CHECK `>= 0`); jangan menambah jalur tulis mutasi yang melewati perhitungan `balance`.

### `batches`
| Kolom | Tipe | Catatan |
|---|---|---|
| `key` | text PK | UUID dari client (`crypto.randomUUID()`), idempotency key |
| `user_id` | integer NOT NULL FK → users.id | pencatat batch |
| `payload` | text NOT NULL | JSON kanonik: `[type, note, [{itemId, qty}, ...]]` (qty sudah dinormalisasi) |
| `created_at` | text NOT NULL default `datetime('now')` | **waktu transaksi yang dipakai untuk laporan/tampilan**; index `batches_created` |

### `users`
| Kolom | Tipe | Catatan |
|---|---|---|
| `id` | integer PK autoincrement | |
| `username` | text NOT NULL UNIQUE | |
| `hash` | text NOT NULL | format `salt:hash` PBKDF2-SHA256 |
| `role` | text NOT NULL | CHECK `IN ('SuperAdmin','Manager','Leader','Staff')` |
| `categories` | text NOT NULL default `''` | CSV kategori untuk Staff, mis. `FG,HW` |
| `active` | integer NOT NULL default 1 | CHECK `IN (0,1)`; user nonaktif tidak bisa login & sesinya tidak valid |

### `sessions`
| Kolom | Tipe | Catatan |
|---|---|---|
| `token` | text PK | **SHA-256** dari token cookie (token mentah hanya di cookie) |
| `user_id` | integer NOT NULL FK → users.id | index `sessions_user` |
| `expires` | integer NOT NULL | epoch ms; index `sessions_expires` |

### Migrasi & Seed
- Migrasi 1 (`20261230083005_yummy_surge.sql`): tabel `batches`, `items`, `moves`, `sessions`, `users` + index + CHECK.
- Migrasi 2 (`20261230090138_natural_marvel_zombies.sql`): `ALTER TABLE items ADD customer`, `ADD model`, index `items_customer`, `items_model`.
- Migrasi 3 (`20261231010913_handy_otto_octavius.sql`): `CREATE INDEX batches_created ON batches (created_at)`, `CREATE INDEX moves_batch ON moves (batch_key)`.
- Migrasi 4 (`20261231023021_condemned_franklin_richards.sql`): `ALTER TABLE items ADD supplier text DEFAULT '' NOT NULL`.
- Migrasi 5 (`20261231062038_motionless_wendigo.sql`): tabel `audit_logs` (id, user_id nullable, username, role, action, entity_type, entity_id, summary, detail, created_at + index `audit_logs_created`, `audit_logs_action`, `audit_logs_user`) dan `ALTER TABLE items ADD active integer DEFAULT 1 NOT NULL`.
- `db/seed.ts`: 20 item contoh (5 `FG`, 5 `HW`, 5 `RM`, 5 `SP`) dengan `partNo` unik, `customer`, `supplier`, `model`, `location`, `unit`, `minQty`; 9 user (SuperAdmin dari `.env`, 4 Leader `leader_<kategori>`, 4 Staff `staff_<kategori>` dengan 1 kategori); 193 batch + 266 move Desember 2026 (PRNG deterministik `mulberry32`): saldo awal 30 Nov 2026, transaksi harian 1–30 Des, 12 baris opname (akurasi 8/12 = 66,7%), item habis `FG-002`, rendah `FG-003`/`HW-001`, slow moving `HW-005`/`SP-004`, dan satu transaksi 31 Des 2026 07.35 WIB (`00:35 UTC`). Password seed: `sims-leader-2026` (leader) dan `sims-staff-2026` (staff); admin memakai `APP_USER`/`APP_PASSWORD` dari `.env`. Seed hanya mereset D1 lokal.

---

## 8. Autentikasi, Sesi, dan Otorisasi

File: `src/server/auth.ts`, `src/server/http.ts`, `src/server/auth.server.ts`, `src/server/accounts.server.ts`.

### Konstanta & helper (`src/server/auth.ts`; konstanta/tipe dasar di `src/types/domain.ts`)
- `CATEGORIES = ['FG','HW','RM','SP']`
- `ROLES = ['SuperAdmin','Manager','Leader','Staff']`
- `FULL_ACCESS_ROLES = ['SuperAdmin','Manager']`; Leader wajib punya minimal 1 kategori (1–4 kategori unik) dan akses operasinya hanya kategori tersebut. `allowed()` ada di `src/lib/access.ts` (di-re-export `src/server/auth.ts`), bersama `canOperateCategory()` untuk modul.
- `SESSION_COOKIE = 'sid'`
- `SESSION_TTL_MS = 12 * 60 * 60 * 1000` (12 jam)
- `allowed(user, category)`:
  - kategori harus salah satu dari `CATEGORIES`;
  - `Staff`: `categories` (dipisah koma) harus berisi 1–2 kategori dan memuat `category`;
  - `Leader`: wajib punya minimal 1 kategori dan kategori harus ada di daftar (tidak ada lagi akses penuh lewat kategori kosong);
  - `SuperAdmin`/`Manager`: harus termasuk `FULL_ACCESS_ROLES`.
- `sha256(s)` → hex SHA-256.
- `hashPassword(password, salt?)` → PBKDF2-SHA256 100.000 iterasi, 256 bit, salt acak 16 byte (hex), hasil `salt:hash`. Biaya CPU login di produksi (Cloudflare Workers) **belum diukur**; jangan menurunkan iterasi tanpa data observability produksi (rate limit dual-binding tetap menjadi lapisan pertama).
- `verifyPassword(password, stored)` → bandingkan constant-time.
- `safeEqual(a,b)` → perbandingan panjang + XOR constant-time.
- `sessionTokenFromCookie(cookieHeader)` → regex `sid=([a-f0-9-]+)`.
- `sessionCookie(token, secure, maxAge)` → `sid=...; HttpOnly; [Secure;] SameSite=Strict; Path=/; Max-Age=43200`.
- `clearSessionCookie(secure)` → cookie kosong `Max-Age=0`.

### Autentikasi tiap request (`authenticatedUser()` di `src/server/http.ts`)
1. Ambil `request` dari `getRequestEvent()`.
2. Ambil token `sid` dari header `Cookie`.
3. Query D1:
   ```sql
   SELECT u.id, u.username, u.role, u.categories
   FROM sessions s JOIN users u ON u.id = s.user_id
   WHERE s.token = SHA256(token) AND s.expires > now AND u.active = 1
   ```
4. Jika ada → `success(user)`; jika tidak → `failure('Silakan masuk.', 401)`.
- Role & kategori selalu dibaca fresh dari `users` (perubahan role/kategori oleh SuperAdmin langsung berlaku tanpa menunggu sesi habis).
- Query framework handler berjalan di D1 primary secara default agar pencabutan sesi langsung terasa.

### Login (`login(input)`)
- Validasi Zod: `username` (trim, 1–64), `password` (1–200).
- Rate limit Cloudflare (binding di `void.config.ts`):
  - `LOGIN_IP_LIMITER` (namespace 1001): 30 percobaan / 60 detik per IP; key `ip:<cf-connecting-ip | x-forwarded-for pertama | 'lokal'>`.
  - `LOGIN_USER_LIMITER` (namespace 1002): 10 percobaan / 60 detik per username lowercase; key `user:<lowercase>`.
  - Jika salah satu gagal → `429` + header `Retry-After: 60` + pesan "Terlalu banyak percobaan masuk...".
- Bootstrap SuperAdmin (lihat §5) atau verifikasi user aktif + password.
- Jika gagal → `401 'Username atau password salah.'` (tidak membedakan username/password).
- Sukses: `db.batch` menghapus sesi kedaluwarsa + insert sesi baru (`token` UUID acak → disimpan hash SHA-256, `expires = now + 12 jam`); set cookie `sid` (Secure jika request HTTPS).
- Mengembalikan `{ ok: true }` (bukan data user; UI memanggil `getCurrentUser()` setelah login).

### Logout (`logout()`)
- Wajib terautentikasi (401 jika tidak).
- Hapus baris sesi token saat ini, lalu set cookie clear.
- UI tetap membersihkan state lokal meskipun request gagal.

### Matriks hak akses

| Aksi | SuperAdmin | Manager | Leader | Staff |
|---|---|---|---|---|
| Login / lihat data | ✅ | ✅ | ✅ | ✅ (hanya kategori yang diizinkan) |
| Lihat dashboard/item/mutasi/laporan | ✅ semua kategori | ✅ | ✅ | ✅ terfilter kategori |
| Tambah item (`createItem`) | ✅ | ✅ | ❌ 403 | ❌ 403 |
| Mutasi `masuk` / `keluar` | ✅ | ✅ | ✅ | ✅ untuk item kategori yang diizinkan |
| Mutasi `opname` | ✅ | ✅ | ✅ | ❌ 403 |
| Lihat riwayat item (`getItemHistory`) | ✅ | ✅ | ✅ | ✅ hanya item kategori diizinkan (selain itu 403) |
| Kelola akun (`getAccounts`, `saveAccount`) | ✅ | ❌ 403 | ❌ 403 | ❌ 403 |
| Halaman `#users` di UI | tampil | disembunyikan & dialihkan ke dashboard | sama | sama |

Aturan akun (`saveAccount`):
- Hanya SuperAdmin.
- `username` trim 1–64, `password` opsional max 200, `role` enum, `active` boolean, `categories` array enum.
- Staff wajib 1-2 kategori unik; Leader wajib minimal 1 kategori (1-4 kategori unik; tidak ada lagi kosong = semua); SuperAdmin/Manager kategori dipaksa `[]`.
- Password baru/changed minimal 8 karakter; akun baru wajib password; update tanpa password mempertahankan hash lama.
- SuperAdmin tidak bisa menurunkan role atau menonaktifkan akunnya sendiri.
- Upsert by `username` (`onConflictDoUpdate`).
- Jika password diisi atau `active=false`: hapus semua sesi milik user tersebut (revoke).
- UI menampilkan pesan sukses "Akun tersimpan.".

---

## 9. Server Functions (`src/server/*.server.ts`)

Semua fungsi diekspor dengan direktif `'use server'` dari modul per domain: `auth.server.ts` (`getCurrentUser`, `login`, `logout`), `items.server.ts` (`getItems`, `createItem`, `updateItem`, `setItemActive`, `importItems`), `dashboard.server.ts` (`getDashboard`), `moves.server.ts` (`getRecentMoves`, `getItemHistory`, `submitMove`), `reports.server.ts` (`getReport`, `getStockRecap`), `accounts.server.ts` (`getAccounts`, `saveAccount`), `audit.server.ts` (`getAuditLogs`). Helper bersama: `http.ts` (`success`/`failure`/`authenticatedUser`/rate limit), `schemas.ts` (Zod), `time.ts` (cut-off), `queries.ts` (`itemsWithStock`), `validation.ts` (`errorText`), `audit.ts` (`writeAudit`). Input tidak tepercaya divalidasi Zod; error dikembalikan sebagai `ServerResult` (bukan throw) dengan pesan berbahasa Indonesia.

| Fungsi | Auth / Role | Input | Output / Perilaku |
|---|---|---|---|
| `getCurrentUser()` | sesi | — | `User` (`id`, `username`, `role`, `categories`) atau 401 |
| `login(input)` | publik (rate-limited) | `{ username, password }` | `{ ok: true }` + Set-Cookie; 400/401/429 |
| `logout()` | sesi | — | `{ ok: true }` + clear cookie |
| `getItems()` | sesi | — | `ItemRow[]` (semua item terlihat, urut `part_no`, `stock` dari `moves.balance` mutasi terakhir via `itemsWithStock`, terfilter `allowed`) |
| `createItem(input)` | `SuperAdmin`/`Manager` | `partNo`, `name`, `category`, `unit?`, `location?`, `customer?`, `supplier?`, `model?`, `minQty?` | item baru (`partNo` uppercase, `stock: 0`, `active: 1`); 409 jika `part_no` sudah ada; 403 role lain; tercatat audit `item_create` |
| `updateItem(input)` | `SuperAdmin`/`Manager` | `{ id, partNo, name, category, unit?, location?, customer?, supplier?, model?, minQty? }` | `{ ok: true }`; 404 jika item tidak ada; 409 jika part no bentrok item lain; perubahan field dicatat di audit `item_update` |
| `setItemActive(input)` | `SuperAdmin`/`Manager` | `{ id, active }` | `{ ok: true }`; menonaktifkan ditolak 409 bila stok item > 0 (`Item masih memiliki stok ...`); audit `item_toggle_active` |
| `getDashboard(input?)` | sesi | `{ days?: 7 \| 30 \| 90 }` (default 30) | `{ days, itemCount, totalStock, stockoutCount, lowCount, safeCount, attentionCount, slowMovingCount, todayMoveCount, categories[], lowItems[], attentionItems[], slowMoving[], topOut[], topIn[], trend[], opname, periodTotals, recentMoves[] }` terfilter kategori; hanya item `active = 1` yang dihitung |
| `getRecentMoves(limit)` | sesi | `limit` (default 10, integer positif, max 50) | `MoveRow[]` terbaru, terfilter kategori |
| `getItemHistory(itemId)` | sesi + akses item | `itemId` | 50 mutasi terakhir item; 400 id invalid; 403 jika item tidak ada / di luar akses |
| `submitMove(input)` | sesi + akses tiap item; opname bukan Staff | `{ key, type, note?, lines: [{ itemId, qty }] }` | `{ ok: true, replay?: true }`; lihat §10 |
| `getReport(input)` | sesi | `{ start, end? }` | `{ start, end, rows[], summary: { count, masuk, keluar, opname } }` terfilter kategori; lihat §11 |
| `getStockRecap(input)` | sesi | `{ start, end? }` | `{ start, end, rows[], summary: { itemCount, opening, masuk, keluar, opname, ending } }` per item terfilter kategori; lihat §11 |
| `importItems(input)` | `SuperAdmin`/`Manager` | `{ rows: [{ partNo, name, category, unit?, location?, customer?, supplier?, model?, minQty? }] }` | `{ ok: true, imported }`; maks. 300 item, atomik via `db.batch` (chunk 8 baris), tolak part no ganda/duplikat existing; lihat halaman Import Item |
| `getAccounts()` | `SuperAdmin` | - | `{ username, role, categories, active }[]` (tanpa hash/id) |
| `saveAccount(input)` | `SuperAdmin` | `{ username, password?, role, categories?, active }` | `{ ok: true }`; upsert + revoke sesi bila perlu; audit `account_save` (tanpa password/hash) |
| `getAuditLogs(input?)` | `SuperAdmin` | `{ q?, action?, limit? (1-200, default 50), offset? }` | `{ rows: AuditLog[], total, limit, offset, actions[] }`; filter `q` mencari username/summary/entityId/detail/action; urut id DESC; audit page memakai limit 30 |

Audit otomatis ditulis `writeAudit` (gagal audit tidak menggagalkan aksi): `login`, `login_failed` (rate limit / user_not_found / inactive / wrong_password + IP), `logout`, `item_create`, `item_update` (diff field), `item_import` (count + partNos), `item_toggle_active`, `move_create` (key, type, note, lines partNo+qty; hanya batch baru, bukan replay), `account_save`.

Detail tipe baris:
- `ItemRow`: `{ id, partNo, name, category, unit, location, customer, supplier, model, minQty, active, stock }`.
- `MoveRow`: `{ id, itemId, partNo, name, category, customer, model, type, qty, balance, note, createdAt, username }` — `createdAt` diambil dari `batches.created_at`, `username` dari `users.username` pembuat batch.
- `getDashboard`:
  - `days`: 7/30/90 (nilai lain jatuh ke 30); periode inklusif hari kerja berjalan + (days-1) hari sebelumnya, cut-off 07.30 WIB.
  - `stockoutCount`: item `stock <= 0`; `lowCount`: item `stock > 0 && stock < minQty`; `safeCount`: sisanya. `lowItems` (maks. 6) diurutkan defisit terbesar.
  - `attentionItems` (maks. 8; `attentionCount` total): item berstatus `habis` (`stock <= 0`), `rendah` (`stock > 0 && stock < minQty`), atau `kritis` (`coverageDays <= 7`); tiap baris membawa `avgDailyOut = keluar periode / days`, `coverageDays = floor(stock / avgDailyOut)` (null jika tidak ada keluar), diurutkan prioritas habis → rendah → kritis lalu coverage terdekat; terfilter kategori.
  - `slowMoving` (maks. 6; `slowMovingCount` total): item `stock > 0` tanpa mutasi `keluar` dalam periode, urut stok terbesar.
  - `topOut`/`topIn`: maks. 5 item dengan qty keluar/masuk terbesar dalam periode.
  - `trend`: `days` titik harian `{ date, masuk, keluar }` menurut tanggal kerja (SQL `date(b.created_at, '-30 minutes')`, karena batas hari kerja UTC 00.30); titik tanpa mutasi diisi 0; terfilter kategori.
  - `opname`: `{ count, exact, abs, net, accuracy, lastAt }` dari mutasi opname terlihat dalam periode; `accuracy = exact/count*100` (1 desimal) atau null bila belum ada opname; `lastAt` waktu opname terakhir dalam periode.
  - `periodTotals`: `{ masuk, keluar }` total periode terfilter kategori.
  - `categories`: hanya kategori yang punya item terlihat; `{ category, items, low, out, stock }`.
  - `recentMoves`: query 50 mutasi terbaru (`ORDER BY m.id DESC LIMIT 50`) → filter kategori → maksimal 8.
  - `todayMoveCount`: jumlah baris `moves` pada hari kerja pabrik berjalan (cut-off 07.30 WIB), `[D 07.30 WIB, D+1 07.30 WIB)`; difilter kategori terlihat; memakai index `batches_created` + `moves_batch`.
  - Query dashboard: `itemsWithStock` (index `moves_item`), hitungan hari ini, agregat periode (`GROUP BY item_id`), tren (`GROUP BY day, category`), dan recent 50; query periode/tren memakai `batches_created` + `moves_batch` (diverifikasi `EXPLAIN QUERY PLAN`, tidak ada scan penuh pada rentang).
- `getRecentMoves`: `LIMIT` di SQL diterapkan sebelum filter kategori (untuk Staff hasil bisa < limit).
- Validasi item (`itemSchema`): `partNo` 1-80, `name` 1-200, `category` enum, `unit` 1-20 default `pcs`, `location` max 120, `customer` max 120, `supplier` max 120 default `''`, `model` max 80, `minQty` koersif angka **integer** 0-1e9 default 0 (desimal ditolak `'Stok minimum harus bilangan bulat.'`).

---

## 10. Aturan Bisnis Mutasi & Idempotensi (`submitMove`)

Validasi input (`moveSchema`):
- `key`: wajib UUID (`8-4-4-4-12` hex).
- `type`: `'masuk' | 'keluar' | 'opname'`.
- `note`: trim max 200, default `''`.
- `lines`: array 1-50 baris; tiap baris `itemId` integer positif, `qty` **integer** 0-1e9 (desimal ditolak 400 `'Jumlah harus bilangan bulat.'`).

Pemeriksaan server:
1. Autentikasi (401).
2. Jika `type === 'opname'` dan role `Staff` → 403 `'Opname hanya untuk Leader ke atas.'`.
3. `itemId` ganda dalam satu pengiriman → 400.
4. Normalisasi qty ke milliunit (`qty * 1000`); non-integer ditolak 400 `'Jumlah harus bilangan bulat.'`.
   - `masuk`/`keluar` wajib `qty > 0` (minimal 1); `opname` boleh 0.
5. Cek akses kategori untuk **setiap** item → 403 `'Ada item di luar aksesmu.'` jika salah satu di luar akses/tidak ada.

Idempotensi:
- `payload = JSON.stringify([type, note, normalized.map(({itemId, qty}) => ({itemId, qty}))])`.
- Cari `batches` by `key`:
  - ada & `user_id` sama & `payload` sama → `success({ ok: true, replay: true })` (tidak insert ulang).
  - ada tapi beda user/payload → 409 `'Kunci permintaan sudah dipakai untuk transaksi lain.'`.
- Insert atomik dalam `db.batch([ insert batches, ...insert moves ])`:
  - Setiap baris memakai ekspresi SQL:
    - `stockMilli = CAST(ROUND(COALESCE((SELECT balance FROM moves WHERE item_id = ? ORDER BY id DESC LIMIT 1), 0) * 1000) AS INTEGER)`
    - `signed`: `masuk` = `+qtyMilli`, `keluar` = `-qtyMilli`
    - `deltaMilli`: `opname` = `qtyMilli - stockMilli` (qty opname adalah stok fisik absolut), selain itu `signed`
    - `newBalanceMilli = stockMilli + deltaMilli`
    - `moves.qty = ROUND(deltaMilli / 1000.0, 3)`
    - `moves.balance = CASE WHEN newBalanceMilli >= 0 THEN ROUND(newBalanceMilli / 1000.0, 3) END`
  - Jika stok jadi negatif, `balance` menjadi `NULL` → melanggar NOT NULL/CHECK `moves_balance_non_negative` → seluruh batch rollback.
- Penanganan error batch:
  - error mengandung `batches.key` (race condition) → cek ulang batch; replay cocok → `replay: true`; beda → 409.
  - error mengandung `moves.balance` atau `moves_balance_non_negative` → 409 `'Tidak ada yang disimpan. Cek apakah stok cukup untuk semua baris.'`.
  - lainnya → log `console.error`, 500 `'Gagal menyimpan mutasi. Coba lagi.'`.

Di UI (`src/hooks/useMoveForm.ts`, `src/pages/MovesPage.tsx`):
- `batchKey` signal dibuat sekali per pengiriman (`crypto.randomUUID()`), disimpan sebelum request; dipakai ulang saat retry selama form tidak diubah. Setiap perubahan jenis, keterangan, item, qty, tambah/hapus baris mereset `batchKey(null)`. Sukses → `resetMoveForm()` (jenis `masuk`, catatan kosong, satu baris default).
- Setelah sukses: muat ulang `getItems` + `getRecentMoves(12)` saja (dashboard dimuat ulang saat halaman dashboard dibuka lewat `refreshPageData`) dan tampilkan toast jumlah baris tercatat.
- Import CSV (client-side, `parseCsvRows` + `parseMoveImport`): tombol "Import CSV" + "Unduh template" (`template-mutasi-<jenis>.csv`); batas 256 KB & 50 baris; pemisah `;`, `,`, atau tab; BOM & kutip CSV didukung; kolom `Part no` + `Qty` (masuk/keluar, qty > 0) atau `Stok fisik`/`Stok aktual`/`Stok`/`Qty` (opname, qty >= 0); **qty wajib bilangan bulat 0-1e9 tanpa desimal** (`"100,01"`/`"100.5"` ditolak); part no dicocokkan case-insensitive ke `items()` yang sudah terotorisasi; part tidak dikenal/ganda/format qty salah ditolak dengan pesan per baris; impor hanya mengisi baris form (tidak auto-submit) dan mereset `batchKey`; validasi stok/role tetap di server saat "Simpan mutasi".

---

## 11. Laporan & Ekspor CSV

### Cut-off hari kerja pabrik
- Satu hari kerja berlaku **07.30 WIB sampai 07.30 WIB berikutnya**, setiap hari (termasuk Sabtu/Minggu/libur). Shift: Day 07.30–16.30 (OT s.d. 20.00), Night 22.00–05.30, Night OT 20.00–07.30.
- Tanggal D (input `YYYY-MM-DD`) mencakup `[D 07:30 WIB, D+1 07:30 WIB)`; transaksi pukul 07.30 tepat masuk hari berikutnya.
- Konversi ke UTC (`batches.created_at` disimpan UTC): `startUtc = D 00:30:00 UTC` (karena 07.30 WIB = 00.30 UTC), `endUtcExclusive = (end+1) 00:30:00 UTC`.
- Helper server: `SHIFT_CUTOFF_WIB_MS = 7.5 jam`, `shiftDayStartUtc(date)`; `parseReportRange(input)` memvalidasi `start`/`end` dan mengembalikan `{ start, end, startUtc, endUtcExclusive }`.
- Validasi rentang untuk `getReport` dan `getStockRecap`: `start` wajib format `YYYY-MM-DD` valid kalender; `end` default `start`; `end < start` → 400; rentang inklusif lebih dari **92 hari** (`MAX_REPORT_DAYS`) → 400 `'Rentang laporan maksimal 92 hari.'` (juga dicek di UI via `reportDayCount`).

### `getReport({ start, end? })`
- Query memfilter `batches.created_at >= startUtc AND batches.created_at < endUtcExclusive`, urut `batches.created_at DESC, moves.id DESC`, lalu difilter `allowed` per kategori.
- `summary`: `count` = jumlah baris terlihat; `masuk` = jumlah qty positif; `keluar` = jumlah `abs(qty)`; `opname` = jumlah baris opname; seluruhnya integer.

### `getStockRecap({ start, end? })`
- Rekap per item untuk semua item yang boleh diakses (item tanpa mutasi dalam periode tetap tampil dengan Masuk/Keluar/Opname 0).
- `opening` = `moves.balance` mutasi terakhir item sebelum `startUtc` (`ORDER BY m.id DESC LIMIT 1`, `0` jika belum ada); sama dengan Stock Awal (saldo sebelum D 07.30 WIB).
- `masuk` = `SUM(qty)` tipe `masuk` dalam rentang; `keluar` = `SUM(ABS(qty))` tipe `keluar`; `opname` = `SUM(qty)` tipe `opname` (delta bertanda, bisa `+`/`−`/`0`).
- `ending` = `opening + masuk - keluar + opname` (Stock Akhir).
- Query periode: `moves JOIN batches` filter `batches.created_at` rentang + `GROUP BY m.item_id` (memakai `batches_created` + `moves_batch`); query opening memakai index `moves_item`.
- `summary`: total seluruh baris terlihat untuk `itemCount`, `opening`, `masuk`, `keluar`, `opname`, `ending`.

### CSV (client-side, `downloadCsv` + parser di `src/lib/csv.ts`; ekspor laporan di `src/hooks/useReports.ts`, ekspor stok di `src/App.tsx`)
- Format: UTF-8 dengan BOM (`\ufeff`), delimiter titik-koma (`;`), baris `\r\n`, setiap sel string di-quote dan tanda kutip di-escape (`""`).
- Proteksi CSV formula injection: nilai string yang diawali `=`, `+`, `-`, `@`, tab, atau CR diberi prefix `'`.
- `exportItemsCsv()` → `stok.csv` dari `visibleItems()` (mengikuti filter aktif): Part no, Nama, Kategori, Customer, Supplier, Model, Lokasi, Satuan, Stok, Minimum, Status.
- `exportStockRecapCsv()` → `rekap-stok-<start>[_<end>].csv` dari `recap()`: Part no, Nama, Kategori, Satuan, Stock Awal, Masuk, Keluar, Opname, Stock Akhir, plus baris `TOTAL`; error toast `'Tampilkan rekap stok terlebih dahulu.'` jika belum ada rekap.
- `exportReportCsv()` → `laporan-<start>[_<end>].csv` dari `report()`; error toast `'Tampilkan laporan terlebih dahulu.'` jika belum ada laporan.
- `exportActiveReportCsv()` memilih CSV rekap atau mutasi sesuai tab aktif; tombol unduh di toolbar halaman `reports` memakai fungsi ini.

---

## 12. Frontend (`src/App.tsx`, `src/pages/*`, `src/components/*`, `src/hooks/*`)

### Pola umum
- `src/App.tsx` adalah root container (Solid 2): memegang state lintas halaman (sesi, `items`, `dashboard`, `recentMoves`, `accounts`, `filters`, routing hash) dan mengomposisikan shell (`src/components/layout/*`) + halaman (`src/pages/*`). State per fitur ada di `src/hooks/*` (toast, tema, kolom stok, detail item, manajemen item, form mutasi, laporan, akun). Tidak ada router eksternal — navigasi berbasis hash.
- `src/pages/LoginPage.tsx` adalah fallback login (`props.error`, `props.onSubmit`), dipisah agar masing-masing punya satu `<h1>` (audit `single-h1`).
- Ikon: Heroicons v2 outline path di-embed di `paths` (`src/components/ui/Icon.tsx`); tidak ada library ikon lain.
- Format angka `fmt()` → `toLocaleString('id-ID', { maximumFractionDigits: 0 })` (bilangan bulat); tanggal `fmtWhen()`/`fmtDate()`/`todayStr()`/`reportDayCount()` di `src/lib/format.ts`.
- `LoginPage` memanggil `submitLogin` di `App` → `login()` → `getCurrentUser()` → set state → memuat items+dashboard (+ akun jika `#users` & SuperAdmin, + recent moves jika `#moves`).

### Routing hash
- Halaman: `dashboard`, `items`, `moves`, `reports`, `users`, `master`, `import`, `audit`, dan `module` (konstanta `PAGES`; `users` & `audit` bertanda `admin: true`, `audit` juga `hideTab: true`; `master`/`import` bertanda `manager: true`, `hideTab: true`, dan `import` `hiddenNav: true` sehingga sidebar hanya menampilkan menu **Master Item** untuk SuperAdmin/Manager; `#import` diakses dari tab di dalam Master Item). Route modul dinamis `#module/<slug>` (mis. `#module/fg`) diparse `routeFromHash(user)` dan ditampilkan lewat `ModuleHost`; menu modul ada di bagian **Modul** sidebar, tidak masuk tabbar mobile; modul tidak valid dialihkan ke `#dashboard`. Semua user login dapat membuka modul; `canOperate` dihitung dengan `canOperateCategory(me, category)` (SuperAdmin/Manager atau `allowed()`).
- `go(next)`: tolak `users` untuk non-SuperAdmin → `setNavOpen(false)` → `setPage(next)` → set `window.location.hash`.
- `routeFromHash(): PageId`: validasi hash, batasi `users` hanya SuperAdmin, fallback `dashboard` dengan `history.replaceState`; mengembalikan halaman tujuan.
- `hashchange` handler: `const next = routeFromHash(); void refreshPageData(next);` — penting: selalu kirim `next` eksplisit karena `page()` belum tentu sudah ter-flush.
- `refreshPageData(next)`:
  - `dashboard` → `loadDashboard()`
  - `items` / `master` → `loadItems()`
  - `moves` → `loadItems()` + `loadRecentMoves()`; isi baris default jika kosong (`moveForm.ensureDefaultLine()`)
  - `reports` → pastikan `reportStart` terisi, lalu `runStockRecap()` bila mode `recap` atau `runReport()` bila mode `moves`
  - `users` (SuperAdmin) → `loadAccounts()`
- Inisialisasi sesi (`onSettled` di `App.tsx`; tema & kolom stok masing-masing dimuat di `useTheme`/`useStockColumns`): set listener `matchMedia('(max-width: 1023px)')` untuk `compactNav`, pasang `hashchange`, panggil `getCurrentUser()`, `routeFromHash()`, lalu `Promise.all([loadItems(), loadDashboard()])` + data khusus halaman awal (`users`/`moves`).
- Catatan perilaku: saat reload langsung dengan hash `#reports`, laporan/rekap belum otomatis dijalankan sampai pengguna menekan tombol tampilkan atau berpindah tab (inisialisasi sesi tidak memanggil `runStockRecap`/`runReport`).

### Halaman
1. **Dashboard PPIC**
   - Header: deskripsi + pemilih periode **Harian (7 hari) / Mingguan (30 hari) / Bulanan (90 hari)** (`DASHBOARD_PERIODS`, `dashboardDays`, tombol `aria-pressed`, `loadDashboard(days)` dengan request id agar respons lama tidak menimpa pilihan terbaru; tombol disabled saat `dashboardLoading`).
   - 6 kartu KPI: Total item, Total unit stok, Stok habis, Stok rendah, Perlu tindakan, Mutasi hari ini (sejak 07.30 WIB); `data-tone` danger/warning/success/accent.
   - **Tren mutasi**: grafik SVG garis+area tanpa library eksternal (`TrendChart`), seri **Masuk = hijau (`--lg-success`)**, **Keluar = oranye (`--lg-chart-2`)** konsisten di garis, area, titik, legenda, KPI ringkas, top list, dan bar; 3 ringkasan (total masuk, total keluar, net); titik punya `<title>` tanggal + nilai; label sumbu adaptif.
   - **Kesehatan stok**: donut SVG (`HealthDonut`) Aman/Rendah/Habis dengan warna legend sama; footer slow moving count + opname terakhir.
   - **Perlu tindakan**: maks. 8 item prioritas dengan link part no ke sheet detail, badge status, rata-rata keluar/hari, stok, min, estimasi habis (hari); info "Menampilkan X dari Y item"; tombol "Lihat stok".
   - **Sebaran kategori**: bar per kategori dengan warna tetap per kategori (`FG` biru chart-1, `HW` oranye chart-2, `RM` teal chart-3, `SP` ungu chart-4) + jumlah habis/rendah.
   - **Top keluar / Top masuk / Slow moving** dalam 3 kartu; bar top list memakai warna seri yang sama (keluar oranye, masuk hijau).
   - **Opname {days} hari**: angka akurasi, jumlah baris sesuai/total, total selisih, net selisih, opname terakhir.
   - **Aktivitas terbaru**: `MoveRow` maks. 8, tombol "Catat mutasi".
2. **Stok (`items`)**
   - Header: `{visibleItems().length} dari {items().length} item`; tombol "Reset filter" muncul jika ada filter aktif; tombol "Kolom" untuk column toggle. Tidak ada tombol Tambah item di halaman ini (ada di menu Master Item).
   - Tabel 11 kolom: Part No, Kategori, Nama, Customer, Supplier, Model, Lokasi, Stok, Minimum, Posisi (`StockGauge`), Status (`StatusBadge`: Rendah/Aman/Nonaktif). Item nonaktif tetap tampil dengan baris redup + badge Nonaktif dan bisa difilter lewat status `inactive`.
   - **Column toggle**: tombol "Kolom" di header membuka panel checkbox (`ITEM_COLUMNS`); semua kolom dapat disembunyikan kecuali Part No (locked), tombol "Tampilkan semua"; pilihan disimpan di `localStorage["sims-stock-columns"]`; `min-width` tabel dihitung dari total lebar kolom yang terlihat.
   - Kolom pertama sticky: background harus selalu opak (surface + tint hover/selected, `z-index: 2`) agar teks kolom lain yang tergulir di belakang tidak menembus saat row di-hover/aktif.
   - Baris filter di header tabel (`thead`): `partNo`, `category` (Select compact, opsi hanya `allowedCategories()`), `name`, `customer`, `supplier`, `model`, `location`, rentang `stockMin`–`stockMax`, `status` (Select compact `low`/`safe`/`inactive`; `low`/`safe` hanya menghitung item aktif). Semua filter dijalankan **client-side** lewat memo `visibleItems` atas data `items()` yang sudah terotorisasi server.
   - Klik part no → `openItem(item, trigger)` → sheet detail: chip Customer/Supplier/Model/Lokasi, statistik Stok/Minimum/Status, riwayat mutasi (`getItemHistory`, maks. 50).
3. **Master Item (`master`) & Import Item (`import`) — khusus SuperAdmin/Manager**
   - Menu sidebar **Master Item** (`#master`) berisi tab **Daftar Item** dan **Import Item**; halaman Stok tidak lagi memiliki tombol Tambah item.
   - Daftar Item: pencarian client-side (part no, nama, kategori, supplier, customer, model, lokasi), tabel 11 kolom master (Part No, Nama, Kategori, Satuan, Customer, Supplier, Model, Lokasi, Stok minimum, Status Aktif/Nonaktif, Aksi sticky di kanan), tombol **Tambah item**; tiap baris punya aksi **Edit** dan **Nonaktifkan/Aktifkan** (tombol nonaktifkan disabled + title "Stok harus 0..." bila stok > 0; di mobile label tombol disembunyikan jadi ikon dengan aria-label).
   - Dialog item (native `<dialog>` `showModal()`) dipakai untuk **Tambah item** dan **Edit item** (prefill dari item terpilih, judul "Edit item", tombol "Simpan perubahan"), field controlled: partNo, category (Select), name, customer, supplier, model, location, unit (Select), minQty. Submit → `createItem`/`updateItem` → reset form + reload items/dashboard + toast "Item ditambahkan."/"Item diperbarui."; pilihan direset lewat `revision` dari `useItemManagement`.
   - Import Item (`#import`): upload CSV, pratinjau tabel, lalu tombol **Import N item**; tersedia **Unduh template** (`template-import-item.csv`).
   - Kolom wajib: Part no, Nama, Kategori (FG/HW/RM/SP); opsional: Satuan (default pcs), Customer, Supplier, Model, Lokasi, Stok minimum (integer >= 0); maks. 300 baris / 256 KB; part no ganda dalam file atau yang sudah ada ditolak; import atomik di server dan tidak auto-submit; setelah sukses reload items+dashboard dan toast jumlah item.
4. **Mutasi (`moves`)**
   - Form: jenis (`masuk`/`keluar`/`opname`; opsi opname `disabled` untuk Staff) memakai `Select` custom (role combobox + listbox, keyboard ↑↓/Home/End/Enter/Escape/Tab, panel fixed `lg-glass`, opsi disabled dilewati saat navigasi), keterangan (max 200), baris dinamis (maks. 50; pemilihan item memakai **`ItemCombobox`** searchable — ARIA combobox + listbox, cari part no/nama/kategori/customer/supplier/model/lokasi/satuan, navigasi keyboard ↑↓/Home/End/Enter/Escape/Tab, klik di luar menutup, panel di-portal ke `body` dengan posisi fixed dan flip atas/bawah agar tidak terpotong di viewport sempit, tombol trigger menampilkan part no + nama + stok, qty `step=1` `inputmode=numeric` min 0 untuk opname / 1 untuk masuk-keluar, tombol hapus baris; minimal 1 baris), tombol "Tambah baris", "Bersihkan", "Simpan mutasi". Qty non-integer ditolak juga di client sebelum request.
   - Baris dirender dengan `<For keyed={false}>` agar perubahan item/qty memperbarui baris di tempat (tidak recreate DOM / kehilangan fokus input). Di layar `<=479px` tiap baris menjadi 2 baris grid: combobox penuh di atas, qty + tombol hapus di bawah; target sentuh minimal 44px, input 16px di perangkat coarse (iOS tidak zoom). Reload langsung ke `#moves` tetap membuat 1 baris default setelah item dimuat.
   - Panel Import CSV di atas baris item: tombol "Import CSV" (input file tersembunyi, accept `.csv,text/csv`) dan "Unduh template"; hint format berubah sesuai jenis (`Qty` untuk masuk/keluar, `Stok fisik` untuk opname) dan menyebut "Hanya bilangan bulat (tanpa desimal)". Impor sukses mengganti `lines` dengan hasil parse, mereset `batchKey`, dan menampilkan toast `info`; error ditampilkan inline di `moveError` sekaligus toast `danger`.
   - Panel "Mutasi terbaru": 12 transaksi terakhir (`getRecentMoves(12)`).
   - Hanya item aktif (`active = 1`) yang muncul di combobox/import CSV mutasi; server `submitMove` menolak item nonaktif (409 `'Item nonaktif tidak bisa dimutasi.'`).
5. **Laporan (`reports`)**
   - Dua tab (`reportMode`): **Rekap Stok** (default) dan **Mutasi**; tombol tab memakai `aria-pressed`, berpindah tab otomatis memuat data tab tersebut dengan rentang tanggal aktif.
   - Form tanggal mulai (default hari ini) & akhir opsional; tombol "Tampilkan rekap"/"Tampilkan laporan", "Unduh CSV" (disabled bila data tab aktif belum ada); hint cut-off 07.30 WIB, error. Rentang > 92 hari ditolak di client (`reportDayCount`) dan server.
   - **Rekap Stok**: 5 kartu ringkasan (Stock Awal, Masuk, Keluar, Opname, Stock Akhir); meta rentang + cut-off 07.30 WIB + rumus `Stock Akhir = Stock Awal + Masuk − Keluar + Opname`; tabel 9 kolom (Part No, Nama, Kategori, Satuan, Stock Awal, Masuk, Keluar, Opname, Stock Akhir) + baris Total; Opname bertanda (`+`/`−`), Masuk/Keluar tanpa tanda bila 0.
   - **Mutasi**: ringkasan Baris mutasi, Masuk, Keluar, Opname; meta rentang tanggal; tabel 11 kolom (Waktu, Part No, Nama, Kategori, Customer, Model, Jenis, Qty, Saldo, Keterangan, User).
6. **Pengguna (`users`, SuperAdmin)**
   - Kartu daftar akun (klik akun → isi form edit) dengan badge Aktif/Nonaktif.
   - Kartu form: username, password baru (min 8, kosongkan jika tetap), role (Staff/Leader/Manager/SuperAdmin, Select custom), checkbox aktif, checkbox kategori Staff (wajib 1–2) atau Leader (wajib minimal 1), tombol Bersihkan/Simpan akun; pesan sukses/error.
7. **Modul Kategori (`#module/<slug>`) — mulai dari Modul FG**
   - Registry `src/modules/registry.ts` (`MODULES`, `getModuleBySlug`, `AppModule`: slug, category, label, icon, enabled, component); tiap modul folder sendiri (`src/modules/fg/`) dan isinya bebas berbeda; modul berikutnya tinggal didaftarkan.
   - `src/modules/ModuleHost.tsx` merender komponen modul aktif dengan props `{ me, canOperate }`; `canOperate` dari `src/lib/access.ts` (`canOperateCategory`).
   - Modul FG saat ini berisi halaman **Ringkasan FG** (`FgModule.tsx` + `getFgOverview` di `src/modules/fg/server/fg.server.ts`): 6 KPI (item aktif, total unit, habis, rendah, aman, nonaktif), daftar perlu perhatian FG (habis/rendah), dan 8 mutasi FG terbaru. Read function memakai `authenticatedUser()` sehingga semua user login bisa melihat modul FG lintas kategori; banner **Mode lihat saja** tampil bila `!canOperate`. Operasi write modul wajib memakai `requireCategoryOperator('FG')` di server (helper baru di `src/server/http.ts`).
   - Aturan akses modul: SuperAdmin/Manager lihat + operasi semua modul; Leader/Staff dengan kategori modul lihat + operasi (sesuai role masing-masing); Leader/Staff kategori lain hanya lihat (read-only). Leader wajib punya minimal 1 kategori (tidak ada lagi akses penuh lewat kategori kosong).
8. **Audit Log (`audit`, SuperAdmin, `hideTab: true`)** — halaman tabel jejak audit: ringkasan total/rentang, pencarian debounce 300ms (`q`), filter aksi (Select compact berisi aksi distinct dari server), tombol Muat ulang, tabel Waktu/Pengguna/Aksi(badge)/Entitas/Ringkasan + `<details>` detail JSON, paginasi Sebelumnya/Berikutnya (30/halaman). Dimuat saat `#audit` dibuka lewat `refreshPageData`; hook `useAuditLogs` mengirim override filter eksplisit saat aksi berubah (menghindari nilai signal Solid 2 yang belum flush). Server `getAuditLogs` khusus SuperAdmin; menu/halaman juga tersembunyi & dialihkan untuk role lain.

### Layout, responsif, dan tema
- Root: `<div class="lg-root lg-app" data-density="product" data-sidebar="expanded|collapsed" data-sidebar-open?>`. Class `lg-tabbar` tampil di bawah 768px; sidebar off-canvas `<= 1023px`; desktop sidebar bisa diciutkan (`collapsed` signal).
- Toolbar sticky: tombol menu (mobile), tombol ciutkan sidebar (desktop), `<h1>` judul halaman (`text-ui-title-2`), grup glass (toggle tema + tombol unduh CSV saat halaman `items`/`reports`), tombol aksen "Catat mutasi" kecuali di `moves`/`users`.
- Tema: `data-theme` pada `<html>`; pilihan disimpan di `localStorage["lg-theme"]` (`useTheme`); default mengikuti `prefers-color-scheme`; toggle memanggil `toggleTheme()`.
- Toast: 3 tone (`success`, `info`, `danger`) dikelola `useToast`; `role="status"` + `aria-live="polite"` untuk sukses/info dan `role="alert"` + `aria-live="assertive"` untuk danger; auto-dismiss 5 detik (danger 6,5 detik), dapat ditutup manual (timer dibersihkan saat ditutup). Dipakai untuk notifikasi simpan item/mutasi/akun, impor & template CSV, ekspor CSV, error server, dan tema.
- CSS: `src/styles/app.css` (entry) mengimpor `src/styles/lg-tokens.css`, `src/styles/lg-product.css`, dan `src/styles/app/*.css` (base, buttons, login, forms, layout, tables, dashboard, moves, reports, overlays, toast, combobox, select); kelas tipografi produk `.text-ui-*`, kartu `.lg-ui-card`, tombol `.btn`/`.btn-accent`/`.btn-secondary`, input `.lg-input`/`.lg-ui-input`, badge `.lg-badge` dengan `data-tone`. Semua dropdown memakai komponen custom: `ItemCombobox` (combobox searchable) dan `Select` (dropdown biasa, termasuk filter tabel mode compact); keduanya memakai posisi panel bersama di `src/lib/popover.ts` (fixed, clamp viewport, flip atas/bawah), opsi minimal 44px pada perangkat sentuh, dan panel `Select` di dalam `<dialog>` modal di-portal ke dialog tersebut agar tetap di top layer. CSS: `src/styles/app/combobox.css` & `select.css`.

### Aksesibilitas & fokus (jangan diregresikan)
- `compactNav = matchMedia('(max-width: 1023px)').matches`.
- `sidebarInert = sheetOpen || (compactNav && !navOpen)`; `contentInert = sheetOpen || (compactNav && navOpen)`.
  - Sidebar `<aside>` memiliki `inert` saat tertutup di layar sempit/saat sheet terbuka.
  - `.lg-app__main` dan `.lg-tabbar` memiliki `inert` saat sidebar mobile terbuka atau sheet terbuka.
- Sidebar mobile:
  - Saat dibuka: fokus pindah ke tombol pertama sidebar (`requestAnimationFrame`), listener Escape menutup + mengembalikan fokus ke tombol "Buka navigasi".
  - Scrim / tombol "Tutup navigasi" juga menutup dengan restore fokus.
  - `go()` menutup nav tanpa restore fokus (pindah halaman); logout mereset `navOpen`.
- Sheet detail item (`role="dialog"`, `aria-modal="true"`, `aria-labelledby="cardTitle"`, `tabindex="-1"`):
  - Fokus awal ke panel sheet; Tab/Shift+Tab dijebak di dalam sheet (wrap first/last); Escape, scrim, dan tombol tutup menutup sheet dan mengembalikan fokus ke elemen pemicu.
- Dialog tambah item memakai native `<dialog>` (Escape/top-layer bawaan browser).
- Semua tombol ikon memiliki `aria-label`; tombol nav memakai `aria-current="page"`; toast `aria-live`.
- `LoginPage` memisahkan `<h1>SIMS</h1>` dari `<h1>` judul halaman di shell aplikasi.

---

## 13. Keamanan

- **Password**: PBKDF2-SHA256 100k iterasi + salt acak 16 byte; tidak pernah dikembalikan ke client.
- **Sesi**: token acak UUID 122 bit disimpan sebagai hash SHA-256 di D1; cookie `sid` HttpOnly, SameSite=Strict, Path=/, Max-Age 12 jam, Secure di HTTPS. Sesi kedaluwarsa dibersihkan saat login.
- **Revocation**: logout menghapus sesi; ganti password atau nonaktifkan akun menghapus semua sesi akun itu; user nonaktif ditolak di query auth.
- **Rate limit login**: dual binding Cloudflare (IP 30/menit, username 10/menit) → 429 + `Retry-After: 60`.
- **Validasi**: semua input server function lewat Zod; batas panjang, enum, rentang angka, format tanggal, format UUID.
- **Otorisasi**: dicek di server untuk setiap fungsi (role, kategori Staff per item, kepemilikan/izin batch). UI hanya kosmetik.
- **Header keamanan** (seluruhnya di `src/start-middleware.ts`; native Cloudflare solid-start tidak boleh memakai `routing.headers` Void):
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`
  - `Strict-Transport-Security: max-age=31536000; includeSubDomains`
  - `Content-Security-Policy` (hanya di `src/start-middleware.ts`, ber-nonce per request):
    - Produksi: `default-src 'self'; script-src 'self' 'nonce-<uuid>'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'`.
    - Dev (`import.meta.env.DEV`): `connect-src` ditambah `ws://localhost:* ws://127.0.0.1:*` untuk HMR Vite. Bundle produksi tidak memuat origin localhost.
    - Nonce di-set ke `event.nonce` sehingga script SSR/hydration mendapat nonce yang cocok.
  - `Cache-Control: private, no-store` untuk `/_server/*` (di middleware).
- **CSV injection**: sel string berawalan `= + - @ tab CR` diberi prefix `'`.
- **`.env`** tidak boleh di-commit/dicetak; produksi memakai `void secret put`.

---

## 14. Desain UI & Audit

- Sistem desain: **UI Design Minimal** (by Tammo Elsner, MIT). `docs/DESIGN.md` adalah kontrak token & aturan visual; komponen aplikasi ada di `src/components/{layout,ui,charts}/`.
- Mode aplikasi: **product density** (`data-density="product"`, `.lg-root lg-app`), skala tipografi produk `text-ui-*` (body 14px, minimum 11px), satu aksen biru, chrome monokrom, glass hanya untuk layer navigasi/kontrol (sidebar, toolbar group, tab bar, sheet, toast, dialog tetap solid).
- Token ada di `src/styles/lg-tokens.css` (warna RGB triplet, light/dark via `[data-theme="dark"]`, `prefers-contrast`, `prefers-reduced-transparency`); komponen produk di `src/styles/lg-product.css`; komposisi halaman di `src/styles/app.css` + `src/styles/app/*.css` (satu file per bagian halaman). Scaffold komponen desain yang tidak terpakai sudah dihapus agar struktur repo bersih.
- Audit: `scripts/lg-audit.mjs` (`npm run audit`):
  - Cakupan file: `src/App.tsx`, `src/pages/*`, folder `pages/`, `app/`, `routes/`, `demo/`, `components/site/`, atau file yang mengimpor `@/components/lg`; mengecualikan `components/lg/`, `components/ui/`, `styles/`, `lib/`, `integrations/`, `vite-env.d.ts`. Komponen `src/components/layout/*` dan `src/hooks/*` saat ini terdaftar "not migrated yet" (tidak diperiksa).
  - File `src` lain yang tidak diperiksa: `api/client.ts`, `Document.tsx`, `start-middleware.ts`, `types/*`, `server/*`.
  - Aturan utama: larangan warna mentah/hex/Tailwind palette/arbitrary scale/font default, bold heading, ALL CAPS, gradient text, emoji, ikon library lain, radius generik, inline visual style, container mentah, unit `vh`, library animasi terlarang, font SF/hotlink Google Fonts, dynamic class template, dead link, raw anchor, hardcoded URL; plus cek struktur: `single-h1` (maks 1 `<h1>` per file), `glass-budget` (maks 6 elemen glass per file; modifier `lg-glass--thick` tidak dihitung terpisah), `glass-on-content`, `dark-sections`, `implicit-grid`, dan viewport zoom tidak boleh dinonaktifkan (`Document.tsx`).
  - Status saat ini: `10 files checked · 0 errors · 0 warnings`.
  - Ignore per baris: `// lg-audit-ignore: alasan`; opt-out file: `// lg-legacy` di baris awal atau `lg-audit-ignore-file`.

---

## 15. Gotcha Implementasi Penting

1. **Solid 2 `createEffect` wajib 2 argumen**: `createEffect(compute, effect)`; bentuk 1 argumen (gaya Solid 1) melempar `[MISSING_EFFECT_FN]` dan dapat memicu `[REACTIVITY_HALTED]`. Contoh benar:
   ```ts
   createEffect(
     () => sheetOpen(),          // compute (reaktif)
     (open) => {                 // effect (imperatif, boleh return cleanup)
       if (!open) return;
       document.addEventListener('keydown', onKeyDown);
       return () => document.removeEventListener('keydown', onKeyDown);
     },
   );
   ```
   Lifecycle mount-only di `App.tsx` memakai `onSettled(() => { ...; return cleanup })`.
2. **HMR + error runtime**: setelah error effect/kompilasi di dev server, lakukan reload penuh browser sebelum menguji; listener `hashchange`/matchMedia dari instance HMR sebelumnya bisa menumpuk sehingga request server function berlipat.
3. **`db.batch` D1** hanya menerima query builder Drizzle (`db.insert`/`update`/`delete`), bukan `db.run(sql\`...\`)` (`SQLiteRaw` tanpa `.stmt`). Untuk ekspresi SQL di batch gunakan `db.insert(tabel).values({ kolom: sql\`...\` })` (dipakai di `submitMove`).
4. **D1 primary read**: biarkan perilaku default query framework handler (primary) agar sesi yang dicabut langsung ditolak.
5. **Stok tidak disimpan**: jangan menambah kolom stok di `items`. Definisi logis stok tetap `SUM(moves.qty)`, tetapi query baca (`itemsWithStock`) dan `submitMove` mengambil `moves.balance` mutasi terakhir per item (`ORDER BY id DESC LIMIT 1`) lewat index `moves_item`; jangan kembalikan ke `SUM`/join seluruh riwayat. `balance` di `moves` adalah snapshot saldo saat mutasi (dan constraint anti-negatif); konsistensi `balance` vs `SUM(qty)` wajib dicek di produksi sebelum/setelah deploy.
6. **`moves.created_at` vs `batches.created_at`**: semua query baca/laporan memakai `b.created_at`; jangan berasumsi `moves.created_at` dipakai.
7. **Integer & milliunit**: semua qty/stok/minimum adalah bilangan bulat; internal memakai milliunit (`qty * 1000`) untuk menghindari drift floating point. Desimal ditolak di server, UI, dan import CSV. Opname menyimpan **delta** (`fisik - stok`), bukan angka fisik absolut.
8. **Idempotensi**: key UUID per pengiriman; jangan membuat key baru saat retry pengiriman yang sama; UI mereset key saat isi form berubah.
9. **`skipLibCheck` & `types.d.ts`**: jangan dihapus dari `tsconfig.json`; tipe Drizzle/Void gagal tanpa itu.
10. **Void API**: jangan menebak API Void; baca `node_modules/void/docs/` sesuai versi terpasang.
11. **Hash routing**: `routeFromHash()` mengembalikan halaman tujuan; `refreshPageData(next)` harus diberi `next` eksplisit (jangan andalkan `page()` yang belum ter-flush).
12. **CSP/header keamanan**: satu sumber di `src/start-middleware.ts` (ber-nonce per request + security headers + Cache-Control `/_server/*`); jangan memakai `routing.headers`/redirect/rewrites Void di `void.config.ts` karena deploy native Cloudflare solid-start menolaknya. Koneksi WebSocket localhost hanya diaktifkan saat dev.
13. **Tidak ada Tailwind build**: kelas desain adalah CSS custom di `src/styles/app.css` + `src/styles/app/*.css`, `src/styles/lg-tokens.css`, `src/styles/lg-product.css`; jangan menambah dependency Tailwind tanpa keputusan eksplisit.
14. **Artefak dev**: `.playwright-mcp/` dan file `*.yml` di root dari tooling lokal bukan bagian runtime aplikasi; `dist/`, `.cloudflare/`, `.void/`, `.wrangler/` adalah hasil generate/build/lokal.

---

## 16. Konvensi Pengembangan & Checklist

Saat menambah/mengubah fitur:
- **Server**: setiap server function baru wajib `'use server'`, memanggil `authenticatedUser()` (kecuali login), memeriksa role/kategori di server (`allowed()`), validasi input dengan Zod, kembalikan `ServerResult` dengan status tepat (400/401/403/409/429/500), pesan error berbahasa Indonesia.
- **Query**: gunakan tagged template `sql` untuk raw SQL dan alias snake_case → camelCase; jangan interpolasi string user langsung ke SQL.
- **UI**: panggil server function lewat `callServer`; jangan menaruh logika keamanan hanya di UI; pertahankan pola state Solid 2 dan hash routing; pertahankan `inert`, focus trap, restore focus, Escape, dan label aksesibilitas.
- **UI/desain**: baca `docs/DESIGN.md`; gunakan token (`lg-tokens.css`) dan kelas produk (`lg-product.css`), jangan warna mentah/hex/arbitrary scale; ikon Heroicons inline (`src/components/ui/Icon.tsx`); label bahasa Indonesia; jaga product density. Halaman di `src/pages/*`, komponen bersama di `src/components/*`, state fitur di `src/hooks/*`.
- **Database**: ubah `db/schema.ts` → `npm run db:generate` → review SQL migrasi → `npm run db:migrate`; jangan edit migrasi lama yang sudah diterapkan.
- **Audit/verifikasi**: jalankan `npm run typecheck`, `npm run build`, `npm run audit`; uji perubahan UI di browser (login, navigasi hash, fokus/Escape nav & sheet, padding, tidak ada error console). Tidak ada test otomatis; jangan mengklaim `npm test`.

---

## 17. Status Verifikasi & Limitasi Diketahui

Terakhir diverifikasi pada lingkungan lokal (Desember 2026):
- `npm run typecheck` ✅
- `npm run build` ✅ (client + SSR)
- `npm run audit` ✅ `10 files checked · 0 errors · 0 warnings` (file di luar cakupan audit terdaftar "not migrated yet")
- `npm run db:status` ✅ 4 migrasi lokal applied (termasuk `20261231010913_handy_otto_octavius.sql` dan `20261231023021_condemned_franklin_richards.sql` supplier).
- Uji browser (viewport sempit ±670px, tema gelap, login `admin` SuperAdmin):
  - `hashchange` memuat data halaman yang benar (`getDashboard`, `getStockRecap`/`getReport`, `getAccounts`, `getItems`, `getItems+getRecentMoves`).
  - Halaman Pengguna: kartu berpadding `16px`, tombol submit tidak terpotong.
  - Sheet detail item: fokus masuk, Tab trap, Escape/scrim/tombol menutup, fokus kembali ke pemicu.
  - Sidebar mobile: `inert` saat tertutup, fokus masuk saat dibuka, Escape/scrim menutup & restore fokus; `main`/tabbar `inert` saat nav terbuka.
  - LoginPage tampil tanpa error console.
  - Optimasi: KPI Dashboard menampilkan "Mutasi hari ini" (0 → 1 setelah simpan mutasi); laporan 92 hari (1 Okt–31 Des 2026) berhasil, rentang >92 hari ditolak di UI dan server (`{ ok: false, error: "Rentang laporan maksimal 92 hari.", status: 400 }`); setelah `submitMove` sukses hanya `getItems` + `getRecentMoves` yang dipanggil, lalu `getDashboard` dimuat saat navigasi ke dashboard.
  - Konsistensi lokal: query pembanding `latestBalance` vs `SUM(qty)` untuk semua item mengembalikan 0 baris selisih.
  - Uji `submitMove` setelah `stockMilli` memakai `balance` terakhir (item sementara di D1 lokal, lalu dibersihkan): stok kurang → 409 tanpa baris tersimpan; multi-baris dengan satu item kurang → seluruh batch rollback; opname 10→7 menyimpan qty `-3`/balance `7`, opname ulang 7 menyimpan qty `0`/balance `7`; replay key sama tidak menggandakan; dua transaksi `keluar` bersamaan pada stok cukup keduanya sukses dengan rantai saldo benar; dua transaksi bersamaan pada stok kurang satu sukses dan satu 409; konsistensi `SUM(qty)` vs `balance` tetap 0 selisih.
  - CSP: header dev masih mengizinkan `ws://localhost:*` untuk HMR; bundle produksi `.cloudflare/output/v1/workers/default/bundle/server.js` tidak lagi memuat `ws://localhost` dan `connect-src 'self'` tetap ada.
  - Cut-off 07.30 WIB diuji dengan item sementara di D1 lokal (lalu dibersihkan): transaksi `2027-01-01 00:29:59 UTC` (07.29.59 WIB) masuk periode 31 Des 2026, transaksi `2027-01-01 00:30:00 UTC` (07.30.00 WIB) masuk periode 1 Jan 2027; `getStockRecap` Jan 2027 menghasilkan opening 100, masuk 20, keluar 30, opname −5, ending 85 (transaksi 1 Feb 00:30 UTC di luar periode); item tanpa mutasi (FG-001) tetap tampil dengan opening/ending 11; `getStockRecap` 1 hari dan `getReport` 31 Des/1 Jan mengikuti batas yang sama; rentang >92 hari ditolak 400.
  - UI Laporan: default tab Rekap Stok berisi 5 ringkasan + tabel 9 kolom + baris Total; berganti ke tab Mutasi memuat laporan mutasi; CSV rekap `rekap-stok-<range>.csv` berisi kolom dan baris TOTAL yang benar; toast sukses muncul.
  - Dashboard PPIC diuji dengan data sementara (lalu dibersihkan): `getDashboard({days:7|30|90})` mengembalikan `trend` sepanjang 7/30/90; item uji dengan masuk 100, keluar 90, opname 0 dan −1 menghasilkan `attentionItems` status `kritis` (coverage 3 hari), `topOut` 90, `topIn` 100, `opname {count:2, exact:1, accuracy:50, abs:1, net:-1}`, serta donut/KPI konsisten; pemilih periode **Harian (7 hari) / Mingguan (30 hari) / Bulanan (90 hari)** sejajar horizontal dan mengganti data/heading saat diklik; `EXPLAIN QUERY PLAN` dashboard memakai `batches_created`, `moves_batch`, `items` PK, dan `moves_item` (tidak ada scan penuh).
  - Login UI semua akun kategori (`leader_fg/hw/rm/sp`, `staff_fg/hw/rm/sp`) terverifikasi: Leader ber-kategori dan Staff hanya melihat kategorinya masing-masing di dashboard/stok/mutasi/laporan; admin SuperAdmin melihat semua.
  - Layout & spacing: konten laporan dibungkus `.report-body` (padding card konsisten), empty state laporan ber-padding, form tanggal fleksibel tanpa overflow, kolom filter kategori cukup lebar, kartu Pengguna `align-items: start`, heading dashboard punya gap; diverifikasi tidak ada overflow horizontal. Kolom sticky **Part No** tetap opak saat hover/selected (background surface + tint, `z-index: 2`) sehingga teks kolom lain tidak menembus.
  - Supplier & column toggle: migrasi keempat diterapkan; 20 item seed memiliki supplier; `createItem` dengan supplier tersimpan; tombol **Kolom** menyembunyikan/menampilkan kolom (Part No locked), pilihan tersimpan di `localStorage["sims-stock-columns"]`, reload tetap tersembunyi, dan "Tampilkan semua" mereset; `min-width` tabel mengikuti kolom terlihat; CSV `stok.csv` memuat Supplier.

Limitasi/perilaku yang diketahui (belum tentu bug, jangan diubah tanpa kebutuhan):
- Reload langsung ke `#reports` tidak otomatis menjalankan rekap/laporan sampai pengguna menekan tombol tampilkan atau berpindah tab.
- Filter tabel Stok berjalan di client atas daftar item yang sudah difilter server; untuk dataset sangat besar perlu paginasi/server-side filter.
- `getRecentMoves` menerapkan `LIMIT` SQL sebelum filter kategori, sehingga Staff bisa menerima lebih sedikit dari limit.
- Belum ada test otomatis/paginasi server-side untuk daftar item (audit log sudah punya paginasi 30/halaman).
- Biaya CPU login (PBKDF2-SHA256 100.000 iterasi) di Cloudflare Workers produksi belum diukur; perlu observability/uji produksi sebelum memutuskan perubahan parameter hash.

---

## 18. Optimasi Kinerja & Benchmark

Perubahan optimasi (tanpa mengubah aturan bisnis):
1. **Query baca stok** (`itemsWithStock` di `src/server/queries.ts`, dipakai `getItems` dan `getDashboard`) mengambil `moves.balance` dari mutasi terakhir per item (`ORDER BY m.id DESC LIMIT 1`) melalui index `moves_item`, bukan `LEFT JOIN moves` + `SUM/ GROUP BY` seluruh riwayat. `submitMove` (`src/server/moves.server.ts`) juga memakai `balance` mutasi terakhir di dalam `INSERT` pada `db.batch`.
2. **Index baru** (`20261231010913_handy_otto_octavius.sql`): `batches_created (created_at)` dan `moves_batch (batch_key)`, untuk filter rentang tanggal laporan dan hitungan mutasi hari ini.
3. **Dashboard**: `moveCount` (seluruh riwayat) diganti `todayMoveCount` (hari kerja pabrik `[D 07.30, D+1 07.30)` WIB; sebelumnya `[00:00, 24:00)`); aktivitas terbaru/`getRecentMoves` memakai `ORDER BY m.id DESC`. Dashboard PPIC menambah 2 query agregat periode (`GROUP BY item_id` dan `GROUP BY day, category`, keduanya memfilter `batches.created_at` via `batches_created` + `moves_batch`) dan tidak memindai riwayat penuh untuk stok (tetap `itemsWithStock`/`moves.balance`).
4. **Laporan**: `getReport` dan `getStockRecap` memakai cut-off 07.30 WIB dan menolak rentang inklusif > 92 hari (`MAX_REPORT_DAYS = 92`) di server; UI menampilkan hint dan validasi `reportDayCount()`. `getStockRecap` menghitung opening dari `moves.balance` mutasi terakhir sebelum `startUtc` dan agregat periode via `batches_created` + `moves_batch`.
5. **Reload setelah simpan mutasi**: hanya `loadItems()` + `loadRecentMoves()`; `getDashboard()` dimuat saat halaman dashboard dibuka.

### Hasil benchmark lokal (dataset sintetis 20 item, 500 batch, 10.000 moves)
Diukur dengan `createTestEnv()` D1 lokal + `meta.rows_read` (bukan angka produksi):
- `getItems`: **10.059 → 40** rows_read (index `moves_item` untuk subquery korelasi; plan: `SCAN i USING INDEX items_part_no_unique` + `SEARCH m USING INDEX moves_item`).
- `getDashboard`: items 10.059 → 40; hitungan mutasi 30.000 → **61** (plan: `SEARCH b USING INDEX batches_created` + `SEARCH m USING INDEX moves_batch`); recent 50 tetap 200.
- Alur simpan mutasi + buka dashboard: **50.366 → 389** rows_read (simpan: 88 = items 40 + recent 12 48; dashboard: 301 = items 40 + hari ini 61 + recent 50 200).
- `getReport` 30 hari: **21.800 → 1.890**; 92 hari: **25.520 → 5.796** (plan memakai `batches_created` + `moves_batch`); permintaan 200 hari kini ditolak sebelum query.
- `stockMilli` di `submitMove` (1 item, 500 moves): SELECT saldo **500 → 1** rows_read; per baris `INSERT` (termasuk pemeriksaan constraint/FK) **505 → 6** rows_read. Ekstrapolasi 50 baris: sekitar **25.250 → 300** rows_read (belum termasuk pengaruh panjang riwayat karena kini konstan).
- Catatan: query recent 50 masih `SCAN m` dengan `ORDER BY m.id DESC LIMIT 50`; rows_read rendah karena berhenti setelah 50 baris, tetapi untuk skala besar bisa dipertimbangkan index `moves(id DESC)`/keyset bila diperlukan.

### Checklist deploy produksi (D1)
1. Backup/restore point D1 produksi sebelum migrasi (`void db migrate --remote` otomatis menyimpan restore point dan mencetak perintah `void db restore`; `void deploy` juga menerapkan migrasi remote, tetapi tetap siapkan backup).
2. Verifikasi index benar-benar ada di D1 produksi:
   `npx void db execute --remote --json "SELECT name FROM sqlite_master WHERE type='index' AND name IN ('batches_created','moves_batch')"` → harus 2 baris.
3. Cek konsistensi saldo di D1 produksi (harus 0 baris):
   `SELECT item_id, SUM(qty) AS total, (SELECT balance FROM moves x WHERE x.item_id = m.item_id ORDER BY x.id DESC LIMIT 1) AS terakhir FROM moves m GROUP BY item_id HAVING ABS(total - terakhir) > 0.0005;`
4. Uji login beberapa kali, lalu pantau CPU time dan error 1102 di dashboard Cloudflare. Jangan menurunkan iterasi PBKDF2 sebelum ada data produksi.
