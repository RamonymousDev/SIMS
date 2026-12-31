import { For, Show } from 'solid-js';
import type { Setter } from 'solid-js';
import { Select } from '../components/ui/Select';
import { USER_ROLE_OPTIONS } from '../lib/constants';
import { CATEGORIES, type Account, type DraftUser, type Role } from '../types/domain';

export type UsersPageProps = {
  hidden: boolean;
  accounts: Account[];
  draft: DraftUser;
  setDraft: Setter<DraftUser>;
  error: string;
  errorOk: boolean;
  saving: boolean;
  onSelectAccount: (account: Account) => void;
  onResetDraft: () => void;
  onSubmit: (event: SubmitEvent) => void;
};

export function UsersPage(props: UsersPageProps) {
  return (
              <section class="page" aria-label="Pengguna" hidden={props.hidden}>
                <div class="page-heading"><p class="text-ui-callout text-ink-2">Kelola akun, role, status, dan kategori akses pengguna.</p></div>
                <div class="users-grid">
                  <section class="lg-ui-card users-list-card" aria-labelledby="usersListTitle"><div class="card-head"><div><h3 class="text-ui-title-3" id="usersListTitle">Daftar akun</h3><p class="text-ui-caption text-ink-2">Pilih akun untuk mengubah aksesnya.</p></div></div>
                    <ul class="user-list"><Show when={props.accounts.length} fallback={<li class="user-row"><span class="text-ui-callout text-ink-2">Belum ada akun.</span></li>}><For each={props.accounts}>{(account) => <li><button type="button" class="user-row" onClick={() => props.onSelectAccount(account)}><span class="avatar avatar-sm" aria-hidden="true">{account.username.slice(0, 1).toUpperCase()}</span><span class="user-info"><span class="text-ui-body truncate">{account.username}</span><span class="text-ui-caption text-ink-2 truncate">{account.role}{account.categories ? ` · ${account.categories.replace(/,/g, ', ')}` : ''}</span></span><span class="lg-badge" data-tone={account.active ? 'success' : ''}>{account.active ? 'Aktif' : 'Nonaktif'}</span></button></li>}</For></Show></ul>
                  </section>
                  <section class="lg-ui-card users-form-card" aria-labelledby="userFormTitle"><div class="card-head"><div><h3 class="text-ui-title-3" id="userFormTitle">{props.draft.username ? 'Perbarui akun' : 'Tambah akun'}</h3><p class="text-ui-caption text-ink-2">Username yang sudah ada akan diperbarui.</p></div></div>
                    <form class="users-form" onSubmit={props.onSubmit}>
                      <div class="form-grid">
                        <div class="field"><label class="field-label" for="userUsername">Username</label><div class="lg-ui-input"><input id="userUsername" maxlength="64" autocomplete="off" placeholder="Nama pengguna" required value={props.draft.username} onInput={(event) => props.setDraft((draft) => ({ ...draft, username: event.currentTarget.value }))} /></div></div>
                        <div class="field"><label class="field-label" for="userPassword">Password baru</label><div class="lg-ui-input"><input id="userPassword" type="password" minlength="8" maxlength="200" autocomplete="new-password" placeholder="Kosongkan jika tetap" value={props.draft.password} onInput={(event) => props.setDraft((draft) => ({ ...draft, password: event.currentTarget.value }))} /></div></div>
                      </div>
                      <div class="form-grid">
                        <div class="field"><label class="field-label" for="userRole">Role</label><Select id="userRole" value={props.draft.role} onChange={(value) => props.setDraft((draft) => ({ ...draft, role: value as Role }))} options={USER_ROLE_OPTIONS.map((role) => ({ value: role, label: role }))} /></div>
                        <div class="field"><span class="field-label">Status akun</span><label class="check-row active-row"><input type="checkbox" checked={props.draft.active} onChange={(event) => props.setDraft((draft) => ({ ...draft, active: event.currentTarget.checked }))} /> <span>Aktif</span></label></div>
                      </div>
                      <Show when={props.draft.role === 'Staff' || props.draft.role === 'Leader'}><fieldset class="field"><legend class="field-label">{props.draft.role === 'Staff' ? 'Kategori Staff (pilih 1 atau 2)' : 'Kategori Leader (opsional; kosong = semua kategori)'}</legend><div class="check-group"><For each={CATEGORIES}>{(category) => <label class="check-row"><input type="checkbox" value={category} checked={props.draft.categories.includes(category)} onChange={(event) => props.setDraft((draft) => ({ ...draft, categories: event.currentTarget.checked ? [...draft.categories, category] : draft.categories.filter((entry) => entry !== category) }))} /> <span>{category}</span></label>}</For></div></fieldset></Show>
                      <p class="error" data-ok={props.errorOk ? 'true' : 'false'} role="alert">{props.error}</p>
                      <div class="users-form-actions"><button type="button" class="btn btn-secondary" onClick={props.onResetDraft}>Bersihkan</button><button class="btn btn-accent" type="submit" disabled={props.saving}>{props.saving ? 'Menyimpan…' : 'Simpan akun'}</button></div>
                    </form>
                  </section>
                </div>
              </section>
  );
}
