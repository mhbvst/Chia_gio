import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  SlidersHorizontal,
  UploadCloud,
} from 'lucide-react';
import {
  GS01ColumnMapping,
  GS01FieldKey,
  LoadedWorkbookFile,
  XRayBookColumnMapping,
  XRayBookFieldKey,
} from './types';

interface XRayUploadProps {
  gs01File: LoadedWorkbookFile | null;
  bookFile: LoadedWorkbookFile | null;
  gs01Mapping: GS01ColumnMapping;
  bookMapping: XRayBookColumnMapping;
  gs01Error: string | null;
  bookError: string | null;
  onSelectFile: (kind: 'gs01' | 'xray_book', file: File) => void;
  onChangeSheet: (kind: 'gs01' | 'xray_book', sheetName: string) => void;
  onChangeHeaderRow: (kind: 'gs01' | 'xray_book', headerRowIndex: number) => void;
  onChangeGs01Mapping: (next: GS01ColumnMapping) => void;
  onChangeBookMapping: (next: XRayBookColumnMapping) => void;
  onRunReconciliation: () => void;
  canRun: boolean;
}

const GS01_FIELD_LABELS: Array<{ key: GS01FieldKey; label: string; required?: boolean }> = [
  { key: 'maKcb', label: 'Mã KCB', required: true },
  { key: 'tenDvkt', label: 'Tên DVKT', required: true },
  { key: 'ngayThucHienYl', label: 'Ngày thực hiện YL', required: true },
  { key: 'ngayKetQua', label: 'Ngày kết quả', required: true },
  { key: 'hoTen', label: 'Họ tên người bệnh' },
  { key: 'tuoi', label: 'Tuổi' },
  { key: 'ngayYlenh', label: 'Ngày y lệnh' },
  { key: 'bacSi', label: 'Bác sĩ' },
  { key: 'nguoiThucHien', label: 'Người thực hiện' },
  { key: 'ngayVao', label: 'Ngày vào' },
  { key: 'ngayRa', label: 'Ngày ra' },
  { key: 'stt', label: 'STT' },
];

