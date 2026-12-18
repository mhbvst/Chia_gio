export type GS01FieldKey =
  | 'stt'
  | 'maKcb'
  | 'hoTen'
  | 'tuoi'
  | 'tenDvkt'
  | 'ngayYlenh'
  | 'ngayThucHienYl'
  | 'ngayKetQua'
  | 'bacSi'
  | 'nguoiThucHien'
  | 'ngayVao'
  | 'ngayRa';

export type XRayBookFieldKey =
  | 'stt'
  | 'maLuotKham'
  | 'hoTen'
  | 'tuoi'
  | 'mayThucHien'
  | 'tenDvkt'
  | 'thoiGianChup'
  | 'thoiGianKetThuc'
  | 'nguoiThucHien';

export type GS01ColumnMapping = Partial<Record<GS01FieldKey, number>>;
export type XRayBookColumnMapping = Partial<Record<XRayBookFieldKey, number>>;

export interface SheetPreviewData {
  name: string;
  totalGridRows: number;
  detectedHeaderRowIndex: number;
  headerRowIndex: number;
  headers: string[];
  rawGrid: unknown[][];
  dataRowCount: number;
}

export interface LoadedWorkbookFile {
  fileName: string;
  fileSizeBytes: number;
  fileExt: string;
  sheetNames: string[];
  selectedSheet: string;
  sheets: Record<string, SheetPreviewData>;
  status: 'idle' | 'parsed' | 'error';
  errorMessage?: string;
}

export type ServiceCategory = 'xray' | 'ultrasound' | 'other';

export interface ParsedGS01Row {
  rowIndex: number; // 1-based Excel row number
  stt: string;
  maKcb: string;
  maKcbNorm: string;
  hoTen: string;
  tuoi: string;
  tenDvkt: string;
  category: ServiceCategory;
  ngayYlenhText: string;
  ngayYlenhMs: number | null;
  ngayThucHienYlText: string;
  ngayThucHienYlMs: number | null;
  ngayKetQuaText: string;
  ngayKetQuaMs: number | null;
  bacSi: string;
  nguoiThucHien: string;
  ngayVaoText: string;
  ngayVaoMs: number | null;
  ngayRaText: string;
  ngayRaMs: number | null;
}

export interface ParsedXRayBookRow {
  rowIndex: number; // 1-based Excel row number
  stt: string;
  maLuotKham: string;
  maLuotKhamNorm: string;
  hoTen: string;
  tuoi: string;
  mayThucHien: string;
  mayNorm: string;
  tenDvkt: string;
  thoiGianChupText: string;
  thoiGianChupMs: number | null;
  thoiGianKetThucText: string;
  thoiGianKetThucMs: number | null;
  nguoiThucHien: string;
}

export type MatchStatus = 'matched_certain' | 'needs_verification' | 'unmatched';

export type BuiltinErrorCode = 'ERR_1' | 'ERR_2' | 'ERR_3' | 'ERR_4' | 'ERR_5';
export type ErrorCode = string;
export type ErrorSeverity = 'critical' | 'high' | 'medium';

export type ErrorSignalKey =
  | 'duration_under_min'
  | 'duration_over_max'
  | 'same_start_time'
  | 'same_end_time'
  | 'xray_interval_overlap'
  | 'same_machine'
  | 'same_patient_xray'
  | 'ultrasound_overlap'
  | 'missing_book_match';

export interface CustomErrorRule {
  id: string;
  code: string;
  codeLabel: string;
  title: string;
  severity: ErrorSeverity;
  enabled: boolean;
  signals: ErrorSignalKey[];
}

export interface ReconciliationValidationConfig {
  minDurationMinutes: number;
  maxDurationMinutes: number;
  rules: CustomErrorRule[];
}

export interface RuleSummaryStat {
  code: string;
  codeLabel: string;
  title: string;
  severity: ErrorSeverity;
  enabled: boolean;
  signals: ErrorSignalKey[];
  count: number;
}

