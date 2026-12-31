# Copilot instructions for Kartu Stok

## Project summary

- Kartu Stok is a single-page inventory application for categories `FG`, `HW`, `RM`, and `SP`.
- It runs on Void 1.22/Vite and deploys to Cloudflare Workers with D1/SQLite.
- The browser application uses Solid 2 SSR start mode and Void-backed Solid server functions.
- The repository's primary implementation notes are in `AGENTS.md`. The UI token/design contract is in `docs/DESIGN.md`.

## Setup and commands

Use the scripts in `package.json` rather than inventing equivalent commands:

```sh
npm install
npm run db:migrate
npm run typecheck
npm run dev
```

- Development URL: `http://localhost:5173`
- `npm run dev` is Vite/Void development mode.
- `npm run build` creates the production bundle.
- `npm run typecheck` runs `void prepare && tsc --noEmit`; run it after route, schema, middleware, or type changes.
- `npm run audit` runs `scripts/lg-audit.mjs` for repository UI design-system rules. It is not a general JavaScript linter.
- `npm run audit -- src --legacy` also lists files outside the audited UI design scope.
- `npm run db:generate` is only for changes to `db/schema.ts`.
- After schema generation, review the new SQL under `db/migrations/`, then run `npm run db:migrate`.
- `npm run db:seed` resets and seeds 20 local sample items.
- `npx void db reset --yes` resets the local D1 database and reapplies migrations.
- `npm run deploy` deploys through `void deploy --platform cloudflare`.

This repository currently has no unit, integration, or end-to-end test script and no test files in the application source. Do not report or use `npm test` or a single-test command unless a test runner is added. Validation is currently `npm run typecheck`, `npm run build`, `npm run audit`, and focused manual/API checks against the local D1 app.

## Architecture

- `src/App.tsx` is the root UI component: it orchestrates state, hash routing, data loaders, and composes the shell with pages/overlays.
- `src/pages/*` contains one component per page (`DashboardPage`, `StockPage`, `MovesPage`, `MasterItemPage`, `ImportItemPage`, `ReportsPage`, `UsersPage`, `LoginPage`).
- `src/components/layout/*` holds the app shell and overlays; `src/components/ui/*` and `src/components/charts/*` hold shared presentational pieces.
- `src/hooks/*` owns feature state and actions (`useToast`, `useTheme`, `useStockColumns`, `useItemDetail`, `useItemManagement`, `useMoveForm`, `useReports`, `useAccounts`).
- `src/lib/*` contains client/shared utilities: `constants.ts` (`PAGES`, `ITEM_COLUMNS`, limits), `format.ts`, `csv.ts` (parsers + download), `ids.ts`.
- `src/types/domain.ts` contains shared domain types and `CATEGORIES`/`ROLES`; `src/types/api.ts` contains `ServerResult<T>`.
- `src/api/client.ts` contains `callServer`; `src/server/*.server.ts` contains the `'use server'` modules (`auth`, `items`, `dashboard`, `moves`, `reports`, `accounts`).
- `src/server/auth.ts`, `validation.ts`, `http.ts`, `time.ts`, `queries.ts`, `schemas.ts` are server-only helpers (role/category authorization, password/session hashing, cookies, authenticated user, cut-off 07.30 WIB, `itemsWithStock`, Zod schemas).
- `src/Document.tsx` defines the SSR document shell; `src/start-middleware.ts` marks server-function responses private/non-cacheable and sets security headers/CSP.
- `src/styles/app.css` is the CSS entry importing `lg-tokens.css`, `lg-product.css`, and section files in `src/styles/app/`.
- `db/schema.ts` is the Drizzle/D1 schema source; `db/migrations/` contains generated migrations (commit migrations and `void.lock.json`); `db/seed.ts` seeds local demo data.
- `void.config.ts` defines inference, Worker name, and login rate limiters. `env.ts` declares required environment variables (`APP_USER`, `APP_PASSWORD`).

## Authentication and authorization

- Session cookies contain a random token; D1 stores only `SHA-256(token)`.
- Server functions check the hashed session token and active, unexpired user. In Void framework handlers, the default D1 client starts on the primary; preserve that behavior for immediate session revocation.
- Roles are `SuperAdmin`, `Manager`, `Leader`, and `Staff`.
- Staff users have exactly 1 or 2 categories (`FG`, `HW`, `RM`, `SP`) and cannot perform `opname`.
- `allowed(user, category)` in `src/server/auth.ts` is the shared category authorization helper.
- Authorization is mandatory in every server function. Filtering or hiding controls in `src/pages/*`/`src/App.tsx` is not sufficient.
- The first login from valid `APP_USER`/`APP_PASSWORD` bootstraps a SuperAdmin only while the `users` table is empty.
- Password changes and account deactivation revoke that account's sessions.

