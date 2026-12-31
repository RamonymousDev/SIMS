import { createSignal } from 'solid-js';
import { callServer } from '../api/client';
import { downloadCsv, parseItemImport } from '../lib/csv';
import { MAX_IMPORT_BYTES } from '../lib/constants';
import { createItem as createItemServer, importItems as importItemsServer } from '../server/items.server';
import type { ItemImportRow } from '../types/domain';
import type { Notify } from './useToast';

export function useItemManagement(options: { notify: Notify; reload: () => Promise<unknown> }) {
  const [itemError, setItemError] = createSignal('');
  const [savingItem, setSavingItem] = createSignal(false);
  const [itemDialogOpen, setItemDialogOpen] = createSignal(false);
  const [itemFormRevision, setItemFormRevision] = createSignal(0);
  const [masterSearch, setMasterSearch] = createSignal('');
  const [itemImportRows, setItemImportRows] = createSignal<ItemImportRow[]>([]);
  const [itemImportFileName, setItemImportFileName] = createSignal('');
  const [itemImportError, setItemImportError] = createSignal('');
  const [itemImporting, setItemImporting] = createSignal(false);
  let itemDialog: HTMLDialogElement | undefined;

  function openItemForm() {
    setItemError('');
    setItemDialogOpen(true);
    requestAnimationFrame(() => itemDialog?.showModal());
  }

  function closeItemForm() {
    setItemDialogOpen(false);
    if (itemDialog?.open) itemDialog.close();
  }

  function handleItemDialogClose() {
    setItemDialogOpen(false);
  }

  function dialogRef(element: HTMLDialogElement) {
    itemDialog = element;
  }

  async function submitItem(event: SubmitEvent) {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    const values = new FormData(form);
    setSavingItem(true);
    setItemError('');
    try {
      await callServer(createItemServer({
        partNo: values.get('partNo'),
        name: values.get('name'),
        category: values.get('category'),
        customer: values.get('customer'),
        supplier: values.get('supplier'),
        model: values.get('model'),
        unit: values.get('unit'),
        location: values.get('location'),
        minQty: Number(values.get('minQty') || 0),
      }));
      form.reset();
      setItemFormRevision((value) => value + 1);
      closeItemForm();
      await options.reload();
      options.notify('Item ditambahkan.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Item gagal disimpan.';
      setItemError(message);
      options.notify(message, 'danger');
    } finally {
      setSavingItem(false);
    }
  }

  function downloadItemTemplate() {
    downloadCsv('template-import-item.csv', [[
      'Part no', 'Nama', 'Kategori', 'Satuan', 'Customer', 'Supplier', 'Model', 'Lokasi', 'Stok minimum',
    ]]);
    options.notify('Template import item diunduh.');
  }

  function clearItemImport() {
    setItemImportRows([]);
    setItemImportFileName('');
    setItemImportError('');
  }

  async function importItemFile(file: File) {
    if (file.size > MAX_IMPORT_BYTES) {
      const message = 'Ukuran file CSV maksimal 256 KB.';
      clearItemImport();
      setItemImportError(message);
      options.notify(message, 'danger');
      return;
    }
    try {
      const result = parseItemImport(await file.text());
      if ('error' in result) {
        clearItemImport();
        setItemImportError(result.error);
        options.notify(result.error, 'danger');
        return;
      }
      setItemImportRows(result.rows);
      setItemImportFileName(file.name);
      setItemImportError('');
      options.notify(`${result.rows.length} item siap diimpor. Periksa pratinjau lalu klik Import.`, 'info');
    } catch {
      const message = 'File tidak dapat dibaca. Pastikan formatnya CSV.';
      clearItemImport();
      setItemImportError(message);
      options.notify(message, 'danger');
    }
  }

  async function submitItemImport() {
    const rows = itemImportRows();
    if (!rows.length) return options.notify('Pilih file CSV berisi daftar item terlebih dahulu.', 'danger');
    if (itemImporting()) return;
    setItemImporting(true);
    setItemImportError('');
    try {
      const result = await callServer(importItemsServer({ rows }));
      clearItemImport();
      await options.reload();
      options.notify(`${result.imported} item berhasil diimpor.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Item gagal diimpor.';
      setItemImportError(message);
      options.notify(message, 'danger');
    } finally {
      setItemImporting(false);
    }
  }

  return {
    itemError,
    savingItem,
    itemFormRevision,
    openItemForm,
    closeItemForm,
    handleItemDialogClose,
    dialogRef,
    submitItem,
    masterSearch,
    setMasterSearch,
    itemImportRows,
    itemImportFileName,
    itemImportError,
    itemImporting,
    importItemFile,
    clearItemImport,
    submitItemImport,
    downloadItemTemplate,
  };
}
