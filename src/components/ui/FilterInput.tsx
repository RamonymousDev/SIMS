import type { Filters } from '../../types/domain';

export function FilterInput(props: {
  aria: string;
  field: keyof Filters;
  value: string;
  onInput: (key: keyof Filters, value: string) => void;
  className?: string;
}) {
  return <th class={props.className}><input class="col-filter" type="search" placeholder={props.aria.replace('Filter ', '')} aria-label={props.aria} autocomplete="off" size="1" value={props.value} onInput={(event) => props.onInput(props.field, event.currentTarget.value)} /></th>;
}
