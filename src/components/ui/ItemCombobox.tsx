import { Portal } from '@solidjs/web';
import { For, Show, createEffect, createMemo, createSignal, createUniqueId } from 'solid-js';
import { fmt } from '../../lib/format';
import { computePanelStyle, focusRelativeTo, panelInlineStyle, type PanelStyle } from '../../lib/popover';
import type { Item } from '../../types/domain';
import { Icon } from './Icon';

const PANEL_MAX_HEIGHT = 340;

export function ItemCombobox(props: {
  items: Item[];
  value: number | '';
  onChange: (itemId: number) => void;
  ariaLabel?: string;
}) {
  const [open, setOpen] = createSignal(false);
  const [query, setQuery] = createSignal('');
  const [activeIndex, setActiveIndex] = createSignal(0);
  const [panelStyle, setPanelStyle] = createSignal<PanelStyle>({
    left: 0,
    width: 0,
    maxHeight: PANEL_MAX_HEIGHT,
    placement: 'bottom',
    top: 0,
    bottom: null,
  });
  const baseId = createUniqueId();
  const listboxId = `item-combobox-${baseId}-listbox`;
  let triggerEl: HTMLButtonElement | undefined;
  let searchEl: HTMLInputElement | undefined;
  let panelEl: HTMLDivElement | undefined;
  let listEl: HTMLUListElement | undefined;

  const selectedItem = createMemo(() => props.items.find((item) => item.id === props.value) ?? null);

  const filteredItems = createMemo(() => {
    const terms = query().trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return props.items;
    return props.items.filter((item) => {
      const haystack = [
        item.partNo,
        item.name,
        item.category,
        item.customer,
        item.supplier,
        item.model,
        item.location,
        item.unit,
      ].join(' ').toLowerCase();
      return terms.every((term) => haystack.includes(term));
    });
  });

  const activeItem = createMemo(() => filteredItems()[activeIndex()] ?? null);

  const optionId = (item: Item) => `item-combobox-${baseId}-opt-${item.id}`;

  function updatePosition() {
    if (!triggerEl) return;
    setPanelStyle(computePanelStyle(triggerEl, { minWidth: 280, maxHeight: PANEL_MAX_HEIGHT }));
  }

  function schedulePosition() {
    requestAnimationFrame(() => updatePosition());
  }

  function scrollActiveIntoView() {
    requestAnimationFrame(() => {
      const active = listEl?.querySelector<HTMLElement>('[data-active="true"]');
      active?.scrollIntoView({ block: 'nearest' });
    });
  }

  function openPanel() {
    if (open()) return;
    setOpen(true);
    setQuery('');
    const selectedIndex = props.items.findIndex((item) => item.id === props.value);
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
    updatePosition();
    requestAnimationFrame(() => {
      updatePosition();
      searchEl?.focus({ preventScroll: true });
      searchEl?.select();
      scrollActiveIntoView();
    });
  }

  function closePanel(restoreFocus = true) {
    if (!open()) return;
    setOpen(false);
    setQuery('');
    if (restoreFocus) requestAnimationFrame(() => triggerEl?.focus({ preventScroll: true }));
  }

  function selectItem(item: Item) {
    props.onChange(item.id);
    setOpen(false);
    setQuery('');
    requestAnimationFrame(() => triggerEl?.focus({ preventScroll: true }));
  }

  function handleSearchKeyDown(event: KeyboardEvent) {
    const list = filteredItems();
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        if (!list.length) return;
        setActiveIndex((index) => (index + 1) % list.length);
        scrollActiveIntoView();
        break;
      case 'ArrowUp':
        event.preventDefault();
        if (!list.length) return;
        setActiveIndex((index) => (index - 1 + list.length) % list.length);
        scrollActiveIntoView();
        break;
      case 'Home':
        if (event.ctrlKey || event.metaKey) return;
        event.preventDefault();
        setActiveIndex(0);
        scrollActiveIntoView();
        break;
      case 'End':
        if (event.ctrlKey || event.metaKey) return;
        event.preventDefault();
        setActiveIndex(Math.max(0, list.length - 1));
        scrollActiveIntoView();
        break;
      case 'Enter': {
        event.preventDefault();
        const item = list[activeIndex()];
        if (item) selectItem(item);
        break;
      }
      case 'Escape':
        event.preventDefault();
        event.stopPropagation();
        closePanel(true);
        break;
      case 'Tab':
        event.preventDefault();
        closePanel(false);
        focusRelativeTo(triggerEl, event.shiftKey ? -1 : 1);
        break;
    }
  }

  createEffect(
    () => open(),
    (isOpen) => {
      if (!isOpen) return;
      const reposition = () => schedulePosition();
      const onPointerDown = (event: PointerEvent) => {
        const target = event.target as Node | null;
        if (!target) return;
        if (panelEl?.contains(target) || triggerEl?.contains(target)) return;
        closePanel(false);
      };
      const onFocusIn = (event: FocusEvent) => {
        const target = event.target as Node | null;
        if (!target) return;
        if (panelEl?.contains(target) || triggerEl?.contains(target)) return;
        closePanel(false);
      };
      window.addEventListener('resize', reposition);
      window.addEventListener('scroll', reposition, true);
      window.visualViewport?.addEventListener('resize', reposition);
      window.visualViewport?.addEventListener('scroll', reposition);
      document.addEventListener('pointerdown', onPointerDown, true);
      document.addEventListener('focusin', onFocusIn, true);
      return () => {
        window.removeEventListener('resize', reposition);
        window.removeEventListener('scroll', reposition, true);
        window.visualViewport?.removeEventListener('resize', reposition);
        window.visualViewport?.removeEventListener('scroll', reposition);
        document.removeEventListener('pointerdown', onPointerDown, true);
        document.removeEventListener('focusin', onFocusIn, true);
      };
    },
  );

  return (
    <div class="item-combobox">
      <button
        ref={triggerEl}
        type="button"
        class="lg-ui-input item-combobox__trigger"
        role="combobox"
        aria-label={props.ariaLabel ?? 'Item'}
        aria-haspopup="listbox"
        aria-expanded={open() ? 'true' : 'false'}
        aria-controls={open() ? listboxId : undefined}
        disabled={!props.items.length}
        onClick={() => { if (open()) closePanel(); else openPanel(); }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            openPanel();
          }
        }}
      >
        <Show
          when={selectedItem()}
          fallback={<span class="item-combobox__placeholder">{props.items.length ? 'Pilih item…' : 'Belum ada item'}</span>}
        >
          {(item) => (
            <span class="item-combobox__value">
              <span class="item-combobox__part">{item().partNo}</span>
              <span class="item-combobox__name">{item().name}</span>
              <span class="item-combobox__stock">{fmt(item().stock)} {item().unit}</span>
            </span>
          )}
        </Show>
        <Icon name="chevron" class="icon icon-sm item-combobox__chevron" />
      </button>

      <Portal>
        <Show when={open()}>
          <div
            ref={panelEl}
            class="item-combobox__panel lg-glass lg-glass--thick"
            data-placement={panelStyle().placement}
            style={panelInlineStyle(panelStyle())}
          >
            <div class="item-combobox__search">
              <Icon name="search" class="icon icon-sm" />
              <input
                ref={searchEl}
                type="text"
                role="combobox"
                aria-label="Cari item"
                aria-autocomplete="list"
                aria-expanded="true"
                aria-controls={listboxId}
                aria-activedescendant={activeItem() ? optionId(activeItem()!) : undefined}
                placeholder="Cari part no, nama, customer…"
                autocomplete="off"
                autocapitalize="off"
                spellcheck={false}
                value={query()}
                onInput={(event) => {
                  setQuery(event.currentTarget.value);
                  setActiveIndex(0);
                  schedulePosition();
                  scrollActiveIntoView();
                }}
                onKeyDown={handleSearchKeyDown}
              />
              <Show when={query()}>
                <button
                  type="button"
                  class="item-combobox__clear"
                  aria-label="Hapus pencarian"
                  onClick={() => {
                    setQuery('');
                    setActiveIndex(0);
                    searchEl?.focus({ preventScroll: true });
                    schedulePosition();
                    scrollActiveIntoView();
                  }}
                >
                  <Icon name="close" class="icon icon-sm" />
                </button>
              </Show>
            </div>
            <div class="item-combobox__summary text-ui-caption text-ink-2" aria-live="polite">
              {filteredItems().length
                ? `${filteredItems().length} item · gunakan ↑↓ lalu Enter`
                : 'Tidak ada item yang cocok'}
            </div>
            <ul ref={listEl} class="item-combobox__list" id={listboxId} role="listbox" aria-label={props.ariaLabel ?? 'Item'}>
              <Show
                when={filteredItems().length}
                fallback={<li class="item-combobox__empty text-ui-callout text-ink-2" role="presentation">Coba kata kunci lain.</li>}
              >
                <For each={filteredItems()}>
                  {(item, index) => (
                    <li
                      id={optionId(item)}
                      role="option"
                      aria-selected={item.id === props.value ? 'true' : 'false'}
                      data-active={index() === activeIndex() ? 'true' : undefined}
                      data-selected={item.id === props.value ? 'true' : undefined}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => selectItem(item)}
                      onPointerMove={(event) => {
                        if (event.pointerType === 'mouse' && activeIndex() !== index()) setActiveIndex(index());
                      }}
                    >
                      <span class="item-combobox__option-head">
                        <strong>{item.partNo}</strong>
                        <span class="cat-badge">{item.category}</span>
                        <span class="item-combobox__option-stock tabular">{fmt(item.stock)} {item.unit}</span>
                      </span>
                      <span class="item-combobox__option-name">{item.name}</span>
                      <Show when={item.customer || item.model || item.location}>
                        <span class="item-combobox__option-meta">
                          {[item.customer, item.model, item.location].filter(Boolean).join(' · ')}
                        </span>
                      </Show>
                    </li>
                  )}
                </For>
              </Show>
            </ul>
          </div>
        </Show>
      </Portal>
    </div>
  );
}
