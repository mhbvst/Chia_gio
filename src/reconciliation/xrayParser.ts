import * as XLSX from 'xlsx';
import {
  GS01ColumnMapping,
  GS01FieldKey,
  LoadedWorkbookFile,
  ParsedGS01Row,
  ParsedXRayBookRow,
  ServiceCategory,
  SheetPreviewData,
  XRayBookColumnMapping,
  XRayBookFieldKey,
} from './types';

export function normalizeText(input: unknown): string {
  return String(input ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function normalizeCode(input: unknown): string {
  return String(input ?? '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
}

export function normalizeMachineName(input: unknown): string {
  return normalizeText(input).replace(/\s+/g, ' ');
}

export function formatDateTimeVN(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '—';
  const d = new Date(ms);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${mi}:${ss}`;
}

export function formatTimeShortVN(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '—';
  const d = new Date(ms);
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mi}:${ss}`;
}

export function formatDurationMinutes(minutes: number | null): string {
  if (minutes === null || !Number.isFinite(minutes)) return '—';
  const rounded = Math.round(minutes * 10) / 10;
  return `${rounded} phút`;
}

export function parseExcelDateTime(val: unknown): { ms: number | null; display: string } {
  if (val === null || val === undefined) return { ms: null, display: '' };

  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const ms = new Date(
      val.getFullYear(),
      val.getMonth(),
      val.getDate(),
      val.getHours(),
      val.getMinutes(),
      val.getSeconds()
    ).getTime();
    return { ms, display: formatDateTimeVN(ms) };
  }

  if (typeof val === 'number' && Number.isFinite(val)) {
    // Excel serial date (reasonable calendar range 1990..2100 -> ~32874..73050)
    if (val > 25000 && val < 90000) {
      const parsed = XLSX.SSF.parse_date_code(val);
      if (parsed && parsed.y && parsed.m && parsed.d) {
        const ms = new Date(
          parsed.y,
          parsed.m - 1,
          parsed.d,
          parsed.H || 0,
          parsed.M || 0,
          Math.floor(parsed.S || 0)
        ).getTime();
        return { ms, display: formatDateTimeVN(ms) };
      }
    }
    return { ms: null, display: String(val) };
  }

  const raw = String(val).trim();
  if (!raw) return { ms: null, display: '' };

  // dd/MM/yyyy HH:mm[:ss] or dd-MM-yyyy HH:mm[:ss]
  let m = raw.match(
    /^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})(?:\s+|T)(\d{1,2}):(\d{2})(?::(\d{2}))?/
  );
  if (m) {
    const day = Number(m[1]);
    const month = Number(m[2]);
    let year = Number(m[3]);
    if (year < 100) year += 2000;
    const hh = Number(m[4]);
    const mm = Number(m[5]);
    const ss = Number(m[6] || 0);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && hh <= 23 && mm <= 59) {
      const ms = new Date(year, month - 1, day, hh, mm, ss).getTime();
      return { ms, display: formatDateTimeVN(ms) };
    }
  }

  // HH:mm[:ss] dd/MM/yyyy
  m = raw.match(
    /^(\d{1,2}):(\d{2})(?::(\d{2}))?\s+(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/
  );
  if (m) {
    const hh = Number(m[1]);
    const mm = Number(m[2]);
    const ss = Number(m[3] || 0);
    const day = Number(m[4]);
    const month = Number(m[5]);
    let year = Number(m[6]);
    if (year < 100) year += 2000;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && hh <= 23 && mm <= 59) {
      const ms = new Date(year, month - 1, day, hh, mm, ss).getTime();
      return { ms, display: formatDateTimeVN(ms) };
    }
  }

  // yyyy-MM-dd[T ]HH:mm[:ss]
  m = raw.match(
    /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})(?:\s+|T)(\d{1,2}):(\d{2})(?::(\d{2}))?/
  );
  if (m) {
    const year = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    const hh = Number(m[4]);
    const mm = Number(m[5]);
    const ss = Number(m[6] || 0);
    const ms = new Date(year, month - 1, day, hh, mm, ss).getTime();
    return { ms, display: formatDateTimeVN(ms) };
  }

  // Date-only dd/MM/yyyy
  m = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (m) {
    const day = Number(m[1]);
    const month = Number(m[2]);
    let year = Number(m[3]);
    if (year < 100) year += 2000;
    const ms = new Date(year, month - 1, day, 0, 0, 0).getTime();
    return {
      ms,
      display: `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`,
    };
  }

  // Fallback native ISO parse
  const nativeParsed = Date.parse(raw);
  if (!Number.isNaN(nativeParsed)) {
    return { ms: nativeParsed, display: formatDateTimeVN(nativeParsed) };
  }

  return { ms: null, display: raw };
}

