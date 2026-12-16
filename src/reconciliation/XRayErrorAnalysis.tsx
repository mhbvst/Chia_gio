import React, { useMemo, useState } from 'react';
import { AlertOctagon, AlertTriangle, CheckCircle2, Search } from 'lucide-react';
import { ErrorCode, ReconciledXRayRecord, ReconciliationError } from './types';
import { formatDurationMinutes } from './xrayParser';

interface XRayErrorAnalysisProps {
  errors: ReconciliationError[];
  records: ReconciledXRayRecord[];
  machines: string[];
  onSelectPatient: (recordId: string) => void;
}

const ERROR_META: Array<{ code: ErrorCode; short: string; desc: string }> = [
  { code: 'ERR_1', short: 'Lỗi 1: < 3 phút', desc: 'Ngày kết quả - Ngày thực hiện YL < 3 phút' },
  { code: 'ERR_2', short: 'Lỗi 2: Trùng BĐ + Máy', desc: 'Trùng thời gian bắt đầu và cùng máy thực hiện' },
  { code: 'ERR_3', short: 'Lỗi 3: Trùng KT', desc: 'Trùng thời gian kết thúc' },
  { code: 'ERR_5', short: 'Lỗi 5: Giao Siêu âm', desc: 'Giao thời gian với dịch vụ Siêu âm cùng Mã KCB' },
];

export const XRayErrorAnalysis: React.FC<XRayErrorAnalysisProps> = ({
  errors,
  records,
  machines,
  onSelectPatient,
}) => {
  const [codeFilter, setCodeFilter] = useState<'ALL' | ErrorCode>('ALL');
  const [machineFilter, setMachineFilter] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'by_error' | 'by_record'>('by_error');
  const [searchQuery, setSearchQuery] = useState('');

  const countsByCode = useMemo(() => {
    const map: Record<ErrorCode, number> = {
      ERR_1: 0,
      ERR_2: 0,
      ERR_3: 0,
      ERR_4: 0,
      ERR_5: 0,
    };
    for (const e of errors) {
      map[e.code] += 1;
    }
    return map;
  }, [errors]);

  const filteredErrors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return errors.filter((e) => {
      if (codeFilter !== 'ALL' && e.code !== codeFilter) return false;
      if (machineFilter !== 'ALL' && e.machine !== machineFilter) return false;
      if (q) {
        const hay = `${e.patientName} ${e.maKcb} ${e.machine} ${e.tenDvkt} ${e.relatedSummary} ${e.reason}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [errors, codeFilter, machineFilter, searchQuery]);

  const errorRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (r.errors.length === 0) return false;
      if (codeFilter !== 'ALL' && !r.errors.some((e) => e.code === codeFilter)) return false;
      if (machineFilter !== 'ALL' && r.mayThucHien !== machineFilter) return false;
      if (q) {
        const hay = `${r.hoTen} ${r.maKcb} ${r.mayThucHien} ${r.tenDvkt}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, codeFilter, machineFilter, searchQuery]);

  return (
    <div className="space-y-4">
      {/* Error Rule Breakdown Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {ERROR_META.map((meta) => {
          const count = countsByCode[meta.code];
          const isSelected = codeFilter === meta.code;
          return (
            <button
              key={meta.code}
              type="button"
              onClick={() => setCodeFilter((prev) => (prev === meta.code ? 'ALL' : meta.code))}
              className={`text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
                isSelected
                  ? 'border-[#0D4EA6] bg-[#DCEBFF]/60 dark:border-sky-400 dark:bg-sky-950/40'
                  : 'border-[#C7D6E8] dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-[#F4F8FF] dark:hover:bg-slate-800/60'
              }`}
            >
              <div className="text-xs font-extrabold text-[#083578] dark:text-slate-100">
                {meta.short}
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
              <div className="text-[11px] text-[#475569] dark:text-slate-400 mt-1 line-clamp-2">
                {meta.desc}
              </div>
            </button>
          );
        })}
      </div>

      {/* Filters & View Mode Switch */}
      <div className="bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-[#475569] dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm bệnh nhân, Mã KCB, máy, nguyên nhân..."
              className="w-full h-9 pl-9 pr-3 text-xs rounded-lg border border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-950 text-[#0F172A] dark:text-slate-100"
            />
          </div>

          <select
            value={codeFilter}
            onChange={(e) => setCodeFilter(e.target.value as 'ALL' | ErrorCode)}
            aria-label="Lọc theo loại lỗi"
            className="h-9 px-2.5 text-xs font-bold rounded-lg border border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-950 text-[#0F172A] dark:text-slate-100"
          >
            <option value="ALL">Tất cả các lỗi ({errors.length})</option>
            {ERROR_META.map((m) => (
              <option key={m.code} value={m.code}>
                {m.short} ({countsByCode[m.code]})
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

      {/* Empty / Clean Notice */}
      {errors.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-800 rounded-xl p-8 text-center space-y-2">
          <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-600 dark:text-emerald-400" />
          <div className="text-sm font-extrabold text-[#083578] dark:text-slate-100">
            Không phát hiện bất thường thời gian nào trong tập dữ liệu hiện tại
          </div>
          <p className="text-xs text-[#475569] dark:text-slate-400">
            Toàn bộ bản ghi X-quang đều đạt ngưỡng tối thiểu 3 phút, không trùng bắt đầu cùng máy, không trùng kết thúc và không giao với Siêu âm.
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
                          ) : (
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                          )}
                          <span
                            className={
                              e.severity === 'critical'
                                ? 'text-red-700 dark:text-red-400'
                                : 'text-amber-700 dark:text-amber-400'
                            }
                          >
                            {e.codeLabel} · {e.severity === 'critical' ? 'Nghiêm trọng' : 'Cao'}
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
                {errorRecords.map((r) => (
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
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
