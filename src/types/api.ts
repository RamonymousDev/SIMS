export type ServerResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; status: number };
