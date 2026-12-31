import '@fontsource-variable/inter';
import { Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import { callServer } from './api/client';
import { AppSidebar } from './components/layout/AppSidebar';
import { AppTabbar } from './components/layout/AppTabbar';
import { AppToolbar } from './components/layout/AppToolbar';
import { ItemDetailSheet } from './components/layout/ItemDetailSheet';
import { ItemFormDialog } from './components/layout/ItemFormDialog';
import { Toast } from './components/layout/Toast';
import { useAccounts } from './hooks/useAccounts';
import { AUDIT_PAGE_SIZE, useAuditLogs } from './hooks/useAuditLogs';
import { useItemDetail } from './hooks/useItemDetail';
import { useItemManagement } from './hooks/useItemManagement';
import { useMoveForm } from './hooks/useMoveForm';
import { useReports } from './hooks/useReports';
import { useStockColumns } from './hooks/useStockColumns';
import { useTheme } from './hooks/useTheme';
import { useToast } from './hooks/useToast';
import { PAGES, canManageItems, emptyFilters, isLow } from './lib/constants';
import { downloadCsv } from './lib/csv';
import { todayStr } from './lib/format';
import { ModuleHost } from './modules/ModuleHost';
import { MODULES, getModuleBySlug } from './modules/registry';
import { AuditPage } from './pages/AuditPage';
import { DashboardPage } from './pages/DashboardPage';
import { ImportItemPage } from './pages/ImportItemPage';
import { LoginPage } from './pages/LoginPage';
import { MasterItemPage } from './pages/MasterItemPage';
import { MovesPage } from './pages/MovesPage';
import { ReportsPage } from './pages/ReportsPage';
import { StockPage } from './pages/StockPage';
import { UsersPage } from './pages/UsersPage';
import { getAccounts } from './server/accounts.server';
import { getCurrentUser, login as loginUser, logout as logoutUser } from './server/auth.server';
import { getDashboard } from './server/dashboard.server';
import { getItems } from './server/items.server';
import { getRecentMoves } from './server/moves.server';
import './styles/app.css';
import {
  CATEGORIES,
  type Account,
  type Category,
  type Dashboard,
  type DashboardPeriod,
  type Filters,
  type Item,
  type Move,
  type PageId,
  type User,
} from './types/domain';

export default function App() {
  const [sessionLoading, setSessionLoading] = createSignal(true);
  const [me, setMe] = createSignal<User | null>(null);
  const [page, setPage] = createSignal<PageId>('dashboard');
  const [activeModuleSlug, setActiveModuleSlug] = createSignal<string | null>(null);
  const [items, setItems] = createSignal<Item[]>([]);
  const [dashboard, setDashboard] = createSignal<Dashboard | null>(null);
  const [dashboardDays, setDashboardDays] = createSignal<DashboardPeriod>(30);
  const [dashboardLoading, setDashboardLoading] = createSignal(false);
  const [recentMoves, setRecentMoves] = createSignal<Move[]>([]);
  const [accounts, setAccounts] = createSignal<Account[]>([]);
  const [filters, setFilters] = createSignal<Filters>(emptyFilters());
  const [loginError, setLoginError] = createSignal('');
  const [collapsed, setCollapsed] = createSignal(false);
  const [navOpen, setNavOpen] = createSignal(false);
  const [compactNav, setCompactNav] = createSignal(false);
  let sidebarRef: HTMLElement | undefined;
  let navToggle: HTMLButtonElement | undefined;
  let dashboardRequest = 0;

  async function loadItems() {
    const result = await callServer(getItems());
    setItems(result);
    return result;
  }

  async function loadDashboard(days: DashboardPeriod = dashboardDays()) {
    const request = ++dashboardRequest;
    setDashboardLoading(true);
    try {
      const result = await callServer(getDashboard({ days }));
      if (request === dashboardRequest) setDashboard(result);
    } finally {
      if (request === dashboardRequest) setDashboardLoading(false);
    }
  }

  function changeDashboardDays(days: DashboardPeriod) {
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

  const activeItems = createMemo(() => items().filter((item) => item.active === 1));

  const { toast, notify, dismissToast } = useToast();
  const { theme, toggleTheme } = useTheme(notify);
  const stockColumns = useStockColumns();
  const itemDetail = useItemDetail(notify);
  const reports = useReports(notify);
  const itemManagement = useItemManagement({
    notify,
    reload: async () => {
      await Promise.all([loadItems(), loadDashboard()]);
    },
  });
  const moveForm = useMoveForm({
    items: activeItems,
    notify,
    reload: async () => {
      await Promise.all([loadItems(), loadRecentMoves()]);
    },
  });
  const accountEditor = useAccounts({ notify, reload: loadAccounts });
  const auditLogs = useAuditLogs();

  const sidebarInert = () => itemDetail.sheetOpen() || (compactNav() && !navOpen());
  const contentInert = () => itemDetail.sheetOpen() || (compactNav() && navOpen());

  const visiblePages = createMemo(() => PAGES.filter((entry) =>
    !entry.hiddenNav &&
    (!entry.admin || me()?.role === 'SuperAdmin') &&
    (!entry.manager || canManageItems(me()?.role))));
  const visibleModules = createMemo(() => MODULES.filter((module) => module.enabled));
  const activeModule = createMemo(() => page() === 'module' ? getModuleBySlug(activeModuleSlug() ?? '') : null);
  const pageTitle = createMemo(() => page() === 'module'
    ? activeModule()?.label ?? 'Modul'
    : PAGES.find((entry) => entry.id === page())?.title ?? '');

  const masterItems = createMemo(() => {
    const query = itemManagement.masterSearch().trim().toLowerCase();
    if (!query) return items();
    return items().filter((item) =>
      [item.partNo, item.name, item.category, item.supplier, item.customer, item.model, item.location]
        .some((value) => value.toLowerCase().includes(query)));
  });

  const allowedCategories = createMemo<Category[]>(() => {
    const user = me();
    if (!user) return [...CATEGORIES];
    const scoped = user.categories.split(',').filter(Boolean);
    if (user.role === 'Staff') return CATEGORIES.filter((category) => scoped.includes(category));
    if (user.role === 'Leader' && scoped.length) return CATEGORIES.filter((category) => scoped.includes(category));
    return [...CATEGORIES];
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
      if (f.status === 'low' && (item.active !== 1 || !isLow(item))) return false;
      if (f.status === 'safe' && (item.active !== 1 || isLow(item))) return false;
      if (f.status === 'inactive' && item.active === 1) return false;
      return true;
    });
  });

  function canOpenPage(entry: (typeof PAGES)[number] | undefined, user: User | null = me()) {
    if (!entry) return false;
    if (entry.admin && user?.role !== 'SuperAdmin') return false;
    if (entry.manager && !canManageItems(user?.role)) return false;
    return true;
  }

  function go(next: PageId) {
    if (next === 'module' || !canOpenPage(PAGES.find((entry) => entry.id === next))) next = 'dashboard';
    setNavOpen(false);
    setActiveModuleSlug(null);
    setPage(next);
    if (window.location.hash !== `#${next}`) window.location.hash = next;
  }

  function goModule(slug: string) {
    const module = getModuleBySlug(slug);
    if (!module) return;
    setNavOpen(false);
    setPage('module');
    setActiveModuleSlug(module.slug);
    if (window.location.hash !== `#module/${module.slug}`) window.location.hash = `module/${module.slug}`;
  }

  function routeFromHash(user: User | null = me()): PageId {
    const hash = window.location.hash.slice(1);
    if (hash.startsWith('module/')) {
      const slug = hash.slice('module/'.length).split('/')[0] ?? '';
      const module = getModuleBySlug(slug);
      if (module && user) {
        setPage('module');
        setActiveModuleSlug(module.slug);
        return 'module';
      }
      setPage('dashboard');
      setActiveModuleSlug(null);
      window.history.replaceState(null, '', '#dashboard');
      return 'dashboard';
    }
    const candidate = hash as PageId;
    const next = canOpenPage(PAGES.find((entry) => entry.id === candidate), user) ? candidate : 'dashboard';
    setPage(next);
    setActiveModuleSlug(null);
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
    if (next === 'module') return;
    if (next === 'dashboard') {
      await loadDashboard();
    } else if (next === 'items' || next === 'master') {
      await loadItems();
    } else if (next === 'moves') {
      await Promise.all([loadItems(), loadRecentMoves()]);
      moveForm.ensureDefaultLine();
    } else if (next === 'reports') {
      if (!reports.reportStart()) reports.setReportStart(todayStr());
      if (reports.reportMode() === 'recap') await reports.runStockRecap();
      else await reports.runReport();
    } else if (next === 'users' && me()?.role === 'SuperAdmin') {
      await loadAccounts();
    } else if (next === 'audit' && me()?.role === 'SuperAdmin') {
      await auditLogs.load(0);
    }
  }

  function updateFilter(key: keyof Filters, value: string) {
    setFilters((current) => ({ ...current, [key]: value }));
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

  function exportToolbarCsv() {
    if (page() === 'reports') reports.exportActiveReportCsv();
    else exportItemsCsv();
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
      const next = routeFromHash(current);
      await Promise.all([loadItems(), loadDashboard()]);
      if (next === 'users' && current.role === 'SuperAdmin') await loadAccounts();
      if (next === 'audit' && current.role === 'SuperAdmin') await auditLogs.load(0);
      if (next === 'moves') {
        await loadRecentMoves();
        moveForm.ensureDefaultLine();
      }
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
      setActiveModuleSlug(null);
      setNavOpen(false);
      itemDetail.closeItem();
      window.history.replaceState(null, '', window.location.pathname);
    }
  }

  onSettled(() => {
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
        const next = routeFromHash(current);
        await Promise.all([loadItems(), loadDashboard()]);
        if (next === 'users' && current.role === 'SuperAdmin') await loadAccounts();
        if (next === 'audit' && current.role === 'SuperAdmin') await auditLogs.load(0);
        if (next === 'moves') {
          await loadRecentMoves();
          moveForm.ensureDefaultLine();
        }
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
    () => itemDetail.sheetOpen(),
    (open) => {
      if (!open) return;
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          itemDetail.closeItem();
          return;
        }
        const sheet = itemDetail.sheetElement();
        if (event.key !== 'Tab' || !sheet) return;
        const focusable = [...sheet.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
          .filter((element) => !element.hasAttribute('disabled') && !element.hidden);
        if (!focusable.length) {
          event.preventDefault();
          sheet.focus();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement;
        if (event.shiftKey) {
          if (active === first || active === sheet || !sheet.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (active === last || active === sheet || !sheet.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      };
      document.addEventListener('keydown', onKeyDown);
      return () => document.removeEventListener('keydown', onKeyDown);
    },
  );

  return (
    <Show when={!sessionLoading()} fallback={<main class="login-view"><p class="text-ui-callout text-ink-2">Memuat SIMS…</p></main>}>
      <Show
        when={me()}
        fallback={<LoginPage error={loginError()} onSubmit={submitLogin} />}
      >
        <div
          class="lg-root lg-app"
          data-density="product"
          data-sidebar={collapsed() ? 'collapsed' : 'expanded'}
          data-sidebar-open={navOpen() ? '' : undefined}
        >
          <AppSidebar
            me={me()}
            page={page()}
            pages={visiblePages()}
            modules={visibleModules()}
            activeModuleSlug={page() === 'module' ? activeModuleSlug() : null}
            itemCount={items().length}
            inert={sidebarInert()}
            sidebarRef={(element) => { sidebarRef = element; }}
            onNavigate={go}
            onNavigateModule={goModule}
            onCloseNav={closeNav}
            onLogout={logout}
          />
          <div class="lg-app__scrim" hidden={!navOpen()} onClick={() => closeNav(true)} />

          <div class="lg-app__main" inert={contentInert()}>
            <AppToolbar
              page={page()}
              title={pageTitle()}
              navOpen={navOpen()}
              collapsed={collapsed()}
              theme={theme()}
              reportMode={reports.reportMode()}
              navToggleRef={(element) => { navToggle = element; }}
              onOpenNav={() => setNavOpen(true)}
              onToggleCollapsed={() => setCollapsed((value) => !value)}
              onToggleTheme={toggleTheme}
              onExportCsv={exportToolbarCsv}
              onRecordMove={() => go('moves')}
            />

            <main class="app-content">
              <DashboardPage
                hidden={page() !== 'dashboard'}
                days={dashboardDays()}
                loading={dashboardLoading()}
                dashboard={dashboard()}
                onDaysChange={changeDashboardDays}
                onOpenItem={itemDetail.openItem}
                onGo={go}
                onShowLowStock={() => { setFilters((f) => ({ ...f, status: 'low' })); go('items'); }}
              />
              <MasterItemPage
                hidden={page() !== 'master' || !canManageItems(me()?.role)}
                items={items()}
                masterItems={masterItems()}
                search={itemManagement.masterSearch()}
                togglingItemId={itemManagement.togglingItemId()}
                onSearchChange={itemManagement.setMasterSearch}
                onOpenItemForm={itemManagement.openItemForm}
                onEditItem={itemManagement.openEditItemForm}
                onToggleActive={(item) => { void itemManagement.toggleActiveItem(item); }}
                onGo={go}
              />
              <StockPage
                hidden={page() !== 'items'}
                role={me()?.role}
                items={items()}
                visibleItems={visibleItems()}
                allowedCategories={allowedCategories()}
                filters={filters()}
                onFilterChange={updateFilter}
                onResetFilters={() => setFilters(emptyFilters())}
                columnPanelOpen={stockColumns.columnPanelOpen()}
                onToggleColumnPanel={stockColumns.toggleColumnPanel}
                isColumnVisible={stockColumns.isColumnVisible}
                hiddenColumns={stockColumns.hiddenColumns()}
                onToggleColumn={stockColumns.toggleColumn}
                onShowAllColumns={stockColumns.showAllColumns}
                visibleColumnCount={stockColumns.visibleColumnCount()}
                visibleTableMinWidth={stockColumns.visibleTableMinWidth()}
                onOpenItem={itemDetail.openItem}
              />
              <MovesPage
                hidden={page() !== 'moves'}
                role={me()?.role}
                items={activeItems()}
                recentMoves={recentMoves()}
                moveType={moveForm.moveType()}
                moveNote={moveForm.moveNote()}
                lines={moveForm.lines()}
                moveError={moveForm.moveError()}
                savingMove={moveForm.savingMove()}
                onMoveTypeChange={moveForm.updateMoveType}
                onMoveNoteChange={moveForm.updateMoveNote}
                onLineChange={moveForm.updateLine}
                onRemoveLine={moveForm.removeLine}
                onAddLine={moveForm.addMoveLine}
                onResetMove={moveForm.resetMoveForm}
                onSubmitMove={moveForm.submitMove}
                onImportFile={(file) => { void moveForm.importMoveFile(file); }}
                onDownloadTemplate={moveForm.downloadMoveTemplate}
              />
              <ReportsPage
                hidden={page() !== 'reports'}
                mode={reports.reportMode()}
                start={reports.reportStart()}
                end={reports.reportEnd()}
                report={reports.report()}
                reportError={reports.reportError()}
                reportLoading={reports.reportLoading()}
                recap={reports.recap()}
                recapError={reports.recapError()}
                recapLoading={reports.recapLoading()}
                onSwitchMode={reports.switchReportMode}
                onStartChange={reports.setReportStart}
                onEndChange={reports.setReportEnd}
                onRunRecap={() => { void reports.runStockRecap(); }}
                onRunReport={() => { void reports.runReport(); }}
                onExportCsv={reports.exportActiveReportCsv}
              />
              <ImportItemPage
                hidden={page() !== 'import' || !canManageItems(me()?.role)}
                rows={itemManagement.itemImportRows()}
                fileName={itemManagement.itemImportFileName()}
                error={itemManagement.itemImportError()}
                importing={itemManagement.itemImporting()}
                onImportFile={(file) => { void itemManagement.importItemFile(file); }}
                onClear={itemManagement.clearItemImport}
                onConfirmImport={() => { void itemManagement.submitItemImport(); }}
                onDownloadTemplate={itemManagement.downloadItemTemplate}
                onGo={go}
              />
              <UsersPage
                hidden={page() !== 'users' || me()?.role !== 'SuperAdmin'}
                accounts={accounts()}
                draft={accountEditor.userDraft()}
                setDraft={accountEditor.setUserDraft}
                error={accountEditor.userError()}
                errorOk={accountEditor.userErrorOk()}
                saving={accountEditor.savingUser()}
                onSelectAccount={accountEditor.selectAccount}
                onResetDraft={accountEditor.resetUserDraft}
                onSubmit={accountEditor.submitUser}
              />
              <AuditPage
                hidden={page() !== 'audit' || me()?.role !== 'SuperAdmin'}
                rows={auditLogs.rows()}
                total={auditLogs.total()}
                actions={auditLogs.actions()}
                loading={auditLogs.loading()}
                error={auditLogs.error()}
                query={auditLogs.query()}
                action={auditLogs.action()}
                offset={auditLogs.offset()}
                limit={AUDIT_PAGE_SIZE}
                onSearchInput={auditLogs.onSearchInput}
                onActionChange={auditLogs.onActionChange}
                onRefresh={auditLogs.refresh}
                onNext={auditLogs.nextPage}
                onPrev={auditLogs.prevPage}
              />
              <ModuleHost activeSlug={page() === 'module' ? activeModuleSlug() : null} me={me()} />
            </main>
          </div>

          <AppTabbar pages={visiblePages()} page={page()} inert={contentInert()} onNavigate={go} />

          <ItemDetailSheet
            item={itemDetail.selectedItem()}
            history={itemDetail.history()}
            historyLoading={itemDetail.historyLoading()}
            sheetRef={itemDetail.setSheetRef}
            onClose={itemDetail.closeItem}
          />

          <ItemFormDialog
            dialogRef={itemManagement.dialogRef}
            error={itemManagement.itemError()}
            saving={itemManagement.savingItem()}
            revision={itemManagement.itemFormRevision()}
            editingItem={itemManagement.editingItem()}
            onClose={itemManagement.closeItemForm}
            onDialogClose={itemManagement.handleItemDialogClose}
            onSubmit={itemManagement.submitItem}
          />

          <Toast toast={toast()} onDismiss={dismissToast} />
        </div>
      </Show>
    </Show>
  );
}
