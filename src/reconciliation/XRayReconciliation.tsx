import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckSquare,
  FileSpreadsheet,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
  Wrench,
} from 'lucide-react';
import {
  GS01ColumnMapping,
  LoadedWorkbookFile,
  ReconciledXRayRecord,
  ReconciliationResult,
  ReconciliationValidationConfig,
  XRayBookColumnMapping,
} from './types';
import {
  autoMapGS01Columns,
  autoMapXRayBookColumns,
  parseExcelWorkbookFile,
  updateSheetHeaderRow,
} from './xrayParser';
import { loadValidationConfig, saveValidationConfig } from './errorRules';
import {
  recalculateReconciliationValidation,
  runReconciliationPipeline,
} from './reconciliationEngine';
import { XRayUpload } from './XRayUpload';
import { XRayPatientList } from './XRayPatientList';
import { XRayErrorAnalysis } from './XRayErrorAnalysis';
import { XRayCorrection } from './XRayCorrection';
import { XRayReport } from './XRayReport';
import { XRayPatientDetailModal } from './XRayPatientDetailModal';
import { XRayRuleSettingsPanel } from './XRayRuleSettingsPanel';

interface XRayReconciliationProps {
  onNotify: (type: 'info' | 'error' | 'success', message: string) => void;
}

type ReconciliationTabId = 'upload' | 'patients' | 'errors' | 'correction' | 'report';

