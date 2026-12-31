# Kartu Stok — AGENTS.md

## Arsitektur
- Void 1.22 + Vite + Solid 2 SSR start mode, target Cloudflare Workers + D1. Ikuti konvensi Void: `db/` (schema, seed, migrations), `env.ts`, `vite.config.ts`, `void.config.ts`, `tsconfig.json`, `types.d.ts`; kode aplikasi di `src/`.
- Struktur `src/`: `App.tsx` (root UI + orkestrasi state), `Document.tsx` (shell SSR), `start-middleware.ts`, `pages/*` (satu file per menu/halaman), `components/layout/*` (shell/overlay), `components/ui/*` & `components/charts/*`, `hooks/*` (state per fitur: toast, tema, kolom stok, detail item, manajemen item, form mutasi, laporan, akun), `lib/*` (constants, format, csv, ids), `types/domain.ts` (tipe & konstanta domain bersama) + `types/api.ts` (`ServerResult`), `styles/app.css` (entry CSS, impor token + `styles/app/*.css` per bagian), `api/client.ts` (`callServer`).
- `src/server/*.server.ts` berisi Solid server functions per domain: `auth.server.ts` (login/sesi), `items.server.ts` (termasuk `updateItem`, `setItemActive`), `dashboard.server.ts`, `moves.server.ts`, `reports.server.ts`, `accounts.server.ts`, `audit.server.ts` (`getAuditLogs`). Helper khusus server: `auth.ts` (role/kategori, `allowed()`, SHA-256, PBKDF2, cookie), `validation.ts` (`errorText`), `http.ts` (`authenticatedUser`, `ServerResult` helpers, rate limit), `time.ts` (cut-off 07.30 WIB), `queries.ts` (`itemsWithStock`), `schemas.ts` (Zod), `audit.ts` (`writeAudit`).
- `src/start-middleware.ts` menandai respons endpoint server functions sebagai private dan non-cacheable.
- `db/schema.ts`: `items` (termasuk `active` 1/0; migrasi `20261231062038_motionless_wendigo.sql`), `moves` (stok tidak disimpan; `balance` = saldo saat mutasi; ada CHECK constraint dan index `moves_item`, `moves_batch`), `batches` (idempotensi per key, index `created_at`), `users` (role + kategori Staff), `sessions` (token di-hash), `audit_logs` (jejak audit: user/role, action, entity, summary, detail JSON, `created_at`, index `audit_logs_created`/`audit_logs_action`/`audit_logs_user`). Query baca dan perhitungan saldo di `submitMove` mengambil `moves.balance` mutasi terakhir per item; `SUM(qty)` tetap merupakan definisi logis stok.
- `db/seed.ts` mengimpor `hashPassword` dari `src/server/auth.ts`; `types.d.ts` mengimpor `User` dari `src/types/domain.ts`.
- `env.ts`: `APP_USER`, `APP_PASSWORD` (wajib; minimal 12 karakter dan bukan placeholder; lokal di `.env`, produksi via `void secret put`).
- `void.config.ts`: inference, nama Worker (`kartu-stok`), dan rate limit login (`LOGIN_IP_LIMITER`, `LOGIN_USER_LIMITER`). Header keamanan/CSP + `Cache-Control` `/ _server/*` ada di `src/start-middleware.ts`; jangan tambahkan `routing.headers`/redirect/rewrites/fallbacks Void karena deploy native Cloudflare solid-start menolaknya.
- `tsconfig.json` extends `.void/tsconfig.json`; jalankan `npm run typecheck`.
- Migrasi ada di `db/migrations/`. Dokumentasi acuan sesuai versi terpasang: `node_modules/void/docs/` (jangan menebak API Void).

