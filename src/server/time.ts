export const DAY_MS = 24 * 60 * 60 * 1000;
export const MAX_REPORT_DAYS = 92;
export const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
// Satu hari kerja pabrik berjalan 07.30 WIB sampai 07.30 WIB berikutnya.
export const SHIFT_CUTOFF_WIB_MS = (7 * 60 + 30) * 60 * 1000;

export const validDate = (value: string | undefined): value is string => {
  if (!value || !/^(\d{4})-(\d{2})-(\d{2})$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};

export const toUtc = (date: string) => {
  const [year, month, day] = date.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
};

export const sqliteUtc = (ms: number) => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');

// Tanggal D berarti [D 07.30 WIB, D+1 07.30 WIB) yang dikonversi ke UTC.
export const shiftDayStartUtc = (date: string) =>
  sqliteUtc(toUtc(date) + SHIFT_CUTOFF_WIB_MS - WIB_OFFSET_MS);
