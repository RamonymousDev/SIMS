import { createEffect, createSignal } from 'solid-js';
import { CATEGORIES, type Item } from '../../types/domain';
import { Icon } from '../ui/Icon';
import { Select } from '../ui/Select';

const UNIT_OPTIONS = ['pcs', 'sheet', 'kg', 'coil'].map((unit) => ({ value: unit, label: unit }));

export function ItemFormDialog(props: {
  dialogRef: (element: HTMLDialogElement) => void;
  error: string;
  saving: boolean;
  revision: number;
  editingItem: Item | null;
  onClose: () => void;
  onDialogClose: () => void;
  onSubmit: (event: SubmitEvent) => void;
}) {
  const [partNo, setPartNo] = createSignal('');
  const [name, setName] = createSignal('');
  const [category, setCategory] = createSignal('FG');
  const [unit, setUnit] = createSignal('pcs');
  const [location, setLocation] = createSignal('');
  const [customer, setCustomer] = createSignal('');
  const [supplier, setSupplier] = createSignal('');
  const [model, setModel] = createSignal('');
  const [minQty, setMinQty] = createSignal('0');

  createEffect(
    () => [props.revision, props.editingItem] as const,
    () => {
      const item = props.editingItem;
      setPartNo(item?.partNo ?? '');
      setName(item?.name ?? '');
      setCategory(item?.category ?? 'FG');
      setUnit(item?.unit ?? 'pcs');
      setLocation(item?.location ?? '');
      setCustomer(item?.customer ?? '');
      setSupplier(item?.supplier ?? '');
      setModel(item?.model ?? '');
      setMinQty(String(item?.minQty ?? 0));
    },
  );

  return (
    <dialog class="dialog" ref={props.dialogRef} onClose={props.onDialogClose}>
      <form class="dialog-form" onSubmit={props.onSubmit}>
        <div class="dialog-head"><div><h2 class="text-ui-title-2">{props.editingItem ? 'Edit item' : 'Tambah item'}</h2><p class="text-ui-callout text-ink-2">{props.editingItem ? 'Perbarui data material.' : 'Lengkapi data material baru.'}</p></div><button type="button" class="icon-btn lg-hit lg-press" aria-label="Tutup" onClick={props.onClose}><Icon name="close" /></button></div>
        <div class="form-grid"><div class="field"><label class="field-label" for="itemPartNo">Part no</label><div class="lg-ui-input"><input id="itemPartNo" name="partNo" maxlength="80" required value={partNo()} onInput={(event) => setPartNo(event.currentTarget.value)} /></div></div><div class="field"><label class="field-label" for="itemCategory">Kategori</label><Select id="itemCategory" name="category" value={category()} onChange={(value) => setCategory(value)} options={CATEGORIES.map((value) => ({ value, label: value }))} /></div></div>
        <div class="field"><label class="field-label" for="itemName">Nama material</label><div class="lg-ui-input"><input id="itemName" name="name" maxlength="200" required value={name()} onInput={(event) => setName(event.currentTarget.value)} /></div></div>
        <div class="form-grid"><div class="field"><label class="field-label" for="itemCustomer">Customer</label><div class="lg-ui-input"><input id="itemCustomer" name="customer" maxlength="120" placeholder="Nama customer" value={customer()} onInput={(event) => setCustomer(event.currentTarget.value)} /></div></div><div class="field"><label class="field-label" for="itemSupplier">Supplier</label><div class="lg-ui-input"><input id="itemSupplier" name="supplier" maxlength="120" placeholder="Nama supplier" value={supplier()} onInput={(event) => setSupplier(event.currentTarget.value)} /></div></div></div>
        <div class="form-grid"><div class="field"><label class="field-label" for="itemModel">Model</label><div class="lg-ui-input"><input id="itemModel" name="model" maxlength="80" placeholder="Kode / nama model" value={model()} onInput={(event) => setModel(event.currentTarget.value)} /></div></div><div class="field"><label class="field-label" for="itemLocation">Lokasi rak</label><div class="lg-ui-input"><input id="itemLocation" name="location" maxlength="120" value={location()} onInput={(event) => setLocation(event.currentTarget.value)} /></div></div></div>
        <div class="form-grid"><div class="field"><label class="field-label" for="itemUnit">Satuan</label><Select id="itemUnit" name="unit" value={unit()} onChange={(value) => setUnit(value)} options={UNIT_OPTIONS} /></div><div class="field"><label class="field-label" for="itemMinQty">Stok minimum</label><div class="lg-ui-input"><input id="itemMinQty" name="minQty" type="number" min="0" step="1" inputmode="numeric" value={minQty()} onInput={(event) => setMinQty(event.currentTarget.value)} /></div></div></div>
        <p class="error" role="alert">{props.error}</p>
        <div class="dialog-actions"><button type="button" class="btn btn-secondary" onClick={props.onClose}>Batal</button><button class="btn btn-accent" type="submit" disabled={props.saving}>{props.saving ? 'Menyimpan…' : props.editingItem ? 'Simpan perubahan' : 'Simpan item'}</button></div>
      </form>
    </dialog>
  );
}
