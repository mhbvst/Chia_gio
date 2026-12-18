import {
  GS01ColumnMapping,
  LoadedWorkbookFile,
  ParsedGS01Row,
  ReconciledXRayRecord,
  ReconciliationResult,
  ReconciliationSummary,
  ReconciliationValidationConfig,
  RuleSummaryStat,
  UnmatchedBookEntry,
  XRayBookColumnMapping,
} from './types';
import { DEFAULT_VALIDATION_CONFIG } from './errorRules';
import { extractGS01Rows, extractXRayBookRows } from './xrayParser';
import { matchGS01WithXRayBook } from './xrayMatcher';
import { validateReconciledRecords } from './xrayValidator';
import { buildCorrectionProposals } from './xrayScheduler';

function buildSummary(params: {
  gs01TotalDataRows: number;
  gs01XRayCount: number;
  gs01UltrasoundCount: number;
  gs01OtherServiceCount: number;
  xrayBookCount: number;
  reconciled: ReconciledXRayRecord[];
  ultrasoundRecords: ParsedGS01Row[];
  unmatchedBook: UnmatchedBookEntry[];
  validationConfig: ReconciliationValidationConfig;
}): ReconciliationResult {
  const {
    gs01TotalDataRows,
    gs01XRayCount,
    gs01UltrasoundCount,
    gs01OtherServiceCount,
    xrayBookCount,
    reconciled,
    ultrasoundRecords,
    unmatchedBook,
    validationConfig,
  } = params;

  const errors = validateReconciledRecords(
    reconciled,
    ultrasoundRecords,
    validationConfig
  );
  const proposals = buildCorrectionProposals(
    reconciled,
    ultrasoundRecords,
    validationConfig
  );

  const matchedCertainCount = reconciled.filter(
    (r) => r.matchStatus === 'matched_certain'
  ).length;
  const needsVerificationCount = reconciled.filter(
    (r) => r.matchStatus === 'needs_verification'
  ).length;
  const unmatchedGs01Count = reconciled.filter(
    (r) => r.matchStatus === 'unmatched'
  ).length;

  const errorRecordSet = new Set(errors.map((e) => e.recordId));
  const machinesDetected = Array.from(
    new Set(
      reconciled
        .map((r) => r.mayThucHien)
        .filter((m) => Boolean(m) && m !== 'Chưa xác định')
    )
  ).sort((a, b) => a.localeCompare(b, 'vi'));

  const ruleCounts: Record<string, number> = {};
  for (const rule of validationConfig.rules) {
    ruleCounts[rule.code] = 0;
  }
  for (const e of errors) {
    ruleCounts[e.code] = (ruleCounts[e.code] ?? 0) + 1;
  }

  const ruleStats: RuleSummaryStat[] = validationConfig.rules.map((rule) => ({
    code: rule.code,
    codeLabel: rule.codeLabel,
    title: rule.title,
    severity: rule.severity,
    enabled: rule.enabled,
    signals: rule.signals,
    count: ruleCounts[rule.code] ?? 0,
  }));

  const summary: ReconciliationSummary = {
    gs01TotalDataRows,
    gs01XRayCount,
    gs01UltrasoundCount,
    gs01OtherServiceCount,
    xrayBookCount,
    matchedCertainCount,
    needsVerificationCount,
    unmatchedGs01Count,
    unmatchedBookCount: unmatchedBook.length,
    totalErrorRecords: errorRecordSet.size,
    totalErrorInstances: errors.length,
    err1Count: ruleCounts['ERR_1'] ?? 0,
    err2Count: ruleCounts['ERR_2'] ?? 0,
    err3Count: ruleCounts['ERR_3'] ?? 0,
    err4Count: ruleCounts['ERR_4'] ?? 0,
    err5Count: ruleCounts['ERR_5'] ?? 0,
    minDurationMinutes: validationConfig.minDurationMinutes,
    maxDurationMinutes: validationConfig.maxDurationMinutes,
    ruleCounts,
    ruleStats,
    proposalCount: proposals.length,
    assumedDurationProposalCount: proposals.filter((p) => p.isAssumedMinDuration).length,
    machinesDetected,
  };

  return {
    xrayRecords: reconciled,
    ultrasoundRecords,
    errors,
    proposals,
    unmatchedBook,
    summary,
  };
}

export function runReconciliationPipeline(params: {
  gs01File: LoadedWorkbookFile;
  bookFile: LoadedWorkbookFile;
  gs01Mapping: GS01ColumnMapping;
  bookMapping: XRayBookColumnMapping;
  validationConfig?: ReconciliationValidationConfig;
}): ReconciliationResult {
  const {
    gs01File,
    bookFile,
    gs01Mapping,
    bookMapping,
    validationConfig = DEFAULT_VALIDATION_CONFIG,
  } = params;

  const gs01Sheet = gs01File.sheets[gs01File.selectedSheet];
  const bookSheet = bookFile.sheets[bookFile.selectedSheet];

  if (!gs01Sheet) {
    throw new Error('Không tìm thấy sheet dữ liệu của file Sổ GS01.');
  }
  if (!bookSheet) {
    throw new Error('Không tìm thấy sheet dữ liệu của file Sổ X-quang.');
  }

  const gs01Rows = extractGS01Rows(gs01Sheet, gs01Mapping);
  const xrayBookRows = extractXRayBookRows(bookSheet, bookMapping);

  const gs01XRayRows = gs01Rows.filter((r) => r.category === 'xray');
  const ultrasoundRecords = gs01Rows.filter((r) => r.category === 'ultrasound');
  const otherServiceCount = gs01Rows.length - gs01XRayRows.length - ultrasoundRecords.length;

  const { reconciled, unmatchedBook } = matchGS01WithXRayBook(gs01XRayRows, xrayBookRows);

  return buildSummary({
    gs01TotalDataRows: gs01Rows.length,
    gs01XRayCount: gs01XRayRows.length,
    gs01UltrasoundCount: ultrasoundRecords.length,
    gs01OtherServiceCount: otherServiceCount,
    xrayBookCount: xrayBookRows.length,
    reconciled,
    ultrasoundRecords,
    unmatchedBook,
    validationConfig,
  });
}

export function recalculateReconciliationValidation(
  prevResult: ReconciliationResult,
  validationConfig: ReconciliationValidationConfig
): ReconciliationResult {
  const clonedRecords = prevResult.xrayRecords.map((r) => ({
    ...r,
    errors: [],
    ultrasoundOverlaps: [],
  }));

  return buildSummary({
    gs01TotalDataRows: prevResult.summary.gs01TotalDataRows,
    gs01XRayCount: prevResult.summary.gs01XRayCount,
    gs01UltrasoundCount: prevResult.summary.gs01UltrasoundCount,
    gs01OtherServiceCount: prevResult.summary.gs01OtherServiceCount,
    xrayBookCount: prevResult.summary.xrayBookCount,
    reconciled: clonedRecords,
    ultrasoundRecords: prevResult.ultrasoundRecords,
    unmatchedBook: prevResult.unmatchedBook,
    validationConfig,
  });
}
