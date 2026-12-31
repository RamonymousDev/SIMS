import type { Move } from '../../types/domain';

export type FgAttentionItem = {
  id: number;
  partNo: string;
  name: string;
  unit: string;
  stock: number;
  minQty: number;
  status: 'habis' | 'rendah';
};

export type FgOverview = {
  category: 'FG';
  itemCount: number;
  activeCount: number;
  inactiveCount: number;
  totalStock: number;
  outCount: number;
  lowCount: number;
  safeCount: number;
  attention: FgAttentionItem[];
  recentMoves: Move[];
};
