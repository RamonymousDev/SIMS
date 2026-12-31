# Kartu Stok — AGENTS.md

## Arsitektur
- Void 1.22 + Vite + Solid 2 SSR start mode, target Cloudflare Workers + D1. UI ada di `src/App.tsx` dan document SSR di `src/Document.tsx`.
- `src/api.server.ts` berisi Solid server functions untuk login/sesi, dashboard, item, mutasi, laporan, dan manajemen akun; pemanggil UI ada di `src/App.tsx`.
- `src/start-middleware.ts` menandai respons endpoint server functions sebagai private dan non-cacheable.
- `db/schema.ts`: `items`, `moves` (stok tidak disimpan; `balance` = saldo saat mutasi; ada CHECK constraint dan index `moves_item`, `moves_batch`), `batches` (idempotensi per key, index `created_at`), `users` (role + kategori Staff), `sessions` (token di-hash). Query baca dan perhitungan saldo di `submitMove` mengambil `moves.balance` mutasi terakhir per item; `SUM(qty)` tetap merupakan definisi logis stok.
- `lib/auth.ts`: konstanta role/kategori, cek akses kategori, SHA-256, PBKDF2 password, cookie helper. `lib/validation.ts`: ekstraksi pesan error database.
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
npm run deploy          # void deploy --platform cloudflare
npx void secret put APP_USER
npx void secret put APP_PASSWORD
npx void env check
```
Login pertama memakai `APP_USER`/`APP_PASSWORD` dari `.env` dan menjadi SuperAdmin saat tabel `users` masih kosong. Setelah `db:seed`, SuperAdmin memakai `APP_USER`/`APP_PASSWORD` dari `.env`; akun demo lokal lainnya: `leader_fg`/`leader_hw`/`leader_rm`/`leader_sp` (role Leader, password `sims-leader-2026`) dan `staff_fg`/`staff_hw`/`staff_rm`/`staff_sp` (role Staff, password `sims-staff-2026`). Akun demo `leader_<kategori>` di-seed dengan `categories` sesuai kategorinya sehingga hanya melihat kategori itu; Leader tanpa kategori tetap akses penuh. Staff hanya kategori akunnya. Jangan commit `.env`, dan jangan pakai password demo di produksi.

## Aturan bisnis (wajib dipertahankan)
1. Stok = jumlah semua `moves.qty` untuk item tersebut; stok tidak boleh minus.
2. Mutasi banyak item bersifat atomik: semua baris berhasil atau semua dibatalkan (`db.batch` D1).
3. Kiriman ulang dengan key yang sama tidak boleh tercatat dua kali (idempotensi lewat `batches.key` + pencocokan user/payload).
4. Role: `SuperAdmin`, `Manager`, `Leader`, `Staff`. Staff hanya boleh mengakses 1 atau 2 kategori dari `FG`, `HW`, `RM`, `SP` dan tidak boleh melakukan `opname`. Leader dapat dibatasi ke kategori pada kolom `categories` (kosong = semua kategori); dashboard, stok, mutasi, dan laporan wajib memakai `allowed()` di server agar batas kategori berlaku di semua role.
5. Semua hak akses/aturan di atas dicek di server, bukan hanya disembunyikan di UI.
6. Semua jumlah stok wajib bilangan bulat (integer >= 0): qty mutasi masuk/keluar minimal 1, opname minimal 0, stok minimum >= 0. Desimal ditolak di server, UI, dan import CSV; internal tetap memakai milliunit (`qty * 1000`) untuk keamanan floating point.

## Catatan implementasi
- Stok di query baca (`getItems`, `getDashboard`) dan perhitungan saldo `submitMove` diambil dari `moves.balance` mutasi terakhir (`ORDER BY id DESC LIMIT 1`), bukan `SUM`/join seluruh riwayat. Jangan kembalikan ke `SUM`; lihat `itemsWithStock` dan `stockMilli` di `src/api.server.ts`. Konsistensi `balance` vs `SUM(qty)` harus dicek di D1 produksi sebelum/setelah deploy.
- `getDashboard({ days? })` (7/30/90, default 30) mengembalikan KPI stok, tren masuk/keluar, kesehatan stok, `attentionItems` (habis/rendah/kritis coverage ≤7 hari), slow moving, top masuk/keluar, ringkasan opname, dan `todayMoveCount` untuk hari kerja pabrik berjalan; semua terfilter kategori di server. `getDashboard` tidak memindai riwayat penuh untuk stok (tetap `itemsWithStock`/`moves.balance`); query periode/tren hanya memakai `batches_created` + `moves_batch`. `getReport` (riwayat mutasi) dan `getStockRecap` (rekap per item: Stock Awal, Masuk, Keluar, Opname, Stock Akhir) dibatasi maksimal 92 hari (dicek di server dan UI).
- Cut-off hari kerja pabrik adalah **07.30 WIB setiap hari**: tanggal D mencakup `[D 07.30 WIB, D+1 07.30 WIB)`; jangan kembali ke cut-off 00.00. Konversi UTC: D 00:30:00 UTC s.d. (D+1) 00:30:00 UTC (`SHIFT_CUTOFF_WIB_MS`, `shiftDayStartUtc`, `parseReportRange`).
- Setelah `submitMove` sukses, UI hanya memuat ulang item dan mutasi terbaru; dashboard dimuat ulang saat halamannya dibuka (`refreshPageData`).
- `db.batch` D1 atomik, tetapi hanya menerima query builder Drizzle (`db.insert`/`db.update`/`db.delete`). `db.run(sql\`...\`)` mengembalikan `SQLiteRaw` tanpa `.stmt` dan gagal jika dimasukkan ke `db.batch`; untuk ekspresi SQL di batch, pakai `db.insert(tabel).values({ kolom: sql\`...\` })`.
- Fungsi autentikasi di `src/api.server.ts` membaca `sid` (token di-hash) dan memeriksa sesi aktif/kedaluwarsa. Query D1 pada framework handlers memakai primary terlebih dahulu secara default, sesuai integrasi Void, agar sesi yang dicabut langsung ditolak.
- Setiap server function yang membaca/mengubah data wajib mengautentikasi pengguna dan memeriksa role/kategori di server; UI tidak menjadi batas keamanan.
- Import mutasi di UI (`parseCsvRows`/`parseMoveImport`) hanya mengisi baris form dari CSV klien (maks. 50 baris, 256 KB); validasi stok, role opname, duplikat item, dan atomisitas tetap ditegakkan server saat `submitMove`.
- Management item (tambah item, daftar master, import) ada di menu **Master Item** (`#master`; tab `Daftar Item` dan halaman `#import`), khusus SuperAdmin/Manager; halaman Stok tidak lagi punya tombol Tambah item. CSV import diparse di klien (`parseItemImport`, maks. 300 baris/256 KB), lalu server `importItems` memvalidasi ulang via `itemSchema`, menolak part no ganda/duplikat, dan insert atomik `db.batch` per 8 baris.
- Jangan hapus `skipLibCheck` dari `tsconfig.json` (tipe Drizzle/Void gagal typecheck tanpa itu); `types.d.ts` harus ikut di `include`.
- Setelah mengubah `db/schema.ts`: `npm run db:generate`, tinjau SQL migrasi, lalu `npm run db:migrate`. `items` punya field `supplier` (migrasi `20261231023021_condemned_franklin_richards.sql`); daftar Stok menampilkan kolom Supplier dan punya column toggle (kecuali Part No) yang disimpan di `localStorage["sims-stock-columns"]`.

<!--injected-by-void-v1.22.0-->
## Void

- This project uses [Void](https://void.cloud), a full-stack Vite framework for Cloudflare Workers with file-based API routing, server-rendered pages, and typed backend services.
- Use Void's CLI and typed APIs. Before working with Void, read the relevant Markdown docs in `node_modules/void/docs/`; start with `guide/quickstart.md` for setup and `reference/cli.md` for commands.

<!--/injected-by-void-->