## Perintah
```sh
npm install
npm run db:migrate      # terapkan migrasi ke D1 lokal
npm run typecheck       # void prepare + tsc --noEmit
npm run dev             # http://localhost:5173
npm run build
npm run db:generate     # hanya setelah mengubah db/schema.ts
npx void db reset --yes # reset D1 lokal + terapkan ulang migrasi
npm run db:seed         # reset lokal + item, akun leader/staff per kategori, mutasi Desember 2026
npm run deploy          # void deploy --platform cloudflare (PRODUCTION — hanya untuk rilis, bukan dari development)
npx void secret put APP_USER
npx void secret put APP_PASSWORD
npx void env check
```
Login pertama memakai `APP_USER`/`APP_PASSWORD` dari `.env` dan menjadi SuperAdmin saat tabel `users` masih kosong. Setelah `db:seed`, SuperAdmin memakai `APP_USER`/`APP_PASSWORD` dari `.env`; akun demo lokal lainnya: `leader_fg`/`leader_hw`/`leader_rm`/`leader_sp` (role Leader, password `sims-leader-2026`) dan `staff_fg`/`staff_hw`/`staff_rm`/`staff_sp` (role Staff, password `sims-staff-2026`). Akun demo `leader_<kategori>` di-seed dengan `categories` sesuai kategorinya sehingga hanya melihat kategori itu; Leader tanpa kategori tetap akses penuh. Staff hanya kategori akunnya. Jangan commit `.env`, dan jangan pakai password demo di produksi.

## Git, CI & Deploy
- Remote: `origin` → `https://github.com/RamonymousDev/SIMS.git` (HTTPS; SSH belum ada key di mesin ini). Repo publik; production Worker `kartu-stok` di Cloudflare, domain `https://sims.devmoon.net` + `https://kartu-stok.saya-ramapamungkas.workers.dev`.
- Branch kerja: **`development`** (semua fitur/perbaikan dikerjakan & di-commit di sini). `main` adalah branch rilis/production.
- `main` diproteksi (enforce admins): wajib **Pull Request**, wajib status check **`Verify`** lulus dengan mode **strict** (branch harus up-to-date dengan `main`), force push & delete diblokir. `required_approving_review_count = 0` (boleh self-merge PR setelah Verify hijau).
- `.github/workflows/ci.yml` (**Verify**): jalan saat `push` ke `development` dan `pull_request` ke `main` → `npm ci`, `npm run typecheck`, `npm run build`, `npm run audit`.
- `.github/workflows/void-deploy.yml` (**Deploy to Cloudflare**): hanya jalan saat `push` ke `main` (merge PR → auto deploy). Secret/variable GitHub sudah diatur: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, variable `CLOUDFLARE_WORKERS_SUBDOMAIN=saya-ramapamungkas`. `APP_USER`/`APP_PASSWORD` tetap sebagai Cloudflare Worker Secrets, bukan di GitHub Actions.
- Alur kerja: commit & push ke `development` (aman, tidak deploy; Verify jalan) → buka PR `development → main` → tunggu `Verify` hijau → merge PR → auto deploy production. Jangan push/commit langsung ke `main`; jangan jalankan `npm run deploy` atau perintah Void `--remote` (`db execute/migrate --remote`, `secret put`) dari branch development kecuali memang sedang merilis production. Staging lokal (`npm run dev`, `db:migrate`, `db:seed`, `db reset`) hanya menyentuh D1 lokal dan aman.
- Perintah PR/merge: `gh pr create --base main --head development --title "..." --body "..."`, `gh pr checks`, `gh pr merge --squash`. Cek status: `git status`, `gh run list`, `gh pr status`.

