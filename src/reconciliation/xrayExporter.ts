import * as XLSX from 'xlsx';
import { ReconciliationResult } from './types';
import { formatDateTimeVN, formatDurationMinutes } from './xrayParser';

export type ReconciliationReportKind =
  | 'all'
  | 'patients'
  | 'errors'
  | 'ultrasound'
  | 'proposals'
  | 'unmatched'
  | 'summary';

function fitColumnWidths(rows: Array<Record<string, unknown>>): Array<{ wch: number }> {
  if (rows.length === 0) return [{ wch: 24 }];
  const keys = Object.keys(rows[0]);
  return keys.map((key) => {
    let maxLen = key.length;
    for (const row of rows) {
      const val = String(row[key] ?? '');
      if (val.length > maxLen) maxLen = val.length;
    }
    return { wch: Math.min(54, Math.max(12, maxLen + 3)) };
  });
}

function buildWorksheetFromObjects(rows: Array<Record<string, unknown>>, emptyNotice: string) {
  const effectiveRows =
    rows.length > 0 ? rows : [{ 'Thông báo': emptyNotice }];
  const ws = XLSX.utils.json_to_sheet(effectiveRows);
  ws['!cols'] = fitColumnWidths(effectiveRows);
  return ws;
}

function buildPatientRows(result: ReconciliationResult) {
  return result.xrayRecords.map((r) => ({
    'STT': r.stt,
    'Họ tên người bệnh': r.hoTen,
    'Tuổi': r.tuoi,
    'Mã KCB': r.maKcb,
    'Tên dịch vụ kỹ thuật': r.tenDvkt,
    'Ngày y lệnh': r.ngayYlenhText,
    'Ngày thực hiện YL': r.ngayThucHienYlText,
    'Ngày kết quả': r.ngayKetQuaText,
    'Bác sĩ': r.bacSi,
    'Người thực hiện': r.nguoiThucHien,
    'Ngày vào': r.ngayVaoText,
    'Ngày ra': r.ngayRaText,
    'Thời gian bắt đầu': r.startText,
    'Thời gian kết thúc': r.endText,
    'Thời gian thực hiện': r.durationText,
    'Máy thực hiện': r.mayThucHien,
    'Trạng thái đối chiếu': r.matchStatusLabel,
    'Chi tiết đối chiếu': r.matchReason,
    'Số lỗi phát hiện': r.errors.length,
    'Danh sách lỗi': r.errors.map((e) => e.codeLabel).join(', ') || 'Không có',
  }));
}

function buildErrorRows(result: ReconciliationResult) {
  return result.errors.map((e, idx) => ({
    'STT': idx + 1,
    'STT BN': e.stt,
    'Loại lỗi': e.codeLabel,
    'Tên lỗi': e.title,
    'Mức độ':
      e.severity === 'critical'
        ? 'Nghiêm trọng'
        : e.severity === 'high'
        ? 'Cao'
        : 'Trung bình',
    'Họ tên người bệnh': e.patientName,
    'Mã KCB': e.maKcb,
    'Dịch vụ X-quang': e.tenDvkt,
    'Máy thực hiện': e.machine,
    'Thời gian bắt đầu': e.startText,
    'Thời gian kết thúc': e.endText,
    'Thời lượng': formatDurationMinutes(e.durationMinutes),
    'Bản ghi / Bệnh nhân liên quan': e.relatedSummary,
    'Nguyên nhân chi tiết': e.reason,
  }));
}

