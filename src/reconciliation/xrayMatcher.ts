import {
  MatchStatus,
  ParsedGS01Row,
  ParsedXRayBookRow,
  ReconciledXRayRecord,
  UnmatchedBookEntry,
} from './types';
import {
  formatDurationMinutes,
  formatTimeShortVN,
  normalizeText,
} from './xrayParser';

interface PairCandidate {
  gsIdx: number;
  bookIdx: number;
  score: number;
  timeDiffMin: number | null;
  textOverlap: number;
  reason: string;
}

function tokenOverlapScore(a: string, b: string): number {
  const na = normalizeText(a);
  const nb = normalizeText(b);
  if (!na || !nb) return 0;
  const tokensA = new Set(na.split(' ').filter((t) => t.length >= 2));
  const tokensB = new Set(nb.split(' ').filter((t) => t.length >= 2));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;
  let hits = 0;
  tokensA.forEach((t) => {
    if (tokensB.has(t)) hits += 1;
  });
  return hits / Math.max(tokensA.size, tokensB.size);
}

function serviceDescriptionScore(gsDvkt: string, bookDvkt: string): number {
  const na = normalizeText(gsDvkt);
  const nb = normalizeText(bookDvkt);
  if (!na || !nb) return 0;
  const tokensA = new Set(na.split(' ').filter((t) => t.length >= 2));
  const tokensB = new Set(nb.split(' ').filter((t) => t.length >= 2));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;
  let hits = 0;
  tokensA.forEach((t) => {
    if (tokensB.has(t)) hits += 1;
  });
  const maxRatio = hits / Math.max(tokensA.size, tokensB.size);
  const minRatio = hits / Math.min(tokensA.size, tokensB.size);
  // Short Sổ X-quang descriptions (e.g. "Ngực thẳng") inside verbose GS01 titles shouldn't be penalized
  return Math.max(maxRatio, minRatio * 0.85);
}

function stripLeadingZeros(code: string): string {
  const stripped = code.replace(/^0+/, '');
  return stripped || code;
}

function scoreGsToBookCandidate(
  gs: ParsedGS01Row,
  book: ParsedXRayBookRow,
  exactCodeMatch: boolean
): PairCandidate {
  let score = exactCodeMatch ? 60 : 40;
  const reasons: string[] = [];

  if (!exactCodeMatch) {
    reasons.push('Khớp mã sau chuẩn hóa số 0 đầu');
  }

  // Name cross-check boost / penalty
  if (gs.hoTen && book.hoTen) {
    const nameSim = tokenOverlapScore(gs.hoTen, book.hoTen);
    if (nameSim >= 0.8) {
      score += 20;
    } else if (nameSim >= 0.4) {
      score += 8;
    } else {
      score -= 35;
      reasons.push('Họ tên giữa GS01 và sổ X-quang khác nhau');
    }
  }

  // Time proximity check (critical when a patient has multiple shots)
  let timeDiffMin: number | null = null;
  if (gs.ngayThucHienYlMs !== null && book.thoiGianChupMs !== null) {
    timeDiffMin = Math.abs(gs.ngayThucHienYlMs - book.thoiGianChupMs) / 60_000;
    if (timeDiffMin <= 5) {
      score += 35;
    } else if (timeDiffMin <= 20) {
      score += 24;
    } else if (timeDiffMin <= 60) {
      score += 12;
    } else if (timeDiffMin <= 180) {
      score += 2;
      reasons.push(`Chênh giờ chụp ${Math.round(timeDiffMin)} phút`);
    } else {
      score -= 22;
      reasons.push(`Lệch thời gian lớn (${Math.round(timeDiffMin)} phút)`);
    }
  }

  // Service description overlap when book also records DVKT / body region
  const textOverlap = serviceDescriptionScore(gs.tenDvkt, book.tenDvkt);
  if (book.tenDvkt) {
    if (textOverlap >= 0.5) {
      score += 25;
    } else if (textOverlap >= 0.25) {
      score += 12;
    } else {
      score -= 10;
      reasons.push('Nội dung dịch vụ chưa trùng khớp cao');
    }
  }

  return {
    gsIdx: 0,
    bookIdx: 0,
    score,
    timeDiffMin,
    textOverlap,
    reason: reasons.length > 0 ? reasons.join('; ') : 'Khớp Mã KCB và thông tin chụp',
  };
}