## Inventory and database invariants

Preserve these server-side rules:

1. Stock is not stored on `items`. Stock is the sum of `moves.qty` for the item.
2. Stock must never become negative.
3. Batch mutations are atomic. Use `db.batch(...)` for all rows of a submission.
4. `batches.key` is the idempotency key. Replays must match both user and canonical payload.
5. Quantities are normalized to milliunits before persistence to avoid floating-point drift. The schema stores up to three decimal places.
6. `batches` and `moves` must use the same submission key.
7. Staff category access must be checked for every item in a mutation.

When a batch must compute SQL expressions, use Drizzle query builders inside `db.batch`. `db.run(sql`...`)` returns a raw SQLite result without `.stmt` and is not a valid batch entry. Use `db.insert(table).values({ column: sql`...` })` or another query builder instead.

## API and validation conventions

- Server functions validate untrusted input with Zod and return `ServerResult<T>`; validation messages are Indonesian.
- Preserve explicit error status values for forbidden (403), invalid input (400), conflicts (409), and authentication failures (401).
- Keep raw SQL in tagged `sql` templates and read aliased snake_case columns into camelCase TypeScript fields.
- Authenticate every protected server function by checking the hashed session token and active, unexpired user record.
- Server-function responses are private and non-cacheable through `src/start-middleware.ts` (headers/CSP/Cache-Control all live there; do not add Void `routing.headers` in `void.config.ts` for native Cloudflare solid-start).

## Frontend conventions

- Keep page rendering in `src/pages/*`, feature state/actions in `src/hooks/*`, shared UI in `src/components/*`, and cross-page orchestration in `src/App.tsx`. Pass reactive values through props (access `props.x` inside components; do not destructure props).
- Call typed server functions from `src/server/*.server.ts` through `callServer` in `src/api/client.ts`; it converts `ServerResult<T>` errors into user-facing exceptions.
- Use category helpers and `me.role`/`me.categories` for UI visibility, while continuing to enforce the same rules in `src/server/*.server.ts`.
- Preserve locale formatting using `fmt(...)` / date helpers from `src/lib/format.ts`. Avoid raw hex/palette colors in UI code.
- Navigation is hash-based (`#dashboard`, `#items`, `#moves`, `#reports`, `#users`, `#master`, `#import`) and reconciled through `PAGES`, `routeFromHash()`, `go(...)`, and `isPageActive`.
- Theme state uses `lg-theme` in `localStorage` via `useTheme`; stock column visibility uses `sims-stock-columns` via `useStockColumns`.
- Preserve responsive behavior, focus restoration, inert sidebar state, and existing sheet/dialog accessibility patterns.

## UI design conventions

- Read `docs/DESIGN.md` before UI/component work. Section CSS lives in `src/styles/app/*.css`; tokens in `src/styles/lg-tokens.css`; product classes in `src/styles/lg-product.css`.
- The app is product density: use `lg-ui-*` typography and product surfaces, radii, spacing, and app shell classes (`lg-app`, `lg-toolbar`, `lg-ui-card`, `lg-table`).
- Keep Liquid Glass for navigation, toolbars, tabs, menus, sheets, and other control layers. Content cards and tables remain solid.
- Use design-system tokens in `src/styles/lg-tokens.css`; do not introduce raw palette colors, arbitrary scales, or inline visual values in scoped UI code.
- Heroicons v2 outline paths are embedded in `src/components/ui/Icon.tsx`; do not introduce another icon library.
- UI labels and API error text are in Indonesian.

## TypeScript and Void gotchas

- `tsconfig.json` extends `.void/tsconfig.json`, extends D1/Void types, and includes `types.d.ts`. Keep `skipLibCheck` enabled.
- Do not remove `types.d.ts` from `tsconfig.json` include.
- Keep required secrets out of source control. `.env` is local-only; production secrets use `npx void secret put APP_USER` and `npx void secret put APP_PASSWORD`.
- Consult `node_modules/void/docs/` for installed Void APIs instead of guessing framework behavior.
- After schema changes, generate and inspect migrations before migrating. Commit migrations and `void.lock.json`.
