# Kartu Stok

Inventory management dengan Void, Cloudflare Workers, dan D1.

## Struktur proyek

Mengikuti konvensi [Void](https://void.cloud/reference/structure) (root: `db/`, `env.ts`, `vite.config.ts`, `void.config.ts`, `tsconfig.json`, `types.d.ts`) dan SolidStart (entry `src/App.tsx`, `src/Document.tsx`, `src/start-middleware.ts`):

```
db/                  # schema Drizzle, seed lokal, migrations
docs/                # DESIGN.md, screenshot, video tutorial (tidak di-deploy)
scripts/             # lg-audit.mjs
src/
  App.tsx            # root UI: orkestrasi state + komposisi shell & halaman
  Document.tsx       # shell SSR
  start-middleware.ts
  api/client.ts      # callServer() untuk memanggil server function
  pages/             # DashboardPage, StockPage, MovesPage, MasterItemPage, ImportItemPage, ReportsPage, UsersPage, AuditPage, LoginPage
  modules/           # registry modul per kategori + ModuleHost + fg/ (Modul FG: Ringkasan FG; mudah ditambah HW/RM/SP)
  components/
    layout/          # sidebar, toolbar, tabbar, sheet detail, dialog item, toast
    ui/              # Icon, FilterInput, ItemCombobox, Select, MoveRow, StatusBadge, StockGauge
    charts/          # TrendChart, HealthDonut, RankBars
  hooks/             # useToast, useTheme, useStockColumns, useItemDetail, useItemManagement, useMoveForm, useReports, useAccounts, useAuditLogs
  lib/               # constants, format, csv, ids
  types/             # domain.ts (tipe + CATEGORIES/ROLES), api.ts (ServerResult)
  server/            # *.server.ts (server functions) + helper server-only (auth, validation, http, time, queries, schemas)
  styles/            # app.css (entry) + lg-tokens.css + lg-product.css + app/*.css per bagian
```

Detail arsitektur, aturan bisnis, dan catatan implementasi ada di `AGENTS.md` dan `SUMMARY.md`.

## Jalankan di komputer
Butuh Node.js versi terbaru.

    npm install
    # ubah APP_USER dan APP_PASSWORD di file .env
    # APP_PASSWORD minimal 12 karakter dan tidak boleh memakai password contoh
    npm run db:migrate
    npm run typecheck
    npm run dev          # http://localhost:5173

Login pertama memakai APP_USER dan APP_PASSWORD dari .env, dan menjadi SuperAdmin.

Setelah mengubah `db/schema.ts`, buat migrasi baru:

    npm run db:generate
    npm run db:migrate

Untuk mengulang D1 lokal dari nol:

    npx void db reset --yes

Untuk mengisi ulang D1 lokal dengan data demo Desember 2026 (20 item, mutasi masuk/keluar/opname, dan akun demo):

    npm run db:seed

Akun demo lokal (password hanya untuk seed lokal, jangan dipakai di produksi):

| Username | Role | Kategori | Password |
|---|---|---|---|
| `APP_USER` dari `.env` | SuperAdmin | semua | `APP_PASSWORD` dari `.env` |
| `leader_fg`, `leader_hw`, `leader_rm`, `leader_sp` | Leader | sesuai akhiran username | `sims-leader-2026` |
| `staff_fg`, `staff_hw`, `staff_rm`, `staff_sp` | Staff | sesuai akhiran username | `sims-staff-2026` |

Data seed mencakup saldo awal 30 November 2026, transaksi harian 1–30 Desember 2026, opname, item stok habis/rendah/slow moving, dan satu transaksi 31 Desember 2026 07.35 WIB. `db:seed` mereset D1 **lokal** saja.

## Deploy ke Cloudflare
    npx void secret put APP_USER
    npx void secret put APP_PASSWORD   # minimal 12 karakter, bukan password contoh
    npx void env check --remote
    npm run deploy

Setelah deploy, verifikasi langsung di D1 produksi:

1. Index `batches_created` dan `moves_batch` harus ada:
   `npx void db execute --remote --json "SELECT name FROM sqlite_master WHERE type='index' AND name IN ('batches_created','moves_batch')"`
2. Query konsistensi saldo harus mengembalikan 0 baris:
   ```sql
   SELECT item_id, SUM(qty) AS total,
     (SELECT balance FROM moves x WHERE x.item_id = m.item_id
      ORDER BY x.id DESC LIMIT 1) AS terakhir
   FROM moves m
   GROUP BY item_id
   HAVING ABS(total - terakhir) > 0.0005;
   ```
3. Uji login beberapa kali dan pantau CPU time serta error 1102 di dashboard Cloudflare.

`void deploy` dan `void db migrate --remote` menerapkan migrasi pending; siapkan backup/restore point D1 sebelum migrasi. Commit folder `db/migrations` dan file `void.lock.json` jika memakai Git.
Kalau `secret put` menolak karena Worker belum ada, ikuti petunjuk di terminal.
