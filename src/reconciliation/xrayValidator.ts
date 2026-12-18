import {
  CustomErrorRule,
  ErrorSignalKey,
  ParsedGS01Row,
  ReconciledXRayRecord,
  ReconciliationError,
  ReconciliationValidationConfig,
  UltrasoundOverlapDetail,
} from './types';
import {
  DEFAULT_VALIDATION_CONFIG,
  PEER_XRAY_SIGNAL_KEYS,
} from './errorRules';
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

interface IntervalEntry {
  record: ReconciledXRayRecord;
  start: number;
  end: number;
}

export function validateReconciledRecords(
  records: ReconciledXRayRecord[],
  ultrasoundRecords: ParsedGS01Row[],
  config: ReconciliationValidationConfig = DEFAULT_VALIDATION_CONFIG
): ReconciliationError[] {
  const allErrors: ReconciliationError[] = [];
  const minDurationMs = config.minDurationMinutes * 60_000;
  const maxDurationMs = config.maxDurationMinutes * 60_000;
  const activeRules = config.rules.filter((r) => r.enabled && r.signals.length > 0);

  // Reset prior errors/overlaps cleanly
  for (const r of records) {
    r.errors = [];
    r.ultrasoundOverlaps = [];
  }

  // Build fast indexes for pairwise and ultrasound checks
  const byStartTime = new Map<number, ReconciledXRayRecord[]>();
  const byEndTime = new Map<number, ReconciledXRayRecord[]>();
  const byMachine = new Map<string, ReconciledXRayRecord[]>();
  const byPatientCode = new Map<string, ReconciledXRayRecord[]>();
  const normIntervalById = new Map<string, { start: number; end: number }>();
  const sortedIntervals: IntervalEntry[] = [];
  const usByPatient = new Map<string, ParsedGS01Row[]>();

  for (const r of records) {
    if (r.startMs !== null) {
      const list = byStartTime.get(r.startMs) || [];
      list.push(r);
      byStartTime.set(r.startMs, list);
    }
    if (r.endMs !== null) {
      const list = byEndTime.get(r.endMs) || [];
      list.push(r);
      byEndTime.set(r.endMs, list);
    }
    if (r.mayNorm) {
      const list = byMachine.get(r.mayNorm) || [];
      list.push(r);
      byMachine.set(r.mayNorm, list);
    }
    if (r.maKcbNorm) {
      const list = byPatientCode.get(r.maKcbNorm) || [];
      list.push(r);
      byPatientCode.set(r.maKcbNorm, list);
    }
    const normInt = normalizeInterval(r.startMs, r.endMs);
    if (normInt) {
      normIntervalById.set(r.id, normInt);
      sortedIntervals.push({ record: r, start: normInt.start, end: normInt.end });
    }
  }

  sortedIntervals.sort((a, b) => a.start - b.start || a.end - b.end);

  for (const us of ultrasoundRecords) {
    if (!us.maKcbNorm) continue;
    const list = usByPatient.get(us.maKcbNorm) || [];
    list.push(us);
    usByPatient.set(us.maKcbNorm, list);
  }

  // Precompute ultrasound overlaps on each record (used both by rules and detail modal)
  for (const r of records) {
    const xrayNormInt = normIntervalById.get(r.id);
    if (!xrayNormInt || !r.maKcbNorm) continue;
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
    r.ultrasoundOverlaps = overlaps;
  }

  const findMatchingPeers = (
    r: ReconciledXRayRecord,
    peerSignals: ErrorSignalKey[]
  ): ReconciledXRayRecord[] => {
    const needStart = peerSignals.includes('same_start_time');
    const needEnd = peerSignals.includes('same_end_time');
    const needOverlap = peerSignals.includes('xray_interval_overlap');
    const needMachine = peerSignals.includes('same_machine');
    const needPatient = peerSignals.includes('same_patient_xray');

    if (needStart && r.startMs === null) return [];
    if (needEnd && r.endMs === null) return [];
    if (needMachine && !r.mayNorm) return [];
    if (needPatient && !r.maKcbNorm) return [];
    const rInt = normIntervalById.get(r.id);
    if (needOverlap && !rInt) return [];

    // Pick narrowest indexed candidate set
    let candidates: ReconciledXRayRecord[];
    if (needStart) {
      candidates = byStartTime.get(r.startMs!) || [];
    } else if (needEnd) {
      candidates = byEndTime.get(r.endMs!) || [];
    } else if (needPatient) {
      candidates = byPatientCode.get(r.maKcbNorm) || [];
    } else if (needMachine) {
      candidates = byMachine.get(r.mayNorm) || [];
    } else if (needOverlap && rInt) {
      // Sorted interval sweep: only inspect entries whose start <= rInt.end
      candidates = [];
      for (const entry of sortedIntervals) {
        if (entry.start > rInt.end) break;
        if (entry.end >= rInt.start && entry.record.id !== r.id) {
          candidates.push(entry.record);
        }
      }
    } else {
      candidates = [];
    }

    const matched: ReconciledXRayRecord[] = [];
    for (const o of candidates) {
      if (o.id === r.id) continue;
      if (needStart && (o.startMs === null || o.startMs !== r.startMs)) continue;
      if (needEnd && (o.endMs === null || o.endMs !== r.endMs)) continue;
      if (needMachine && (!o.mayNorm || o.mayNorm !== r.mayNorm)) continue;
      if (needPatient && (!o.maKcbNorm || o.maKcbNorm !== r.maKcbNorm)) continue;
      if (needOverlap) {
        const oInt = normIntervalById.get(o.id);
        if (!oInt || !rInt) continue;
        if (!intervalsOverlap(rInt.start, rInt.end, oInt.start, oInt.end).overlaps) {
          continue;
        }
      }
      matched.push(o);
    }
    return matched;
  };

  const evaluateRuleForRecord = (
    r: ReconciledXRayRecord,
    rule: CustomErrorRule
  ): Omit<ReconciliationError, 'id'> | null => {
    const signals = rule.signals;

    // 1. Record-level duration / match status signals (AND)
    let diffMs: number | null = null;
    let diffMin: number | null = null;
    if (r.startMs !== null && r.endMs !== null) {
      diffMs = r.endMs - r.startMs;
      diffMin = diffMs / 60_000;
    }

    if (signals.includes('duration_under_min')) {
      if (diffMs === null || diffMs >= minDurationMs) return null;
    }
    if (signals.includes('duration_over_max')) {
      if (diffMs === null || diffMs <= maxDurationMs) return null;
    }
    if (signals.includes('missing_book_match')) {
      if (r.matchStatus !== 'unmatched') return null;
    }

    // 2. Ultrasound overlap signal
    const hasUsSignal = signals.includes('ultrasound_overlap');
    if (hasUsSignal && r.ultrasoundOverlaps.length === 0) {
      return null;
    }

    // 3. Peer X-ray signals (must match at least one peer record satisfying ALL peer signals simultaneously)
    const peerSignals = signals.filter((s) => PEER_XRAY_SIGNAL_KEYS.has(s));
    const matchedPeers =
      peerSignals.length > 0 ? findMatchingPeers(r, peerSignals) : [];
    if (peerSignals.length > 0 && matchedPeers.length === 0) {
      return null;
    }

    // All selected signals matched -> build clear diagnostic message & error object
    const reasonParts: string[] = [];
    let relatedSummary = 'Bản ghi đơn lẻ';
    let relatedRecordIds: string[] = [];

    if (signals.includes('duration_under_min') && diffMs !== null && diffMin !== null) {
      if (diffMs < 0) {
        reasonParts.push(
          `Ngày kết quả (${formatDateTimeVN(r.endMs!)}) sớm hơn Ngày thực hiện YL (${formatDateTimeVN(r.startMs!)}), thời lượng âm (${formatDurationMinutes(diffMin)})`
        );
      } else {
        reasonParts.push(
          `Thời gian thực hiện là ${formatDurationMinutes(diffMin)} (< ${config.minDurationMinutes} phút)`
        );
      }
      relatedSummary = `Thời lượng ${formatDurationMinutes(diffMin)}`;
    }

    if (signals.includes('duration_over_max') && diffMin !== null) {
      reasonParts.push(
        `Thời gian thực hiện là ${formatDurationMinutes(diffMin)} (> ${config.maxDurationMinutes} phút)`
      );
      relatedSummary = `Thời lượng ${formatDurationMinutes(diffMin)}`;
    }

    if (signals.includes('missing_book_match')) {
      reasonParts.push('Không tìm thấy bản ghi khớp trong Sổ X-quang');
      relatedSummary = 'Chưa khớp Sổ X-quang';
    }

    if (peerSignals.length > 0 && matchedPeers.length > 0) {
      const includeMachineInPeer = !peerSignals.includes('same_machine');
      const peerLabels = matchedPeers
        .slice(0, 4)
        .map((o) =>
          includeMachineInPeer
            ? `${o.hoTen} (${o.maKcb} · ${o.mayThucHien})`
            : `${o.hoTen} (${o.maKcb})`
        );
      const moreCount = matchedPeers.length - peerLabels.length;
      const peerListText =
        peerLabels.join(', ') + (moreCount > 0 ? ` và +${moreCount} ca khác` : '');

      const condDesc: string[] = [];
      if (peerSignals.includes('same_machine')) {
        condDesc.push(`cùng máy ${r.mayThucHien}`);
      }
      if (peerSignals.includes('same_patient_xray')) {
        condDesc.push(`cùng bệnh nhân ${r.maKcb}`);
      }
      if (peerSignals.includes('same_start_time')) {
        condDesc.push(`trùng giờ bắt đầu ${formatDateTimeVN(r.startMs!)}`);
      }
      if (peerSignals.includes('same_end_time')) {
        condDesc.push(`trùng giờ kết thúc ${formatDateTimeVN(r.endMs!)}`);
      }
      if (peerSignals.includes('xray_interval_overlap')) {
        condDesc.push(
          `giao khoảng thời gian (${formatDateTimeVN(r.startMs!)} – ${formatDateTimeVN(r.endMs!)})`
        );
      }

      reasonParts.push(`${condDesc.join(', ')} với: ${peerListText}`);
      relatedSummary = peerListText;
      relatedRecordIds = matchedPeers.map((o) => o.id);
    }

    if (hasUsSignal && r.ultrasoundOverlaps.length > 0) {
      const summaryUs = r.ultrasoundOverlaps
        .map(
          (u) =>
            `${u.ultrasoundService} (${u.ultrasoundStartText} – ${u.ultrasoundEndText}, giao ${u.overlapMinutes}p)`
        )
        .join('; ');
      reasonParts.push(
        `Cùng bệnh nhân Mã KCB ${r.maKcb} có thời gian X-quang giao với Siêu âm: ${summaryUs}`
      );
      if (peerSignals.length === 0) {
        relatedSummary = r.ultrasoundOverlaps.map((u) => u.ultrasoundService).join(', ');
        relatedRecordIds = r.ultrasoundOverlaps.map((u) => u.ultrasoundRecordId);
      }
    }

    const effectiveSeverity =
      rule.code === 'ERR_1' && diffMs !== null && diffMs < 0
        ? 'critical'
        : rule.code === 'ERR_3' &&
          matchedPeers.some((o) => o.mayNorm && o.mayNorm === r.mayNorm)
        ? 'critical'
        : rule.severity;

    return {
      code: rule.code,
      codeLabel: rule.codeLabel,
      title: rule.title,
      severity: effectiveSeverity,
      recordId: r.id,
      stt: r.stt,
      patientName: r.hoTen,
      maKcb: r.maKcb,
      tenDvkt: r.tenDvkt,
      machine: r.mayThucHien,
      startMs: r.startMs,
      endMs: r.endMs,
      startText: r.startMs !== null ? formatDateTimeVN(r.startMs) : r.ngayThucHienYlText || '—',
      endText: r.endMs !== null ? formatDateTimeVN(r.endMs) : r.ngayKetQuaText || '—',
      durationMinutes: diffMin !== null ? Math.round(diffMin * 10) / 10 : r.durationMinutes,
      relatedSummary,
      relatedRecordIds,
      reason: reasonParts.join(' · '),
    };
  };

  for (const r of records) {
    for (const rule of activeRules) {
      const err = evaluateRuleForRecord(r, rule);
      if (err) {
        const fullErr: ReconciliationError = {
          ...err,
          id: `${err.code}-${r.id}-${r.errors.length + 1}`,
        };
        r.errors.push(fullErr);
        allErrors.push(fullErr);
      }
    }
  }

  const ruleOrder = new Map<string, number>();
  activeRules.forEach((rule, idx) => ruleOrder.set(rule.code, idx));

  allErrors.sort(
    (a, b) =>
      a.stt - b.stt ||
      (ruleOrder.get(a.code) ?? 999) - (ruleOrder.get(b.code) ?? 999)
  );

  return allErrors;
}
