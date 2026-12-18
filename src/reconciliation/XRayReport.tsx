import React from 'react';
import { FileSpreadsheet } from 'lucide-react';
import { ReconciliationResult } from './types';
import { exportReconciliationExcel, ReconciliationReportKind } from './xrayExporter';

interface XRayReportProps {
  result: ReconciliationResult;
  gs01FileName: string;
  bookFileName: string;
  onNotify: (type: 'info' | 'error' | 'success', message: string) => void;
}

const REPORT_EXPORTS: Array<{
  kind: ReconciliationReportKind;
  title: string;
  desc: string;
}> = [
  {
    kind: 'patients',
    title: 'Danh sách bệnh nhân X-quang',
    desc: 'Đầy đủ 17 cột nghiệp vụ, thông tin bệnh nhân & máy thực hiện và trạng thái đối chiếu.',
  },
  {
    kind: 'errors',
    title: 'Danh sách các lỗi theo bộ lọc đang áp dụng',
    desc: 'Chi tiết toàn bộ lỗi thời gian và cảnh báo tùy chỉnh theo tổ hợp dấu hiệu đã thiết lập.',
  },
  {
    kind: 'ultrasound',
    title: 'Danh sách đối chiếu siêu âm',
    desc: 'So sánh thời gian chụp X-quang và Siêu âm trên cùng bệnh nhân có cùng Mã KCB.',
  },
  {
    kind: 'proposals',
    title: 'Danh sách đề xuất khắc phục',
    desc: 'Khoảng thời gian đề xuất phân tích không xung đột kèm đánh dấu ca cần xác minh thời lượng.',
  },
  {
    kind: 'unmatched',
    title: 'Danh sách dữ liệu chưa đối chiếu',
    desc: 'Các bản ghi GS01 cần xác minh/chưa khớp và các lượt trong sổ X-quang chưa có trên GS01.',
  },
  {
    kind: 'summary',
    title: 'Báo cáo tổng hợp',
    desc: 'Bảng chỉ số tổng kết số liệu lọc, kết quả ghép cặp, thống kê theo từng loại cảnh báo và máy chụp.',
  },
];

export const XRayReport: React.FC<XRayReportProps> = ({
  result,
  gs01FileName,
  bookFileName,
  onNotify,
}) => {
  const s = result.summary;
  const activeRuleCount = s.ruleStats?.filter((r) => r.enabled).length ?? 4;

  const handleExport = (kind: ReconciliationReportKind) => {
    try {
      const { fileName } = exportReconciliationExcel({
        kind,
        result,
        gs01FileName,
        bookFileName,
      });
      onNotify('success', `Đã xuất file Excel báo cáo: ${fileName}`);
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Không thể xuất file Excel báo cáo đối soát.'
      );
    }
  };

  return (
    <div className="space-y-4">
      {/* Summary KPI Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-bold text-[#475569] dark:text-slate-400">
            Dịch vụ X-quang (GS01)
          </div>
          <div className="font-mono text-2xl font-extrabold tabular-nums text-[#083578] dark:text-sky-300 mt-1.5">
            {s.gs01XRayCount}
          </div>
          <div className="text-xs text-[#475569] dark:text-slate-400 mt-2 font-mono tabular-nums">
            Trong {s.gs01TotalDataRows} dòng GS01 · {s.gs01UltrasoundCount} Siêu âm
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-bold text-[#475569] dark:text-slate-400">
            Kết quả đối chiếu Sổ X-quang
          </div>
          <div className="font-mono text-2xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400 mt-1.5">
            {s.matchedCertainCount}
          </div>
          <div className="text-xs text-[#475569] dark:text-slate-400 mt-2 font-mono tabular-nums">
            Xác minh: {s.needsVerificationCount} · Chưa khớp: {s.unmatchedGs01Count + s.unmatchedBookCount}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-bold text-[#475569] dark:text-slate-400">
            Lỗi phát hiện ({activeRuleCount} loại cảnh báo)
          </div>
          <div
            className={`font-mono text-2xl font-extrabold tabular-nums mt-1.5 ${
              s.totalErrorInstances > 0
                ? 'text-red-700 dark:text-red-400'
                : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {s.totalErrorInstances}
          </div>
          <div className="text-xs text-[#475569] dark:text-slate-400 mt-2 font-mono tabular-nums">
            Trên {s.totalErrorRecords} bản ghi X-quang
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-bold text-[#475569] dark:text-slate-400">
            Phương án khắc phục phân tích
          </div>
          <div className="font-mono text-2xl font-extrabold tabular-nums text-[#0D4EA6] dark:text-sky-400 mt-1.5">
            {s.proposalCount}
          </div>
          <div className="text-xs text-[#475569] dark:text-slate-400 mt-2 font-mono tabular-nums">
            Giả định {s.minDurationMinutes}p cần xác minh: {s.assumedDurationProposalCount} ca
          </div>
        </div>
      </section>

      {/* Full Workbook Export Bar */}
      <div className="bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-800 rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm sm:text-base font-extrabold text-[#083578] dark:text-slate-100">
            Xuất bộ báo cáo Excel đối soát X-quang (.xlsx)
          </h3>
          <p className="text-xs text-[#475569] dark:text-slate-400 mt-0.5">
            Tải toàn bộ 6 sheet trong một file tổng hợp hoặc tải từng danh sách chuyên biệt.
          </p>
        </div>

        <button
          type="button"
          onClick={() => handleExport('all')}
          className="inline-flex items-center gap-2 h-9 px-4 text-xs font-extrabold rounded-lg bg-[#0D4EA6] hover:bg-[#083578] text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>Xuất toàn bộ 6 sheet (.xlsx)</span>
        </button>
      </div>

      {/* 6 Individual Report Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
        {REPORT_EXPORTS.map((item) => (
          <div
            key={item.kind}
            className="bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3"
          >
            <div>
              <h4 className="text-sm font-extrabold text-[#083578] dark:text-slate-100">
                {item.title}
              </h4>
              <p className="text-xs text-[#475569] dark:text-slate-400 mt-1 leading-relaxed">
                {item.desc}
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={() => handleExport(item.kind)}
                className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-bold rounded-lg border border-[#B6CBE3] dark:border-slate-700 bg-[#F4F8FF] dark:bg-slate-800 text-[#083578] dark:text-sky-300 hover:bg-[#DCEBFF] dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Tải file Excel</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