## Aturan bisnis (wajib dipertahankan)
1. Stok = jumlah semua `moves.qty` untuk item tersebut; stok tidak boleh minus.
2. Mutasi banyak item bersifat atomik: semua baris berhasil atau semua dibatalkan (`db.batch` D1).
3. Kiriman ulang dengan key yang sama tidak boleh tercatat dua kali (idempotensi lewat `batches.key` + pencocokan user/payload).
4. Role: `SuperAdmin`, `Manager`, `Leader`, `Staff`. Staff hanya boleh mengakses 1 atau 2 kategori dari `FG`, `HW`, `RM`, `SP` dan tidak boleh melakukan `opname`. Leader dapat dibatasi ke kategori pada kolom `categories` (kosong = semua kategori); dashboard, stok, mutasi, dan laporan wajib memakai `allowed()` di server agar batas kategori berlaku di semua role.
5. Semua hak akses/aturan di atas dicek di server, bukan hanya disembunyikan di UI.
6. Semua jumlah stok wajib bilangan bulat (integer >= 0): qty mutasi masuk/keluar minimal 1, opname minimal 0, stok minimum >= 0. Desimal ditolak di server, UI, dan import CSV; internal tetap memakai milliunit (`qty * 1000`) untuk keamanan floating point.

## Catatan implementasi
- Stok di query baca (`getItems`, `getDashboard`) dan perhitungan saldo `submitMove` diambil dari `moves.balance` mutasi terakhir (`ORDER BY id DESC LIMIT 1`), bukan `SUM`/join seluruh riwayat. Jangan kembalikan ke `SUM`; lihat `itemsWithStock` di `src/server/queries.ts` dan `stockMilli` di `src/server/moves.server.ts`. Konsistensi `balance` vs `SUM(qty)` harus dicek di D1 produksi sebelum/setelah deploy.
- `getDashboard({ days? })` (7/30/90, default 30) mengembalikan KPI stok, tren masuk/keluar, kesehatan stok, `attentionItems` (habis/rendah/kritis coverage ≤7 hari), slow moving, top masuk/keluar, ringkasan opname, dan `todayMoveCount` untuk hari kerja pabrik berjalan; semua terfilter kategori di server. `getDashboard` tidak memindai riwayat penuh untuk stok (tetap `itemsWithStock`/`moves.balance`); query periode/tren hanya memakai `batches_created` + `moves_batch`. `getReport` (riwayat mutasi) dan `getStockRecap` (rekap per item: Stock Awal, Masuk, Keluar, Opname, Stock Akhir) dibatasi maksimal 92 hari (dicek di server dan UI).
- Cut-off hari kerja pabrik adalah **07.30 WIB setiap hari**: tanggal D mencakup `[D 07.30 WIB, D+1 07.30 WIB)`; jangan kembali ke cut-off 00.00. Konversi UTC: D 00:30:00 UTC s.d. (D+1) 00:30:00 UTC (`SHIFT_CUTOFF_WIB_MS`, `shiftDayStartUtc`, `parseReportRange`).
- Dropdown: **tidak ada `<select>` native lagi di UI**. Pemilihan item di Mutasi memakai `ItemCombobox` (`src/components/ui/ItemCombobox.tsx`: combobox searchable, keyboard + sentuh, panel fixed via Portal). Dropdown lain (jenis mutasi, filter kategori/status, role, kategori/satuan dialog item) memakai `Select` (`src/components/ui/Select.tsx`: role combobox + listbox, keyboard ↑↓/Home/End/Enter/Escape/Tab, panel fixed, `lg-glass`, responsive; bila trigger di dalam `<dialog>` modal panel di-portal ke dialog agar tetap di top layer). Posisi panel bersama di `src/lib/popover.ts`; CSS di `src/styles/app/combobox.css` & `select.css`. Baris di `src/pages/MovesPage.tsx` wajib memakai `<For keyed={false}>` agar update item/qty tidak recreate DOM/hilangkan fokus input; `Select` dengan `name` di dalam form dirender sebagai hidden input agar terbaca `FormData`, dan dialog item mereset pilihan lewat `revision` dari `useItemManagement`.
- Setelah `submitMove` sukses, UI hanya memuat ulang item dan mutasi terbaru; dashboard dimuat ulang saat halamannya dibuka (`refreshPageData`).
- `db.batch` D1 atomik, tetapi hanya menerima query builder Drizzle (`db.insert`/`db.update`/`db.delete`). `db.run(sql\`...\`)` mengembalikan `SQLiteRaw` tanpa `.stmt` dan gagal jika dimasukkan ke `db.batch`; untuk ekspresi SQL di batch, pakai `db.insert(tabel).values({ kolom: sql\`...\` })`.
- Fungsi autentikasi `authenticatedUser()` di `src/server/http.ts` membaca `sid` (token di-hash) dan memeriksa sesi aktif/kedaluwarsa. Query D1 pada framework handlers memakai primary terlebih dahulu secara default, sesuai integrasi Void, agar sesi yang dicabut langsung ditolak.
- Setiap server function yang membaca/mengubah data wajib mengautentikasi pengguna dan memeriksa role/kategori di server; UI tidak menjadi batas keamanan.
- Import mutasi di UI (`parseCsvRows`/`parseMoveImport` di `src/lib/csv.ts`, dipanggil hook `useMoveForm`) hanya mengisi baris form dari CSV klien (maks. 50 baris, 256 KB); validasi stok, role opname, duplikat item, dan atomisitas tetap ditegakkan server saat `submitMove`.
- Management item (tambah, edit, nonaktifkan/aktifkan, daftar master, import) ada di menu **Master Item** (`#master`; tab `Daftar Item` dan halaman `#import`), khusus SuperAdmin/Manager; halaman Stok tidak lagi punya tombol Tambah item. CSV import diparse di klien (`parseItemImport` di `src/lib/csv.ts`, maks. 300 baris/256 KB), lalu server `importItems` (`src/server/items.server.ts`) memvalidasi ulang via `itemSchema`, menolak part no ganda/duplikat, dan insert atomik `db.batch` per 8 baris. Edit item lewat `updateItem` (part no unik, perubahan dicatat di audit); toggle status lewat `setItemActive` — **nonaktif hanya boleh jika stok item = 0** (server menolak 409 bila stok > 0, tombol UI disabled + title). Item nonaktif: tidak muncul di combobox/pilihan Mutasi (`activeItems` di App), ditolak `submitMove` (409), dikecualikan dari KPI/alert `getDashboard`, tetap tampil di Stok (badge Nonaktif + filter status `inactive`), Master Item, dan laporan/rekap historis. Form item di `ItemFormDialog` controlled (prefill saat edit) dan reset lewat `revision` dari `useItemManagement`.
- Audit Log (`#audit`, sidebar, `hideTab: true`, khusus SuperAdmin) memakai `getAuditLogs` dengan filter pencarian (`q`), aksi, dan paginasi (30/halaman). `writeAudit` dipanggil di server untuk `login`, `login_failed`, `logout`, `item_create`, `item_update`, `item_import`, `item_toggle_active`, `move_create` (hanya batch baru, bukan replay), `account_save`; jangan pernah mencatat password/hash. `writeAudit` menangkap error sendiri agar kegagalan audit tidak menggagalkan aksi utama. Filter aksi yang memicu load langsung harus mengirim nilai eksplisit ke `load(0, { action })` (nilai signal Solid 2 belum terbaca sinkron di pemanggilan yang sama).
- Jangan hapus `skipLibCheck` dari `tsconfig.json` (tipe Drizzle/Void gagal typecheck tanpa itu); `types.d.ts` harus ikut di `include`.
- Setelah mengubah `db/schema.ts`: `npm run db:generate`, tinjau SQL migrasi, lalu `npm run db:migrate`. `items` punya field `supplier` (migrasi `20261231023021_condemned_franklin_richards.sql`); daftar Stok menampilkan kolom Supplier dan punya column toggle (kecuali Part No) yang disimpan di `localStorage["sims-stock-columns"]`.

<!--injected-by-void-v1.22.0-->
## Void

- This project uses [Void](https://void.cloud), a full-stack Vite framework for Cloudflare Workers with file-based API routing, server-rendered pages, and typed backend services.
- Use Void's CLI and typed APIs. Before working with Void, read the relevant Markdown docs in `node_modules/void/docs/`; start with `guide/quickstart.md` for setup and `reference/cli.md` for commands.

<!--/injected-by-void-->
