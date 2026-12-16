import {
  CorrectionProposal,
  ErrorCode,
  ParsedGS01Row,
  ReconciledXRayRecord,
} from './types';
import { formatDateTimeVN, formatDurationMinutes } from './xrayParser';

interface ScheduledSlot {
  recordId: string;
  mayNorm: string;
  startMs: number;
  endMs: number;
}

interface TimeSpan {
  start: number;
  end: number;
}

const MIN_VALID_MS = 3 * 60_000;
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
  ultrasoundRecords: ParsedGS01Row[]
): CorrectionProposal[] {
  const errorRecords = records.filter((r) => r.errors.length > 0);
  if (errorRecords.length === 0) return [];

  // Fixed constraints: all records that had NO errors keep their original slots untouched
  const occupiedSlots: ScheduledSlot[] = [];
  const existingEndTimes = new Set<number>();

  for (const r of records) {
    if (r.errors.length === 0 && r.startMs !== null && r.endMs !== null && r.endMs >= r.startMs) {
      occupiedSlots.push({
        recordId: r.id,
        mayNorm: r.mayNorm,
        startMs: r.startMs,
        endMs: r.endMs,
      });
      existingEndTimes.add(r.endMs);
    }
  }

  // Also record original endTimes of any error records that lack a valid startMs (cannot move)
  for (const r of errorRecords) {
    if (r.startMs === null && r.endMs !== null) {
      existingEndTimes.add(r.endMs);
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

  // Process error records chronologically by original start time, then STT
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
      origEnd - origStart >= MIN_VALID_MS;

    const analysisDurationMs = hasValidOriginalDuration
      ? origEnd! - origStart!
      : MIN_VALID_MS;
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

    const patientUsSpans = rec.maKcbNorm ? usIntervalsByPatient.get(rec.maKcbNorm) || [] : [];

    // Search strictly AFTER the old execution start time, nearest valid slot
    // Start 1 minute after original start (or on the next clean minute if sub-minute seconds differ)
    let candStart = origStart + STEP_MS;
    // Cap search horizon at +48 hours to guarantee termination
    const maxHorizon = origStart + 48 * 60 * 60_000;
    let foundStart: number | null = null;

    while (candStart <= maxHorizon) {
      const candEnd = candStart + analysisDurationMs;

      // 1. Check same-machine start collision (Lỗi 2) — nested intervals with distinct start & end are allowed
      let sameStartConflict = false;
      if (rec.mayNorm) {
        for (const slot of occupiedSlots) {
          if (slot.mayNorm === rec.mayNorm && slot.startMs === candStart) {
            sameStartConflict = true;
            break;
          }
        }
      }

      if (sameStartConflict) {
        candStart += STEP_MS;
        continue;
      }

      // 2. Check global end-time collision (Lỗi 3)
      if (existingEndTimes.has(candEnd)) {
        candStart += STEP_MS;
        continue;
      }

      // 3. Check ultrasound overlap for the same patient (Lỗi 5)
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

    // Explicit post-check of every constraint before committing to analytical pool
    const noSameMachineStart =
      !rec.mayNorm ||
      !occupiedSlots.some((s) => s.mayNorm === rec.mayNorm && s.startMs === foundStart);
    const noEndCollision = !existingEndTimes.has(foundEnd);
    const noSameMachineOverlap = true;
    const noUltrasoundOverlap = !patientUsSpans.some((us) =>
      spansOverlap(foundStart!, foundEnd, us.start, us.end)
    );
    const noNewConflictCreated =
      noSameMachineStart && noEndCollision && noUltrasoundOverlap;

    // Commit to pool so subsequent error records do not collide with this proposal
    occupiedSlots.push({
      recordId: rec.id,
      mayNorm: rec.mayNorm,
      startMs: foundStart,
      endMs: foundEnd,
    });
    existingEndTimes.add(foundEnd);

    const shiftMinutes = Math.round(((foundStart - origStart) / 60_000) * 10) / 10;
    const notes: string[] = [];
    if (isAssumedMinDuration) {
      notes.push(
        `Thời lượng gốc (${origDurMin !== null ? formatDurationMinutes(origDurMin) : 'không hợp lệ'}) < 3 phút: CẦN XÁC MINH — sử dụng 3 phút làm giả định phân tích (không thay thế thời gian thực tế).`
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

  // Sort output proposals back by STT for clean reading
  proposals.sort((a, b) => a.stt - b.stt);
  return proposals;
}
