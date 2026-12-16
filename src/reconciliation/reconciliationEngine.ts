import {
  GS01ColumnMapping,
  LoadedWorkbookFile,
  ReconciliationResult,
  XRayBookColumnMapping,
} from './types';
import { extractGS01Rows, extractXRayBookRows } from './xrayParser';
import { matchGS01WithXRayBook } from './xrayMatcher';
import { validateReconciledRecords } from './xrayValidator';
import { buildCorrectionProposals } from './xrayScheduler';

export function runReconciliationPipeline(params: {
  gs01File: LoadedWorkbookFile;
  bookFile: LoadedWorkbookFile;
  gs01Mapping: GS01ColumnMapping;
  bookMapping: XRayBookColumnMapping;
}): ReconciliationResult {
  const { gs01File, bookFile, gs01Mapping, bookMapping } = params;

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
  const errors = validateReconciledRecords(reconciled, ultrasoundRecords);
  const proposals = buildCorrectionProposals(reconciled, ultrasoundRecords);

  const matchedCertainCount = reconciled.filter((r) => r.matchStatus === 'matched_certain').length;
  const needsVerificationCount = reconciled.filter(
    (r) => r.matchStatus === 'needs_verification'
  ).length;
  const unmatchedGs01Count = reconciled.filter((r) => r.matchStatus === 'unmatched').length;

  const errorRecordSet = new Set(errors.map((e) => e.recordId));
  const machinesDetected = Array.from(
    new Set(
      reconciled
        .map((r) => r.mayThucHien)
        .filter((m) => Boolean(m) && m !== 'Chưa xác định')
    )
  ).sort((a, b) => a.localeCompare(b, 'vi'));

  return {
    xrayRecords: reconciled,
    ultrasoundRecords,
    errors,
    proposals,
    unmatchedBook,
    summary: {
      gs01TotalDataRows: gs01Rows.length,
      gs01XRayCount: gs01XRayRows.length,
      gs01UltrasoundCount: ultrasoundRecords.length,
      gs01OtherServiceCount: otherServiceCount,
      xrayBookCount: xrayBookRows.length,
      matchedCertainCount,
      needsVerificationCount,
      unmatchedGs01Count,
      unmatchedBookCount: unmatchedBook.length,
      totalErrorRecords: errorRecordSet.size,
      totalErrorInstances: errors.length,
      err1Count: errors.filter((e) => e.code === 'ERR_1').length,
      err2Count: errors.filter((e) => e.code === 'ERR_2').length,
      err3Count: errors.filter((e) => e.code === 'ERR_3').length,
      err4Count: errors.filter((e) => e.code === 'ERR_4').length,
      err5Count: errors.filter((e) => e.code === 'ERR_5').length,
      proposalCount: proposals.length,
      assumedDurationProposalCount: proposals.filter((p) => p.isAssumedMinDuration).length,
      machinesDetected,
    },
  };
}