const BOOK_FIELD_LABELS: Array<{ key: XRayBookFieldKey; label: string; required?: boolean }> = [
  { key: 'maLuotKham', label: 'Mã lượt khám', required: true },
  { key: 'hoTen', label: 'Họ tên người bệnh', required: true },
  { key: 'mayThucHien', label: 'Máy thực hiện', required: true },
  { key: 'tuoi', label: 'Tuổi' },
  { key: 'tenDvkt', label: 'Nội dung / Tên DVKT' },
  { key: 'thoiGianChup', label: 'Thời gian chụp / bắt đầu' },
  { key: 'thoiGianKetThuc', label: 'Thời gian kết thúc' },
  { key: 'nguoiThucHien', label: 'Người thực hiện' },
  { key: 'stt', label: 'STT' },
];

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const XRayUpload: React.FC<XRayUploadProps> = ({
  gs01File,
  bookFile,
  gs01Mapping,
  bookMapping,
  gs01Error,
  bookError,
  onSelectFile,
  onChangeSheet,
  onChangeHeaderRow,
  onChangeGs01Mapping,
  onChangeBookMapping,
  onRunReconciliation,
  canRun,
}) => {
  const gs01InputRef = useRef<HTMLInputElement | null>(null);
  const bookInputRef = useRef<HTMLInputElement | null>(null);
  const [showMappingEditor, setShowMappingEditor] = useState(false);
  const [dragTarget, setDragTarget] = useState<'gs01' | 'xray_book' | null>(null);

  const handleDrop = (kind: 'gs01' | 'xray_book', e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragTarget(null);
    const file = e.dataTransfer.files?.[0];
    if (file) onSelectFile(kind, file);
  };

  const renderUploadCard = (
    kind: 'gs01' | 'xray_book',
    title: string,
    subtitle: string,
    loaded: LoadedWorkbookFile | null,
    errorMsg: string | null,
    inputRef: React.RefObject<HTMLInputElement | null>
  ) => {
    const activeSheet = loaded ? loaded.sheets[loaded.selectedSheet] : null;
    const isDragging = dragTarget === kind;

    return (
      <div className="bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-800 rounded-xl p-4 sm:p-5 flex flex-col justify-between space-y-4">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm sm:text-base font-extrabold text-[#083578] dark:text-slate-100">
              {title}
            </h3>
            {loaded && loaded.status === 'parsed' && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>Đã đọc hợp lệ</span>
              </span>
            )}
          </div>
          <p className="text-xs text-[#475569] dark:text-slate-400">{subtitle}</p>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.xls"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onSelectFile(kind, file);
            e.target.value = '';
          }}
        />

        <div
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragTarget(kind);
          }}
          onDragLeave={() => setDragTarget(null)}
          onDrop={(e) => handleDrop(kind, e)}
          className={`rounded-lg border-2 border-dashed p-5 text-center transition-colors cursor-pointer ${
            isDragging
              ? 'border-[#0D4EA6] bg-[#DCEBFF]/60 dark:border-sky-400 dark:bg-sky-950/40'
              : 'border-[#B6CBE3] dark:border-slate-700 bg-[#F8FBFF] dark:bg-slate-800/40 hover:border-[#0D4EA6] dark:hover:border-sky-500'
          }`}
        >
          <UploadCloud className="w-7 h-7 mx-auto text-[#0D4EA6] dark:text-sky-400 mb-2" />
          <div className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-slate-100">
            {loaded ? 'Nhấn hoặc kéo thả để thay file khác' : 'Chọn file Excel (.xlsx, .xls) hoặc kéo thả vào đây'}
          </div>
          <div className="text-[11px] text-[#475569] dark:text-slate-400 mt-1">
            Xử lý trực tiếp trên trình duyệt · Không gửi dữ liệu bệnh nhân ra ngoài
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-3 py-2.5 text-xs text-red-900 dark:text-red-200"
          >
            <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {loaded && activeSheet && (
          <div className="rounded-lg border border-[#DCE6F2] dark:border-slate-800 bg-[#F4F8FF] dark:bg-slate-800/50 p-3 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <FileSpreadsheet className="w-4 h-4 text-[#0D4EA6] dark:text-sky-400 shrink-0" />
                <span className="font-bold text-[#0F172A] dark:text-slate-100 truncate">
                  {loaded.fileName}
                </span>
              </div>
              <span className="font-mono tabular-nums text-[#475569] dark:text-slate-400 shrink-0">
                {formatFileSize(loaded.fileSizeBytes)} · .{loaded.fileExt}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#334155] dark:text-slate-300 font-mono tabular-nums">
              <span>Số dòng dữ liệu: <strong>{activeSheet.dataRowCount}</strong></span>
              <span>Hàng tiêu đề: <strong>Dòng {activeSheet.headerRowIndex + 1}</strong></span>
              <span>Số cột: <strong>{activeSheet.headers.length}</strong></span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-[#475569] dark:text-slate-400">
                  Sheet dữ liệu
                </span>
                <select
                  value={loaded.selectedSheet}
                  onChange={(e) => onChangeSheet(kind, e.target.value)}
                  className="w-full h-8 px-2 rounded-md border border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-[#0F172A] dark:text-slate-100"
                >
                  {loaded.sheetNames.map((sn) => (
                    <option key={sn} value={sn}>
                      {sn} ({loaded.sheets[sn]?.dataRowCount ?? 0} dòng)
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-[#475569] dark:text-slate-400">
                  Hàng tiêu đề (tự nhận diện)
                </span>
                <select
                  value={activeSheet.headerRowIndex}
                  onChange={(e) => onChangeHeaderRow(kind, Number(e.target.value))}
                  className="w-full h-8 px-2 rounded-md border border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-[#0F172A] dark:text-slate-100"
                >
                  {Array.from(
                    { length: Math.min(25, Math.max(1, activeSheet.totalGridRows)) },
                    (_, idx) => (
                      <option key={idx} value={idx}>
                        Dòng {idx + 1}
                        {idx === activeSheet.detectedHeaderRowIndex ? ' (Gợi ý)' : ''}
                      </option>
                    )
                  )}
                </select>
              </label>
            </div>
          </div>
        )}
      </div>
    );
  };

  const gs01Sheet = gs01File ? gs01File.sheets[gs01File.selectedSheet] : null;
  const bookSheet = bookFile ? bookFile.sheets[bookFile.selectedSheet] : null;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        {renderUploadCard(
          'gs01',
          'File 1: Sổ GS01 (Dữ liệu nghiệp vụ chính)',
          'Chứa toàn bộ chỉ định DVKT; hệ thống tự động lọc đúng dịch vụ chụp X-quang và tách Siêu âm để kiểm tra giao thời gian.',
          gs01File,
          gs01Error,
          gs01InputRef
        )}
        {renderUploadCard(
          'xray_book',
          'File 2: Sổ X-quang (Thông tin bệnh nhân & máy chụp)',
          'Đối chiếu theo Mã lượt khám ↔ Mã KCB để bổ sung tên bệnh nhân và máy thực hiện X-quang.',
          bookFile,
          bookError,
          bookInputRef
        )}
      </div>

      {/* Action & Column Mapping Controls */}
      <div className="bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!gs01File && !bookFile}
            onClick={() => setShowMappingEditor((v) => !v)}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-bold rounded-lg border border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-200 hover:bg-[#DCEBFF] dark:hover:bg-slate-700 disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#0D4EA6] dark:text-sky-400" />
            <span>{showMappingEditor ? 'Ẩn cấu hình ánh xạ cột' : 'Kiểm tra & ánh xạ lại cột'}</span>
          </button>
          <span className="text-xs text-[#475569] dark:text-slate-400">
            Hệ thống tự động nhận diện hàng tiêu đề và ánh xạ cột; bạn có thể điều chỉnh thủ công nếu file mẫu khác tên cột.
          </span>
        </div>

        <button
          type="button"
          disabled={!canRun}
          onClick={onRunReconciliation}
          className="inline-flex items-center gap-2 h-9 px-4 text-xs font-extrabold rounded-lg bg-[#0D4EA6] hover:bg-[#083578] text-white disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>Thực hiện đối soát & phân tích</span>
        </button>
      </div>

      {(() => {
        const missingFields: string[] = [];
        if (gs01Sheet) {
          if (gs01Mapping.maKcb === undefined) missingFields.push('GS01: Mã KCB');
          if (gs01Mapping.tenDvkt === undefined) missingFields.push('GS01: Tên DVKT');
          if (gs01Mapping.ngayThucHienYl === undefined) missingFields.push('GS01: Ngày thực hiện YL');
          if (gs01Mapping.ngayKetQua === undefined) missingFields.push('GS01: Ngày kết quả');
        }
        if (bookSheet) {
          if (bookMapping.maLuotKham === undefined) missingFields.push('Sổ XQ: Mã lượt khám');
          if (bookMapping.mayThucHien === undefined) missingFields.push('Sổ XQ: Máy thực hiện');
          if (bookMapping.hoTen === undefined) missingFields.push('Sổ XQ: Họ tên người bệnh');
        }
        if (missingFields.length === 0) return null;
        return (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-amber-300 dark:border-amber-800/70 bg-amber-50/90 dark:bg-amber-950/30 px-4 py-3 text-xs text-amber-900 dark:text-amber-200"
          >
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <strong>Cảnh báo ánh xạ cột bắt buộc:</strong> Hệ thống chưa nhận diện được cột{' '}
              <span className="font-bold">{missingFields.join(', ')}</span>. Vui lòng chọn đúng{' '}
              <em>Hàng tiêu đề</em> hoặc bấm <strong>Kiểm tra & ánh xạ lại cột</strong> để tránh sai lệch kết quả kiểm tra lỗi thời gian.
            </div>
          </div>
        );
      })()}

      {/* Column Mapping Panel */}
      {showMappingEditor && (gs01Sheet || bookSheet) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {gs01Sheet && (
            <div className="bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-800 rounded-xl p-4 space-y-3">
              <h4 className="text-xs sm:text-sm font-extrabold text-[#083578] dark:text-slate-100">
                Ánh xạ cột — Sổ GS01 ({gs01Sheet.name})
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {GS01_FIELD_LABELS.map((f) => {
                  const val = gs01Mapping[f.key];
                  return (
                    <label key={f.key} className="block space-y-1 text-xs">
                      <span className="font-semibold text-[#334155] dark:text-slate-300">
                        {f.label}
                        {f.required && <span className="text-red-600 dark:text-red-400 ml-0.5">*</span>}
                      </span>
                      <select
                        value={val !== undefined ? String(val) : ''}
                        onChange={(e) => {
                          const next = { ...gs01Mapping };
                          if (e.target.value === '') {
                            delete next[f.key];
                          } else {
                            next[f.key] = Number(e.target.value);
                          }
                          onChangeGs01Mapping(next);
                        }}
                        className="w-full h-8 px-2 rounded-md border border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-[#0F172A] dark:text-slate-100"
                      >
                        <option value="">-- Không chọn --</option>
                        {gs01Sheet.headers.map((h, idx) => (
                          <option key={`${h}-${idx}`} value={idx}>
                            Cột {idx + 1}: {h}
                          </option>
                        ))}
                      </select>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {bookSheet && (
            <div className="bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-800 rounded-xl p-4 space-y-3">
              <h4 className="text-xs sm:text-sm font-extrabold text-[#083578] dark:text-slate-100">
                Ánh xạ cột — Sổ X-quang ({bookSheet.name})
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {BOOK_FIELD_LABELS.map((f) => {
                  const val = bookMapping[f.key];
                  return (
                    <label key={f.key} className="block space-y-1 text-xs">
                      <span className="font-semibold text-[#334155] dark:text-slate-300">
                        {f.label}
                        {f.required && <span className="text-red-600 dark:text-red-400 ml-0.5">*</span>}
                      </span>
                      <select
                        value={val !== undefined ? String(val) : ''}
                        onChange={(e) => {
                          const next = { ...bookMapping };
                          if (e.target.value === '') {
                            delete next[f.key];
                          } else {
                            next[f.key] = Number(e.target.value);
                          }
                          onChangeBookMapping(next);
                        }}
                        className="w-full h-8 px-2 rounded-md border border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-[#0F172A] dark:text-slate-100"
                      >
                        <option value="">-- Không chọn --</option>
                        {bookSheet.headers.map((h, idx) => (
                          <option key={`${h}-${idx}`} value={idx}>
                            Cột {idx + 1}: {h}
                          </option>
                        ))}
                      </select>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
