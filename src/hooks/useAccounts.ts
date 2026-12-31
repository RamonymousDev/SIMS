import { createSignal } from 'solid-js';
import { callServer } from '../api/client';
import { blankUser } from '../lib/constants';
import { saveAccount } from '../server/accounts.server';
import type { Account, Category, DraftUser } from '../types/domain';
import type { Notify } from './useToast';

export function useAccounts(options: { notify: Notify; reload: () => Promise<unknown> }) {
  const [userError, setUserError] = createSignal('');
  const [userErrorOk, setUserErrorOk] = createSignal(false);
  const [savingUser, setSavingUser] = createSignal(false);
  const [userDraft, setUserDraft] = createSignal<DraftUser>(blankUser());

  function selectAccount(account: Account) {
    setUserDraft({
      username: account.username,
      password: '',
      role: account.role,
      categories: account.categories ? account.categories.split(',') as Category[] : [],
      active: Boolean(account.active),
    });
    setUserError('');
  }

  function resetUserDraft() {
    setUserDraft(blankUser());
    setUserError('');
  }

  async function submitUser(event: SubmitEvent) {
    event.preventDefault();
    const draft = userDraft();
    setSavingUser(true);
    setUserError('');
    setUserErrorOk(false);
    try {
      await callServer(saveAccount({
        ...draft,
        categories: draft.role === 'Staff' || draft.role === 'Leader' ? draft.categories : [],
      }));
      resetUserDraft();
      setUserError('Akun tersimpan.');
      setUserErrorOk(true);
      options.notify('Akun tersimpan.');
      await options.reload();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Akun gagal disimpan.';
      setUserError(message);
      options.notify(message, 'danger');
    } finally {
      setSavingUser(false);
    }
  }

  return {
    userError,
    userErrorOk,
    savingUser,
    userDraft,
    setUserDraft,
    selectAccount,
    resetUserDraft,
    submitUser,
  };
}
