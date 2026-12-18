import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Columns3, HelpCircle, Search } from 'lucide-react';
import { MatchStatus, ReconciledXRayRecord, UnmatchedBookEntry } from './types';
import { matchesSearchQueryWithTime } from './timeFilter';

interface XRayPatientListProps {
  records: ReconciledXRayRecord[];
  unmatchedBook: UnmatchedBookEntry[];
  machines: string[];
  onSelectPatient: (recordId: string) => void;
}

type GS01ColumnKey =
  | 'stt'
  | 'hoTen'
  | 'tuoi'
  | 'maKcb'
  | 'tenDvkt'
  | 'ngayYlenh'
  | 'ngayThucHienYl'
  | 'ngayKetQua'
  | 'bacSi'
  | 'nguoiThucHien'
  | 'ngayVao'
  | 'ngayRa'
  | 'startText'
  | 'endText'
  | 'durationText'
  | 'mayThucHien'
  | 'matchStatus';

type BookColumnKey =
  | 'bookRowIndex'
  | 'maLuotKham'
  | 'hoTen'
  | 'mayThucHien'
  | 'tenDvkt'
  | 'thoiGianChupText'
  | 'reason';

interface GS01ColumnDef {
  key: GS01ColumnKey;
  label: string;
  thClassName?: string;
}

interface BookColumnDef {
  key: BookColumnKey;
  label: string;
}

const GS01_COLUMNS: GS01ColumnDef[] = [
  { key: 'stt', label: 'STT' },
  { key: 'hoTen', label: 'Họ tên người bệnh', thClassName: 'min-w-[160px]' },
  { key: 'tuoi', label: 'Tuổi' },
  { key: 'maKcb', label: 'Mã KCB' },
  { key: 'tenDvkt', label: 'Tên dịch vụ kỹ thuật', thClassName: 'min-w-[220px]' },
  { key: 'ngayYlenh', label: 'Ngày y lệnh' },
  { key: 'ngayThucHienYl', label: 'Ngày thực hiện YL' },
  { key: 'ngayKetQua', label: 'Ngày kết quả' },
  { key: 'bacSi', label: 'Bác sĩ' },
  { key: 'nguoiThucHien', label: 'Người thực hiện' },
  { key: 'ngayVao', label: 'Ngày vào' },
  { key: 'ngayRa', label: 'Ngày ra' },
  { key: 'startText', label: 'TG bắt đầu' },
  { key: 'endText', label: 'TG kết thúc' },
  { key: 'durationText', label: 'TG thực hiện', thClassName: 'text-right' },
  { key: 'mayThucHien', label: 'Máy thực hiện' },
  { key: 'matchStatus', label: 'Trạng thái đối chiếu', thClassName: 'min-w-[175px]' },
];

const GS01_COMPACT_PRESET = new Set<GS01ColumnKey>([
  'stt',
  'hoTen',
  'maKcb',
  'tenDvkt',
  'startText',
  'endText',
  'durationText',
  'mayThucHien',
  'matchStatus',
]);

const BOOK_COLUMNS: BookColumnDef[] = [
  { key: 'bookRowIndex', label: 'Dòng Excel' },
  { key: 'maLuotKham', label: 'Mã lượt khám' },
  { key: 'hoTen', label: 'Họ tên' },
  { key: 'mayThucHien', label: 'Máy thực hiện' },
  { key: 'tenDvkt', label: 'Nội dung DVKT' },
  { key: 'thoiGianChupText', label: 'Thời gian chụp' },
  { key: 'reason', label: 'Ghi chú' },
];

const GS01_COLS_STORAGE_KEY = 'xray_reconcile_gs01_visible_cols_v1';
const BOOK_COLS_STORAGE_KEY = 'xray_reconcile_book_visible_cols_v1';

function loadVisibleColumnSet<T extends string>(
  storageKey: string,
  allKeys: T[]
): Record<T, boolean> {
  const defaults = allKeys.reduce((acc, k) => {
    acc[k] = true;
    return acc;
  }, {} as Record<T, boolean>);

  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return defaults;
    const next = { ...defaults };
    let anyVisible = false;
    for (const k of allKeys) {
      if (typeof parsed[k] === 'boolean') {
        next[k] = parsed[k] as boolean;
      }
      if (next[k]) anyVisible = true;
    }
    return anyVisible ? next : defaults;
  } catch {
    return defaults;
  }
}

