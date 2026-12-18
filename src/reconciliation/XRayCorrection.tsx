import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, Search } from 'lucide-react';
import { CorrectionProposal } from './types';
import { formatDurationMinutes } from './xrayParser';
import { matchesSearchQueryWithTime } from './timeFilter';

interface XRayCorrectionProps {
  proposals: CorrectionProposal[];
  machines: string[];
  minDurationMinutes: number;
  onSelectPatient: (recordId: string) => void;
}

export const XRayCorrection: React.FC<XRayCorrectionProps> = ({
  proposals,
  machines,
  minDurationMinutes,
  onSelectPatient,
}) => {
  const [machineFilter, setMachineFilter] = useState<string>('ALL');
  const [onlyNeedsVerify, setOnlyNeedsVerify] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(() => {
    return proposals.filter((p) => {
      if (machineFilter !== 'ALL' && p.machine !== machineFilter) return false;
      if (onlyNeedsVerify && !p.needsVerification) return false;
      if (
        !matchesSearchQueryWithTime({
          query: searchQuery,
          haystack: `${p.patientName} ${p.maKcb} ${p.machine} ${p.tenDvkt} ${p.originalStartText} ${p.originalEndText} ${p.proposedStartText} ${p.proposedEndText} ${p.analyticalNote}`,
          startMs: p.originalStartMs,
          endMs: p.originalEndMs,
        })
      ) {
        return false;
      }
      return true;
    });
  }, [proposals, machineFilter, onlyNeedsVerify, searchQuery]);

  const assumedCount = proposals.filter((p) => p.isAssumedMinDuration).length;
  const verifiedPassCount = proposals.filter((p) => p.verifiedChecks.noNewConflictCreated).length;

  return (
    <div className="space-y-4">
      {/* Analytical Disclaimer Banner */}
      <div className="bg-[#EEF4FB] dark:bg-sky-950/30 border border-[#B6CBE3] dark:border-sky-800/70 rounded-xl px-4 py-3 flex items-start gap-2.5 text-xs text-[#0F172A] dark:text-slate-200">
        <Info className="w-4 h-4 text-[#0D4EA6] dark:text-sky-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <div className="font-extrabold text-[#083578] dark:text-sky-300">
            Phương án đề xuất chỉ phục vụ đối soát phân tích — Tuyệt đối không tự động sửa dữ liệu gốc
          </div>
          <p className="text-[#334155] dark:text-slate-300">
            Mỗi phương án tìm khoảng thời gian gần nhất sau giờ thực hiện cũ, giữ nguyên thời lượng hợp lệ (≥ {minDurationMinutes} phút) hoặc đánh dấu{' '}
            <strong>Cần xác minh</strong> và dùng giả định phân tích {minDurationMinutes} phút nếu thời lượng cũ &lt; {minDurationMinutes} phút; đảm bảo tuân thủ các ràng buộc lỗi đang bật.
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-[#475569] dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm bệnh nhân, Mã KCB, máy..."
              className="w-full h-9 pl-9 pr-3 text-xs rounded-lg border border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-950 text-[#0F172A] dark:text-slate-100"
            />
          </div>

          <select
            value={machineFilter}
            onChange={(e) => setMachineFilter(e.target.value)}
            aria-label="Lọc theo máy"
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

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A] dark:text-slate-200 cursor-pointer select-none px-2">
            <input
              type="checkbox"
              checked={onlyNeedsVerify}
              onChange={(e) => setOnlyNeedsVerify(e.target.checked)}
              className="xq-checkbox"
            />
            <span>Chỉ ca cần xác minh ({proposals.filter((p) => p.needsVerification).length})</span>
          </label>
        </div>

        <div className="text-xs font-mono tabular-nums text-[#334155] dark:text-slate-300">
          Đạt ràng buộc: <strong>{verifiedPassCount}/{proposals.length}</strong> · Giả định {minDurationMinutes}p:{' '}
          <strong>{assumedCount}</strong>
        </div>
      </div>

      {/* Proposals Table */}
      {proposals.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-800 rounded-xl p-8 text-center space-y-2">
          <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-600 dark:text-emerald-400" />
          <div className="text-sm font-extrabold text-[#083578] dark:text-slate-100">
            Không có bản ghi nào cần đề xuất điều chỉnh thời gian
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
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap">Máy / Lỗi gốc</th>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap">Khoảng giờ cũ</th>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap">Khoảng giờ đề xuất (Phân tích)</th>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap text-right">Dịch chuyển</th>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap min-w-[260px]">Kiểm tra ràng buộc & Ghi chú</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2EAF2] dark:divide-slate-800">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F4F8FF] dark:hover:bg-slate-800/50 align-top">
                    <td className="py-2.5 px-3 font-mono font-bold tabular-nums whitespace-nowrap">
                      {p.stt}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectPatient(p.recordId)}
                        title="Nhấn để xem bảng thông tin chi tiết và lỗi"
                        className="font-bold text-[#083578] dark:text-sky-300 hover:underline text-left cursor-pointer"
                      >
                        {p.patientName}
                      </button>
                      <div className="font-mono text-[11px] text-[#083578] dark:text-sky-300">
                        {p.maKcb}
                      </div>
                      <div className="text-[11px] text-[#475569] dark:text-slate-400 max-w-[200px] truncate">
                        {p.tenDvkt}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="font-bold text-[#083578] dark:text-sky-300">{p.machine}</div>
                      <div className="font-mono text-[11px] font-bold text-red-700 dark:text-red-400 mt-0.5">
                        {p.errorCodes.join(', ')}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">
                      <div>BĐ: {p.originalStartText}</div>
                      <div>KT: {p.originalEndText}</div>
                      <div className="text-[11px] text-[#475569] dark:text-slate-400">
                        TL cũ: {formatDurationMinutes(p.originalDurationMin)}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">
                      <div className="font-bold text-emerald-700 dark:text-emerald-400">
                        BĐ: {p.proposedStartText}
                      </div>
                      <div className="font-bold text-emerald-700 dark:text-emerald-400">
                        KT: {p.proposedEndText}
                      </div>
                      <div className="text-[11px] mt-0.5">
                        {p.isAssumedMinDuration ? (
                          <span className="inline-flex items-center gap-1 font-sans font-bold text-amber-700 dark:text-amber-400">
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                            <span>Cần xác minh · Giả định {p.analysisDurationMin} phút</span>
                          </span>
                        ) : (
                          <span className="text-[#334155] dark:text-slate-300">
                            Giữ nguyên {p.analysisDurationMin} phút
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold tabular-nums text-right whitespace-nowrap text-[#083578] dark:text-sky-300">
                      {p.shiftMinutes !== null ? `+${p.shiftMinutes}p` : '—'}
                    </td>
                    <td className="py-2.5 px-3 max-w-[360px] space-y-1">
                      <div className="inline-flex items-center gap-1.5 font-bold">
                        {p.verifiedChecks.noNewConflictCreated ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            <span className="text-emerald-700 dark:text-emerald-400">
                              Đạt đủ điều kiện không xung đột
                            </span>
                          </>
                        ) : (
                          <>
                            <AlertTriangle className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0" />
                            <span className="text-red-700 dark:text-red-400">
                              Cần xử lý thủ công
                            </span>
                          </>
                        )}
                      </div>
                      <p className="text-[11px] text-[#334155] dark:text-slate-300 leading-relaxed">
                        {p.analyticalNote}
                      </p>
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