const GS01_ALIASES: Record<GS01FieldKey, string[]> = {
  stt: ['stt', 'so tt', 'so thu tu'],
  maKcb: ['ma kcb', 'makcb', 'ma lk', 'ma luot kham', 'so kcb', 'ma benh nhan'],
  hoTen: ['ho ten nguoi benh', 'ho va ten', 'ho ten', 'ten benh nhan', 'benh nhan', 'nguoi benh'],
  tuoi: ['tuoi', 'nam sinh', 'ngay sinh'],
  tenDvkt: ['ten dvkt', 'ten dich vu ky thuat', 'ten dich vu', 'dich vu ky thuat', 'dvkt'],
  ngayYlenh: ['ngay y lenh', 'ngay yl', 'thoi gian y lenh', 'tg y lenh', 'ngay chi dinh'],
  ngayThucHienYl: [
    'ngay thuc hien yl',
    'ngay thuc hien y lenh',
    'ngay th yl',
    'thoi gian thuc hien yl',
    'ngay thuc hien',
    'thoi gian bat dau',
    'bat dau',
  ],
  ngayKetQua: [
    'ngay ket qua',
    'ngay tra ket qua',
    'ngay co ket qua',
    'thoi gian ket qua',
    'thoi gian ket thuc',
    'ngay kq',
    'ket thuc',
  ],
  bacSi: ['bac si', 'bs chi dinh', 'bac si chi dinh', 'bs doc', 'bac si doc'],
  nguoiThucHien: ['nguoi thuc hien', 'ktv', 'ky thuat vien', 'nguoi th', 'bac si thuc hien'],
  ngayVao: ['ngay vao', 'ngay vao vien', 'tg vao'],
  ngayRa: ['ngay ra', 'ngay ra vien', 'tg ra'],
};

const XRAY_BOOK_ALIASES: Record<XRayBookFieldKey, string[]> = {
  stt: ['stt', 'so tt', 'so thu tu'],
  maLuotKham: ['ma luot kham', 'ma kcb', 'ma lk', 'makcb', 'so luot kham', 'ma ho so'],
  hoTen: ['ho ten nguoi benh', 'ho va ten', 'ho ten', 'ten benh nhan', 'benh nhan', 'nguoi benh'],
  tuoi: ['tuoi', 'nam sinh', 'ngay sinh'],
  mayThucHien: [
    'may thuc hien',
    'ten may',
    'may chup',
    'may x quang',
    'may xq',
    'phong may',
    'thiet bi',
    'may',
  ],
  tenDvkt: ['ten dvkt', 'ten dich vu', 'ky thuat chup', 'noi dung', 'chi dinh', 'yeu cau'],
  thoiGianChup: [
    'thoi gian bat dau',
    'thoi gian chup',
    'gio chup',
    'ngay chup',
    'ngay thuc hien yl',
    'ngay thuc hien',
    'bat dau',
  ],
  thoiGianKetThuc: ['thoi gian ket thuc', 'ngay ket qua', 'gio ket thuc', 'ket thuc'],
  nguoiThucHien: ['nguoi thuc hien', 'ktv', 'ky thuat vien', 'nguoi chup'],
};

function scoreHeaderRow(row: unknown[], kind: 'gs01' | 'xray_book'): number {
  if (!Array.isArray(row)) return -1;
  const nonEmptyCells = row
    .map((c) => normalizeText(c))
    .filter((t) => t.length > 0 && t.length <= 60);

  if (nonEmptyCells.length < 3) return -1;

  const aliasesMap = kind === 'gs01' ? GS01_ALIASES : XRAY_BOOK_ALIASES;
  const allAliases = Object.values(aliasesMap).flat();
  let matchedFields = 0;
  let exactMatches = 0;

  for (const cell of nonEmptyCells) {
    if (allAliases.includes(cell)) {
      exactMatches += 2;
      matchedFields += 1;
    } else if (allAliases.some((a) => a.length >= 4 && cell.includes(a))) {
      matchedFields += 1;
    }
  }

  // Penalize rows that are mostly numbers (likely data rows)
  const numericCount = row.filter((c) => typeof c === 'number' || /^\d+([.,]\d+)?$/.test(String(c ?? '').trim())).length;
  return matchedFields * 10 + exactMatches * 5 + nonEmptyCells.length - numericCount * 3;
}