export interface ReconciliationError {
  id: string;
  code: ErrorCode;
  codeLabel: string;
  title: string;
  severity: ErrorSeverity;
  recordId: string;
  stt: number;
  patientName: string;
  maKcb: string;
  tenDvkt: string;
  machine: string;
  startMs: number | null;
  endMs: number | null;
  startText: string;
  endText: string;
  durationMinutes: number | null;
  relatedSummary: string;
  relatedRecordIds: string[];
  reason: string;
}

export interface UltrasoundOverlapDetail {
  ultrasoundRecordId: string;
  ultrasoundService: string;
  ultrasoundStartMs: number;
  ultrasoundEndMs: number;
  ultrasoundStartText: string;
  ultrasoundEndText: string;
  overlapMinutes: number;
}

export interface ReconciledXRayRecord {
  id: string;
  stt: number;
  gs01RowIndex: number;
  bookRowIndex: number | null;
  hoTen: string;
  tuoi: string;
  maKcb: string;
  maKcbNorm: string;
  tenDvkt: string;
  ngayYlenhText: string;
  ngayYlenhMs: number | null;
  ngayThucHienYlText: string;
  ngayThucHienYlMs: number | null;
  ngayKetQuaText: string;
  ngayKetQuaMs: number | null;
  bacSi: string;
  nguoiThucHien: string;
  ngayVaoText: string;
  ngayVaoMs: number | null;
  ngayRaText: string;
  ngayRaMs: number | null;
  startMs: number | null;
  endMs: number | null;
  startText: string;
  endText: string;
  durationMinutes: number | null;
  durationText: string;
  mayThucHien: string;
  mayNorm: string;
  matchStatus: MatchStatus;
  matchStatusLabel: string;
  matchConfidence: number;
  matchReason: string;
  errors: ReconciliationError[];
  ultrasoundOverlaps: UltrasoundOverlapDetail[];
}

export interface CorrectionProposal {
  id: string;
  recordId: string;
  stt: number;
  patientName: string;
  maKcb: string;
  tenDvkt: string;
  machine: string;
  originalStartMs: number | null;
  originalEndMs: number | null;
  originalStartText: string;
  originalEndText: string;
  originalDurationMin: number | null;
  analysisDurationMin: number;
  isAssumedMinDuration: boolean;
  needsVerification: boolean;
  proposedStartMs: number | null;
  proposedEndMs: number | null;
  proposedStartText: string;
  proposedEndText: string;
  shiftMinutes: number | null;
  errorCodes: ErrorCode[];
  verifiedChecks: {
    noSameMachineStart: boolean;
    noEndCollision: boolean;
    noSameMachineOverlap: boolean;
    noUltrasoundOverlap: boolean;
    noNewConflictCreated: boolean;
  };
  analyticalNote: string;
}

export interface UnmatchedBookEntry {
  bookRowIndex: number;
  stt: string;
  maLuotKham: string;
  hoTen: string;
  tuoi: string;
  mayThucHien: string;
  tenDvkt: string;
  thoiGianChupText: string;
  thoiGianChupMs?: number | null;
  thoiGianKetThucMs?: number | null;
  reason: string;
}

export interface ReconciliationSummary {
  gs01TotalDataRows: number;
  gs01XRayCount: number;
  gs01UltrasoundCount: number;
  gs01OtherServiceCount: number;
  xrayBookCount: number;
  matchedCertainCount: number;
  needsVerificationCount: number;
  unmatchedGs01Count: number;
  unmatchedBookCount: number;
  totalErrorRecords: number;
  totalErrorInstances: number;
  err1Count: number;
  err2Count: number;
  err3Count: number;
  err4Count: number;
  err5Count: number;
  minDurationMinutes: number;
  maxDurationMinutes: number;
  ruleCounts: Record<string, number>;
  ruleStats: RuleSummaryStat[];
  proposalCount: number;
  assumedDurationProposalCount: number;
  machinesDetected: string[];
}

export interface ReconciliationResult {
  xrayRecords: ReconciledXRayRecord[];
  ultrasoundRecords: ParsedGS01Row[];
  errors: ReconciliationError[];
  proposals: CorrectionProposal[];
  unmatchedBook: UnmatchedBookEntry[];
  summary: ReconciliationSummary;
}