export const XRayReconciliation: React.FC<XRayReconciliationProps> = ({ onNotify }) => {
  const [activeTab, setActiveTab] = useState<ReconciliationTabId>('upload');

  const [gs01File, setGs01File] = useState<LoadedWorkbookFile | null>(null);
  const [bookFile, setBookFile] = useState<LoadedWorkbookFile | null>(null);
  const [gs01Mapping, setGs01Mapping] = useState<GS01ColumnMapping>({});
  const [bookMapping, setBookMapping] = useState<XRayBookColumnMapping>({});
  const [gs01Error, setGs01Error] = useState<string | null>(null);
  const [bookError, setBookError] = useState<string | null>(null);

  const [validationConfig, setValidationConfig] = useState<ReconciliationValidationConfig>(() =>
    loadValidationConfig()
  );
  const [showHeaderSettings, setShowHeaderSettings] = useState(false);

  const [result, setResult] = useState<ReconciliationResult | null>(null);
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);

  const handleChangeValidationConfig = (next: ReconciliationValidationConfig) => {
    setValidationConfig(next);
    saveValidationConfig(next);
    setResult((prev) => (prev ? recalculateReconciliationValidation(prev, next) : prev));
  };

  const handleSavedValidationConfig = (saved: ReconciliationValidationConfig) => {
    onNotify(
      'success',
      `Đã lưu cài đặt thời gian (≥ ${saved.minDurationMinutes} phút) và ${saved.rules.filter((r) => r.enabled).length} loại cảnh báo lỗi.`
    );
  };

  const recordsById = useMemo(() => {
    const map: Record<string, ReconciledXRayRecord> = {};
    if (result) {
      for (const r of result.xrayRecords) {
        map[r.id] = r;
      }
    }
    return map;
  }, [result]);

  const selectedRecord = selectedRecordId ? recordsById[selectedRecordId] || null : null;
  const selectedProposal = useMemo(() => {
    if (!selectedRecord || !result) return null;
    return result.proposals.find((p) => p.recordId === selectedRecord.id) || null;
  }, [selectedRecord, result]);
  const selectedPatientUltrasounds = useMemo(() => {
    if (!selectedRecord || !result || !selectedRecord.maKcbNorm) return [];
    return result.ultrasoundRecords.filter((u) => u.maKcbNorm === selectedRecord.maKcbNorm);
  }, [selectedRecord, result]);

  const handleSelectFile = async (kind: 'gs01' | 'xray_book', file: File) => {
    try {
      if (kind === 'gs01') setGs01Error(null);
      else setBookError(null);

      const parsed = await parseExcelWorkbookFile(file, kind);
      if (kind === 'gs01') {
        setGs01File(parsed.workbook);
        setGs01Mapping(parsed.gs01Mapping || {});
      } else {
        setBookFile(parsed.workbook);
        setBookMapping(parsed.bookMapping || {});
      }
      setResult(null);
      onNotify('success', `Đã đọc thành công file ${file.name}.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể đọc file Excel.';
      if (kind === 'gs01') {
        setGs01File(null);
        setGs01Error(msg);
      } else {
        setBookFile(null);
        setBookError(msg);
      }
      onNotify('error', msg);
    }
  };

  const handleChangeSheet = (kind: 'gs01' | 'xray_book', sheetName: string) => {
    if (kind === 'gs01' && gs01File) {
      const sheet = gs01File.sheets[sheetName];
      if (!sheet) return;
      setGs01File({ ...gs01File, selectedSheet: sheetName });
      setGs01Mapping(autoMapGS01Columns(sheet.headers));
      setResult(null);
    } else if (kind === 'xray_book' && bookFile) {
      const sheet = bookFile.sheets[sheetName];
      if (!sheet) return;
      setBookFile({ ...bookFile, selectedSheet: sheetName });
      setBookMapping(autoMapXRayBookColumns(sheet.headers));
      setResult(null);
    }
  };

  const handleChangeHeaderRow = (kind: 'gs01' | 'xray_book', headerRowIndex: number) => {
    if (kind === 'gs01' && gs01File) {
      const current = gs01File.sheets[gs01File.selectedSheet];
      if (!current) return;
      const updated = updateSheetHeaderRow(current, headerRowIndex);
      setGs01File({
        ...gs01File,
        sheets: { ...gs01File.sheets, [gs01File.selectedSheet]: updated },
      });
      setGs01Mapping(autoMapGS01Columns(updated.headers));
      setResult(null);
    } else if (kind === 'xray_book' && bookFile) {
      const current = bookFile.sheets[bookFile.selectedSheet];
      if (!current) return;
      const updated = updateSheetHeaderRow(current, headerRowIndex);
      setBookFile({
        ...bookFile,
        sheets: { ...bookFile.sheets, [bookFile.selectedSheet]: updated },
      });
      setBookMapping(autoMapXRayBookColumns(updated.headers));
      setResult(null);
    }
  };

  const handleRunReconciliation = () => {
    if (!gs01File || !bookFile) {
      onNotify('error', 'Vui lòng tải lên đầy đủ cả 2 file: Sổ GS01 và Sổ X-quang.');
      return;
    }
    if (gs01Mapping.maKcb === undefined || gs01Mapping.tenDvkt === undefined) {
      onNotify('error', 'Vui lòng kiểm tra ánh xạ cột Mã KCB và Tên DVKT trên Sổ GS01.');
      return;
    }
    if (bookMapping.maLuotKham === undefined || bookMapping.mayThucHien === undefined) {
      onNotify('error', 'Vui lòng kiểm tra ánh xạ cột Mã lượt khám và Máy thực hiện trên Sổ X-quang.');
      return;
    }

    try {
      const computed = runReconciliationPipeline({
        gs01File,
        bookFile,
        gs01Mapping,
        bookMapping,
        validationConfig,
      });
      setResult(computed);
      setActiveTab('patients');
      onNotify(
        'success',
        `Đối soát xong ${computed.summary.gs01XRayCount} ca X-quang (${computed.summary.totalErrorInstances} lỗi phát hiện).`
      );
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Có lỗi xảy ra khi phân tích dữ liệu đối soát.'
      );
    }
  };

  const handleClearSession = () => {
    setGs01File(null);
    setBookFile(null);
    setGs01Mapping({});
    setBookMapping({});
    setGs01Error(null);
    setBookError(null);
    setResult(null);
    setSelectedRecordId(null);
    setActiveTab('upload');
    onNotify('info', 'Đã xóa toàn bộ dữ liệu bệnh nhân và kết quả đối soát khỏi phiên làm việc.');
  };

  const hasSessionData = Boolean(gs01File || bookFile || result);

  const tabs: Array<{
    id: ReconciliationTabId;
    label: string;
    icon: React.ReactNode;
    disabled?: boolean;
    count?: number;
  }> = [
    {
      id: 'upload',
      label: 'Tải file & Ánh xạ',
      icon: <Upload className="w-3.5 h-3.5" />,
    },
    {
      id: 'patients',
      label: 'Danh sách X-quang',
      icon: <CheckSquare className="w-3.5 h-3.5" />,
      disabled: !result,
      count: result?.summary.gs01XRayCount,
    },
    {
      id: 'errors',
      label: 'Phân tích lỗi',
      icon: <AlertTriangle className="w-3.5 h-3.5" />,
      disabled: !result,
      count: result?.summary.totalErrorInstances,
    },
    {
      id: 'correction',
      label: 'Đề xuất khắc phục',
      icon: <Wrench className="w-3.5 h-3.5" />,
      disabled: !result,
      count: result?.summary.proposalCount,
    },
    {
      id: 'report',
      label: 'Báo cáo & Xuất Excel',
      icon: <FileSpreadsheet className="w-3.5 h-3.5" />,
      disabled: !result,
    },
  ];

  return (
    <div className="max-w-[1360px] mx-auto space-y-4">
      {/* Header & Session Security Controls */}
      <section className="bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#475569] dark:text-slate-400">
              <span className="inline-flex items-center gap-1 text-[#0D4EA6] dark:text-sky-400">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>Xử lý cục bộ trên trình duyệt</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>Không lưu dữ liệu bệnh nhân lâu dài</span>
              {result && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {result.summary.gs01XRayCount} ca X-quang / {result.summary.totalErrorInstances} lỗi
                  </span>
                </>
              )}
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-[#083578] dark:text-slate-100 mt-0.5">
              Đối soát & Kiểm tra Dịch vụ X-quang (GS01 ↔ Sổ X-quang)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowHeaderSettings((v) => !v)}
              className={`inline-flex items-center gap-1.5 h-9 px-3 text-xs font-bold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                showHeaderSettings
                  ? 'border-[#0D4EA6] bg-[#0D4EA6] text-white'
                  : 'border-[#B6CBE3] dark:border-slate-700 bg-[#EEF4FB] dark:bg-slate-800 text-[#083578] dark:text-sky-300 hover:bg-[#DCEBFF] dark:hover:bg-slate-700'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>
                TG & Bộ lọc lỗi (≥ {validationConfig.minDurationMinutes}p ·{' '}
                {validationConfig.rules.filter((r) => r.enabled).length} luật)
              </span>
            </button>
            {gs01File && bookFile && (
              <button
                type="button"
                onClick={handleRunReconciliation}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-bold rounded-lg bg-[#0D4EA6] hover:bg-[#083578] text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{result ? 'Phân tích lại' : 'Chạy đối soát'}</span>
              </button>
            )}
            <button
              type="button"
              disabled={!hasSessionData}
              onClick={handleClearSession}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-bold rounded-lg border border-red-300 dark:border-red-800/80 bg-white dark:bg-slate-800 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Xóa dữ liệu phiên làm việc</span>
            </button>
          </div>
        </div>

        {/* Navigation Sub-tabs */}
        <div
          className="pt-3 border-t border-[#E2EAF2] dark:border-slate-800 flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="Các bước đối soát X-quang"
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                disabled={tab.disabled}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed ${
                  isActive
                    ? 'bg-[#0D4EA6] text-white'
                    : 'bg-[#EEF4FB] dark:bg-slate-800 text-[#0F172A] dark:text-slate-200 hover:bg-[#DCEBFF] dark:hover:bg-slate-700'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`font-mono tabular-nums ${
                      isActive ? 'text-sky-100' : 'text-[#083578] dark:text-sky-300'
                    }`}
                  >
                    ({tab.count})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {showHeaderSettings && (
        <XRayRuleSettingsPanel
          config={validationConfig}
          onChangeConfig={handleChangeValidationConfig}
          onSaveSuccess={handleSavedValidationConfig}
          onClose={() => setShowHeaderSettings(false)}
        />
      )}

      {/* Active Sub-View */}
      {activeTab === 'upload' && (
        <XRayUpload
          gs01File={gs01File}
          bookFile={bookFile}
          gs01Mapping={gs01Mapping}
          bookMapping={bookMapping}
          gs01Error={gs01Error}
          bookError={bookError}
          onSelectFile={(kind, file) => void handleSelectFile(kind, file)}
          onChangeSheet={handleChangeSheet}
          onChangeHeaderRow={handleChangeHeaderRow}
          onChangeGs01Mapping={(next) => {
            setGs01Mapping(next);
            setResult(null);
          }}
          onChangeBookMapping={(next) => {
            setBookMapping(next);
            setResult(null);
          }}
          onRunReconciliation={handleRunReconciliation}
          canRun={Boolean(gs01File && bookFile)}
        />
      )}

      {activeTab === 'patients' && result && (
        <XRayPatientList
          records={result.xrayRecords}
          unmatchedBook={result.unmatchedBook}
          machines={result.summary.machinesDetected}
          onSelectPatient={(recordId) => setSelectedRecordId(recordId)}
        />
      )}

      {activeTab === 'errors' && result && (
        <XRayErrorAnalysis
          errors={result.errors}
          records={result.xrayRecords}
          machines={result.summary.machinesDetected}
          validationConfig={validationConfig}
          onChangeValidationConfig={handleChangeValidationConfig}
          onSaveValidationSuccess={handleSavedValidationConfig}
          onSelectPatient={(recordId) => setSelectedRecordId(recordId)}
        />
      )}

      {activeTab === 'correction' && result && (
        <XRayCorrection
          proposals={result.proposals}
          machines={result.summary.machinesDetected}
          minDurationMinutes={validationConfig.minDurationMinutes}
          onSelectPatient={(recordId) => setSelectedRecordId(recordId)}
        />
      )}

      {activeTab === 'report' && result && (
        <XRayReport
          result={result}
          gs01FileName={gs01File?.fileName || 'GS01'}
          bookFileName={bookFile?.fileName || 'So_X_quang'}
          onNotify={onNotify}
        />
      )}

      <XRayPatientDetailModal
        record={selectedRecord}
        proposal={selectedProposal}
        patientUltrasounds={selectedPatientUltrasounds}
        relatedRecordsMap={recordsById}
        minDurationMinutes={validationConfig.minDurationMinutes}
        onSelectRecord={(rid) => setSelectedRecordId(rid)}
        onClose={() => setSelectedRecordId(null)}
      />
    </div>
  );
};
