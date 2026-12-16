import {
  ErrorCode,
  ParsedGS01Row,
  ReconciledXRayRecord,
  ReconciliationError,
  UltrasoundOverlapDetail,
} from './types';
import { formatDateTimeVN, formatDurationMinutes } from './xrayParser';

function normalizeInterval(
  startMs: number | null,
  endMs: number | null
): { start: number; end: number } | null {
  if (startMs === null && endMs === null) return null;
  if (startMs !== null && endMs !== null) {
    return {
      start: Math.min(startMs, endMs),
      end: Math.max(startMs, endMs),
    };
  }
  const single = (startMs ?? endMs)!;
  return { start: single, end: single };
}

function intervalsOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number
): { overlaps: boolean; overlapMinutes: number } {
  const s1 = Math.min(aStart, aEnd);
  const e1 = Math.max(aStart, aEnd);
  const s2 = Math.min(bStart, bEnd);
  const e2 = Math.max(bStart, bEnd);

  // Zero-duration point overlap
  if (s1 === e1 && s2 === e2) {
    return { overlaps: s1 === s2, overlapMinutes: 0 };
  }
  if (s1 === e1) {
    const inside = s1 >= s2 && s1 < e2;
    return { overlaps: inside, overlapMinutes: 0 };
  }
  if (s2 === e2) {
    const inside = s2 >= s1 && s2 < e1;
    return { overlaps: inside, overlapMinutes: 0 };
  }

  const ovStart = Math.max(s1, s2);
  const ovEnd = Math.min(e1, e2);
  if (ovStart < ovEnd) {
    return {
      overlaps: true,
      overlapMinutes: Math.round(((ovEnd - ovStart) / 60_000) * 10) / 10,
    };
  }
  return { overlaps: false, overlapMinutes: 0 };
}