function buildUltrasoundRows(result: ReconciliationResult) {
  const usByCode = new Map<string, typeof result.ultrasoundRecords>();
  for (const us of result.ultrasoundRecords) {
    if (!us.maKcbNorm) continue;
    const arr = usByCode.get(us.maKcbNorm) || [];
    arr.push(us);
    usByCode.set(us.maKcbNorm, arr);
  }

  const rows: Array<Record<string, unknown>> = [];
  let stt = 1;

  for (const xr of result.xrayRecords) {
    const patientUs = xr.maKcbNorm ? usByCode.get(xr.maKcbNorm) || [] : [];
    if (patientUs.length === 0) continue;

    for (const us of patientUs) {
      const overlap = xr.ultrasoundOverlaps.find(
        (ov) => ov.ultrasoundRecordId === `us-${us.rowIndex}`
      );
      rows.push({
        'STT': stt++,
        'Họ tên người bệnh': xr.hoTen,
        'Mã KCB': xr.maKcb,
        'Máy X-quang': xr.mayThucHien,
        'Dịch vụ X-quang': xr.tenDvkt,
        'X-quang bắt đầu': xr.ngayThucHienYlText,
        'X-quang kết thúc': xr.ngayKetQuaText,
        'Dịch vụ Siêu âm (GS01)': us.tenDvkt,
        'Siêu âm bắt đầu': us.ngayThucHienYlText || '—',
        'Siêu âm kết thúc': us.ngayKetQuaText || '—',
        'Kết quả đối chiếu': overlap ? 'CÓ GIAO THỜI GIAN (Lỗi 5)' : 'Không trùng giờ',
        'Thời gian giao (phút)': overlap ? overlap.overlapMinutes : 0,
      });
    }
  }

  return rows;
}

function buildProposalRows(result: ReconciliationResult) {
  return result.proposals.map((p, idx) => ({
    'STT': idx + 1,
    'STT BN': p.stt,
    'Họ tên người bệnh': p.patientName,
    'Mã KCB': p.maKcb,
    'Dịch vụ X-quang': p.tenDvkt,
    'Máy thực hiện': p.machine,
    'Các lỗi cần xử lý': p.errorCodes.join(', '),
    'Giờ bắt đầu cũ': p.originalStartText,
    'Giờ kết thúc cũ': p.originalEndText,
    'Thời lượng cũ': formatDurationMinutes(p.originalDurationMin),
    'Thời lượng phân tích': p.isAssumedMinDuration
      ? `${p.analysisDurationMin} phút (Giả định tối thiểu)`
      : `${p.analysisDurationMin} phút (Giữ nguyên)`,
    'Cần xác minh': p.needsVerification ? 'Có — Cần xác minh' : 'Không',
    'Giờ bắt đầu đề xuất (Phân tích)': p.proposedStartText,
    'Giờ kết thúc đề xuất (Phân tích)': p.proposedEndText,
    'Độ dịch chuyển (phút)': p.shiftMinutes ?? '—',
    'Đạt toàn bộ ràng buộc': p.verifiedChecks.noNewConflictCreated ? 'Đạt' : 'Chưa đạt',
    'Ghi chú phân tích (Không sửa dữ liệu gốc)': p.analyticalNote,
  }));
}

function buildUnmatchedRows(result: ReconciliationResult) {
  const rows: Array<Record<string, unknown>> = [];
  let stt = 1;

  for (const r of result.xrayRecords) {
    if (r.matchStatus === 'matched_certain') continue;
    rows.push({
      'STT': stt++,
      'Nguồn dữ liệu': 'GS01 (Dịch vụ X-quang)',
      'Trạng thái': r.matchStatusLabel,
      'Mã KCB / Mã lượt khám': r.maKcb,
      'Họ tên người bệnh': r.hoTen,
      'Tuổi': r.tuoi,
      'Dịch vụ kỹ thuật': r.tenDvkt,
      'Máy thực hiện': r.mayThucHien,
      'Thời gian thực hiện YL': r.ngayThucHienYlText,
      'Dòng Excel': `Dòng ${r.gs01RowIndex}`,
      'Lý do cần xử lý / xác minh': r.matchReason,
    });
  }

  for (const b of result.unmatchedBook) {
    rows.push({
      'STT': stt++,
      'Nguồn dữ liệu': 'Sổ X-quang (Chưa khớp GS01)',
      'Trạng thái': 'Chưa đối chiếu',
      'Mã KCB / Mã lượt khám': b.maLuotKham,
      'Họ tên người bệnh': b.hoTen,
      'Tuổi': b.tuoi,
      'Dịch vụ kỹ thuật': b.tenDvkt,
      'Máy thực hiện': b.mayThucHien,
      'Thời gian thực hiện YL': b.thoiGianChupText,
      'Dòng Excel': `Dòng ${b.bookRowIndex}`,
      'Lý do cần xử lý / xác minh': b.reason,
    });
  }

  return rows;
}