export const XRayPatientList: React.FC<XRayPatientListProps> = ({
  records,
  unmatchedBook,
  machines,
  onSelectPatient,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | MatchStatus | 'unmatched_book'>('ALL');
  const [machineFilter, setMachineFilter] = useState<string>('ALL');
  const [onlyWithErrors, setOnlyWithErrors] = useState(false);

  const [gs01ColVisibility, setGs01ColVisibility] = useState<Record<GS01ColumnKey, boolean>>(() =>
    loadVisibleColumnSet(
      GS01_COLS_STORAGE_KEY,
      GS01_COLUMNS.map((c) => c.key)
    )
  );
  const [bookColVisibility, setBookColVisibility] = useState<Record<BookColumnKey, boolean>>(() =>
    loadVisibleColumnSet(
      BOOK_COLS_STORAGE_KEY,
      BOOK_COLUMNS.map((c) => c.key)
    )
  );
  const [colMenuOpen, setColMenuOpen] = useState(false);
  const colMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(GS01_COLS_STORAGE_KEY, JSON.stringify(gs01ColVisibility));
    } catch {
      // Ignore storage quota errors
    }
  }, [gs01ColVisibility]);

  useEffect(() => {
    try {
      window.localStorage.setItem(BOOK_COLS_STORAGE_KEY, JSON.stringify(bookColVisibility));
    } catch {
      // Ignore storage quota errors
    }
  }, [bookColVisibility]);

  useEffect(() => {
    if (!colMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (colMenuRef.current && !colMenuRef.current.contains(e.target as Node)) {
        setColMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setColMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [colMenuOpen]);

  const isUnmatchedBookTab = statusFilter === 'unmatched_book';

  const statusCounts = useMemo(() => {
    let matchedCertain = 0;
    let needsVerification = 0;
    let unmatched = 0;
    for (const r of records) {
      if (r.matchStatus === 'matched_certain') matchedCertain += 1;
      else if (r.matchStatus === 'needs_verification') needsVerification += 1;
      else unmatched += 1;
    }
    return { matchedCertain, needsVerification, unmatched };
  }, [records]);

  const visibleGs01Columns = useMemo(
    () => GS01_COLUMNS.filter((c) => gs01ColVisibility[c.key]),
    [gs01ColVisibility]
  );

  const visibleBookColumns = useMemo(
    () => BOOK_COLUMNS.filter((c) => bookColVisibility[c.key]),
    [bookColVisibility]
  );

  const toggleGs01Column = (key: GS01ColumnKey) => {
    setGs01ColVisibility((prev) => {
      if (prev[key] && GS01_COLUMNS.filter((c) => prev[c.key]).length <= 1) {
        return prev;
      }
      return { ...prev, [key]: !prev[key] };
    });
  };

  const toggleBookColumn = (key: BookColumnKey) => {
    setBookColVisibility((prev) => {
      if (prev[key] && BOOK_COLUMNS.filter((c) => prev[c.key]).length <= 1) {
        return prev;
      }
      return { ...prev, [key]: !prev[key] };
    });
  };

  const resetAllColumns = () => {
    if (isUnmatchedBookTab) {
      const next = {} as Record<BookColumnKey, boolean>;
      for (const c of BOOK_COLUMNS) next[c.key] = true;
      setBookColVisibility(next);
    } else {
      const next = {} as Record<GS01ColumnKey, boolean>;
      for (const c of GS01_COLUMNS) next[c.key] = true;
      setGs01ColVisibility(next);
    }
  };

  const applyCompactGs01Preset = () => {
    const next = {} as Record<GS01ColumnKey, boolean>;
    for (const c of GS01_COLUMNS) {
      next[c.key] = GS01_COMPACT_PRESET.has(c.key);
    }
    setGs01ColVisibility(next);
  };

  const filteredRecords = useMemo(() => {
    if (isUnmatchedBookTab) return [];
    return records.filter((r) => {
      if (statusFilter !== 'ALL' && r.matchStatus !== statusFilter) return false;
      if (machineFilter !== 'ALL' && r.mayThucHien !== machineFilter) return false;
      if (onlyWithErrors && r.errors.length === 0) return false;
      if (
        !matchesSearchQueryWithTime({
          query: searchQuery,
          haystack: `${r.hoTen} ${r.maKcb} ${r.tenDvkt} ${r.bacSi} ${r.nguoiThucHien} ${r.mayThucHien} ${r.ngayYlenhText} ${r.ngayThucHienYlText} ${r.ngayKetQuaText} ${r.startText} ${r.endText} ${r.durationText}`,
          startMs: r.startMs,
          endMs: r.endMs,
        })
      ) {
        return false;
      }
      return true;
    });
  }, [records, searchQuery, statusFilter, machineFilter, onlyWithErrors, isUnmatchedBookTab]);

  const filteredUnmatchedBook = useMemo(() => {
    if (!isUnmatchedBookTab) return [];
    const machineNorm = machineFilter.trim().toLowerCase();
    return unmatchedBook.filter((b) => {
      if (machineFilter !== 'ALL') {
        const bMachine = (b.mayThucHien || '').trim();
        if (machineFilter === 'Chưa xác định') {
          if (bMachine && bMachine !== 'Chưa xác định') return false;
        } else if (bMachine.toLowerCase() !== machineNorm) {
          return false;
        }
      }
      if (
        !matchesSearchQueryWithTime({
          query: searchQuery,
          haystack: `${b.bookRowIndex} ${b.maLuotKham} ${b.hoTen} ${b.mayThucHien} ${b.tenDvkt} ${b.thoiGianChupText} ${b.reason}`,
          startMs: b.thoiGianChupMs ?? null,
          endMs: b.thoiGianKetThucMs ?? null,
        })
      ) {
        return false;
      }
      return true;
    });
  }, [unmatchedBook, searchQuery, machineFilter, isUnmatchedBookTab]);

  const [pageIndex, setPageIndex] = useState(0);
  const [showAllRows, setShowAllRows] = useState(false);
  const PAGE_SIZE = 100;

  useEffect(() => {
    setPageIndex(0);
  }, [searchQuery, statusFilter, machineFilter, onlyWithErrors, records, unmatchedBook]);

  const activeRowsCount = isUnmatchedBookTab
    ? filteredUnmatchedBook.length
    : filteredRecords.length;
  const shouldPaginate = !showAllRows && activeRowsCount > 150;
  const totalPages = shouldPaginate ? Math.ceil(activeRowsCount / PAGE_SIZE) : 1;
  const safePageIndex = Math.min(pageIndex, Math.max(0, totalPages - 1));

  const displayedRecords = useMemo(
    () =>
      shouldPaginate
        ? filteredRecords.slice(safePageIndex * PAGE_SIZE, (safePageIndex + 1) * PAGE_SIZE)
        : filteredRecords,
    [filteredRecords, shouldPaginate, safePageIndex]
  );

  const displayedUnmatchedBook = useMemo(
    () =>
      shouldPaginate
        ? filteredUnmatchedBook.slice(safePageIndex * PAGE_SIZE, (safePageIndex + 1) * PAGE_SIZE)
        : filteredUnmatchedBook,
    [filteredUnmatchedBook, shouldPaginate, safePageIndex]
  );

  const hasActiveFilter =
    Boolean(searchQuery.trim()) ||
    statusFilter !== 'ALL' ||
    machineFilter !== 'ALL' ||
    onlyWithErrors;

  const activeVisibleCount = isUnmatchedBookTab
    ? visibleBookColumns.length
    : visibleGs01Columns.length;
  const activeTotalCount = isUnmatchedBookTab ? BOOK_COLUMNS.length : GS01_COLUMNS.length;

  const renderGS01Cell = (colKey: GS01ColumnKey, r: ReconciledXRayRecord) => {
    const hasErrors = r.errors.length > 0;
    switch (colKey) {
      case 'stt':
        return (
          <td key={colKey} className="py-2 px-3 font-mono font-bold tabular-nums whitespace-nowrap">
            {r.stt}
          </td>
        );
      case 'hoTen':
        return (
          <td key={colKey} className="py-2 px-3 whitespace-nowrap">
            <button
              type="button"
              onClick={() => onSelectPatient(r.id)}
              title="Nhấn để xem bảng thông tin chi tiết và lỗi"
              className="font-bold text-[#083578] dark:text-sky-300 hover:underline text-left cursor-pointer"
            >
              {r.hoTen}
            </button>
          </td>
        );
      case 'tuoi':
        return (
          <td key={colKey} className="py-2 px-3 font-mono tabular-nums whitespace-nowrap">
            {r.tuoi}
          </td>
        );
      case 'maKcb':
        return (
          <td
            key={colKey}
            className="py-2 px-3 font-mono font-bold tabular-nums text-[#083578] dark:text-sky-300 whitespace-nowrap"
          >
            {r.maKcb}
          </td>
        );
      case 'tenDvkt':
        return (
          <td key={colKey} className="py-2 px-3 text-[#0F172A] dark:text-slate-200 max-w-[260px]">
            <div className="truncate" title={r.tenDvkt}>
              {r.tenDvkt}
            </div>
          </td>
        );
      case 'ngayYlenh':
        return (
          <td key={colKey} className="py-2 px-3 font-mono tabular-nums whitespace-nowrap">
            {r.ngayYlenhText}
          </td>
        );
      case 'ngayThucHienYl':
        return (
          <td key={colKey} className="py-2 px-3 font-mono tabular-nums whitespace-nowrap">
            {r.ngayThucHienYlText}
          </td>
        );
      case 'ngayKetQua':
        return (
          <td key={colKey} className="py-2 px-3 font-mono tabular-nums whitespace-nowrap">
            {r.ngayKetQuaText}
          </td>
        );
      case 'bacSi':
        return (
          <td key={colKey} className="py-2 px-3 whitespace-nowrap">
            {r.bacSi}
          </td>
        );
      case 'nguoiThucHien':
        return (
          <td key={colKey} className="py-2 px-3 whitespace-nowrap">
            {r.nguoiThucHien}
          </td>
        );
      case 'ngayVao':
        return (
          <td key={colKey} className="py-2 px-3 font-mono tabular-nums whitespace-nowrap">
            {r.ngayVaoText}
          </td>
        );
      case 'ngayRa':
        return (
          <td key={colKey} className="py-2 px-3 font-mono tabular-nums whitespace-nowrap">
            {r.ngayRaText}
          </td>
        );
      case 'startText':
        return (
          <td key={colKey} className="py-2 px-3 font-mono font-semibold tabular-nums whitespace-nowrap">
            {r.startText}
          </td>
        );
      case 'endText':
        return (
          <td key={colKey} className="py-2 px-3 font-mono font-semibold tabular-nums whitespace-nowrap">
            {r.endText}
          </td>
        );
      case 'durationText':
        return (
          <td
            key={colKey}
            className={`py-2 px-3 font-mono font-bold tabular-nums text-right whitespace-nowrap ${
              r.durationMinutes !== null && r.durationMinutes < 3
                ? 'text-red-700 dark:text-red-400'
                : 'text-[#0F172A] dark:text-slate-200'
            }`}
          >
            {r.durationText}
          </td>
        );
      case 'mayThucHien':
        return (
          <td key={colKey} className="py-2 px-3 font-bold text-[#083578] dark:text-sky-300 whitespace-nowrap">
            {r.mayThucHien}
          </td>
        );
      case 'matchStatus':
        return (
          <td key={colKey} className="py-2 px-3 whitespace-nowrap">
            <div className="space-y-0.5">
              <div className="inline-flex items-center gap-1 font-bold">
                {r.matchStatus === 'matched_certain' ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="text-emerald-700 dark:text-emerald-400">
                      {r.matchStatusLabel}
                    </span>
                  </>
                ) : r.matchStatus === 'needs_verification' ? (
                  <>
                    <HelpCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span className="text-amber-700 dark:text-amber-400">
                      {r.matchStatusLabel}
                    </span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0" />
                    <span className="text-red-700 dark:text-red-400">
                      {r.matchStatusLabel}
                    </span>
                  </>
                )}
                {hasErrors && (
                  <span className="font-mono text-red-700 dark:text-red-400 ml-1">
                    · {r.errors.map((e) => e.codeLabel).join(', ')}
                  </span>
                )}
              </div>
              {r.matchStatus !== 'matched_certain' && (
                <div
                  className="text-[11px] text-[#475569] dark:text-slate-400 max-w-[230px] truncate"
                  title={r.matchReason}
                >
                  {r.matchReason}
                </div>
              )}
            </div>
          </td>
        );
    }
  };

  const renderBookCell = (colKey: BookColumnKey, b: UnmatchedBookEntry) => {
    switch (colKey) {
      case 'bookRowIndex':
        return (
          <td key={colKey} className="py-2 px-3 font-mono tabular-nums whitespace-nowrap">
            {b.bookRowIndex}
          </td>
        );
      case 'maLuotKham':
        return (
          <td
            key={colKey}
            className="py-2 px-3 font-mono font-bold tabular-nums text-[#083578] dark:text-sky-300 whitespace-nowrap"
          >
            {b.maLuotKham}
          </td>
        );
      case 'hoTen':
        return (
          <td key={colKey} className="py-2 px-3 font-semibold whitespace-nowrap">
            {b.hoTen}
          </td>
        );
      case 'mayThucHien':
        return (
          <td key={colKey} className="py-2 px-3 font-bold whitespace-nowrap">
            {b.mayThucHien}
          </td>
        );
      case 'tenDvkt':
        return (
          <td key={colKey} className="py-2 px-3">
            {b.tenDvkt}
          </td>
        );
      case 'thoiGianChupText':
        return (
          <td key={colKey} className="py-2 px-3 font-mono tabular-nums whitespace-nowrap">
            {b.thoiGianChupText}
          </td>
        );
      case 'reason':
        return (
          <td key={colKey} className="py-2 px-3 text-amber-700 dark:text-amber-400">
            {b.reason}
          </td>
        );
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search className="w-4 h-4 text-[#475569] dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isUnmatchedBookTab
                  ? 'Tìm theo Mã lượt khám, Họ tên, DVKT, Máy, Giờ (07:30-08:00)...'
                  : 'Tìm theo Họ tên, Mã KCB, DVKT, Máy, Giờ (07:45, 07:30-08:00)...'
              }
              className="w-full h-9 pl-9 pr-3 text-xs rounded-lg border border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-950 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0D4EA6]/30"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#EEF4FB] dark:bg-slate-800 border border-[#B6CBE3] dark:border-slate-700"
              role="tablist"
              aria-label="Lọc theo trạng thái đối chiếu"
            >
              {(
                [
                  { id: 'ALL', label: `Tất cả (${records.length})` },
                  {
                    id: 'matched_certain',
                    label: `Đã đối chiếu (${statusCounts.matchedCertain})`,
                  },
                  {
                    id: 'needs_verification',
                    label: `Cần xác minh (${statusCounts.needsVerification})`,
                  },
                  {
                    id: 'unmatched',
                    label: `Chưa đối chiếu (${statusCounts.unmatched})`,
                  },
                  {
                    id: 'unmatched_book',
                    label: `Sổ X-quang chưa khớp (${unmatchedBook.length})`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === tab.id}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-2.5 py-1 text-xs font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    statusFilter === tab.id
                      ? 'bg-[#0D4EA6] text-white'
                      : 'text-[#0F172A] dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <select
              value={machineFilter}
              onChange={(e) => setMachineFilter(e.target.value)}
              aria-label="Lọc theo máy thực hiện"
              className="h-9 px-2.5 text-xs font-bold rounded-lg border border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-950 text-[#0F172A] dark:text-slate-100"
            >
              <option value="ALL">Tất cả máy ({machines.length})</option>
              {machines.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
              <option value="Chưa xác định">Chưa xác định</option>
            </select>

            <label
              className={`inline-flex items-center gap-2 text-xs font-semibold select-none px-2 ${
                isUnmatchedBookTab
                  ? 'text-[#475569]/50 dark:text-slate-500 cursor-not-allowed'
                  : 'text-[#0F172A] dark:text-slate-200 cursor-pointer'
              }`}
            >
              <input
                type="checkbox"
                checked={onlyWithErrors}
                disabled={isUnmatchedBookTab}
                onChange={(e) => setOnlyWithErrors(e.target.checked)}
                className="xq-checkbox disabled:opacity-45"
              />
              <span>Chỉ xem ca có lỗi</span>
            </label>

            {/* Column Visibility Selector */}
            <div className="relative" ref={colMenuRef}>
              <button
                type="button"
                aria-expanded={colMenuOpen}
                aria-haspopup="dialog"
                onClick={() => setColMenuOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 h-9 px-3 text-xs font-bold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                  colMenuOpen || activeVisibleCount < activeTotalCount
                    ? 'border-[#0D4EA6] bg-[#EEF4FB] dark:bg-slate-800 text-[#083578] dark:text-sky-300'
                    : 'border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-950 text-[#0F172A] dark:text-slate-100 hover:bg-[#F4F8FF] dark:hover:bg-slate-800'
                }`}
              >
                <Columns3 className="w-3.5 h-3.5 shrink-0" />
                <span>Cột hiển thị</span>
                <span className="font-mono tabular-nums text-[11px] text-[#0D4EA6] dark:text-sky-400">
                  ({activeVisibleCount}/{activeTotalCount})
                </span>
              </button>

              {colMenuOpen && (
                <div
                  role="dialog"
                  aria-label="Tùy chọn cột hiển thị trong bảng"
                  className="absolute right-0 mt-2 w-[340px] sm:w-[390px] max-w-[calc(100vw-2rem)] rounded-xl border border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl z-30 p-3.5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2EAF2] dark:border-slate-800">
                    <div>
                      <div className="text-xs font-extrabold text-[#083578] dark:text-slate-100">
                        Tùy chọn cột hiển thị
                      </div>
                      <div className="text-[11px] text-[#475569] dark:text-slate-400">
                        Đang chọn{' '}
                        <strong className="font-mono tabular-nums">
                          {activeVisibleCount}/{activeTotalCount}
                        </strong>{' '}
                        cột (giữ tối thiểu 1 cột)
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {!isUnmatchedBookTab && (
                        <button
                          type="button"
                          onClick={applyCompactGs01Preset}
                          className="px-2 py-1 text-[11px] font-bold rounded-md bg-[#EEF4FB] dark:bg-slate-800 text-[#083578] dark:text-sky-300 hover:bg-[#DCEBFF] dark:hover:bg-slate-700 transition-colors cursor-pointer"
                        >
                          Thu gọn
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={resetAllColumns}
                        className="px-2 py-1 text-[11px] font-bold rounded-md bg-[#EEF4FB] dark:bg-slate-800 text-[#083578] dark:text-sky-300 hover:bg-[#DCEBFF] dark:hover:bg-slate-700 transition-colors cursor-pointer"
                      >
                        Chọn tất cả
                      </button>
                    </div>
                  </div>

                  {isUnmatchedBookTab ? (
                    <div className="grid grid-cols-1 gap-1.5 max-h-[280px] overflow-y-auto pr-1">
                      {BOOK_COLUMNS.map((col) => {
                        const checked = bookColVisibility[col.key];
                        const isLastVisible = checked && visibleBookColumns.length <= 1;
                        return (
                          <label
                            key={col.key}
                            className={`flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs select-none transition-colors ${
                              isLastVisible
                                ? 'opacity-60 cursor-not-allowed'
                                : 'hover:bg-[#F4F8FF] dark:hover:bg-slate-800/70 cursor-pointer'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={isLastVisible}
                              onChange={() => toggleBookColumn(col.key)}
                              className="xq-checkbox"
                            />
                            <span className="font-medium text-[#0F172A] dark:text-slate-200 truncate">
                              {col.label}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-1.5 max-h-[300px] overflow-y-auto pr-1">
                      {GS01_COLUMNS.map((col) => {
                        const checked = gs01ColVisibility[col.key];
                        const isLastVisible = checked && visibleGs01Columns.length <= 1;
                        return (
                          <label
                            key={col.key}
                            className={`flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs select-none transition-colors ${
                              isLastVisible
                                ? 'opacity-60 cursor-not-allowed'
                                : 'hover:bg-[#F4F8FF] dark:hover:bg-slate-800/70 cursor-pointer'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={isLastVisible}
                              onChange={() => toggleGs01Column(col.key)}
                              className="xq-checkbox shrink-0"
                            />
                            <span
                              className="font-medium text-[#0F172A] dark:text-slate-200 truncate"
                              title={col.label}
                            >
                              {col.label}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569] dark:text-slate-400">
          <div>
            {isUnmatchedBookTab ? (
              <>
                Hiển thị <strong className="font-mono tabular-nums">{filteredUnmatchedBook.length}</strong> /{' '}
                <strong className="font-mono tabular-nums">{unmatchedBook.length}</strong> bản ghi trong Sổ X-quang chưa khớp dịch vụ X-quang trên GS01.
              </>
            ) : (
              <>
                Hiển thị <strong className="font-mono tabular-nums">{filteredRecords.length}</strong> /{' '}
                <strong className="font-mono tabular-nums">{records.length}</strong> bản ghi dịch vụ X-quang lọc từ GS01.
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasActiveFilter && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('ALL');
                  setMachineFilter('ALL');
                  setOnlyWithErrors(false);
                }}
                className="px-2.5 py-1 text-xs font-bold rounded-md border border-[#B6CBE3] dark:border-slate-700 bg-[#EEF4FB] dark:bg-slate-800 text-[#083578] dark:text-sky-300 hover:bg-[#DCEBFF] dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                Xóa bộ lọc
              </button>
            )}
            {(activeRowsCount > 150) && (
              <div className="inline-flex items-center gap-1.5">
                {shouldPaginate && (
                  <>
                    <button
                      type="button"
                      disabled={safePageIndex === 0}
                      onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
                      className="px-2 py-1 text-xs font-bold rounded-md border border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-40 cursor-pointer"
                    >
                      Trang trước
                    </button>
                    <span className="font-mono tabular-nums">
                      Trang {safePageIndex + 1}/{totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePageIndex >= totalPages - 1}
                      onClick={() => setPageIndex((p) => Math.min(totalPages - 1, p + 1))}
                      className="px-2 py-1 text-xs font-bold rounded-md border border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-40 cursor-pointer"
                    >
                      Trang sau
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setShowAllRows((v) => !v)}
                  className="px-2 py-1 text-xs font-bold rounded-md bg-[#EEF4FB] dark:bg-slate-800 text-[#083578] dark:text-sky-300 hover:bg-[#DCEBFF] dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  {showAllRows ? `Phân trang (${PAGE_SIZE}/trang)` : `Xem tất cả (${activeRowsCount})`}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Table */}
      {isUnmatchedBookTab ? (
        <div className="bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#C7D6E8] dark:border-slate-800 flex items-center justify-between gap-2">
            <div>
              <h4 className="text-xs sm:text-sm font-extrabold text-[#083578] dark:text-slate-100">
                Bản ghi trong Sổ X-quang chưa khớp dịch vụ X-quang trên GS01 ({filteredUnmatchedBook.length})
              </h4>
              <p className="text-xs text-[#475569] dark:text-slate-400">
                Các lượt chụp xuất hiện ở Sổ X-quang nhưng không tìm thấy bản ghi X-quang tương ứng ở GS01.
              </p>
            </div>
          </div>
          <div className="overflow-x-auto dual-scroll max-h-[600px]">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 bg-[#EEF4FB] dark:bg-slate-800 border-b border-[#C7D6E8] dark:border-slate-700 text-[#083578] dark:text-slate-200">
                <tr>
                  {visibleBookColumns.map((col) => (
                    <th key={col.key} className="py-2.5 px-3 font-bold whitespace-nowrap">
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2EAF2] dark:divide-slate-800">
                {filteredUnmatchedBook.length === 0 ? (
                  <tr>
                    <td
                      colSpan={visibleBookColumns.length}
                      className="py-10 px-4 text-center text-sm text-[#475569] dark:text-slate-400"
                    >
                      {unmatchedBook.length === 0
                        ? 'Tất cả bản ghi trong Sổ X-quang đều đã được ghép khớp với GS01.'
                        : 'Không có bản ghi Sổ X-quang chưa khớp nào phù hợp bộ lọc hiện tại.'}
                    </td>
                  </tr>
                ) : (
                  displayedUnmatchedBook.map((b) => (
                    <tr key={`ub-${b.bookRowIndex}`} className="hover:bg-[#F4F8FF] dark:hover:bg-slate-800/50">
                      {visibleBookColumns.map((col) => renderBookCell(col.key, b))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto dual-scroll max-h-[600px]">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 bg-[#EEF4FB] dark:bg-slate-800 border-b border-[#C7D6E8] dark:border-slate-700 text-[#083578] dark:text-slate-200">
                <tr>
                  {visibleGs01Columns.map((col) => (
                    <th
                      key={col.key}
                      className={`py-2.5 px-3 font-bold whitespace-nowrap ${col.thClassName || ''}`}
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2EAF2] dark:divide-slate-800">
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td
                      colSpan={visibleGs01Columns.length}
                      className="py-10 px-4 text-center text-sm text-[#475569] dark:text-slate-400"
                    >
                      Không có bản ghi nào khớp bộ lọc hiện tại.
                    </td>
                  </tr>
                ) : (
                  displayedRecords.map((r) => {
                    const hasErrors = r.errors.length > 0;
                    return (
                      <tr
                        key={r.id}
                        className={`hover:bg-[#F4F8FF] dark:hover:bg-slate-800/60 transition-colors ${
                          hasErrors ? 'bg-red-50/40 dark:bg-red-950/15' : ''
                        }`}
                      >
                        {visibleGs01Columns.map((col) => renderGS01Cell(col.key, r))}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
