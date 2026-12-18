import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  ErrorCode,
  ReconciledXRayRecord,
  ReconciliationError,
  ReconciliationValidationConfig,
} from './types';
import { formatDurationMinutes } from './xrayParser';
import {
  clampDurationMinutes,
  formatRuleSignalsFormula,
} from './errorRules';
import {
  extractUniqueDatesVN,
  matchesDateAndTimeFilter,
  matchesSearchQueryWithTime,
} from './timeFilter';
import { XRayRuleSettingsPanel } from './XRayRuleSettingsPanel';

interface XRayErrorAnalysisProps {
  errors: ReconciliationError[];
  records: ReconciledXRayRecord[];
  machines: string[];
  validationConfig: ReconciliationValidationConfig;
  onChangeValidationConfig: (next: ReconciliationValidationConfig) => void;
  onSaveValidationSuccess?: (saved: ReconciliationValidationConfig) => void;
  onSelectPatient: (recordId: string) => void;
}

export const XRayErrorAnalysis: React.FC<XRayErrorAnalysisProps> = ({
  errors,
  records,
  machines,
  validationConfig,
  onChangeValidationConfig,
  onSaveValidationSuccess,
  onSelectPatient,
}) => {
  const [codeFilter, setCodeFilter] = useState<'ALL' | ErrorCode>('ALL');
  const [machineFilter, setMachineFilter] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'by_error' | 'by_record'>('by_error');
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState<string>('ALL');
  const [timeFrom, setTimeFrom] = useState('');
  const [timeTo, setTimeTo] = useState('');
  const [showRuleSettings, setShowRuleSettings] = useState(false);

  const activeRules = useMemo(
    () => validationConfig.rules.filter((r) => r.enabled),
    [validationConfig.rules]
  );

  // Reset codeFilter if the selected rule was removed or disabled
  useEffect(() => {
    if (
      codeFilter !== 'ALL' &&
      !activeRules.some((r) => r.code === codeFilter)
    ) {
      setCodeFilter('ALL');
    }
  }, [codeFilter, activeRules]);

  const availableDates = useMemo(
    () =>
      extractUniqueDatesVN([
        ...errors.map((e) => e.startMs),
        ...errors.map((e) => e.endMs),
        ...records.filter((r) => r.errors.length > 0).map((r) => r.startMs),
        ...records.filter((r) => r.errors.length > 0).map((r) => r.endMs),
      ]),
    [errors, records]
  );

  const hasTimeFilter = dateFilter !== 'ALL' || Boolean(timeFrom || timeTo);

  const countsByCode = useMemo(() => {
    const map: Record<string, number> = {};
    for (const r of validationConfig.rules) {
      map[r.code] = 0;
    }
    for (const e of errors) {
      map[e.code] = (map[e.code] ?? 0) + 1;
    }
    return map;
  }, [errors, validationConfig.rules]);

  const filteredErrors = useMemo(() => {
    return errors.filter((e) => {
      if (codeFilter !== 'ALL' && e.code !== codeFilter) return false;
      if (machineFilter !== 'ALL' && e.machine !== machineFilter) return false;
      if (
        !matchesDateAndTimeFilter({
          startMs: e.startMs,
          endMs: e.endMs,
          dateFilter,
          timeFrom,
          timeTo,
        })
      ) {
        return false;
      }
      if (
        !matchesSearchQueryWithTime({
          query: searchQuery,
          haystack: `${e.codeLabel} ${e.title} ${e.patientName} ${e.maKcb} ${e.machine} ${e.tenDvkt} ${e.startText} ${e.endText} ${formatDurationMinutes(e.durationMinutes)} ${e.relatedSummary} ${e.reason}`,
          startMs: e.startMs,
          endMs: e.endMs,
        })
      ) {
        return false;
      }
      return true;
    });
  }, [errors, codeFilter, machineFilter, searchQuery, dateFilter, timeFrom, timeTo]);

  const errorRecords = useMemo(() => {
    return records.filter((r) => {
      if (r.errors.length === 0) return false;
      if (codeFilter !== 'ALL' && !r.errors.some((e) => e.code === codeFilter)) return false;
      if (machineFilter !== 'ALL' && r.mayThucHien !== machineFilter) return false;
      if (
        !matchesDateAndTimeFilter({
          startMs: r.startMs,
          endMs: r.endMs,
          dateFilter,
          timeFrom,
          timeTo,
        })
      ) {
        return false;
      }
      if (
        !matchesSearchQueryWithTime({
          query: searchQuery,
          haystack: `${r.hoTen} ${r.maKcb} ${r.mayThucHien} ${r.tenDvkt} ${r.startText} ${r.endText} ${r.ngayThucHienYlText} ${r.ngayKetQuaText} ${r.durationText} ${r.errors
            .map((e) => `${e.codeLabel} ${e.title} ${e.relatedSummary} ${e.reason}`)
            .join(' ')}`,
          startMs: r.startMs,
          endMs: r.endMs,
        })
      ) {
        return false;
      }
      return true;
    });
  }, [records, codeFilter, machineFilter, searchQuery, dateFilter, timeFrom, timeTo]);

  return (
    <div className="space-y-4">
      {/* Quick Duration & Custom Error Rules Bar */}
      <div className="bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-800 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="inline-flex items-center gap-2 font-bold text-[#083578] dark:text-sky-300">
            <Clock className="w-4 h-4 text-[#0D4EA6] dark:text-sky-400 shrink-0" />
            <span>Thời gian ca chụp tối thiểu:</span>
            <input
              type="number"
              min={0.5}
              max={120}
              step={0.5}
              value={validationConfig.minDurationMinutes}
              onChange={(e) => {
                const nextMin = clampDurationMinutes(
                  e.target.value,
                  validationConfig.minDurationMinutes,
                  0.5,
                  120
                );
                onChangeValidationConfig({
                  ...validationConfig,
                  minDurationMinutes: nextMin,
                  maxDurationMinutes: Math.max(
                    validationConfig.maxDurationMinutes,
                    nextMin
                  ),
                });
              }}
              aria-label="Điều chỉnh thời gian thực hiện ca chụp X-quang tối thiểu (phút)"
              className="w-16 h-8 px-2 text-xs font-mono font-extrabold tabular-nums text-center rounded-lg border border-[#B6CBE3] dark:border-slate-700 bg-[#F4F8FF] dark:bg-slate-950 text-[#083578] dark:text-sky-300"
            />
            <span className="font-semibold text-[#475569] dark:text-slate-400">
              phút
            </span>
          </div>

          <span className="hidden sm:inline text-[#CBD5E1] dark:text-slate-700">|</span>

          <div className="text-xs text-[#334155] dark:text-slate-300">
            Đang áp dụng{' '}
            <strong className="font-mono text-[#083578] dark:text-sky-300">
              {activeRules.length}/{validationConfig.rules.length}
            </strong>{' '}
            loại cảnh báo lỗi tùy chỉnh
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowRuleSettings((v) => !v)}
          className={`inline-flex items-center gap-1.5 h-8 px-3 text-xs font-bold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
            showRuleSettings
              ? 'border-[#0D4EA6] bg-[#0D4EA6] text-white'
              : 'border-[#B6CBE3] dark:border-slate-700 bg-[#EEF4FB] dark:bg-slate-800 text-[#083578] dark:text-sky-300 hover:bg-[#DCEBFF] dark:hover:bg-slate-700'
          }`}
        >
          {showRuleSettings ? (
            <SlidersHorizontal className="w-3.5 h-3.5" />
          ) : (
            <Plus className="w-3.5 h-3.5" />
          )}
          <span>
            {showRuleSettings
              ? 'Ẩn tùy chỉnh bộ lọc lỗi'
              : 'Tùy chỉnh bộ lọc & Tạo loại cảnh báo'}
          </span>
        </button>
      </div>

      {/* Expandable Signal-based Custom Error Rule Builder */}
      {showRuleSettings && (
        <XRayRuleSettingsPanel
          config={validationConfig}
          onChangeConfig={onChangeValidationConfig}
          onSaveSuccess={onSaveValidationSuccess}
          onClose={() => setShowRuleSettings(false)}
        />
      )}

      {/* Dynamic Error Rule Breakdown Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {activeRules.map((rule) => {
          const count = countsByCode[rule.code] ?? 0;
          const isSelected = codeFilter === rule.code;
          const formula = formatRuleSignalsFormula(
            rule.signals,
            validationConfig.minDurationMinutes,
            validationConfig.maxDurationMinutes
          );
          return (
            <button
              key={rule.id}
              type="button"
              onClick={() =>
                setCodeFilter((prev) => (prev === rule.code ? 'ALL' : rule.code))
              }
              className={`text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
                isSelected
                  ? 'border-[#0D4EA6] bg-[#DCEBFF]/60 dark:border-sky-400 dark:bg-sky-950/40'
                  : 'border-[#C7D6E8] dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-[#F4F8FF] dark:hover:bg-slate-800/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-extrabold text-[#083578] dark:text-slate-100 truncate">
                  {rule.codeLabel}: {rule.title}
                </div>
              </div>
              <div
                className={`font-mono text-2xl font-extrabold tabular-nums mt-1.5 ${
                  count > 0
                    ? 'text-red-700 dark:text-red-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {count}
              </div>
              <div
                className="text-[11px] font-semibold text-[#475569] dark:text-slate-400 mt-1 line-clamp-2"
                title={`Điều kiện: ${formula}`}
              >
                Điều kiện: {formula}
              </div>
            </button>
          );
        })}
      </div>

      {/* Filters & View Mode Switch */}
      <div className="bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
            <div className="relative flex-1 min-w-[240px] max-w-md">
              <Search className="w-4 h-4 text-[#475569] dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm bệnh nhân, Mã KCB, máy, thời gian (07:45, 07:30-08:00)..."
                className="w-full h-9 pl-9 pr-3 text-xs rounded-lg border border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-950 text-[#0F172A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0D4EA6]/30"
              />
            </div>

            <select
              value={codeFilter}
              onChange={(e) => setCodeFilter(e.target.value as 'ALL' | ErrorCode)}
              aria-label="Lọc theo loại lỗi"
              className="h-9 px-2.5 text-xs font-bold rounded-lg border border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-950 text-[#0F172A] dark:text-slate-100 max-w-[230px]"
            >
              <option value="ALL">Tất cả các lỗi ({errors.length})</option>
              {activeRules.map((r) => (
                <option key={r.id} value={r.code}>
                  {r.codeLabel}: {r.title} ({countsByCode[r.code] ?? 0})
                </option>
              ))}
            </select>

            <select
              value={machineFilter}
              onChange={(e) => setMachineFilter(e.target.value)}
              aria-label="Lọc theo máy"
              className="h-9 px-2.5 text-xs font-bold rounded-lg border border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-950 text-[#0F172A] dark:text-slate-100"
            >
              <option value="ALL">Tất cả máy</option>
              {machines.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
              <option value="Chưa xác định">Chưa xác định</option>
            </select>
          </div>

          <div
            className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#EEF4FB] dark:bg-slate-800 border border-[#B6CBE3] dark:border-slate-700"
            role="tablist"
            aria-label="Chế độ xem lỗi"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'by_error'}
              onClick={() => setViewMode('by_error')}
              className={`px-3 py-1 text-xs font-bold rounded-md cursor-pointer whitespace-nowrap ${
                viewMode === 'by_error'
                  ? 'bg-[#0D4EA6] text-white'
                  : 'text-[#0F172A] dark:text-slate-300'
              }`}
            >
              Chi tiết từng lỗi ({filteredErrors.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'by_record'}
              onClick={() => setViewMode('by_record')}
              className={`px-3 py-1 text-xs font-bold rounded-md cursor-pointer whitespace-nowrap ${
                viewMode === 'by_record'
                  ? 'bg-[#0D4EA6] text-white'
                  : 'text-[#0F172A] dark:text-slate-300'
              }`}
            >
              Gom theo bản ghi ({errorRecords.length})
            </button>
          </div>
        </div>

        {/* Time Filter Row */}
        <div className="pt-2.5 border-t border-[#E2EAF2] dark:border-slate-800 flex flex-wrap items-center gap-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 font-bold text-[#083578] dark:text-sky-300">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>Tìm theo thời gian:</span>
          </span>

          {availableDates.length > 0 && (
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Lọc theo ngày thực hiện"
              className="h-8 px-2.5 text-xs font-semibold rounded-lg border border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-950 text-[#0F172A] dark:text-slate-100"
            >
              <option value="ALL">Tất cả ngày ({availableDates.length})</option>
              {availableDates.map((d) => (
                <option key={d} value={d}>
                  Ngày {d}
                </option>
              ))}
            </select>
          )}

          <label className="inline-flex items-center gap-1.5 text-xs text-[#475569] dark:text-slate-300 font-semibold">
            <span>Từ giờ</span>
            <input
              type="time"
              value={timeFrom}
              onChange={(e) => setTimeFrom(e.target.value)}
              aria-label="Thời gian bắt đầu lọc"
              className="h-8 px-2 text-xs font-mono tabular-nums rounded-lg border border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-950 text-[#0F172A] dark:text-slate-100"
            />
          </label>

          <label className="inline-flex items-center gap-1.5 text-xs text-[#475569] dark:text-slate-300 font-semibold">
            <span>Đến giờ</span>
            <input
              type="time"
              value={timeTo}
              onChange={(e) => setTimeTo(e.target.value)}
              aria-label="Thời gian kết thúc lọc"
              className="h-8 px-2 text-xs font-mono tabular-nums rounded-lg border border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-950 text-[#0F172A] dark:text-slate-100"
            />
          </label>

          {hasTimeFilter && (
            <button
              type="button"
              onClick={() => {
                setDateFilter('ALL');
                setTimeFrom('');
                setTimeTo('');
              }}
              className="inline-flex items-center gap-1 h-8 px-2.5 text-xs font-bold rounded-lg border border-[#B6CBE3] dark:border-slate-700 bg-[#EEF4FB] dark:bg-slate-800 text-[#083578] dark:text-sky-300 hover:bg-[#DCEBFF] dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Xóa lọc thời gian</span>
            </button>
          )}
        </div>
      </div>

      {/* Empty / Clean Notice */}
      {errors.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-800 rounded-xl p-8 text-center space-y-2">
          <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-600 dark:text-emerald-400" />
          <div className="text-sm font-extrabold text-[#083578] dark:text-slate-100">
            Không phát hiện bất thường nào theo {activeRules.length} loại cảnh báo đang bật
          </div>
          <p className="text-xs text-[#475569] dark:text-slate-400">
            Ngưỡng thời gian tối thiểu đang áp dụng: <strong>{validationConfig.minDurationMinutes} phút</strong>. Bạn có thể bấm{' '}
            <strong>Tùy chỉnh bộ lọc & Tạo loại cảnh báo</strong> ở trên để thay đổi bộ dấu hiệu kiểm tra.
          </p>
        </div>
      ) : viewMode === 'by_error' ? (
        <div className="bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto dual-scroll max-h-[580px]">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 bg-[#EEF4FB] dark:bg-slate-800 border-b border-[#C7D6E8] dark:border-slate-700 text-[#083578] dark:text-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap">STT BN</th>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap">Loại lỗi & Mức độ</th>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap">Bệnh nhân / Mã KCB</th>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap">Máy thực hiện</th>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap">Thời gian thực hiện</th>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap text-right">Thời lượng</th>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap min-w-[300px]">Nguyên nhân & Liên quan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2EAF2] dark:divide-slate-800">
                {filteredErrors.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 px-4 text-center text-[#475569] dark:text-slate-400">
                      Không có lỗi nào khớp bộ lọc.
                    </td>
                  </tr>
                ) : (
                  filteredErrors.map((e) => (
                    <tr key={e.id} className="hover:bg-[#F4F8FF] dark:hover:bg-slate-800/50 align-top">
                      <td className="py-2.5 px-3 font-mono font-bold tabular-nums whitespace-nowrap">
                        {e.stt}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 font-extrabold">
                          {e.severity === 'critical' ? (
                            <AlertOctagon className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0" />
                          ) : e.severity === 'high' ? (
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                          ) : (
                            <Info className="w-3.5 h-3.5 text-[#0D4EA6] dark:text-sky-400 shrink-0" />
                          )}
                          <span
                            className={
                              e.severity === 'critical'
                                ? 'text-red-700 dark:text-red-400'
                                : e.severity === 'high'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-[#0D4EA6] dark:text-sky-400'
                            }
                          >
                            {e.codeLabel} ·{' '}
                            {e.severity === 'critical'
                              ? 'Nghiêm trọng'
                              : e.severity === 'high'
                              ? 'Cao'
                              : 'Trung bình'}
                          </span>
                        </div>
                        <div className="text-[11px] font-semibold text-[#334155] dark:text-slate-300 mt-0.5">
                          {e.title}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectPatient(e.recordId)}
                          title="Nhấn để xem bảng thông tin chi tiết và lỗi"
                          className="font-bold text-[#083578] dark:text-sky-300 hover:underline text-left cursor-pointer"
                        >
                          {e.patientName}
                        </button>
                        <div className="font-mono text-[11px] text-[#083578] dark:text-sky-300">
                          {e.maKcb}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-bold text-[#083578] dark:text-sky-300 whitespace-nowrap">
                        {e.machine}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">
                        <div>BĐ: {e.startText}</div>
                        <div>KT: {e.endText}</div>
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold tabular-nums text-right whitespace-nowrap">
                        {formatDurationMinutes(e.durationMinutes)}
                      </td>
                      <td className="py-2.5 px-3 text-[#0F172A] dark:text-slate-200 max-w-[440px] whitespace-normal break-words">
                        <p className="leading-relaxed">{e.reason}</p>
                        <div className="text-[11px] text-[#475569] dark:text-slate-400 mt-0.5">
                          DVKT: {e.tenDvkt}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto dual-scroll max-h-[580px]">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 bg-[#EEF4FB] dark:bg-slate-800 border-b border-[#C7D6E8] dark:border-slate-700 text-[#083578] dark:text-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap">STT</th>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap">Bệnh nhân / Mã KCB</th>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap">Máy / Thời gian</th>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap">Số lỗi</th>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap min-w-[340px]">Danh sách đầy đủ các lỗi trên bản ghi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2EAF2] dark:divide-slate-800">
                {errorRecords.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 px-4 text-center text-[#475569] dark:text-slate-400">
                      Không có bản ghi lỗi nào khớp bộ lọc.
                    </td>
                  </tr>
                ) : (
                  errorRecords.map((r) => (
                    <tr key={r.id} className="hover:bg-[#F4F8FF] dark:hover:bg-slate-800/50 align-top">
                      <td className="py-2.5 px-3 font-mono font-bold tabular-nums whitespace-nowrap">
                        {r.stt}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectPatient(r.id)}
                          title="Nhấn để xem bảng thông tin chi tiết và lỗi"
                          className="font-bold text-[#083578] dark:text-sky-300 hover:underline text-left cursor-pointer"
                        >
                          {r.hoTen}
                        </button>
                        <div className="font-mono text-[11px] text-[#083578] dark:text-sky-300">
                          {r.maKcb}
                        </div>
                        <div className="text-[11px] text-[#475569] dark:text-slate-400 max-w-[210px] truncate">
                          {r.tenDvkt}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">
                        <div className="font-sans font-bold text-[#083578] dark:text-sky-300">
                          {r.mayThucHien}
                        </div>
                        <div>BĐ: {r.ngayThucHienYlText}</div>
                        <div>KT: {r.ngayKetQuaText}</div>
                        <div>TL: {r.durationText}</div>
                      </td>
                      <td className="py-2.5 px-3 font-mono font-extrabold tabular-nums text-red-700 dark:text-red-400 whitespace-nowrap">
                        {r.errors.length} lỗi
                      </td>
                      <td className="py-2.5 px-3 space-y-1.5">
                        {r.errors.map((err) => (
                          <div key={err.id} className="text-xs leading-snug">
                            <span className="font-bold text-red-700 dark:text-red-400">
                              [{err.codeLabel} · {err.title}]
                            </span>{' '}
                            <span className="text-[#0F172A] dark:text-slate-200">{err.reason}</span>
                          </div>
                        ))}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
