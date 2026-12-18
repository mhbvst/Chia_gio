export function formatDateOnlyVN(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '';
  const d = new Date(ms);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function extractUniqueDatesVN(timestamps: Array<number | null | undefined>): string[] {
  const dateMap = new Map<string, number>();
  for (const ts of timestamps) {
    if (ts === null || ts === undefined || !Number.isFinite(ts)) continue;
    const label = formatDateOnlyVN(ts);
    if (!label) continue;
    if (!dateMap.has(label)) {
      const d = new Date(ts);
      dateMap.set(label, new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime());
    }
  }
  return Array.from(dateMap.entries())
    .sort((a, b) => a[1] - b[1])
    .map(([label]) => label);
}

export function parseTimeInputToSeconds(
  timeStr: string,
  options?: { endInclusive?: boolean }
): number | null {
  const trimmed = timeStr.trim();
  if (!trimmed) return null;
  const m = trimmed.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  const ss = m[3] !== undefined ? Number(m[3]) : options?.endInclusive ? 59 : 0;
  if (
    !Number.isInteger(hh) ||
    !Number.isInteger(mm) ||
    !Number.isInteger(ss) ||
    hh < 0 ||
    hh > 23 ||
    mm < 0 ||
    mm > 59 ||
    ss < 0 ||
    ss > 59
  ) {
    return null;
  }
  return hh * 3600 + mm * 60 + ss;
}

function getLocalSecondsOfDay(ms: number): number {
  const d = new Date(ms);
  return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
}

export function matchesDateAndTimeFilter(params: {
  startMs: number | null;
  endMs: number | null;
  dateFilter: string;
  timeFrom: string;
  timeTo: string;
}): boolean {
  const { startMs, endMs, dateFilter, timeFrom, timeTo } = params;

  if (dateFilter && dateFilter !== 'ALL') {
    const startDate = formatDateOnlyVN(startMs);
    const endDate = formatDateOnlyVN(endMs);
    if (startDate !== dateFilter && endDate !== dateFilter) {
      return false;
    }
  }

  const fromTrim = timeFrom.trim();
  const toTrim = timeTo.trim();
  if (!fromTrim && !toTrim) return true;

  const hasStart = startMs !== null && Number.isFinite(startMs);
  const hasEnd = endMs !== null && Number.isFinite(endMs);
  if (!hasStart && !hasEnd) return false;

  const loMs = hasStart && hasEnd ? Math.min(startMs!, endMs!) : (hasStart ? startMs! : endMs!);
  const hiMs = hasStart && hasEnd ? Math.max(startMs!, endMs!) : (hasStart ? startMs! : endMs!);

  const sSec = getLocalSecondsOfDay(loMs);
  const rawEndSec = getLocalSecondsOfDay(hiMs);
  const eSec = rawEndSec >= sSec ? rawEndSec : 86399;

  const fromSec = parseTimeInputToSeconds(fromTrim, { endInclusive: false });
  const toSec = parseTimeInputToSeconds(toTrim, { endInclusive: true });

  if (fromSec !== null && toSec !== null) {
    const rangeStart = parseTimeInputToSeconds(fromTrim, { endInclusive: false })!;
    const rangeEnd = parseTimeInputToSeconds(toTrim, { endInclusive: true })!;
    const lo = Math.min(rangeStart, rangeEnd);
    const hi =
      rangeStart <= rangeEnd
        ? rangeEnd
        : (parseTimeInputToSeconds(fromTrim, { endInclusive: true }) ?? rangeStart);
    return eSec >= lo && sSec <= hi;
  }

  if (fromSec !== null) {
    return eSec >= fromSec;
  }

  if (toSec !== null) {
    return sSec <= toSec;
  }

  return true;
}

function buildSearchQueryVariants(rawQuery: string): string[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];
  const variants = new Set<string>([q]);

  // Pad single-digit hour in HH:MM e.g. "7:45" -> "07:45"
  const paddedHour = q.replace(/(^|\s)(\d):(\d{2})/g, '$10$2:$3');
  variants.add(paddedHour);

  // Pad single-digit day/month in DD/MM e.g. "5/12" -> "05/12"
  const paddedDate = paddedHour.replace(/(^|\s)(\d)\/(\d{1,2})/g, (_, pre, d, m) => {
    return `${pre}${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
  });
  variants.add(paddedDate);

  return Array.from(variants);
}

const TIME_RANGE_QUERY_RE =
  /^\s*(\d{1,2}:\d{2}(?::\d{2})?)\s*(?:-|–|~|->|đến)\s*(\d{1,2}:\d{2}(?::\d{2})?)\s*$/i;

export function matchesSearchQueryWithTime(params: {
  query: string;
  haystack: string;
  startMs?: number | null;
  endMs?: number | null;
}): boolean {
  const { query, haystack, startMs = null, endMs = null } = params;
  const trimmed = query.trim();
  if (!trimmed) return true;

  const rangeMatch = trimmed.match(TIME_RANGE_QUERY_RE);
  if (rangeMatch) {
    const [, tFrom, tTo] = rangeMatch;
    if (
      parseTimeInputToSeconds(tFrom) !== null &&
      parseTimeInputToSeconds(tTo) !== null
    ) {
      return matchesDateAndTimeFilter({
        startMs,
        endMs,
        dateFilter: 'ALL',
        timeFrom: tFrom,
        timeTo: tTo,
      });
    }
  }

  const lowerHay = haystack.toLowerCase();
  const variants = buildSearchQueryVariants(trimmed);
  return variants.some((v) => lowerHay.includes(v));
}