export function detectHeaderRowIndex(rawGrid: unknown[][], kind: 'gs01' | 'xray_book'): number {
  const limit = Math.min(rawGrid.length, 30);
  let bestIdx = 0;
  let bestScore = -999;

  for (let i = 0; i < limit; i++) {
    const sc = scoreHeaderRow(rawGrid[i] || [], kind);
    if (sc > bestScore) {
      bestScore = sc;
      bestIdx = i;
    }
  }
  return bestScore > 0 ? bestIdx : 0;
}

export function buildHeadersForRow(rawGrid: unknown[][], headerRowIndex: number): string[] {
  const row = rawGrid[headerRowIndex] || [];
  let maxCols = row.length;
  for (let i = headerRowIndex; i < Math.min(rawGrid.length, headerRowIndex + 15); i++) {
    if ((rawGrid[i]?.length || 0) > maxCols) {
      maxCols = rawGrid[i].length;
    }
  }
  const headers: string[] = [];
  for (let c = 0; c < maxCols; c++) {
    const rawVal = String(row[c] ?? '').trim();
    headers.push(rawVal || `Cột ${c + 1}`);
  }
  return headers;
}

export function autoMapColumns<T extends string>(
  headers: string[],
  aliases: Record<T, string[]>
): Partial<Record<T, number>> {
  const normHeaders = headers.map((h) => normalizeText(h));
  const mapping: Partial<Record<T, number>> = {};
  const usedCols = new Set<number>();

  // Pass 1: exact normalized alias match
  (Object.keys(aliases) as T[]).forEach((field) => {
    const list = aliases[field];
    for (let i = 0; i < normHeaders.length; i++) {
      if (usedCols.has(i)) continue;
      if (list.includes(normHeaders[i])) {
        mapping[field] = i;
        usedCols.add(i);
        break;
      }
    }
  });

  // Pass 2: ordered substring match (longest alias first)
  (Object.keys(aliases) as T[]).forEach((field) => {
    if (mapping[field] !== undefined) return;
    const sortedAliases = [...aliases[field]].sort((a, b) => b.length - a.length);
    for (const alias of sortedAliases) {
      if (alias.length < 3) continue;
      const idx = normHeaders.findIndex((nh, colIdx) => !usedCols.has(colIdx) && nh.includes(alias));
      if (idx !== -1) {
        mapping[field] = idx;
        usedCols.add(idx);
        break;
      }
    }
  });

  return mapping;
}

export function autoMapGS01Columns(headers: string[]): GS01ColumnMapping {
  return autoMapColumns<GS01FieldKey>(headers, GS01_ALIASES);
}

export function autoMapXRayBookColumns(headers: string[]): XRayBookColumnMapping {
  return autoMapColumns<XRayBookFieldKey>(headers, XRAY_BOOK_ALIASES);
}

export async function parseExcelWorkbookFile(
  file: File,
  kind: 'gs01' | 'xray_book'
): Promise<{
  workbook: LoadedWorkbookFile;
  gs01Mapping?: GS01ColumnMapping;
  bookMapping?: XRayBookColumnMapping;
}> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  if (ext !== 'xlsx' && ext !== 'xls') {
    throw new Error('Chỉ hỗ trợ định dạng file Excel .xlsx hoặc .xls.');
  }

  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, {
    type: 'array',
    cellDates: false,
    raw: true,
  });

  if (!wb.SheetNames || wb.SheetNames.length === 0) {
    throw new Error('File Excel không chứa sheet dữ liệu nào.');
  }

  const sheets: Record<string, SheetPreviewData> = {};
  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    const rawGrid = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      defval: '',
      blankrows: false,
      raw: true,
    });
    const detectedHeaderRowIndex = detectHeaderRowIndex(rawGrid, kind);
    const headers = buildHeadersForRow(rawGrid, detectedHeaderRowIndex);
    const dataRowCount = rawGrid
      .slice(detectedHeaderRowIndex + 1)
      .filter((r) => Array.isArray(r) && r.some((cell) => String(cell ?? '').trim() !== '')).length;

    sheets[sheetName] = {
      name: sheetName,
      totalGridRows: rawGrid.length,
      detectedHeaderRowIndex,
      headerRowIndex: detectedHeaderRowIndex,
      headers,
      rawGrid,
      dataRowCount,
    };
  }

  // Pick sheet with highest dataRowCount as default selectedSheet
  let bestSheet = wb.SheetNames[0];
  let bestCount = -1;
  for (const name of wb.SheetNames) {
    if (sheets[name].dataRowCount > bestCount) {
      bestCount = sheets[name].dataRowCount;
      bestSheet = name;
    }
  }

  const activeSheet = sheets[bestSheet];
  const workbook: LoadedWorkbookFile = {
    fileName: file.name,
    fileSizeBytes: file.size,
    fileExt: ext,
    sheetNames: wb.SheetNames,
    selectedSheet: bestSheet,
    sheets,
    status: 'parsed',
  };

  if (kind === 'gs01') {
    return {
      workbook,
      gs01Mapping: autoMapGS01Columns(activeSheet.headers),
    };
  }
  return {
    workbook,
    bookMapping: autoMapXRayBookColumns(activeSheet.headers),
  };
}