export function matchGS01WithXRayBook(
  gsXRayRows: ParsedGS01Row[],
  bookRows: ParsedXRayBookRow[]
): {
  reconciled: ReconciledXRayRecord[];
  unmatchedBook: UnmatchedBookEntry[];
} {
  // Index book rows by exact normalized code and zero-stripped fallback
  const bookByCode = new Map<string, number[]>();
  const bookByStrippedCode = new Map<string, number[]>();

  bookRows.forEach((b, idx) => {
    if (!b.maLuotKhamNorm) return;
    const arr = bookByCode.get(b.maLuotKhamNorm) || [];
    arr.push(idx);
    bookByCode.set(b.maLuotKhamNorm, arr);

    const stripped = stripLeadingZeros(b.maLuotKhamNorm);
    const sArr = bookByStrippedCode.get(stripped) || [];
    sArr.push(idx);
    bookByStrippedCode.set(stripped, sArr);
  });

  // Group GS01 X-ray rows by normalized Ma KCB
  const gsGroups = new Map<string, number[]>();
  gsXRayRows.forEach((g, idx) => {
    const key = g.maKcbNorm || `__EMPTY_${idx}`;
    const arr = gsGroups.get(key) || [];
    arr.push(idx);
    gsGroups.set(key, arr);
  });

  const matchedBookForGs = new Map<
    number,
    {
      bookIdx: number | null;
      status: MatchStatus;
      confidence: number;
      reason: string;
    }
  >();
  const usedBookIndices = new Set<number>();

  const matchGroupWithCandidates = (
    gsIndices: number[],
    candidateBookIndices: number[],
    exactCodeMatch: boolean
  ) => {
    // Simple 1-to-1 patient shot
    if (gsIndices.length === 1 && candidateBookIndices.length === 1) {
      const gi = gsIndices[0];
      const bi = candidateBookIndices[0];
      const cand = scoreGsToBookCandidate(gsXRayRows[gi], bookRows[bi], exactCodeMatch);
      usedBookIndices.add(bi);

      const isUncertain =
        !exactCodeMatch ||
        cand.score < 70 ||
        (cand.timeDiffMin !== null && cand.timeDiffMin > 90);

      matchedBookForGs.set(gi, {
        bookIdx: bi,
        status: isUncertain ? 'needs_verification' : 'matched_certain',
        confidence: Math.max(0, Math.min(100, cand.score)),
        reason: cand.reason,
      });
      return;
    }

    // Multi-shot patient: evaluate ALL pairs (time + service content), never blindly take first
    const allPairs: PairCandidate[] = [];
    for (const gi of gsIndices) {
      for (const bi of candidateBookIndices) {
        const sc = scoreGsToBookCandidate(gsXRayRows[gi], bookRows[bi], exactCodeMatch);
        allPairs.push({
          ...sc,
          gsIdx: gi,
          bookIdx: bi,
        });
      }
    }
    allPairs.sort((a, b) => b.score - a.score);

    const assignedGs = new Set<number>();
    const assignedBook = new Set<number>();
    const chosenPairByGs = new Map<number, PairCandidate>();

    for (const pair of allPairs) {
      if (assignedGs.has(pair.gsIdx) || assignedBook.has(pair.bookIdx)) continue;
      assignedGs.add(pair.gsIdx);
      assignedBook.add(pair.bookIdx);
      usedBookIndices.add(pair.bookIdx);
      chosenPairByGs.set(pair.gsIdx, pair);
    }

    for (const gi of gsIndices) {
      const chosen = chosenPairByGs.get(gi);
      if (!chosen) {
        matchedBookForGs.set(gi, {
          bookIdx: null,
          status: 'needs_verification',
          confidence: 15,
          reason: `Mã KCB có ${gsIndices.length} lần chụp trên GS01 nhưng sổ X-quang chỉ có ${candidateBookIndices.length} bản ghi chưa gán`,
        });
        continue;
      }

      // Check ambiguity: are there runner-up pairs with very close score?
      const runnerUp = allPairs.find(
        (p) =>
          p.gsIdx === gi &&
          p.bookIdx !== chosen.bookIdx &&
          Math.abs(p.score - chosen.score) <= 6
      );
      const hasMissingTimeAndText =
        chosen.timeDiffMin === null && (!bookRows[chosen.bookIdx].tenDvkt || chosen.textOverlap === 0);

      const uncertain =
        !exactCodeMatch ||
        Boolean(runnerUp) ||
        hasMissingTimeAndText ||
        chosen.score < 75;

      const noteParts: string[] = [
        `Ghép đa lần chụp (${gsIndices.length} GS01 / ${candidateBookIndices.length} sổ XQ)`,
      ];
      if (runnerUp) {
        noteParts.push('Có bản ghi ứng viên điểm tương đương — cần xác minh');
      } else if (hasMissingTimeAndText) {
        noteParts.push('Thiếu giờ/tên dịch vụ ở sổ X-quang để phân biệt chắc chắn giữa các lần chụp');
      } else if (chosen.reason) {
        noteParts.push(chosen.reason);
      }

      matchedBookForGs.set(gi, {
        bookIdx: chosen.bookIdx,
        status: uncertain ? 'needs_verification' : 'matched_certain',
        confidence: Math.max(0, Math.min(100, chosen.score)),
        reason: noteParts.join(' · '),
      });
    }
  };

  // Pass 1: Prioritize exact code matches so stripped-zero codes cannot steal exact entries
  const deferredGroups: Array<{ codeKey: string; gsIndices: number[] }> = [];
  gsGroups.forEach((gsIndices, codeKey) => {
    const firstGs = gsXRayRows[gsIndices[0]];
    if (!firstGs.maKcbNorm) {
      gsIndices.forEach((gi) => {
        matchedBookForGs.set(gi, {
          bookIdx: null,
          status: 'unmatched',
          confidence: 0,
          reason: 'GS01 thiếu Mã KCB',
        });
      });
      return;
    }

    const exactCandidates = (bookByCode.get(codeKey) || []).filter(
      (bi) => !usedBookIndices.has(bi)
    );
    if (exactCandidates.length > 0) {
      matchGroupWithCandidates(gsIndices, exactCandidates, true);
    } else {
      deferredGroups.push({ codeKey, gsIndices });
    }
  });

  // Pass 2: Leading-zero fallback for remaining GS01 groups without exact code match
  for (const { codeKey, gsIndices } of deferredGroups) {
    const stripped = stripLeadingZeros(codeKey);
    const fallbackCandidates = (bookByStrippedCode.get(stripped) || []).filter(
      (bi) => !usedBookIndices.has(bi)
    );
    if (fallbackCandidates.length === 0) {
      gsIndices.forEach((gi) => {
        matchedBookForGs.set(gi, {
          bookIdx: null,
          status: 'unmatched',
          confidence: 0,
          reason: 'Không tìm thấy Mã lượt khám tương ứng trong sổ X-quang',
        });
      });
      continue;
    }
    matchGroupWithCandidates(gsIndices, fallbackCandidates, false);
  }

  // Assemble reconciled records (Patient & Machine from Sổ X-quang; clinical fields from GS01)
  const reconciled: ReconciledXRayRecord[] = gsXRayRows.map((gs, idx) => {
    const matchInfo = matchedBookForGs.get(idx) || {
      bookIdx: null,
      status: 'unmatched' as MatchStatus,
      confidence: 0,
      reason: 'Chưa đối chiếu',
    };
    const book = matchInfo.bookIdx !== null ? bookRows[matchInfo.bookIdx] : null;

    const startMs = gs.ngayThucHienYlMs;
    const endMs = gs.ngayKetQuaMs;
    const durationMinutes =
      startMs !== null && endMs !== null ? (endMs - startMs) / 60_000 : null;

    const matchStatusLabel =
      matchInfo.status === 'matched_certain'
        ? 'Đã đối chiếu'
        : matchInfo.status === 'needs_verification'
        ? 'Cần xác minh'
        : 'Chưa đối chiếu';

    const hoTenFinal = book?.hoTen || gs.hoTen || '—';
    const tuoiFinal = book?.tuoi || gs.tuoi || '—';
    const machineFinal = book?.mayThucHien || 'Chưa xác định';

    return {
      id: `xray-${gs.rowIndex}-${idx}`,
      stt: idx + 1,
      gs01RowIndex: gs.rowIndex,
      bookRowIndex: book ? book.rowIndex : null,
      hoTen: hoTenFinal,
      tuoi: tuoiFinal,
      maKcb: gs.maKcb || book?.maLuotKham || '—',
      maKcbNorm: gs.maKcbNorm || book?.maLuotKhamNorm || '',
      tenDvkt: gs.tenDvkt || book?.tenDvkt || '—',
      ngayYlenhText: gs.ngayYlenhText || '—',
      ngayYlenhMs: gs.ngayYlenhMs,
      ngayThucHienYlText: gs.ngayThucHienYlText || '—',
      ngayThucHienYlMs: gs.ngayThucHienYlMs,
      ngayKetQuaText: gs.ngayKetQuaText || '—',
      ngayKetQuaMs: gs.ngayKetQuaMs,
      bacSi: gs.bacSi || '—',
      nguoiThucHien: gs.nguoiThucHien || book?.nguoiThucHien || '—',
      ngayVaoText: gs.ngayVaoText || '—',
      ngayVaoMs: gs.ngayVaoMs,
      ngayRaText: gs.ngayRaText || '—',
      ngayRaMs: gs.ngayRaMs,
      startMs,
      endMs,
      startText: startMs !== null ? formatTimeShortVN(startMs) : '—',
      endText: endMs !== null ? formatTimeShortVN(endMs) : '—',
      durationMinutes,
      durationText: formatDurationMinutes(durationMinutes),
      mayThucHien: machineFinal,
      mayNorm: book?.mayNorm || '',
      matchStatus: matchInfo.status,
      matchStatusLabel,
      matchConfidence: matchInfo.confidence,
      matchReason: matchInfo.reason,
      errors: [],
      ultrasoundOverlaps: [],
    };
  });

  // Unmatched rows in X-ray book
  const unmatchedBook: UnmatchedBookEntry[] = [];
  bookRows.forEach((book, bi) => {
    if (!usedBookIndices.has(bi)) {
      unmatchedBook.push({
        bookRowIndex: book.rowIndex,
        stt: book.stt,
        maLuotKham: book.maLuotKham || '—',
        hoTen: book.hoTen || '—',
        tuoi: book.tuoi || '—',
        mayThucHien: book.mayThucHien || '—',
        tenDvkt: book.tenDvkt || '—',
        thoiGianChupText: book.thoiGianChupText || '—',
        thoiGianChupMs: book.thoiGianChupMs,
        thoiGianKetThucMs: book.thoiGianKetThucMs,
        reason: book.maLuotKhamNorm
          ? 'Không tìm thấy dịch vụ chụp X-quang tương ứng trên GS01'
          : 'Thiếu Mã lượt khám trong sổ X-quang',
      });
    }
  });

  return { reconciled, unmatchedBook };
}
