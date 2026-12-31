import { Portal } from '@solidjs/web';
import { For, Show, createEffect, createMemo, createSignal, createUniqueId } from 'solid-js';
import { computePanelStyle, panelInlineStyle, type PanelStyle } from '../../lib/popover';
import { Icon } from './Icon';

export type SelectOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

export function Select(props: {
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  ariaLabel?: string;
  id?: string;
  name?: string;
  disabled?: boolean;
  size?: 'default' | 'compact';
  placeholder?: string;
}) {
  const [open, setOpen] = createSignal(false);
  const [activeIndex, setActiveIndex] = createSignal(0);
  const [mountTarget, setMountTarget] = createSignal<Element | null>(null);
  const [panelStyle, setPanelStyle] = createSignal<PanelStyle>({
    left: 0,
    width: 0,
    maxHeight: 300,
    placement: 'bottom',
    top: 0,
    bottom: null,
  });
  const baseId = createUniqueId();
  const listboxId = `select-${baseId}-listbox`;
  let triggerEl: HTMLButtonElement | undefined;
  let panelEl: HTMLDivElement | undefined;
  let listEl: HTMLUListElement | undefined;

  const selectedOption = createMemo(() => props.options.find((option) => option.value === props.value) ?? null);
  const activeOption = createMemo(() => props.options[activeIndex()] ?? null);
  const optionId = (index: number) => `select-${baseId}-opt-${index}`;

  function firstEnabledIndex(direction: 1 | -1 = 1): number {
    const options = props.options;
    if (!options.length) return -1;
    const start = direction === 1 ? 0 : options.length - 1;
    for (let step = 0; step < options.length; step++) {
      const index = (((start + step * direction) % options.length) + options.length) % options.length;
      if (!options[index]?.disabled) return index;
    }
    return -1;
  }

  function moveActive(direction: 1 | -1) {
    const options = props.options;
    if (!options.length) return;
    let index = activeIndex();
    for (let step = 0; step < options.length; step++) {
      index = (index + direction + options.length) % options.length;
      if (!options[index]?.disabled) {
        setActiveIndex(index);
        scrollActiveIntoView();
        return;
      }
    }
  }

  function updatePosition() {
    if (!triggerEl) return;
    setPanelStyle(computePanelStyle(triggerEl, { minWidth: 160, maxHeight: 300, minHeight: 96 }));
  }

  function schedulePosition() {
    requestAnimationFrame(() => updatePosition());
  }

  function scrollActiveIntoView() {
    requestAnimationFrame(() => {
      if (!listEl || activeIndex() < 0) return;
      const active = listEl.querySelector<HTMLElement>('[data-active="true"]');
      active?.scrollIntoView({ block: 'nearest' });
    });
  }

  function openPanel() {
    if (open() || props.disabled || !props.options.length) return;
    const selected = props.options.findIndex((option) => option.value === props.value);
    const selectedOptionItem = selected >= 0 ? props.options[selected] : undefined;
    setActiveIndex(selectedOptionItem && !selectedOptionItem.disabled ? selected : firstEnabledIndex());
    // Panel harus berada di top layer yang sama dengan trigger: bila trigger di dalam
    // <dialog> modal, portal ke dialog agar tidak tertutup backdrop/top-layer dialog.
    setMountTarget(triggerEl?.closest('dialog[open]') ?? document.body);
    setOpen(true);
    updatePosition();
    requestAnimationFrame(() => {
      updatePosition();
      scrollActiveIntoView();
    });
  }

  function closePanel(restoreFocus = false) {
    if (!open()) return;
    setOpen(false);
    if (restoreFocus) requestAnimationFrame(() => triggerEl?.focus({ preventScroll: true }));
  }

  function selectOption(option: SelectOption) {
    if (option.disabled) return;
    props.onChange(option.value);
    setOpen(false);
    requestAnimationFrame(() => triggerEl?.focus({ preventScroll: true }));
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (props.disabled) return;
    if (!open()) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openPanel();
      }
      return;
    }
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        moveActive(1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        moveActive(-1);
        break;
      case 'Home': {
        event.preventDefault();
        const first = firstEnabledIndex(1);
        if (first >= 0) {
          setActiveIndex(first);
          scrollActiveIntoView();
        }
        break;
      }
      case 'End': {
        event.preventDefault();
        const last = firstEnabledIndex(-1);
        if (last >= 0) {
          setActiveIndex(last);
          scrollActiveIntoView();
        }
        break;
      }
      case 'Enter':
      case ' ': {
        event.preventDefault();
        const option = activeOption();
        if (option && !option.disabled) selectOption(option);
        break;
      }
      case 'Escape':
        event.preventDefault();
        event.stopPropagation();
        closePanel(true);
        break;
      case 'Tab':
        closePanel();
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
    <div class="custom-select" data-size={props.size ?? 'default'}>
      <Show when={props.name}>
        <input type="hidden" name={props.name} value={props.value} />
      </Show>
      <button
        ref={triggerEl}
        id={props.id}
        type="button"
        class={props.size === 'compact' ? 'col-filter custom-select__trigger' : 'lg-ui-input custom-select__trigger'}
        role="combobox"
        aria-label={props.ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open() ? 'true' : 'false'}
        aria-controls={open() ? listboxId : undefined}
        aria-activedescendant={open() && activeOption() && !activeOption()?.disabled ? optionId(activeIndex()) : undefined}
        disabled={props.disabled}
        onClick={() => { if (open()) closePanel(); else openPanel(); }}
        onKeyDown={handleKeyDown}
      >
        <span class="custom-select__label">{selectedOption()?.label ?? props.placeholder ?? ''}</span>
        <Icon name="chevron" class="icon icon-sm custom-select__chevron" />
      </button>

      <Show when={open()}>
        <Portal mount={mountTarget() ?? undefined}>
          <div
            ref={panelEl}
            class="custom-select__panel lg-glass lg-glass--thick"
            data-placement={panelStyle().placement}
            style={panelInlineStyle(panelStyle())}
          >
            <ul
              ref={listEl}
              class="custom-select__list"
              id={listboxId}
              role="listbox"
              aria-label={props.ariaLabel ?? 'Pilihan'}
            >
              <For each={props.options}>
                {(option, index) => (
                  <li
                    id={optionId(index())}
                    role="option"
                    aria-selected={option.value === props.value ? 'true' : 'false'}
                    aria-disabled={option.disabled ? 'true' : undefined}
                    data-active={index() === activeIndex() ? 'true' : undefined}
                    data-selected={option.value === props.value ? 'true' : undefined}
                    data-disabled={option.disabled ? 'true' : undefined}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => selectOption(option)}
                    onPointerMove={(event) => {
                      if (event.pointerType === 'mouse' && !option.disabled && activeIndex() !== index()) setActiveIndex(index());
                    }}
                  >
                    <span class="custom-select__option-label">{option.label}</span>
                    <Show when={option.value === props.value}>
                      <Icon name="check" class="icon icon-sm custom-select__check" />
                    </Show>
                  </li>
                )}
              </For>
            </ul>
          </div>
        </Portal>
      </Show>
    </div>
  );
}
