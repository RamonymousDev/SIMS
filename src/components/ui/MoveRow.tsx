import { fmt, fmtWhen } from '../../lib/format';
import { TYPE_TONE, typeLabel } from '../../lib/constants';
import type { Move } from '../../types/domain';

export function MoveRow(props: { move: Move }) {
  return <li class="move"><div class="move-main"><span class="lg-badge" data-tone={TYPE_TONE[props.move.type]} data-dot="false">{typeLabel(props.move.type)}</span><span class="move-note text-ui-body"><strong>{props.move.partNo}</strong> · {props.move.name}</span><span class="text-ui-caption text-ink-2">{fmtWhen(props.move.createdAt)} · {props.move.username}{props.move.note ? ` · ${props.move.note}` : ''}</span></div><div class="move-nums tabular"><span class="move-qty">{props.move.qty > 0 ? '+' : ''}{fmt(props.move.qty)}</span><span class="text-ui-caption text-ink-2">Saldo {fmt(props.move.balance)}</span></div></li>;
}
