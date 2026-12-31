import { createSignal } from 'solid-js';
import { callServer } from '../api/client';
import { downloadCsv } from '../lib/csv';
import { MAX_REPORT_DAYS, typeLabel } from '../lib/constants';
import { fmtWhen, reportDayCount, todayStr } from '../lib/format';
import { getReport, getStockRecap } from '../server/reports.server';
import type { Report, ReportMode, StockRecap } from '../types/domain';
import type { Notify } from './useToast';

export function useReports(notify: Notify) {
  const [reportMode, setReportMode] = createSignal<ReportMode>('recap');
  const [reportStart, setReportStart] = createSignal(todayStr());
  const [reportEnd, setReportEnd] = createSignal('');
  const [report, setReport] = createSignal<Report | null>(null);
  const [reportError, setReportError] = createSignal('');
  const [reportLoading, setReportLoading] = createSignal(false);
  const [recap, setRecap] = createSignal<StockRecap | null>(null);
  const [recapError, setRecapError] = createSignal('');
  const [recapLoading, setRecapLoading] = createSignal(false);

  function reportRangeError(): string | null {
    const start = reportStart();
    const end = reportEnd() || start;
    if (!start) return 'Tanggal mulai wajib diisi.';
    if (end < start) return 'Tanggal akhir tidak boleh sebelum tanggal mulai.';
    if (reportDayCount(start, end) > MAX_REPORT_DAYS) return `Rentang laporan maksimal ${MAX_REPORT_DAYS} hari.`;
    return null;
  }

  async function runReport() {
    const start = reportStart();
    const end = reportEnd() || start;
    setReportError('');
    const validation = reportRangeError();
    if (validation) return setReportError(validation);
    setReportLoading(true);
    try {
      setReport(await callServer(getReport({ start, end })));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Laporan gagal dimuat.';
      setReport(null);
      setReportError(message);
      notify(message, 'danger');
    } finally {
      setReportLoading(false);
    }
  }

  async function runStockRecap() {
    const start = reportStart();
    const end = reportEnd() || start;
    setRecapError('');
    const validation = reportRangeError();
    if (validation) return setRecapError(validation);
    setRecapLoading(true);
    try {
      setRecap(await callServer(getStockRecap({ start, end })));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Rekap stok gagal dimuat.';
      setRecap(null);
      setRecapError(message);
      notify(message, 'danger');
    } finally {
      setRecapLoading(false);
    }
  }

  function switchReportMode(mode: ReportMode) {
    setReportMode(mode);
    if (mode === 'recap') void runStockRecap();
    else void runReport();
  }

  function exportReportCsv() {
    const data = report();
    if (!data) return notify('Tampilkan laporan terlebih dahulu.', 'danger');
    const range = data.end !== data.start ? `${data.start}_${data.end}` : data.start;
    downloadCsv(`laporan-${range}.csv`, [
      ['Waktu', 'Part no', 'Nama', 'Kategori', 'Customer', 'Model', 'Jenis', 'Qty', 'Saldo', 'Keterangan', 'User'],
      ...data.rows.map((row) => [
        fmtWhen(row.createdAt), row.partNo, row.name, row.category ?? '', row.customer ?? '',
        row.model ?? '', typeLabel(row.type), row.qty, row.balance, row.note, row.username,
      ]),
    ]);
    notify('CSV laporan diunduh.');
  }

  function exportStockRecapCsv() {
    const data = recap();
    if (!data) return notify('Tampilkan rekap stok terlebih dahulu.', 'danger');
    const range = data.end !== data.start ? `${data.start}_${data.end}` : data.start;
    downloadCsv(`rekap-stok-${range}.csv`, [
      ['Part no', 'Nama', 'Kategori', 'Satuan', 'Stock Awal', 'Masuk', 'Keluar', 'Opname', 'Stock Akhir'],
      ...data.rows.map((row) => [
        row.partNo, row.name, row.category, row.unit,
        row.opening, row.masuk, row.keluar, row.opname, row.ending,
      ]),
      ['TOTAL', '', '', '', data.summary.opening, data.summary.masuk, data.summary.keluar, data.summary.opname, data.summary.ending],
    ]);
    notify('CSV rekap stok diunduh.');
  }

  function exportActiveReportCsv() {
    if (reportMode() === 'recap') exportStockRecapCsv();
    else exportReportCsv();
  }

  return {
    reportMode,
    reportStart,
    reportEnd,
    setReportStart,
    setReportEnd,
    report,
    reportError,
    reportLoading,
    recap,
    recapError,
    recapLoading,
    runReport,
    runStockRecap,
    switchReportMode,
    exportActiveReportCsv,
  };
}