function buildSummaryRows(
  result: ReconciliationResult,
  gs01FileName: string,
  bookFileName: string
) {
  const s = result.summary;
  const generatedAt = formatDateTimeVN(Date.now());
  return [
    { 'Hạng mục': 'Thời điểm xuất báo cáo', 'Giá trị': generatedAt, 'Ghi chú': 'Xử lý trực tiếp trên trình duyệt' },
    { 'Hạng mục': 'File Sổ GS01', 'Giá trị': gs01FileName, 'Ghi chú': 'Dữ liệu nghiệp vụ chính' },
    { 'Hạng mục': 'File Sổ X-quang', 'Giá trị': bookFileName, 'Ghi chú': 'Nguồn tên BN & máy thực hiện' },
    { 'Hạng mục': 'Tổng dòng dữ liệu GS01', 'Giá trị': s.gs01TotalDataRows, 'Ghi chú': '' },
    { 'Hạng mục': 'Dịch vụ X-quang lọc từ GS01', 'Giá trị': s.gs01XRayCount, 'Ghi chú': 'Đã loại trừ Siêu âm, Xét nghiệm, CT/MRI...' },
    { 'Hạng mục': 'Dịch vụ Siêu âm lọc từ GS01', 'Giá trị': s.gs01UltrasoundCount, 'Ghi chú': 'Dùng kiểm tra giao thời gian (Lỗi 5)' },
    { 'Hạng mục': 'Số bản ghi trong Sổ X-quang', 'Giá trị': s.xrayBookCount, 'Ghi chú': '' },
    { 'Hạng mục': 'Đối chiếu chắc chắn', 'Giá trị': s.matchedCertainCount, 'Ghi chú': '' },
    { 'Hạng mục': 'Ghép cần xác minh lại', 'Giá trị': s.needsVerificationCount, 'Ghi chú': 'Bao gồm ca nhiều lần chụp hoặc lệch giờ' },
    { 'Hạng mục': 'GS01 chưa tìm thấy trong Sổ X-quang', 'Giá trị': s.unmatchedGs01Count, 'Ghi chú': '' },
    { 'Hạng mục': 'Sổ X-quang chưa khớp GS01', 'Giá trị': s.unmatchedBookCount, 'Ghi chú': '' },
    { 'Hạng mục': 'Số bản ghi có ít nhất 1 lỗi', 'Giá trị': s.totalErrorRecords, 'Ghi chú': `Tổng ${s.totalErrorInstances} lượt lỗi` },
    { 'Hạng mục': 'Lỗi 1 (< 3 phút)', 'Giá trị': s.err1Count, 'Ghi chú': 'Ngày kết quả - Ngày thực hiện YL < 3 phút' },
    { 'Hạng mục': 'Lỗi 2 (Trùng BĐ & cùng máy)', 'Giá trị': s.err2Count, 'Ghi chú': '' },
    { 'Hạng mục': 'Lỗi 3 (Trùng giờ kết thúc)', 'Giá trị': s.err3Count, 'Ghi chú': '' },
    { 'Hạng mục': 'Lỗi 4 (Lồng giờ cùng máy - đã bỏ tính lỗi)', 'Giá trị': s.err4Count, 'Ghi chú': 'Không tính lỗi khi khác giờ bắt đầu cùng máy và khác giờ kết thúc' },
    { 'Hạng mục': 'Lỗi 5 (Giao với Siêu âm cùng BN)', 'Giá trị': s.err5Count, 'Ghi chú': '' },
    { 'Hạng mục': 'Số phương án đề xuất phân tích', 'Giá trị': s.proposalCount, 'Ghi chú': `${s.assumedDurationProposalCount} ca dùng giả định 3 phút (cần xác minh)` },
    { 'Hạng mục': 'Danh sách máy phát hiện', 'Giá trị': s.machinesDetected.join(', ') || 'Chưa có', 'Ghi chú': '' },
  ];
}

