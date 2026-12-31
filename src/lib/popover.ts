export type PanelPlacement = 'top' | 'bottom';

export type PanelStyle = {
  left: number;
  width: number;
  maxHeight: number;
  placement: PanelPlacement;
  top: number | null;
  bottom: number | null;
};

export type PanelPositionOptions = {
  minWidth?: number;
  maxHeight?: number;
  minHeight?: number;
  gap?: number;
  margin?: number;
};

const VIEWPORT_MARGIN = 8;
const PANEL_GAP = 4;
const PANEL_MAX_HEIGHT = 340;
const PANEL_MIN_HEIGHT = 120;

/** Hitung posisi fixed panel terhadap trigger, tetap di dalam viewport & flip bila perlu. */
export function computePanelStyle(trigger: HTMLElement, options: PanelPositionOptions = {}): PanelStyle {
  const {
    minWidth = 280,
    maxHeight: maxPanelHeight = PANEL_MAX_HEIGHT,
    minHeight = PANEL_MIN_HEIGHT,
    gap = PANEL_GAP,
    margin = VIEWPORT_MARGIN,
  } = options;
  const rect = trigger.getBoundingClientRect();
  const vv = window.visualViewport;
  const viewportTop = vv ? vv.offsetTop : 0;
  const viewportLeft = vv ? vv.offsetLeft : 0;
  const viewportWidth = vv ? vv.width : window.innerWidth;
  const viewportHeight = vv ? vv.height : window.innerHeight;
  const viewportRight = viewportLeft + viewportWidth;
  const viewportBottom = viewportTop + viewportHeight;

  const width = Math.max(120, Math.min(Math.max(rect.width, minWidth), viewportWidth - margin * 2));
  const maxLeft = Math.max(viewportLeft + margin, viewportRight - margin - width);
  const left = Math.min(Math.max(rect.left, viewportLeft + margin), maxLeft);

  const spaceBelow = viewportBottom - rect.bottom - gap - margin;
  const spaceAbove = rect.top - viewportTop - gap - margin;
  const placement: PanelPlacement = spaceBelow >= 220 || spaceBelow >= spaceAbove ? 'bottom' : 'top';
  const available = placement === 'bottom' ? spaceBelow : spaceAbove;
  const maxHeight = Math.max(minHeight, Math.min(maxPanelHeight, available));

  return {
    left,
    width,
    maxHeight,
    placement,
    top: placement === 'bottom' ? rect.bottom + gap : null,
    bottom: placement === 'top' ? Math.max(0, window.innerHeight - rect.top + gap) : null,
  };
}

export type PanelInlineStyle = {
  left: string;
  width: string;
  'max-height': string;
  top: string;
  bottom: string;
};

export function panelInlineStyle(style: PanelStyle): PanelInlineStyle {
  return {
    left: `${style.left}px`,
    width: `${style.width}px`,
    'max-height': `${style.maxHeight}px`,
    top: style.top === null ? 'auto' : `${style.top}px`,
    bottom: style.bottom === null ? 'auto' : `${style.bottom}px`,
  };
}

/** Pindahkan fokus ke elemen focusable sebelum/sesudah `element` di DOM. */
export function focusRelativeTo(element: HTMLElement | undefined, direction: 1 | -1) {
  if (!element) return;
  const selector = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  const focusable = [...document.querySelectorAll<HTMLElement>(selector)].filter((candidate) =>
    !candidate.closest('[inert]') && (candidate.offsetWidth > 0 || candidate.offsetHeight > 0 || candidate.getClientRects().length > 0));
  const index = focusable.indexOf(element);
  if (index < 0) return;
  focusable[index + direction]?.focus();
}