export function updateSheetHeaderRow(
  sheet: SheetPreviewData,
  newHeaderRowIndex: number
): SheetPreviewData {
  const clamped = Math.max(0, Math.min(sheet.rawGrid.length - 1, newHeaderRowIndex));
  const headers = buildHeadersForRow(sheet.rawGrid, clamped);
  const dataRowCount = sheet.rawGrid
    .slice(clamped + 1)
    .filter((r) => Array.isArray(r) && r.some((cell) => String(cell ?? '').trim() !== '')).length;
  return {
    ...sheet,
    headerRowIndex: clamped,
    headers,
    dataRowCount,
  };
}

const ULTRASOUND_KEYWORDS = [
  'sieu am',
  'doppler',
  'sonography',
  'ultrasound',
];

const NON_XRAY_EXCLUSION_KEYWORDS = [
  'sieu am',
  'doppler',
  'xet nghiem',
  'huyet hoc',
  'sinh hoa',
  'mien dich',
  'vi sinh',
  'nuoc tieu',
  'cat lop vi tinh',
  'clvt',
  'ct scanner',
  'msct',
  'cong huong tu',
  'mri',
  'noi soi',
  'dien tim',
  'dien nao',
  'do loang xuong',
  'dexa',
  'giai phau benh',
  'te bao hoc',
  'kham benh',
  'giuong benh',
  'thu thuat',
  'phau thuat',
  'tiem ',
  'truyen ',
];

const XRAY_POSITIVE_KEYWORDS = [
  'x quang',
  'xquang',
  'chup xq',
  'xq ',
  ' xq',
  'nhu anh',
  'mammography',
  'panorex',
  'panorama',
  'cephalometric',
  'cty xq',
  'chup tim phoi',
  'chup phoi',
  'chup nguc',
  'chup xuong',
  'chup cot song',
  'chup so ',
  'chup xoang',
  'chup khop',
  'chup bung khong chuan bi',
  'chup he tiet nieu khong chuan bi',
  'kỹ thuật chụp x',
  'ky thuat chup x',
];

export function classifyGs01Service(serviceNameRaw: string): ServiceCategory {
  const norm = normalizeText(serviceNameRaw);
  if (!norm) return 'other';

  // First detect ultrasound explicitly (needed for Error 5 & schedule conflict checks)
  if (ULTRASOUND_KEYWORDS.some((kw) => norm.includes(kw))) {
    return 'ultrasound';
  }

  // Strictly exclude non-X-ray modalities/labs before checking X-ray keywords
  if (NON_XRAY_EXCLUSION_KEYWORDS.some((kw) => norm.includes(kw))) {
    return 'other';
  }

  // Explicit X-ray patterns (x-quang, xquang, chup xq, etc.)
  if (XRAY_POSITIVE_KEYWORDS.some((kw) => norm.includes(kw))) {
    return 'xray';
  }

  // Regex edge case for standalone tokens like "XQ", "X.Q", "DR", "CR" when accompanied by "chup"
  if (/\bchup\b/.test(norm) && (/\bxq\b/.test(norm) || /\bdr\b/.test(norm) || /\bcr\b/.test(norm))) {
    return 'xray';
  }

  return 'other';
}

function readCellStr(row: unknown[], colIdx: number | undefined): string {
  if (colIdx === undefined || colIdx < 0) return '';
  return String(row[colIdx] ?? '').trim();
}

function readCellVal(row: unknown[], colIdx: number | undefined): unknown {
  if (colIdx === undefined || colIdx < 0) return '';
  return row[colIdx];
}

