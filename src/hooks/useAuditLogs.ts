import { createSignal } from 'solid-js';
import { callServer } from '../api/client';
import { getAuditLogs } from '../server/audit.server';
import type { AuditLog } from '../types/domain';

export const AUDIT_PAGE_SIZE = 30;

export function useAuditLogs() {
  const [rows, setRows] = createSignal<AuditLog[]>([]);
  const [total, setTotal] = createSignal(0);
  const [actions, setActions] = createSignal<string[]>([]);
  const [loading, setLoading] = createSignal(false);
  const [error, setError] = createSignal('');
  const [query, setQuery] = createSignal('');
  const [action, setAction] = createSignal('');
  const [offset, setOffset] = createSignal(0);
  let requestId = 0;
  let searchTimer: ReturnType<typeof setTimeout> | undefined;

  async function load(nextOffset = offset(), filters?: { q?: string; action?: string }) {
    const currentRequest = ++requestId;
    setLoading(true);
    setError('');
    try {
      const result = await callServer(getAuditLogs({
        q: filters?.q ?? query(),
        action: filters?.action ?? action(),
        limit: AUDIT_PAGE_SIZE,
        offset: nextOffset,
      }));
      if (currentRequest !== requestId) return;
      setRows(result.rows);
      setTotal(result.total);
      setActions(result.actions);
      setOffset(result.offset);
    } catch (err) {
      if (currentRequest !== requestId) return;
      setError(err instanceof Error ? err.message : 'Audit log gagal dimuat.');
    } finally {
      if (currentRequest === requestId) setLoading(false);
    }
  }

  function onSearchInput(value: string) {
    setQuery(value);
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { void load(0); }, 300);
  }

  function onActionChange(value: string) {
    setAction(value);
    void load(0, { action: value });
  }

  function refresh() {
    if (searchTimer) clearTimeout(searchTimer);
    void load(offset());
  }

  function nextPage() {
    if (offset() + AUDIT_PAGE_SIZE < total()) void load(offset() + AUDIT_PAGE_SIZE);
  }

  function prevPage() {
    if (offset() > 0) void load(Math.max(0, offset() - AUDIT_PAGE_SIZE));
  }

  return {
    rows,
    total,
    actions,
    loading,
    error,
    query,
    action,
    offset,
    load,
    onSearchInput,
    onActionChange,
    refresh,
    nextPage,
    prevPage,
  };
}