export function validateReconciledRecords(
  records: ReconciledXRayRecord[],
  ultrasoundRecords: ParsedGS01Row[]
): ReconciliationError[] {
  const allErrors: ReconciliationError[] = [];

  // Reset prior errors/overlaps cleanly
  for (const r of records) {
    r.errors = [];
    r.ultrasoundOverlaps = [];
  }

  // Group indices for Error 2 (same start + same machine) and Error 3 (same end)
  const byMachineStart = new Map<string, ReconciledXRayRecord[]>();
  const byEndTime = new Map<number, ReconciledXRayRecord[]>();
  const usByPatient = new Map<string, ParsedGS01Row[]>();

  for (const r of records) {
    if (r.startMs !== null && r.mayNorm) {
      const k = `${r.mayNorm}::${r.startMs}`;
      const list = byMachineStart.get(k) || [];
      list.push(r);
      byMachineStart.set(k, list);
    }
    if (r.endMs !== null) {
      const list = byEndTime.get(r.endMs) || [];
      list.push(r);
      byEndTime.set(r.endMs, list);
    }
  }

  for (const us of ultrasoundRecords) {
    if (!us.maKcbNorm) continue;
    const list = usByPatient.get(us.maKcbNorm) || [];
    list.push(us);
    usByPatient.set(us.maKcbNorm, list);
  }

  const pushError = (rec: ReconciledXRayRecord, err: Omit<ReconciliationError, 'id'>) => {
    const fullErr: ReconciliationError = {
      ...err,
      id: `${err.code}-${rec.id}-${rec.errors.length + 1}`,
    };
    rec.errors.push(fullErr);
    allErrors.push(fullErr);
  };

  for (const r of records) {
    // ===== Lỗi 1: Duration < 3 phút =====
    if (r.startMs !== null && r.endMs !== null) {
      const diffMs = r.endMs - r.startMs;
      const diffMin = diffMs / 60_000;
      if (diffMs < 3 * 60_000) {
        const isNegative = diffMs < 0;
        pushError(r, {
          code: 'ERR_1',
          codeLabel: 'Lỗi 1',
          title: 'Thời gian thực hiện dưới 3 phút',
          severity: isNegative ? 'critical' : 'high',
          recordId: r.id,
          stt: r.stt,
          patientName: r.hoTen,
          maKcb: r.maKcb,
          tenDvkt: r.tenDvkt,
          machine: r.mayThucHien,
          startMs: r.startMs,
          endMs: r.endMs,
          startText: formatDateTimeVN(r.startMs),
          endText: formatDateTimeVN(r.endMs),
          durationMinutes: Math.round(diffMin * 10) / 10,
          relatedSummary: 'Thời lượng ca chụp đơn lẻ',
          relatedRecordIds: [],
          reason: isNegative
            ? `Ngày kết quả (${formatDateTimeVN(r.endMs)}) sớm hơn Ngày thực hiện YL (${formatDateTimeVN(r.startMs)}), thời lượng âm (${formatDurationMinutes(diffMin)})`
            : `Thời gian thực hiện là ${formatDurationMinutes(diffMin)} (< 3 phút theo quy định kỹ thuật)`,
        });
      }
    }

    // ===== Lỗi 2: Trùng thời gian bắt đầu và cùng máy thực hiện =====
    if (r.startMs !== null && r.mayNorm) {
      const group = byMachineStart.get(`${r.mayNorm}::${r.startMs}`) || [];
      const others = group.filter((o) => o.id !== r.id);
      if (others.length > 0) {
        const relatedNames = others
          .map((o) => `${o.hoTen} (${o.maKcb})`)
          .join(', ');
        pushError(r, {
          code: 'ERR_2',
          codeLabel: 'Lỗi 2',
          title: 'Trùng thời gian bắt đầu cùng máy',
          severity: 'critical',
          recordId: r.id,
          stt: r.stt,
          patientName: r.hoTen,
          maKcb: r.maKcb,
          tenDvkt: r.tenDvkt,
          machine: r.mayThucHien,
          startMs: r.startMs,
          endMs: r.endMs,
          startText: formatDateTimeVN(r.startMs),
          endText: formatDateTimeVN(r.endMs),
          durationMinutes: r.durationMinutes,
          relatedSummary: relatedNames,
          relatedRecordIds: others.map((o) => o.id),
          reason: `Cùng máy ${r.mayThucHien} và cùng thời điểm bắt đầu ${formatDateTimeVN(r.startMs)} với: ${relatedNames}`,
        });
      }
    }

    // ===== Lỗi 3: Trùng thời gian kết thúc =====
    if (r.endMs !== null) {
      const group = byEndTime.get(r.endMs) || [];
      const others = group.filter((o) => o.id !== r.id);
      if (others.length > 0) {
        const sameMachineOthers = others.filter((o) => o.mayNorm && o.mayNorm === r.mayNorm);
        const relatedNames = others
          .map((o) => `${o.hoTen} (${o.maKcb} · ${o.mayThucHien})`)
          .join(', ');
        pushError(r, {
          code: 'ERR_3',
          codeLabel: 'Lỗi 3',
          title: 'Trùng thời gian kết thúc',
          severity: sameMachineOthers.length > 0 ? 'critical' : 'high',
          recordId: r.id,
          stt: r.stt,
          patientName: r.hoTen,
          maKcb: r.maKcb,
          tenDvkt: r.tenDvkt,
          machine: r.mayThucHien,
          startMs: r.startMs,
          endMs: r.endMs,
          startText: formatDateTimeVN(r.startMs),
          endText: formatDateTimeVN(r.endMs),
          durationMinutes: r.durationMinutes,
          relatedSummary: relatedNames,
          relatedRecordIds: others.map((o) => o.id),
          reason: `Trùng thời gian kết thúc ${formatDateTimeVN(r.endMs)} với ${others.length} bản ghi (${relatedNames})`,
        });
      }
    }

    // Hai ca chụp lồng giờ nhau nhưng khác giờ bắt đầu trên cùng máy và khác giờ kết thúc không bị tính là lỗi

    // ===== Lỗi 5: Giao với thời gian siêu âm cùng Mã KCB =====
    const xrayNormInt = normalizeInterval(r.startMs, r.endMs);
    if (xrayNormInt && r.maKcbNorm) {
      const patientUs = usByPatient.get(r.maKcbNorm) || [];
      const overlaps: UltrasoundOverlapDetail[] = [];

      for (const us of patientUs) {
        const usNormInt = normalizeInterval(us.ngayThucHienYlMs, us.ngayKetQuaMs);
        if (!usNormInt) continue;
        const ov = intervalsOverlap(
          xrayNormInt.start,
          xrayNormInt.end,
          usNormInt.start,
          usNormInt.end
        );
        if (ov.overlaps) {
          overlaps.push({
            ultrasoundRecordId: `us-${us.rowIndex}`,
            ultrasoundService: us.tenDvkt || 'Siêu âm',
            ultrasoundStartMs: usNormInt.start,
            ultrasoundEndMs: usNormInt.end,
            ultrasoundStartText: formatDateTimeVN(usNormInt.start),
            ultrasoundEndText: formatDateTimeVN(usNormInt.end),
            overlapMinutes: ov.overlapMinutes,
          });
        }
      }

      if (overlaps.length > 0) {
        r.ultrasoundOverlaps = overlaps;
        const summaryUs = overlaps
          .map(
            (u) =>
              `${u.ultrasoundService} (${u.ultrasoundStartText} – ${u.ultrasoundEndText}, giao ${u.overlapMinutes}p)`
          )
          .join('; ');
        pushError(r, {
          code: 'ERR_5',
          codeLabel: 'Lỗi 5',
          title: 'Giao thời gian với dịch vụ Siêu âm',
          severity: 'critical',
          recordId: r.id,
          stt: r.stt,
          patientName: r.hoTen,
          maKcb: r.maKcb,
          tenDvkt: r.tenDvkt,
          machine: r.mayThucHien,
          startMs: r.startMs,
          endMs: r.endMs,
          startText: formatDateTimeVN(r.startMs),
          endText: formatDateTimeVN(r.endMs),
          durationMinutes: r.durationMinutes,
          relatedSummary: overlaps.map((u) => u.ultrasoundService).join(', '),
          relatedRecordIds: overlaps.map((u) => u.ultrasoundRecordId),
          reason: `Cùng bệnh nhân Mã KCB ${r.maKcb} có thời gian X-quang giao với Siêu âm: ${summaryUs}`,
        });
      }
    }
  }

  // Sort errors cleanly by STT then error code
  const codeRank: Record<ErrorCode, number> = {
    ERR_1: 1,
    ERR_2: 2,
    ERR_3: 3,
    ERR_4: 4,
    ERR_5: 5,
  };
  allErrors.sort((a, b) => a.stt - b.stt || codeRank[a.code] - codeRank[b.code]);

  return allErrors;
}