export function extractGS01Rows(
  sheet: SheetPreviewData,
  mapping: GS01ColumnMapping
): ParsedGS01Row[] {
  const out: ParsedGS01Row[] = [];
  const startRow = sheet.headerRowIndex + 1;

  for (let i = startRow; i < sheet.rawGrid.length; i++) {
    const row = sheet.rawGrid[i];
    if (!Array.isArray(row)) continue;
    const hasAnyValue = row.some((c) => String(c ?? '').trim() !== '');
    if (!hasAnyValue) continue;

    const maKcb = readCellStr(row, mapping.maKcb);
    const hoTen = readCellStr(row, mapping.hoTen);
    const tenDvkt = readCellStr(row, mapping.tenDvkt);

    // Skip summary/footer rows that lack both code and service/patient
    const normMa = normalizeText(maKcb);
    const normName = normalizeText(hoTen);
    if (
      normMa.startsWith('tong') ||
      normName.startsWith('tong cong') ||
      (!maKcb && !tenDvkt)
    ) {
      continue;
    }

    const ylParsed = parseExcelDateTime(readCellVal(row, mapping.ngayYlenh));
    const thParsed = parseExcelDateTime(readCellVal(row, mapping.ngayThucHienYl));
    const kqParsed = parseExcelDateTime(readCellVal(row, mapping.ngayKetQua));
    const vaoParsed = parseExcelDateTime(readCellVal(row, mapping.ngayVao));
    const raParsed = parseExcelDateTime(readCellVal(row, mapping.ngayRa));

    out.push({
      rowIndex: i + 1,
      stt: readCellStr(row, mapping.stt) || String(out.length + 1),
      maKcb,
      maKcbNorm: normalizeCode(maKcb),
      hoTen,
      tuoi: readCellStr(row, mapping.tuoi),
      tenDvkt,
      category: classifyGs01Service(tenDvkt),
      ngayYlenhText: ylParsed.display || readCellStr(row, mapping.ngayYlenh),
      ngayYlenhMs: ylParsed.ms,
      ngayThucHienYlText: thParsed.display || readCellStr(row, mapping.ngayThucHienYl),
      ngayThucHienYlMs: thParsed.ms,
      ngayKetQuaText: kqParsed.display || readCellStr(row, mapping.ngayKetQua),
      ngayKetQuaMs: kqParsed.ms,
      bacSi: readCellStr(row, mapping.bacSi),
      nguoiThucHien: readCellStr(row, mapping.nguoiThucHien),
      ngayVaoText: vaoParsed.display || readCellStr(row, mapping.ngayVao),
      ngayVaoMs: vaoParsed.ms,
      ngayRaText: raParsed.display || readCellStr(row, mapping.ngayRa),
      ngayRaMs: raParsed.ms,
    });
  }

  return out;
}

export function extractXRayBookRows(
  sheet: SheetPreviewData,
  mapping: XRayBookColumnMapping
): ParsedXRayBookRow[] {
  const out: ParsedXRayBookRow[] = [];
  const startRow = sheet.headerRowIndex + 1;

  for (let i = startRow; i < sheet.rawGrid.length; i++) {
    const row = sheet.rawGrid[i];
    if (!Array.isArray(row)) continue;
    const hasAnyValue = row.some((c) => String(c ?? '').trim() !== '');
    if (!hasAnyValue) continue;

    const maLuotKham = readCellStr(row, mapping.maLuotKham);
    const hoTen = readCellStr(row, mapping.hoTen);
    const mayThucHien = readCellStr(row, mapping.mayThucHien);
    const normMa = normalizeText(maLuotKham);
    const normName = normalizeText(hoTen);

    if (
      normMa.startsWith('tong') ||
      normName.startsWith('tong cong') ||
      (!maLuotKham && !hoTen && !mayThucHien)
    ) {
      continue;
    }

    const startParsed = parseExcelDateTime(readCellVal(row, mapping.thoiGianChup));
    const endParsed = parseExcelDateTime(readCellVal(row, mapping.thoiGianKetThuc));

    out.push({
      rowIndex: i + 1,
      stt: readCellStr(row, mapping.stt) || String(out.length + 1),
      maLuotKham,
      maLuotKhamNorm: normalizeCode(maLuotKham),
      hoTen,
      tuoi: readCellStr(row, mapping.tuoi),
      mayThucHien,
      mayNorm: normalizeMachineName(mayThucHien),
      tenDvkt: readCellStr(row, mapping.tenDvkt),
      thoiGianChupText: startParsed.display || readCellStr(row, mapping.thoiGianChup),
      thoiGianChupMs: startParsed.ms,
      thoiGianKetThucText: endParsed.display || readCellStr(row, mapping.thoiGianKetThuc),
      thoiGianKetThucMs: endParsed.ms,
      nguoiThucHien: readCellStr(row, mapping.nguoiThucHien),
    });
  }

  return out;
}
