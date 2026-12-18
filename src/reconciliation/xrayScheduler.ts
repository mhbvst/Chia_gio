import {
  CorrectionProposal,
  ErrorCode,
  ParsedGS01Row,
  ReconciledXRayRecord,
  ReconciliationValidationConfig,
} from './types';
import { DEFAULT_VALIDATION_CONFIG } from './errorRules';
import { formatDateTimeVN, formatDurationMinutes } from './xrayParser';

interface TimeSpan {
  start: number;
  end: number;
}

const STEP_MS = 60_000; // 1-minute search granularity

function spansOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  const s1 = Math.min(aStart, aEnd);
  const e1 = Math.max(aStart, aEnd);
  const s2 = Math.min(bStart, bEnd);
  const e2 = Math.max(bStart, bEnd);

  if (s1 === e1 && s2 === e2) return s1 === s2;
  if (s1 === e1) return s1 >= s2 && s1 < e2;
  if (s2 === e2) return s2 >= s1 && s2 < e1;
  return Math.max(s1, s2) < Math.min(e1, e2);
}

export function buildCorrectionProposals(
  records: ReconciledXRayRecord[],
  ultrasoundRecords: ParsedGS01Row[],
  config: ReconciliationValidationConfig = DEFAULT_VALIDATION_CONFIG
): CorrectionProposal[] {
  const errorRecords = records.filter((r) => r.errors.length > 0);
  if (errorRecords.length === 0) return [];

  const minValidMs = Math.max(0.5, config.minDurationMinutes) * 60_000;
  const activeRules = config.rules.filter((r) => r.enabled && r.signals.length > 0);

  // Determine which scheduling constraints are relevant given enabled rules
  const checkGlobalStart = activeRules.some(
    (r) => r.signals.includes('same_start_time') && !r.signals.includes('same_machine')
  );
  const checkMachineStart = activeRules.some(
    (r) => r.signals.includes('same_start_time') && r.signals.includes('same_machine')
  );
  const checkGlobalEnd = activeRules.some(
    (r) => r.signals.includes('same_end_time') && !r.signals.includes('same_machine')
  );
  const checkMachineEnd = activeRules.some(
    (r) => r.signals.includes('same_end_time') && r.signals.includes('same_machine')
  );
  const checkGlobalOverlap = activeRules.some(
    (r) =>
      r.signals.includes('xray_interval_overlap') &&
      !r.signals.includes('same_machine') &&
      !r.signals.includes('same_patient_xray')
  );
  const checkMachineOverlap = activeRules.some(
    (r) =>
      r.signals.includes('xray_interval_overlap') && r.signals.includes('same_machine')
  );
  const checkPatientOverlap = activeRules.some(
    (r) =>
      r.signals.includes('xray_interval_overlap') && r.signals.includes('same_patient_xray')
  );
  const checkUltrasound = activeRules.some((r) =>
    r.signals.includes('ultrasound_overlap')
  );

  // Fixed constraints: all records that had NO errors keep their original slots untouched
  const occupiedStartsByMachine = new Map<string, Set<number>>();
  const globalStartTimes = new Set<number>();
  const existingEndTimes = new Set<number>();
  const occupiedEndsByMachine = new Map<string, Set<number>>();
  const occupiedSpansByMachine = new Map<string, TimeSpan[]>();
  const occupiedSpansByPatient = new Map<string, TimeSpan[]>();
  const globalOccupiedSpans: TimeSpan[] = [];

  const addToMapSet = (map: Map<string, Set<number>>, key: string, value: number) => {
    if (!key) return;
    let set = map.get(key);
    if (!set) {
      set = new Set<number>();
      map.set(key, set);
    }
    set.add(value);
  };

  const addToMapSpan = (map: Map<string, TimeSpan[]>, key: string, span: TimeSpan) => {
    if (!key) return;
    let list = map.get(key);
    if (!list) {
      list = [];
      map.set(key, list);
    }
    list.push(span);
  };

  for (const r of records) {
    if (r.errors.length === 0 && r.startMs !== null && r.endMs !== null && r.endMs >= r.startMs) {
      addToMapSet(occupiedStartsByMachine, r.mayNorm, r.startMs);
      globalStartTimes.add(r.startMs);
      existingEndTimes.add(r.endMs);
      addToMapSet(occupiedEndsByMachine, r.mayNorm, r.endMs);
      const span = { start: r.startMs, end: r.endMs };
      addToMapSpan(occupiedSpansByMachine, r.mayNorm, span);
      addToMapSpan(occupiedSpansByPatient, r.maKcbNorm, span);
      globalOccupiedSpans.push(span);
    }
  }

  for (const r of errorRecords) {
    if (r.startMs === null && r.endMs !== null) {
      existingEndTimes.add(r.endMs);
      addToMapSet(occupiedEndsByMachine, r.mayNorm, r.endMs);
    }
  }

  // Index ultrasound intervals per patient (Ma KCB)
  const usIntervalsByPatient = new Map<string, TimeSpan[]>();
  for (const us of ultrasoundRecords) {
    if (!us.maKcbNorm) continue;
    const s = us.ngayThucHienYlMs;
    const e = us.ngayKetQuaMs;
    if (s === null && e === null) continue;
    const start = s !== null && e !== null ? Math.min(s, e) : (s ?? e)!;
    const end = s !== null && e !== null ? Math.max(s, e) : (s ?? e)!;
    const list = usIntervalsByPatient.get(us.maKcbNorm) || [];
    list.push({ start, end });
    usIntervalsByPatient.set(us.maKcbNorm, list);
  }

  const sortedErrorRecords = [...errorRecords].sort((a, b) => {
    const aT = a.startMs ?? Number.MAX_SAFE_INTEGER;
    const bT = b.startMs ?? Number.MAX_SAFE_INTEGER;
    return aT - bT || a.stt - b.stt;
  });

  const proposals: CorrectionProposal[] = [];

  for (const rec of sortedErrorRecords) {
    const errorCodes = Array.from(new Set(rec.errors.map((e) => e.code))) as ErrorCode[];
    const origStart = rec.startMs;
    const origEnd = rec.endMs;
    const origDurMin = rec.durationMinutes;

    const hasValidOriginalDuration =
      origStart !== null &&
      origEnd !== null &&
      origEnd - origStart >= minValidMs;

    const analysisDurationMs = hasValidOriginalDuration
      ? origEnd! - origStart!
      : minValidMs;
    const analysisDurationMin = Math.round((analysisDurationMs / 60_000) * 10) / 10;
    const isAssumedMinDuration = !hasValidOriginalDuration;
    const needsVerification = isAssumedMinDuration || rec.matchStatus !== 'matched_certain';

    if (origStart === null) {
      proposals.push({
        id: `prop-${rec.id}`,
        recordId: rec.id,
        stt: rec.stt,
        patientName: rec.hoTen,
        maKcb: rec.maKcb,
        tenDvkt: rec.tenDvkt,
        machine: rec.mayThucHien,
        originalStartMs: null,
        originalEndMs: origEnd,
        originalStartText: rec.ngayThucHienYlText,
        originalEndText: rec.ngayKetQuaText,
        originalDurationMin: origDurMin,
        analysisDurationMin,
        isAssumedMinDuration,
        needsVerification: true,
        proposedStartMs: null,
        proposedEndMs: null,
        proposedStartText: 'Không đủ dữ liệu giờ bắt đầu gốc',
        proposedEndText: '—',
        shiftMinutes: null,
        errorCodes,
        verifiedChecks: {
          noSameMachineStart: false,
          noEndCollision: false,
          noSameMachineOverlap: false,
          noUltrasoundOverlap: false,
          noNewConflictCreated: false,
        },
        analyticalNote:
          'Bản ghi thiếu Ngày thực hiện YL hợp lệ — cần kiểm tra hồ sơ gốc trước khi phân tích khoảng giờ thay thế.',
      });
      continue;
    }

    const patientUsSpans =
      checkUltrasound && rec.maKcbNorm
        ? usIntervalsByPatient.get(rec.maKcbNorm) || []
        : [];

    let candStart = origStart + STEP_MS;
    const maxHorizon = origStart + 48 * 60 * 60_000;
    let foundStart: number | null = null;

    const machineStarts = rec.mayNorm ? occupiedStartsByMachine.get(rec.mayNorm) : undefined;
    const machineEnds = rec.mayNorm ? occupiedEndsByMachine.get(rec.mayNorm) : undefined;
    const machineSpans = rec.mayNorm ? occupiedSpansByMachine.get(rec.mayNorm) : undefined;
    const patientSpans = rec.maKcbNorm ? occupiedSpansByPatient.get(rec.maKcbNorm) : undefined;

    while (candStart <= maxHorizon) {
      const candEnd = candStart + analysisDurationMs;

      if (checkGlobalStart && globalStartTimes.has(candStart)) {
        candStart += STEP_MS;
        continue;
      }
      if (checkMachineStart && machineStarts && machineStarts.has(candStart)) {
        candStart += STEP_MS;
        continue;
      }
      if (checkGlobalEnd && existingEndTimes.has(candEnd)) {
        candStart += STEP_MS;
        continue;
      }
      if (checkMachineEnd && machineEnds && machineEnds.has(candEnd)) {
        candStart += STEP_MS;
        continue;
      }
      if (
        checkGlobalOverlap &&
        globalOccupiedSpans.some((sp) => spansOverlap(candStart, candEnd, sp.start, sp.end))
      ) {
        candStart += STEP_MS;
        continue;
      }
      if (
        checkMachineOverlap &&
        machineSpans &&
        machineSpans.some((sp) => spansOverlap(candStart, candEnd, sp.start, sp.end))
      ) {
        candStart += STEP_MS;
        continue;
      }
      if (
        checkPatientOverlap &&
        patientSpans &&
        patientSpans.some((sp) => spansOverlap(candStart, candEnd, sp.start, sp.end))
      ) {
        candStart += STEP_MS;
        continue;
      }

      let usConflict = false;
      for (const us of patientUsSpans) {
        if (spansOverlap(candStart, candEnd, us.start, us.end)) {
          usConflict = true;
          candStart = Math.max(candStart + STEP_MS, us.end);
          break;
        }
      }
      if (usConflict) {
        continue;
      }

      foundStart = candStart;
      break;
    }

    if (foundStart === null) {
      proposals.push({
        id: `prop-${rec.id}`,
        recordId: rec.id,
        stt: rec.stt,
        patientName: rec.hoTen,
        maKcb: rec.maKcb,
        tenDvkt: rec.tenDvkt,
        machine: rec.mayThucHien,
        originalStartMs: origStart,
        originalEndMs: origEnd,
        originalStartText: formatDateTimeVN(origStart),
        originalEndText: formatDateTimeVN(origEnd),
        originalDurationMin: origDurMin,
        analysisDurationMin,
        isAssumedMinDuration,
        needsVerification: true,
        proposedStartMs: null,
        proposedEndMs: null,
        proposedStartText: 'Không tìm thấy khung trống trong 48 giờ',
        proposedEndText: '—',
        shiftMinutes: null,
        errorCodes,
        verifiedChecks: {
          noSameMachineStart: false,
          noEndCollision: false,
          noSameMachineOverlap: false,
          noUltrasoundOverlap: false,
          noNewConflictCreated: false,
        },
        analyticalNote: 'Cần xem xét thủ công do mật độ khung giờ dày đặc.',
      });
      continue;
    }

    const foundEnd = foundStart + analysisDurationMs;

    const noSameMachineStart =
      (!checkMachineStart || !rec.mayNorm || !occupiedStartsByMachine.get(rec.mayNorm)?.has(foundStart)) &&
      (!checkGlobalStart || !globalStartTimes.has(foundStart));
    const noEndCollision =
      (!checkGlobalEnd || !existingEndTimes.has(foundEnd)) &&
      (!checkMachineEnd || !rec.mayNorm || !occupiedEndsByMachine.get(rec.mayNorm)?.has(foundEnd));
    const noSameMachineOverlap =
      (!checkMachineOverlap ||
        !rec.mayNorm ||
        !(occupiedSpansByMachine.get(rec.mayNorm) || []).some((sp) =>
          spansOverlap(foundStart!, foundEnd, sp.start, sp.end)
        )) &&
      (!checkGlobalOverlap ||
        !globalOccupiedSpans.some((sp) => spansOverlap(foundStart!, foundEnd, sp.start, sp.end))) &&
      (!checkPatientOverlap ||
        !rec.maKcbNorm ||
        !(occupiedSpansByPatient.get(rec.maKcbNorm) || []).some((sp) =>
          spansOverlap(foundStart!, foundEnd, sp.start, sp.end)
        ));
    const noUltrasoundOverlap = !patientUsSpans.some((us) =>
      spansOverlap(foundStart!, foundEnd, us.start, us.end)
    );
    const noNewConflictCreated =
      noSameMachineStart && noEndCollision && noSameMachineOverlap && noUltrasoundOverlap;

    // Commit to pool
    addToMapSet(occupiedStartsByMachine, rec.mayNorm, foundStart);
    globalStartTimes.add(foundStart);
    existingEndTimes.add(foundEnd);
    addToMapSet(occupiedEndsByMachine, rec.mayNorm, foundEnd);
    const foundSpan = { start: foundStart, end: foundEnd };
    addToMapSpan(occupiedSpansByMachine, rec.mayNorm, foundSpan);
    addToMapSpan(occupiedSpansByPatient, rec.maKcbNorm, foundSpan);
    globalOccupiedSpans.push(foundSpan);

    const shiftMinutes = Math.round(((foundStart - origStart) / 60_000) * 10) / 10;
    const notes: string[] = [];
    if (isAssumedMinDuration) {
      notes.push(
        `Thời lượng gốc (${origDurMin !== null ? formatDurationMinutes(origDurMin) : 'không hợp lệ'}) < ${config.minDurationMinutes} phút: CẦN XÁC MINH — sử dụng ${config.minDurationMinutes} phút làm giả định phân tích (không thay thế thời gian thực tế).`
      );
    } else {
      notes.push(`Giữ nguyên thời lượng gốc (${formatDurationMinutes(analysisDurationMin)}).`);
    }
    if (rec.matchStatus !== 'matched_certain') {
      notes.push(`Trạng thái đối chiếu: ${rec.matchStatusLabel}.`);
    }
    notes.push(`Dịch sau giờ cũ +${shiftMinutes} phút.`);

    proposals.push({
      id: `prop-${rec.id}`,
      recordId: rec.id,
      stt: rec.stt,
      patientName: rec.hoTen,
      maKcb: rec.maKcb,
      tenDvkt: rec.tenDvkt,
      machine: rec.mayThucHien,
      originalStartMs: origStart,
      originalEndMs: origEnd,
      originalStartText: formatDateTimeVN(origStart),
      originalEndText: formatDateTimeVN(origEnd),
      originalDurationMin: origDurMin,
      analysisDurationMin,
      isAssumedMinDuration,
      needsVerification,
      proposedStartMs: foundStart,
      proposedEndMs: foundEnd,
      proposedStartText: formatDateTimeVN(foundStart),
      proposedEndText: formatDateTimeVN(foundEnd),
      shiftMinutes,
      errorCodes,
      verifiedChecks: {
        noSameMachineStart,
        noEndCollision,
        noSameMachineOverlap,
        noUltrasoundOverlap,
        noNewConflictCreated,
      },
      analyticalNote: notes.join(' '),
    });
  }

  proposals.sort((a, b) => a.stt - b.stt);
  return proposals;
}
