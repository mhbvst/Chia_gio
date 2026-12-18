import React, { useEffect } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  HelpCircle,
  Stethoscope,
  User,
  Wrench,
  X,
} from 'lucide-react';
import {
  CorrectionProposal,
  ParsedGS01Row,
  ReconciledXRayRecord,
} from './types';
import { formatDurationMinutes } from './xrayParser';

interface XRayPatientDetailModalProps {
  record: ReconciledXRayRecord | null;
  proposal: CorrectionProposal | null;
  patientUltrasounds: ParsedGS01Row[];
  relatedRecordsMap: Record<string, ReconciledXRayRecord>;
  minDurationMinutes: number;
  onSelectRecord: (recordId: string) => void;
  onClose: () => void;
}

export const XRayPatientDetailModal: React.FC<XRayPatientDetailModalProps> = ({
  record,
  proposal,
  patientUltrasounds,
  relatedRecordsMap,
  minDurationMinutes,
  onSelectRecord,
  onClose,
}) => {
  useEffect(() => {
    if (!record) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [record, onClose]);

  if (!record) return null;

  const hasErrors = record.errors.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[1px] p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="xray-patient-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[90vh] bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-700 rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-[#C7D6E8] dark:border-slate-800 bg-[#F4F8FF] dark:bg-slate-900 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#475569] dark:text-slate-400">
              <span className="font-mono font-bold tabular-nums text-[#0D4EA6] dark:text-sky-400">
                STT {record.stt}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-bold tabular-nums">Mã KCB: {record.maKcb}</span>
              <span aria-hidden="true">·</span>
              <span>{record.mayThucHien}</span>
            </div>
            <h3
              id="xray-patient-detail-title"
              className="text-base sm:text-lg font-extrabold text-[#083578] dark:text-slate-100 mt-0.5 flex items-center gap-2"
            >
              <User className="w-4 h-4 text-[#0D4EA6] dark:text-sky-400 shrink-0" />
              <span className="truncate">{record.hoTen}</span>
              {record.tuoi && record.tuoi !== '—' && (
                <span className="text-xs font-mono font-semibold text-[#475569] dark:text-slate-400 shrink-0">
                  ({record.tuoi} tuổi)
                </span>
              )}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng thông tin chi tiết"
            className="p-1.5 rounded-lg border border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#334155] dark:text-slate-300 hover:bg-[#DCEBFF] dark:hover:bg-slate-700 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto dual-scroll p-4 sm:p-6 space-y-5 text-xs">
          {/* Status Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-lg border border-[#DCE6F2] dark:border-slate-800 bg-[#F8FBFF] dark:bg-slate-800/40 p-3">
              <div className="text-[11px] font-semibold text-[#475569] dark:text-slate-400">
                Trạng thái đối chiếu
              </div>
              <div className="mt-1 inline-flex items-center gap-1.5 font-extrabold">
                {record.matchStatus === 'matched_certain' ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="text-emerald-700 dark:text-emerald-400">
                      {record.matchStatusLabel}
                    </span>
                  </>
                ) : record.matchStatus === 'needs_verification' ? (
                  <>
                    <HelpCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span className="text-amber-700 dark:text-amber-400">
                      {record.matchStatusLabel}
                    </span>
                  </>
                ) : (
                  <>
                    <AlertOctagon className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
                    <span className="text-red-700 dark:text-red-400">
                      {record.matchStatusLabel}
                    </span>
                  </>
                )}
              </div>
              <div className="text-[11px] text-[#475569] dark:text-slate-400 mt-1">
                {record.matchReason}
              </div>
            </div>

            <div className="rounded-lg border border-[#DCE6F2] dark:border-slate-800 bg-[#F8FBFF] dark:bg-slate-800/40 p-3">
              <div className="text-[11px] font-semibold text-[#475569] dark:text-slate-400">
                Thời gian thực hiện
              </div>
              <div
                className={`font-mono text-base font-extrabold tabular-nums mt-1 ${
                  record.durationMinutes !== null && record.durationMinutes < minDurationMinutes
                    ? 'text-red-700 dark:text-red-400'
                    : 'text-[#083578] dark:text-sky-300'
                }`}
              >
                {record.durationText}
              </div>
              <div className="font-mono text-[11px] tabular-nums text-[#475569] dark:text-slate-400 mt-1">
                {record.startText} → {record.endText}
              </div>
            </div>

            <div className="rounded-lg border border-[#DCE6F2] dark:border-slate-800 bg-[#F8FBFF] dark:bg-slate-800/40 p-3">
              <div className="text-[11px] font-semibold text-[#475569] dark:text-slate-400">
                Tổng hợp lỗi thời gian
              </div>
              <div
                className={`font-mono text-base font-extrabold tabular-nums mt-1 ${
                  hasErrors
                    ? 'text-red-700 dark:text-red-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {hasErrors ? `${record.errors.length} lỗi phát hiện` : 'Không có lỗi'}
              </div>
              <div className="text-[11px] font-mono text-[#475569] dark:text-slate-400 mt-1">
                {hasErrors
                  ? record.errors.map((e) => e.codeLabel).join(', ')
                  : `Đạt ngưỡng ≥ ${minDurationMinutes} phút & không xung đột`}
              </div>
            </div>
          </div>

          {/* Full 17-Field Clinical Details Table */}
          <section className="space-y-2">
            <h4 className="text-xs sm:text-sm font-extrabold text-[#083578] dark:text-slate-100">
              Thông tin chi tiết dịch vụ X-quang
            </h4>
            <div className="rounded-lg border border-[#C7D6E8] dark:border-slate-800 overflow-hidden">
              <table className="w-full border-collapse text-xs">
                <tbody className="divide-y divide-[#E2EAF2] dark:divide-slate-800">
                  <tr>
                    <th className="w-40 py-2 px-3 bg-[#F4F8FF] dark:bg-slate-800/60 font-bold text-left text-[#334155] dark:text-slate-300">
                      Họ tên / Tuổi
                    </th>
                    <td className="py-2 px-3 font-semibold text-[#0F172A] dark:text-slate-100">
                      {record.hoTen} ({record.tuoi})
                    </td>
                    <th className="w-40 py-2 px-3 bg-[#F4F8FF] dark:bg-slate-800/60 font-bold text-left text-[#334155] dark:text-slate-300">
                      Mã KCB
                    </th>
                    <td className="py-2 px-3 font-mono font-bold text-[#083578] dark:text-sky-300">
                      {record.maKcb}
                    </td>
                  </tr>
                  <tr>
                    <th className="py-2 px-3 bg-[#F4F8FF] dark:bg-slate-800/60 font-bold text-left text-[#334155] dark:text-slate-300">
                      Tên DVKT
                    </th>
                    <td colSpan={3} className="py-2 px-3 font-semibold text-[#0F172A] dark:text-slate-100">
                      {record.tenDvkt}
                    </td>
                  </tr>
                  <tr>
                    <th className="py-2 px-3 bg-[#F4F8FF] dark:bg-slate-800/60 font-bold text-left text-[#334155] dark:text-slate-300">
                      Máy thực hiện
                    </th>
                    <td className="py-2 px-3 font-bold text-[#083578] dark:text-sky-300">
                      {record.mayThucHien}
                    </td>
                    <th className="py-2 px-3 bg-[#F4F8FF] dark:bg-slate-800/60 font-bold text-left text-[#334155] dark:text-slate-300">
                      Nguồn dòng Excel
                    </th>
                    <td className="py-2 px-3 font-mono tabular-nums text-[#334155] dark:text-slate-300">
                      GS01: dòng {record.gs01RowIndex}
                      {record.bookRowIndex ? ` · Sổ XQ: dòng ${record.bookRowIndex}` : ' · Chưa có dòng Sổ XQ'}
                    </td>
                  </tr>
                  <tr>
                    <th className="py-2 px-3 bg-[#F4F8FF] dark:bg-slate-800/60 font-bold text-left text-[#334155] dark:text-slate-300">
                      Bác sĩ
                    </th>
                    <td className="py-2 px-3">{record.bacSi}</td>
                    <th className="py-2 px-3 bg-[#F4F8FF] dark:bg-slate-800/60 font-bold text-left text-[#334155] dark:text-slate-300">
                      Người thực hiện
                    </th>
                    <td className="py-2 px-3">{record.nguoiThucHien}</td>
                  </tr>
                  <tr>
                    <th className="py-2 px-3 bg-[#F4F8FF] dark:bg-slate-800/60 font-bold text-left text-[#334155] dark:text-slate-300">
                      Ngày y lệnh
                    </th>
                    <td className="py-2 px-3 font-mono tabular-nums">{record.ngayYlenhText}</td>
                    <th className="py-2 px-3 bg-[#F4F8FF] dark:bg-slate-800/60 font-bold text-left text-[#334155] dark:text-slate-300">
                      Ngày vào / ra
                    </th>
                    <td className="py-2 px-3 font-mono tabular-nums">
                      {record.ngayVaoText} → {record.ngayRaText}
                    </td>
                  </tr>
                  <tr>
                    <th className="py-2 px-3 bg-[#F4F8FF] dark:bg-slate-800/60 font-bold text-left text-[#334155] dark:text-slate-300">
                      Ngày thực hiện YL
                    </th>
                    <td className="py-2 px-3 font-mono font-bold tabular-nums text-[#0F172A] dark:text-slate-100">
                      {record.ngayThucHienYlText}
                    </td>
                    <th className="py-2 px-3 bg-[#F4F8FF] dark:bg-slate-800/60 font-bold text-left text-[#334155] dark:text-slate-300">
                      Ngày kết quả
                    </th>
                    <td className="py-2 px-3 font-mono font-bold tabular-nums text-[#0F172A] dark:text-slate-100">
                      {record.ngayKetQuaText}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Errors Detail Section */}
          <section className="space-y-2">
            <h4 className="text-xs sm:text-sm font-extrabold text-[#083578] dark:text-slate-100 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-[#0D4EA6] dark:text-sky-400" />
              <span>Chi tiết lỗi phát hiện ({record.errors.length})</span>
            </h4>

            {record.errors.length === 0 ? (
              <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/20 px-4 py-3 flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-semibold">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Bản ghi này không phát sinh lỗi thời gian nào.</span>
              </div>
            ) : (
              <div className="rounded-lg border border-red-200 dark:border-red-900/60 overflow-hidden">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="bg-red-50 dark:bg-red-950/40 border-b border-red-200 dark:border-red-900/60 text-red-900 dark:text-red-200">
                    <tr>
                      <th className="py-2 px-3 font-bold whitespace-nowrap">Loại lỗi</th>
                      <th className="py-2 px-3 font-bold whitespace-nowrap">Mức độ</th>
                      <th className="py-2 px-3 font-bold">Nguyên nhân chi tiết</th>
                      <th className="py-2 px-3 font-bold whitespace-nowrap">Bản ghi liên quan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-red-100 dark:divide-red-950/50 bg-white dark:bg-slate-900">
                    {record.errors.map((err) => (
                      <tr key={err.id} className="align-top">
                        <td className="py-2.5 px-3 whitespace-nowrap font-bold text-red-700 dark:text-red-400">
                          <div>{err.codeLabel}</div>
                          <div className="text-[11px] font-semibold text-[#334155] dark:text-slate-300">
                            {err.title}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap font-bold">
                          <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-400">
                            <AlertOctagon className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {err.severity === 'critical'
                                ? 'Nghiêm trọng'
                                : err.severity === 'high'
                                ? 'Cao'
                                : 'Trung bình'}
                            </span>
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-[#0F172A] dark:text-slate-200 leading-relaxed">
                          {err.reason}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {err.relatedRecordIds.length > 0 ? (
                            <div className="flex flex-col items-start gap-1">
                              {err.relatedRecordIds.map((rid) => {
                                const rel = relatedRecordsMap[rid];
                                if (!rel) {
                                  return (
                                    <span key={rid} className="text-[11px] text-[#475569] dark:text-slate-400">
                                      {err.relatedSummary}
                                    </span>
                                  );
                                }
                                return (
                                  <button
                                    key={rid}
                                    type="button"
                                    onClick={() => onSelectRecord(rel.id)}
                                    className="text-left font-bold text-[#0D4EA6] dark:text-sky-400 hover:underline cursor-pointer"
                                    title="Nhấn để xem chi tiết bệnh nhân liên quan"
                                  >
                                    {rel.hoTen} ({rel.maKcb})
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <span className="text-[#475569] dark:text-slate-400">{err.relatedSummary}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Same-patient Ultrasound Check (if any in GS01) */}
          {patientUltrasounds.length > 0 && (
            <section className="space-y-2">
              <h4 className="text-xs sm:text-sm font-extrabold text-[#083578] dark:text-slate-100 flex items-center gap-1.5">
                <Stethoscope className="w-4 h-4 text-[#0D4EA6] dark:text-sky-400" />
                <span>Dịch vụ Siêu âm cùng Mã KCB trong GS01 ({patientUltrasounds.length})</span>
              </h4>
              <div className="rounded-lg border border-[#C7D6E8] dark:border-slate-800 overflow-hidden">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="bg-[#EEF4FB] dark:bg-slate-800 border-b border-[#C7D6E8] dark:border-slate-700 text-[#083578] dark:text-slate-200">
                    <tr>
                      <th className="py-2 px-3 font-bold">Dịch vụ Siêu âm</th>
                      <th className="py-2 px-3 font-bold">Bắt đầu</th>
                      <th className="py-2 px-3 font-bold">Kết thúc</th>
                      <th className="py-2 px-3 font-bold">Đối chiếu với X-quang</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2EAF2] dark:divide-slate-800">
                    {patientUltrasounds.map((us) => {
                      const ov = record.ultrasoundOverlaps.find(
                        (u) => u.ultrasoundRecordId === `us-${us.rowIndex}`
                      );
                      return (
                        <tr key={`modal-us-${us.rowIndex}`}>
                          <td className="py-2 px-3 font-semibold">{us.tenDvkt}</td>
                          <td className="py-2 px-3 font-mono tabular-nums">{us.ngayThucHienYlText || '—'}</td>
                          <td className="py-2 px-3 font-mono tabular-nums">{us.ngayKetQuaText || '—'}</td>
                          <td className="py-2 px-3 font-bold">
                            {ov ? (
                              <span className="text-red-700 dark:text-red-400">
                                Giao {ov.overlapMinutes} phút (Lỗi 5)
                              </span>
                            ) : (
                              <span className="text-emerald-700 dark:text-emerald-400">
                                Không trùng giờ
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Analytical Proposal Section (if record has errors) */}
          {proposal && (
            <section className="space-y-2">
              <h4 className="text-xs sm:text-sm font-extrabold text-[#083578] dark:text-slate-100 flex items-center gap-1.5">
                <Wrench className="w-4 h-4 text-[#0D4EA6] dark:text-sky-400" />
                <span>Đề xuất khắc phục phân tích (Không sửa dữ liệu gốc)</span>
              </h4>
              <div className="rounded-lg border border-[#B6CBE3] dark:border-slate-700 bg-[#F4F8FF] dark:bg-slate-800/50 p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                    <Clock className="w-4 h-4 shrink-0" />
                    <span>
                      Đề xuất: {proposal.proposedStartText} → {proposal.proposedEndText}
                    </span>
                    {proposal.shiftMinutes !== null && (
                      <span className="text-[#083578] dark:text-sky-300">
                        (+{proposal.shiftMinutes} phút)
                      </span>
                    )}
                  </div>
                  <div className="font-bold">
                    {proposal.isAssumedMinDuration ? (
                      <span className="text-amber-700 dark:text-amber-400">
                        Cần xác minh · Giả định {formatDurationMinutes(proposal.analysisDurationMin)}
                      </span>
                    ) : (
                      <span className="text-[#334155] dark:text-slate-300">
                        Giữ nguyên {formatDurationMinutes(proposal.analysisDurationMin)}
                      </span>
                    )}
                  </div>
                </div>
                <p className="text-[#334155] dark:text-slate-300 leading-relaxed">
                  {proposal.analyticalNote}
                </p>
              </div>
            </section>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-4 sm:px-6 py-3 border-t border-[#C7D6E8] dark:border-slate-800 bg-[#F8FBFF] dark:bg-slate-900 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 text-xs font-bold rounded-lg bg-[#0D4EA6] hover:bg-[#083578] text-white transition-colors cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
