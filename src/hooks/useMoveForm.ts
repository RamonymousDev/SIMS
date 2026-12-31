import { createSignal } from 'solid-js';
import { callServer } from '../api/client';
import { downloadCsv, parseMoveImport } from '../lib/csv';
import { MAX_IMPORT_BYTES, MAX_MOVE_LINES } from '../lib/constants';
import { nextLineId } from '../lib/ids';
import { submitMove as submitMoveServer } from '../server/moves.server';
import type { Item, MoveLine, MoveType } from '../types/domain';
import type { Notify } from './useToast';

export function useMoveForm(options: { items: () => Item[]; notify: Notify; reload: () => Promise<unknown> }) {
  const [moveType, setMoveType] = createSignal<MoveType>('masuk');
  const [moveNote, setMoveNote] = createSignal('');
  const [lines, setLines] = createSignal<MoveLine[]>([]);
  const [batchKey, setBatchKey] = createSignal<string | null>(null);
  const [savingMove, setSavingMove] = createSignal(false);
  const [moveError, setMoveError] = createSignal('');

  function resetMoveForm() {
    setMoveType('masuk');
    setMoveNote('');
    setBatchKey(null);
    setMoveError('');
    setLines(options.items().length ? [{ id: nextLineId(), itemId: options.items()[0].id, qty: '' }] : []);
  }

  function ensureDefaultLine() {
    if (!lines().length && options.items().length) {
      setLines([{ id: nextLineId(), itemId: options.items()[0].id, qty: '' }]);
    }
  }

  function updateMoveType(type: MoveType) {
    setMoveType(type);
    setBatchKey(null);
  }

  function updateMoveNote(note: string) {
    setMoveNote(note);
    setBatchKey(null);
  }

  function updateLine(lineId: number, patch: Partial<MoveLine>) {
    setLines((current) => current.map((entry) => entry.id === lineId ? { ...entry, ...patch } : entry));
    setBatchKey(null);
  }

  function removeLine(lineId: number) {
    setLines((current) => current.length <= 1 ? current : current.filter((entry) => entry.id !== lineId));
    setBatchKey(null);
  }

  function addMoveLine() {
    if (!options.items().length) return options.notify('Tambahkan item terlebih dahulu.', 'danger');
    if (lines().length >= MAX_MOVE_LINES) return options.notify(`Maksimal ${MAX_MOVE_LINES} baris per mutasi.`, 'danger');
    setLines((current) => [...current, { id: nextLineId(), itemId: options.items()[0].id, qty: '' }]);
    setBatchKey(null);
  }

  async function importMoveFile(file: File) {
    if (file.size > MAX_IMPORT_BYTES) {
      const message = 'Ukuran file CSV maksimal 256 KB.';
      setMoveError(message);
      options.notify(message, 'danger');
      return;
    }
    try {
      const result = parseMoveImport(await file.text(), moveType(), options.items());
      if ('error' in result) {
        setMoveError(result.error);
        options.notify(result.error, 'danger');
        return;
      }
      setLines(result.lines);
      setBatchKey(null);
      setMoveError('');
      options.notify(`${result.lines.length} baris diimpor dari ${file.name}. Periksa lalu simpan.`, 'info');
    } catch {
      const message = 'File tidak dapat dibaca. Pastikan formatnya CSV.';
      setMoveError(message);
      options.notify(message, 'danger');
    }
  }

  function downloadMoveTemplate() {
    const header = moveType() === 'opname' ? ['Part no', 'Stok fisik'] : ['Part no', 'Qty'];
    downloadCsv(`template-mutasi-${moveType()}.csv`, [header]);
    options.notify('Template CSV diunduh.');
  }

  async function submitMove(event: SubmitEvent) {
    event.preventDefault();
    setMoveError('');
    const currentLines = lines();
    if (!currentLines.length || currentLines.some((line) => line.itemId === '' || line.qty === '')) {
      return setMoveError('Lengkapi minimal 1 baris item dan jumlahnya.');
    }
    const invalidQty = currentLines.some((line) => {
      const qty = Number(line.qty);
      return !Number.isInteger(qty) || qty < 0 || (moveType() !== 'opname' && qty <= 0);
    });
    if (invalidQty) {
      return setMoveError('Qty harus bilangan bulat (tanpa desimal). Masuk/keluar minimal 1, opname minimal 0.');
    }
    const key = batchKey() ?? crypto.randomUUID();
    setBatchKey(key);
    setSavingMove(true);
    try {
      await callServer(submitMoveServer({
        key,
        type: moveType(),
        note: moveNote(),
        lines: currentLines.map((line) => ({ itemId: Number(line.itemId), qty: Number(line.qty) })),
      }));
      resetMoveForm();
      await options.reload();
      options.notify(`${currentLines.length} baris tercatat.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Mutasi gagal disimpan.';
      setMoveError(message);
      options.notify(message, 'danger');
    } finally {
      setSavingMove(false);
    }
  }

  return {
    moveType,
    moveNote,
    lines,
    savingMove,
    moveError,
    resetMoveForm,
    ensureDefaultLine,
    updateMoveType,
    updateMoveNote,
    updateLine,
    removeLine,
    addMoveLine,
    importMoveFile,
    downloadMoveTemplate,
    submitMove,
  };
}