export function exportReconciliationExcel(params: {
  kind: ReconciliationReportKind;
  result: ReconciliationResult;
  gs01FileName: string;
  bookFileName: string;
}): { fileName: string } {
  const { kind, result, gs01FileName, bookFileName } = params;
  const wb = XLSX.utils.book_new();
  const dateStamp = new Date().toISOString().slice(0, 10);

  const appendSummary = () => {
    const ws = buildWorksheetFromObjects(
      buildSummaryRows(result, gs01FileName, bookFileName),
      'Chưa có dữ liệu tổng hợp'
    );
    XLSX.utils.book_append_sheet(wb, ws, 'BaoCao_TongHop');
  };
  const appendPatients = () => {
    const ws = buildWorksheetFromObjects(
      buildPatientRows(result),
      'Không có bản ghi bệnh nhân X-quang'
    );
    XLSX.utils.book_append_sheet(wb, ws, 'DS_BN_XQuang');
  };
  const appendErrors = () => {
    const ws = buildWorksheetFromObjects(
      buildErrorRows(result),
      'Không phát hiện lỗi thời gian nào'
    );
    XLSX.utils.book_append_sheet(wb, ws, 'DS_CacLoi');
  };
  const appendUltrasound = () => {
    const ws = buildWorksheetFromObjects(
      buildUltrasoundRows(result),
      'Không có bệnh nhân X-quang nào có dịch vụ Siêu âm cùng Mã KCB'
    );
    XLSX.utils.book_append_sheet(wb, ws, 'DoiChieu_SieuAm');
  };
  const appendProposals = () => {
    const ws = buildWorksheetFromObjects(
      buildProposalRows(result),
      'Không có bản ghi nào cần đề xuất điều chỉnh'
    );
    XLSX.utils.book_append_sheet(wb, ws, 'DeXuat_KhacPhuc');
  };
  const appendUnmatched = () => {
    const ws = buildWorksheetFromObjects(
      buildUnmatchedRows(result),
      'Tất cả dữ liệu đã được đối chiếu chắc chắn'
    );
    XLSX.utils.book_append_sheet(wb, ws, 'ChuaDoiChieu');
  };

  let fileName = `DoiSoat-XQuang-TongHop-${dateStamp}.xlsx`;
  if (kind === 'all') {
    appendSummary();
    appendPatients();
    appendErrors();
    appendUltrasound();
    appendProposals();
    appendUnmatched();
    fileName = `DoiSoat-XQuang-DayDu-${dateStamp}.xlsx`;
  } else if (kind === 'patients') {
    appendPatients();
    fileName = `DoiSoat-XQuang-DanhSachBN-${dateStamp}.xlsx`;
  } else if (kind === 'errors') {
    appendErrors();
    fileName = `DoiSoat-XQuang-DanhSachLoi-${dateStamp}.xlsx`;
  } else if (kind === 'ultrasound') {
    appendUltrasound();
    fileName = `DoiSoat-XQuang-DoiChieuSieuAm-${dateStamp}.xlsx`;
  } else if (kind === 'proposals') {
    appendProposals();
    fileName = `DoiSoat-XQuang-DeXuatKhacPhuc-${dateStamp}.xlsx`;
  } else if (kind === 'unmatched') {
    appendUnmatched();
    fileName = `DoiSoat-XQuang-ChuaDoiChieu-${dateStamp}.xlsx`;
  } else {
    appendSummary();
    fileName = `DoiSoat-XQuang-BaoCaoTongHop-${dateStamp}.xlsx`;
  }

  XLSX.writeFile(wb, fileName);
  return { fileName };
}
