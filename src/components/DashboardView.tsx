import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Calendar,
  ExternalLink,
  FileSpreadsheet,
  RefreshCw,
} from 'lucide-react';
import { MachineConfig, MachineKey, MACHINES } from '../data/schedules';
import { DashboardRangeResponse, fetchDashboardRange } from '../services/scheduleApi';
import { exportDashboardExcel } from '../utils/excelExport';
import {
  buildMachinesFromSettings,
  countCheckedSlotsInRows,
  countTotalSlots,
  ScheduleSettings,
} from '../utils/scheduleGenerator';
import { formatDateDisplayVN, formatTimeVN, getTodayKeyVN, parseHHMM } from '../utils/vnTime';

interface DashboardViewProps {
  todayKey: string;
  scheduleSettings: ScheduleSettings;
  onOpenScheduleDate: (dateKey: string) => void;
  onNotify: (type: 'info' | 'error' | 'success', message: string) => void;
}

type RangePresetId = 'today' | '7d' | '14d' | '30d' | 'month' | 'custom';
type SortField = 'date' | 'morning' | 'afternoon' | 'total' | 'pct';
type SortDir = 'asc' | 'desc';

const MACHINE_SERIES_COLORS = [
  {
    dotClass: 'bg-[#0D4EA6] dark:bg-[#38BDF8]',
    fillClass: 'fill-[#0D4EA6] dark:fill-[#38BDF8]',
    barClass: 'bg-[#0D4EA6] dark:bg-[#38BDF8]',
  },
  {
    dotClass: 'bg-[#059669] dark:bg-[#34D399]',
    fillClass: 'fill-[#059669] dark:fill-[#34D399]',
    barClass: 'bg-[#059669] dark:bg-[#34D399]',
  },
  {
    dotClass: 'bg-[#D97706] dark:bg-[#FBBF24]',
    fillClass: 'fill-[#D97706] dark:fill-[#FBBF24]',
    barClass: 'bg-[#D97706] dark:bg-[#FBBF24]',
  },
  {
    dotClass: 'bg-[#7C3AED] dark:bg-[#A78BFA]',
    fillClass: 'fill-[#7C3AED] dark:fill-[#A78BFA]',
    barClass: 'bg-[#7C3AED] dark:bg-[#A78BFA]',
  },
];

const WEEKDAYS_VN = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

function shiftDateKeyUTC(dateKey: string, deltaDays: number): string {
  const m = String(dateKey || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return dateKey;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + deltaDays));
  return d.toISOString().slice(0, 10);
}

function getWeekdayLabelVN(dateKey: string): string {
  const m = String(dateKey || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return WEEKDAYS_VN[d.getUTCDay()] || '';
}

function formatShortDateVN(dateKey: string): string {
  const m = String(dateKey || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return dateKey;
  return `${m[3]}/${m[2]}`;
}

function formatUpdatedTimestampVN(iso: string | null): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  return formatTimeVN(dt);
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  todayKey,
  scheduleSettings,
  onOpenScheduleDate,
  onNotify,
}) => {
  const baseToday = todayKey || getTodayKeyVN();

  const [preset, setPreset] = useState<RangePresetId>('7d');
  const [appliedRange, setAppliedRange] = useState<{ from: string; to: string }>(() => ({
    from: shiftDateKeyUTC(baseToday, -6),
    to: baseToday,
  }));
  const [fromInput, setFromInput] = useState<string>(() => shiftDateKeyUTC(baseToday, -6));
  const [toInput, setToInput] = useState<string>(() => baseToday);

  const [machineFilter, setMachineFilter] = useState<'ALL' | MachineKey>('ALL');
  const [onlyActiveDays, setOnlyActiveDays] = useState<boolean>(false);
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const [data, setData] = useState<DashboardRangeResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);

  const loadRange = useCallback(async (fromDk: string, toDk: string) => {
    setLoading(true);
    setErrorMsg(null);
    setHoveredDayIdx(null);
    try {
      const res = await fetchDashboardRange(fromDk, toDk);
      setData(res);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể tải dữ liệu thống kê từ máy chủ.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRange(appliedRange.from, appliedRange.to);
  }, [appliedRange.from, appliedRange.to, loadRange]);

  const applyPresetRange = (nextPreset: Exclude<RangePresetId, 'custom'>) => {
    const anchorTo = todayKey || getTodayKeyVN();
    let nextFrom = anchorTo;
    if (nextPreset === '7d') {
      nextFrom = shiftDateKeyUTC(anchorTo, -6);
    } else if (nextPreset === '14d') {
      nextFrom = shiftDateKeyUTC(anchorTo, -13);
    } else if (nextPreset === '30d') {
      nextFrom = shiftDateKeyUTC(anchorTo, -29);
    } else if (nextPreset === 'month') {
      nextFrom = `${anchorTo.slice(0, 7)}-01`;
    }
    setPreset(nextPreset);
    setFromInput(nextFrom);
    setToInput(anchorTo);
    setAppliedRange({ from: nextFrom, to: anchorTo });
  };

  const handleApplyCustomRange = () => {
    if (!fromInput || !toInput) {
      onNotify('error', 'Vui lòng chọn đầy đủ Từ ngày và Đến ngày.');
      return;
    }
    if (fromInput > toInput) {
      onNotify('error', 'Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc.');
      return;
    }
    const fromD = new Date(`${fromInput}T00:00:00.000Z`);
    const toD = new Date(`${toInput}T00:00:00.000Z`);
    const diffDays = Math.round((toD.getTime() - fromD.getTime()) / 86_400_000) + 1;
    if (diffDays > 90) {
      onNotify('error', 'Khoảng thống kê tối đa 90 ngày mỗi lần truy vấn.');
      return;
    }
    setPreset('custom');
    setAppliedRange({ from: fromInput, to: toInput });
  };

  const activeSettings = data?.settings || scheduleSettings;

  const { machines: allMachines } = useMemo(
    () => buildMachinesFromSettings(MACHINES, activeSettings),
    [activeSettings]
  );

  // If user selected a machine that no longer exists in settings, reset filter safely
  useEffect(() => {
    if (machineFilter !== 'ALL' && !allMachines.some((m) => m.key === machineFilter)) {
      setMachineFilter('ALL');
    }
  }, [allMachines, machineFilter]);

  const scopedMachines = useMemo<MachineConfig[]>(() => {
    if (machineFilter === 'ALL') return allMachines;
    return allMachines.filter((m) => m.key === machineFilter);
  }, [allMachines, machineFilter]);

  // Compute all real metrics from backend days + scheduleSettings timetable
  const analytics = useMemo(() => {
    const rawDays = data?.days || [];
    const capacityByMachine: Record<string, number> = {};
    const slotHourLookupByMachine: Record<string, Record<string, number>> = {};

    for (const m of allMachines) {
      capacityByMachine[m.key] = countTotalSlots(m.rows);
      const hourMap: Record<string, number> = {};
      for (const row of m.rows) {
        if (row.morningStart) {
          const min = parseHHMM(row.morningStart);
          if (min !== null) hourMap[`m:${row.stt}`] = Math.floor(min / 60);
        }
        if (row.afternoonStart) {
          const min = parseHHMM(row.afternoonStart);
          if (min !== null) hourMap[`a:${row.stt}`] = Math.floor(min / 60);
        }
      }
      slotHourLookupByMachine[m.key] = hourMap;
    }

    const dailyCapacity = scopedMachines.reduce(
      (sum, m) => sum + (capacityByMachine[m.key] || 0),
      0
    );

    const machineTotals: Record<
      string,
      {
        checked: number;
        morning: number;
        afternoon: number;
        capacityPerDay: number;
        totalCapacity: number;
        utilizationPct: number;
      }
    > = {};

    for (const m of allMachines) {
      const capDay = capacityByMachine[m.key] || 0;
      machineTotals[m.key] = {
        checked: 0,
        morning: 0,
        afternoon: 0,
        capacityPerDay: capDay,
        totalCapacity: capDay * rawDays.length,
        utilizationPct: 0,
      };
    }

    const hourBuckets: Record<number, number> = {};
    let totalChecked = 0;
    let totalMorning = 0;
    let totalAfternoon = 0;
    let activeDaysCount = 0;

    const dailyRows = rawDays.map((day) => {
      const machineCounts: Record<string, number> = {};
      let dayMorning = 0;
      let dayAfternoon = 0;
      let dayTotal = 0;
      let latestUpdatedIso: string | null = null;

      for (const m of allMachines) {
        const entry = day.machines?.[m.key];
        const slots = entry?.state || {};
        const stats = countCheckedSlotsInRows(m.rows, slots);

        machineCounts[m.key] = stats.totalChecked;
        machineTotals[m.key].checked += stats.totalChecked;
        machineTotals[m.key].morning += stats.morningChecked;
        machineTotals[m.key].afternoon += stats.afternoonChecked;

        if (machineFilter === 'ALL' || machineFilter === m.key) {
          dayMorning += stats.morningChecked;
          dayAfternoon += stats.afternoonChecked;
          dayTotal += stats.totalChecked;

          if (entry?.updatedAt && (!latestUpdatedIso || entry.updatedAt > latestUpdatedIso)) {
            latestUpdatedIso = entry.updatedAt;
          }

          const hourMap = slotHourLookupByMachine[m.key] || {};
          for (const [sk, val] of Object.entries(slots)) {
            if (!val) continue;
            const hr = hourMap[sk];
            if (typeof hr === 'number') {
              hourBuckets[hr] = (hourBuckets[hr] || 0) + 1;
            }
          }
        }
      }

      if (dayTotal > 0) {
        activeDaysCount += 1;
      }

      totalChecked += dayTotal;
      totalMorning += dayMorning;
      totalAfternoon += dayAfternoon;

      const utilPct =
        dailyCapacity > 0 ? Math.round((dayTotal / dailyCapacity) * 1000) / 10 : 0;

      return {
        dateKey: day.dateKey,
        weekdayLabel: getWeekdayLabelVN(day.dateKey),
        machineCounts,
        morningCount: dayMorning,
        afternoonCount: dayAfternoon,
        totalChecked: dayTotal,
        totalCapacity: dailyCapacity,
        utilizationPct: utilPct,
        lastUpdatedIso: latestUpdatedIso,
        lastUpdatedLabel: formatUpdatedTimestampVN(latestUpdatedIso),
      };
    });

    let peakDay: { dateKey: string; total: number } | null = null;
    for (const dr of dailyRows) {
      if (!peakDay || dr.totalChecked > peakDay.total) {
        peakDay = { dateKey: dr.dateKey, total: dr.totalChecked };
      }
    }

    for (const m of allMachines) {
      const mt = machineTotals[m.key];
      mt.utilizationPct =
        mt.totalCapacity > 0 ? Math.round((mt.checked / mt.totalCapacity) * 1000) / 10 : 0;
    }

    const totalCapacity = dailyCapacity * rawDays.length;
    const utilizationPct =
      totalCapacity > 0 ? Math.round((totalChecked / totalCapacity) * 1000) / 10 : 0;
    const avgPerActiveDay =
      activeDaysCount > 0 ? Math.round((totalChecked / activeDaysCount) * 10) / 10 : 0;
    const avgPerCalendarDay =
      rawDays.length > 0 ? Math.round((totalChecked / rawDays.length) * 10) / 10 : 0;
    const morningPct =
      totalChecked > 0 ? Math.round((totalMorning / totalChecked) * 1000) / 10 : 0;
    const afternoonPct =
      totalChecked > 0 ? Math.round((totalAfternoon / totalChecked) * 1000) / 10 : 0;

    // Build sorted hourly list covering all active schedule hours
    const allScheduleHours = new Set<number>();
    for (const m of scopedMachines) {
      for (const r of m.rows) {
        const mh = parseHHMM(r.morningStart);
        if (mh !== null) allScheduleHours.add(Math.floor(mh / 60));
        const ah = parseHHMM(r.afternoonStart);
        if (ah !== null) allScheduleHours.add(Math.floor(ah / 60));
      }
    }
    const hourlySeries = Array.from(allScheduleHours)
      .sort((a, b) => a - b)
      .map((hour) => ({
        hour,
        label: `${String(hour).padStart(2, '0')}:00`,
        windowLabel: `${String(hour).padStart(2, '0')}:00 – ${String(hour + 1).padStart(2, '0')}:00`,
        count: hourBuckets[hour] || 0,
      }));

    let peakHour: { label: string; windowLabel: string; count: number } | null = null;
    for (const hb of hourlySeries) {
      if (hb.count > 0 && (!peakHour || hb.count > peakHour.count)) {
        peakHour = hb;
      }
    }

    let leadingMachine: { name: string; checked: number; sharePct: number } | null = null;
    const allTotalCheckedAcrossMachines = allMachines.reduce(
      (sum, m) => sum + (machineTotals[m.key]?.checked || 0),
      0
    );
    for (const m of scopedMachines) {
      const c = machineTotals[m.key]?.checked || 0;
      if (c > 0 && (!leadingMachine || c > leadingMachine.checked)) {
        const denom =
          machineFilter === 'ALL' ? allTotalCheckedAcrossMachines : totalChecked;
        leadingMachine = {
          name: m.name,
          checked: c,
          sharePct: denom > 0 ? Math.round((c / denom) * 1000) / 10 : 0,
        };
      }
    }

    return {
      dailyRows,
      machineTotals,
      hourlySeries,
      totalChecked,
      totalCapacity,
      utilizationPct,
      totalMorning,
      totalAfternoon,
      morningPct,
      afternoonPct,
      dayCount: rawDays.length,
      activeDaysCount,
      avgPerActiveDay,
      avgPerCalendarDay,
      peakDay,
      peakHour,
      leadingMachine,
    };
  }, [data, allMachines, scopedMachines, machineFilter]);

  const sortedTableRows = useMemo(() => {
    const filtered = onlyActiveDays
      ? analytics.dailyRows.filter((r) => r.totalChecked > 0)
      : analytics.dailyRows;
    const copy = [...filtered];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'date') cmp = a.dateKey.localeCompare(b.dateKey);
      else if (sortField === 'morning') cmp = a.morningCount - b.morningCount;
      else if (sortField === 'afternoon') cmp = a.afternoonCount - b.afternoonCount;
      else if (sortField === 'total') cmp = a.totalChecked - b.totalChecked;
      else cmp = a.utilizationPct - b.utilizationPct;
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [analytics.dailyRows, onlyActiveDays, sortField, sortDir]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  const handleExportExcelReport = () => {
    if (analytics.dailyRows.length === 0) {
      onNotify('info', 'Chưa có dữ liệu trong khoảng ngày đã chọn để xuất.');
      return;
    }
    const totalsMachineCounts: Record<string, number> = {};
    for (const m of scopedMachines) {
      totalsMachineCounts[m.key] = analytics.machineTotals[m.key]?.checked ?? 0;
    }
    try {
      const filterLabel =
        machineFilter === 'ALL'
          ? `Tất cả ${allMachines.length} máy`
          : scopedMachines[0]?.name || machineFilter;
      const { fileName } = exportDashboardExcel({
        fromDateKey: appliedRange.from,
        toDateKey: appliedRange.to,
        filterLabel,
        machines: scopedMachines.map((m) => ({ key: m.key, name: m.name })),
        rows: analytics.dailyRows,
        totals: {
          machineCounts: totalsMachineCounts,
          morningCount: analytics.totalMorning,
          afternoonCount: analytics.totalAfternoon,
          totalChecked: analytics.totalChecked,
          totalCapacity: analytics.totalCapacity,
          utilizationPct: analytics.utilizationPct,
        },
      });
      onNotify('success', `Đã xuất báo cáo tổng hợp (${fileName}).`);
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Không thể xuất file Excel báo cáo.'
      );
    }
  };

  // Daily trend chart scale
  const chartMaxTotal = useMemo(() => {
    let maxVal = 0;
    for (const d of analytics.dailyRows) {
      if (d.totalChecked > maxVal) maxVal = d.totalChecked;
    }
    if (maxVal === 0) return 10;
    return Math.ceil(maxVal * 1.15);
  }, [analytics.dailyRows]);

  const maxHourCount = useMemo(() => {
    let m = 0;
    for (const h of analytics.hourlySeries) {
      if (h.count > m) m = h.count;
    }
    return Math.max(m, 1);
  }, [analytics.hourlySeries]);

  const hoveredDay =
    hoveredDayIdx !== null && analytics.dailyRows[hoveredDayIdx]
      ? analytics.dailyRows[hoveredDayIdx]
      : null;

  return (
    <div className="max-w-[1360px] mx-auto space-y-4">
      {/* ===== Dashboard Header & Controls Bar ===== */}
      <section className="bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#475569] dark:text-slate-400">
              <span>Khoa Chẩn đoán Hình ảnh</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {formatDateDisplayVN(appliedRange.from)} – {formatDateDisplayVN(appliedRange.to)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{analytics.dayCount} ngày</span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-[#083578] dark:text-slate-100 mt-0.5">
              Dashboard Tổng hợp Số liệu Chụp X-quang
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadRange(appliedRange.from, appliedRange.to)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-bold rounded-lg border border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-200 hover:bg-[#DCEBFF] dark:hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#0D4EA6] dark:text-sky-400 ${loading ? 'animate-spin' : ''}`} />
              <span>Làm mới</span>
            </button>
            <button
              type="button"
              onClick={handleExportExcelReport}
              disabled={loading || analytics.dailyRows.length === 0}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-bold rounded-lg bg-[#0D4EA6] hover:bg-[#083578] text-white disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Xuất Excel tổng hợp</span>
            </button>
          </div>
        </div>

        {/* Filters Row: Presets + Custom Date Range + Machine Scope */}
        <div className="pt-3 border-t border-[#E2EAF2] dark:border-slate-800 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          {/* Quick Period Presets + Custom Dates */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#EEF4FB] dark:bg-slate-800 border border-[#B6CBE3] dark:border-slate-700"
              role="group"
              aria-label="Khoảng thời gian thống kê nhanh"
            >
              {(
                [
                  { id: 'today', label: 'Hôm nay' },
                  { id: '7d', label: '7 ngày' },
                  { id: '14d', label: '14 ngày' },
                  { id: '30d', label: '30 ngày' },
                  { id: 'month', label: 'Tháng này' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => applyPresetRange(item.id)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    preset === item.id
                      ? 'bg-[#0D4EA6] text-white shadow-xs'
                      : 'text-[#0F172A] dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-lg border border-[#B6CBE3] dark:border-slate-700 bg-[#F4F8FF] dark:bg-slate-800/80">
              <label className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white dark:bg-slate-950 border border-[#C7D6E8] dark:border-slate-700 text-xs">
                <Calendar className="w-3.5 h-3.5 text-[#0D4EA6] dark:text-sky-400 shrink-0" />
                <span className="text-[11px] font-semibold text-[#475569] dark:text-slate-400">
                  Từ
                </span>
                <input
                  type="date"
                  value={fromInput}
                  onChange={(e) => setFromInput(e.target.value)}
                  aria-label="Từ ngày"
                  className="font-mono font-bold text-xs bg-transparent text-[#0F172A] dark:text-slate-100 focus:outline-none cursor-pointer"
                />
              </label>
              <label className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white dark:bg-slate-950 border border-[#C7D6E8] dark:border-slate-700 text-xs">
                <span className="text-[11px] font-semibold text-[#475569] dark:text-slate-400">
                  Đến
                </span>
                <input
                  type="date"
                  value={toInput}
                  onChange={(e) => setToInput(e.target.value)}
                  aria-label="Đến ngày"
                  className="font-mono font-bold text-xs bg-transparent text-[#0F172A] dark:text-slate-100 focus:outline-none cursor-pointer"
                />
              </label>
              <button
                type="button"
                onClick={handleApplyCustomRange}
                className="px-2.5 py-1.5 text-xs font-bold rounded-md bg-[#DCEBFF] hover:bg-[#C6DFFF] dark:bg-sky-950/70 dark:hover:bg-sky-900 text-[#083578] dark:text-sky-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Áp dụng
              </button>
            </div>
          </div>

          {/* Machine Scope Filter */}
          <div
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#EEF4FB] dark:bg-slate-800 border border-[#B6CBE3] dark:border-slate-700 self-start xl:self-auto"
            role="tablist"
            aria-label="Lọc theo máy chụp X-quang"
          >
            <button
              type="button"
              role="tab"
              aria-selected={machineFilter === 'ALL'}
              onClick={() => setMachineFilter('ALL')}
              className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                machineFilter === 'ALL'
                  ? 'bg-[#0D4EA6] text-white shadow-xs'
                  : 'text-[#0F172A] dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
              }`}
            >
              Tất cả {allMachines.length} máy
            </button>
            {allMachines.map((m) => (
              <button
                key={m.key}
                type="button"
                role="tab"
                aria-selected={machineFilter === m.key}
                onClick={() => setMachineFilter(m.key)}
                className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  machineFilter === m.key
                    ? 'bg-[#0D4EA6] text-white shadow-xs'
                    : 'text-[#0F172A] dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
                }`}
              >
                {m.name}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ===== Error State ===== */}
      {errorMsg && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl border border-red-300 bg-red-50 dark:border-red-800/70 dark:bg-red-950/40 text-sm text-red-900 dark:text-red-200"
        >
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadRange(appliedRange.from, appliedRange.to)}
            className="px-3 py-1.5 text-xs font-bold rounded-lg border border-red-300 dark:border-red-700 bg-white dark:bg-slate-900 hover:bg-red-100 cursor-pointer whitespace-nowrap"
          >
            Thử lại
          </button>
        </div>
      )}

      {/* ===== Loading Skeleton ===== */}
      {loading && !data ? (
        <div className="space-y-4" aria-busy="true" aria-label="Đang tải số liệu dashboard">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
            {[0, 1, 2, 3].map((k) => (
              <div
                key={k}
                className="h-[116px] rounded-xl border border-[#C7D6E8] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 animate-pulse"
              >
                <div className="h-3 w-28 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-7 w-36 rounded bg-slate-200 dark:bg-slate-800 mt-3" />
                <div className="h-3 w-44 rounded bg-slate-100 dark:bg-slate-800/70 mt-3" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            <div className="lg:col-span-7 h-[320px] rounded-xl border border-[#C7D6E8] dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
            <div className="lg:col-span-5 h-[320px] rounded-xl border border-[#C7D6E8] dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
          </div>
        </div>
      ) : (
        <>
          {/* ===== 4-Column KPI Strip ===== */}
          <section
            aria-label="Chỉ số tổng quan"
            className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5"
          >
            {/* KPI 1: Total Checked */}
            <div className="bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between">
              <div className="text-xs font-bold text-[#475569] dark:text-slate-400">
                Tổng ca đã chụp
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-mono text-2xl sm:text-[28px] font-extrabold tabular-nums text-[#083578] dark:text-sky-300 leading-none">
                  {analytics.totalChecked}
                </span>
                <span className="font-mono text-xs font-semibold tabular-nums text-[#475569] dark:text-slate-400">
                  / {analytics.totalCapacity} ca
                </span>
              </div>
              <div className="mt-3 text-xs font-medium text-[#334155] dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
                <span className="font-mono font-bold tabular-nums text-[#0D4EA6] dark:text-sky-400">
                  {analytics.utilizationPct}% công suất
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {analytics.activeDaysCount}/{analytics.dayCount} ngày có ca
                </span>
              </div>
            </div>

            {/* KPI 2: Daily Average */}
            <div className="bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between">
              <div className="text-xs font-bold text-[#475569] dark:text-slate-400">
                Trung bình mỗi ngày
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-mono text-2xl sm:text-[28px] font-extrabold tabular-nums text-[#0F172A] dark:text-slate-100 leading-none">
                  {analytics.avgPerActiveDay}
                </span>
                <span className="text-xs font-semibold text-[#475569] dark:text-slate-400">
                  ca / ngày có chụp
                </span>
              </div>
              <div className="mt-3 text-xs font-medium text-[#334155] dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
                {analytics.peakDay && analytics.peakDay.total > 0 ? (
                  <>
                    <span>Cao nhất</span>
                    <span className="font-mono font-bold tabular-nums text-[#059669] dark:text-emerald-400">
                      {analytics.peakDay.total} ca
                    </span>
                    <span>({formatShortDateVN(analytics.peakDay.dateKey)})</span>
                  </>
                ) : (
                  <span className="font-mono tabular-nums">
                    TB cả kỳ: {analytics.avgPerCalendarDay} ca/ngày
                  </span>
                )}
              </div>
            </div>

            {/* KPI 3: Morning vs Afternoon Split */}
            <div className="bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between">
              <div className="text-xs font-bold text-[#475569] dark:text-slate-400">
                Phân bổ Ca Sáng / Ca Chiều
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-1.5">
                  <span className="font-mono text-xl sm:text-2xl font-extrabold tabular-nums text-[#0D4EA6] dark:text-sky-400 leading-none">
                    {analytics.totalMorning}
                  </span>
                  <span className="text-xs font-semibold text-[#475569] dark:text-slate-400">
                    sáng
                  </span>
                </div>
                <span className="text-xs text-slate-400">/</span>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-mono text-xl sm:text-2xl font-extrabold tabular-nums text-[#059669] dark:text-emerald-400 leading-none">
                    {analytics.totalAfternoon}
                  </span>
                  <span className="text-xs font-semibold text-[#475569] dark:text-slate-400">
                    chiều
                  </span>
                </div>
              </div>
              <div className="mt-2.5 space-y-1">
                <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden flex">
                  <div
                    className="h-full bg-[#0D4EA6] dark:bg-[#38BDF8] transition-[width] duration-300"
                    style={{ width: `${analytics.morningPct}%` }}
                  />
                  <div
                    className="h-full bg-[#059669] dark:bg-[#34D399] transition-[width] duration-300"
                    style={{ width: `${analytics.afternoonPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] font-mono font-semibold tabular-nums text-[#475569] dark:text-slate-400">
                  <span>Sáng {analytics.morningPct}%</span>
                  <span>Chiều {analytics.afternoonPct}%</span>
                </div>
              </div>
            </div>

            {/* KPI 4: Peak Hour & Top Machine */}
            <div className="bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between">
              <div className="text-xs font-bold text-[#475569] dark:text-slate-400">
                Khung giờ cao điểm
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-mono text-xl sm:text-[24px] font-extrabold tabular-nums text-[#D97706] dark:text-amber-400 leading-none">
                  {analytics.peakHour ? analytics.peakHour.windowLabel : '—'}
                </span>
              </div>
              <div className="mt-3 text-xs font-medium text-[#334155] dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
                {analytics.peakHour ? (
                  <>
                    <span className="font-mono font-bold tabular-nums text-[#0F172A] dark:text-slate-200">
                      {analytics.peakHour.count} ca
                    </span>
                    {analytics.leadingMachine && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          Nhiều nhất: {analytics.leadingMachine.name} (
                          {analytics.leadingMachine.sharePct}%)
                        </span>
                      </>
                    )}
                  </>
                ) : (
                  <span>Chưa có ca chụp phát sinh trong kỳ</span>
                )}
              </div>
            </div>
          </section>

          {/* ===== Empty State Banner (when range has 0 logged slots) ===== */}
          {analytics.totalChecked === 0 && !loading && (
            <div className="bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-800 rounded-xl p-6 text-center space-y-3">
              <div className="text-base font-bold text-[#083578] dark:text-slate-100">
                Chưa có số liệu ca chụp trong khoảng thời gian đã chọn
              </div>
              <p className="text-sm text-[#475569] dark:text-slate-400 max-w-xl mx-auto">
                Từ{' '}
                <span className="font-mono font-semibold tabular-nums">
                  {formatDateDisplayVN(appliedRange.from)}
                </span>{' '}
                đến{' '}
                <span className="font-mono font-semibold tabular-nums">
                  {formatDateDisplayVN(appliedRange.to)}
                </span>{' '}
                chưa ghi nhận lượt tích chọn ca nào. Hãy mở rộng phạm vi ngày hoặc quay về lịch hôm nay để bắt đầu ghi nhận.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => applyPresetRange('30d')}
                  className="px-4 py-2 text-xs font-bold rounded-lg border border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-slate-200 hover:bg-[#EEF4FB] dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  Xem 30 ngày gần nhất
                </button>
                <button
                  type="button"
                  onClick={() => onOpenScheduleDate(todayKey || getTodayKeyVN())}
                  className="px-4 py-2 text-xs font-bold rounded-lg bg-[#0D4EA6] hover:bg-[#083578] text-white transition-colors cursor-pointer"
                >
                  Mở lịch hôm nay
                </button>
              </div>
            </div>
          )}

          {/* ===== Charts Row: Daily Trend + Machine & Hourly Breakdown ===== */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Left (7 cols): Daily Volume Stacked Bar Chart */}
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-800 rounded-xl p-4 sm:p-5 flex flex-col justify-between">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-[#083578] dark:text-slate-100">
                    Biểu đồ số ca chụp theo ngày
                  </h3>
                  <p className="text-xs text-[#475569] dark:text-slate-400 mt-0.5">
                    Di chuột hoặc chạm vào từng cột ngày để xem chi tiết từng máy và ca sáng/chiều
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-[#334155] dark:text-slate-300">
                  {scopedMachines.map((m) => {
                    const mIdx = allMachines.findIndex((am) => am.key === m.key);
                    const palette =
                      MACHINE_SERIES_COLORS[(mIdx >= 0 ? mIdx : 0) % MACHINE_SERIES_COLORS.length];
                    return (
                      <span key={m.key} className="inline-flex items-center gap-1.5">
                        <span className={`w-2.5 h-2.5 rounded-xs ${palette.dotClass}`} />
                        <span>{m.name}</span>
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* Hover / Active Day Inspector Strip */}
              <div className="mt-3 px-3 py-2 rounded-lg bg-[#F4F8FF] dark:bg-slate-800/70 border border-[#DCE6F2] dark:border-slate-800 text-xs flex flex-wrap items-center justify-between gap-2 min-h-[38px]">
                {hoveredDay ? (
                  <>
                    <div className="flex flex-wrap items-center gap-2 font-semibold text-[#0F172A] dark:text-slate-100">
                      <span className="font-mono font-bold tabular-nums text-[#083578] dark:text-sky-300">
                        {formatDateDisplayVN(hoveredDay.dateKey)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{hoveredDay.weekdayLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        Sáng {hoveredDay.morningCount} / Chiều {hoveredDay.afternoonCount}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
                      {scopedMachines.map((m) => (
                        <span key={m.key} className="text-[#334155] dark:text-slate-300">
                          {m.name}: <strong>{hoveredDay.machineCounts[m.key] ?? 0}</strong>
                        </span>
                      ))}
                      <span className="font-extrabold text-[#0D4EA6] dark:text-sky-300">
                        Tổng: {hoveredDay.totalChecked}/{hoveredDay.totalCapacity} (
                        {hoveredDay.utilizationPct}%)
                      </span>
                    </div>
                  </>
                ) : (
                  <span className="text-[#475569] dark:text-slate-400">
                    Đỉnh kỳ thống kê:{' '}
                    <strong className="font-mono tabular-nums text-[#0F172A] dark:text-slate-200">
                      {analytics.peakDay ? `${analytics.peakDay.total} ca` : '0 ca'}
                    </strong>
                    {analytics.peakDay
                      ? ` vào ngày ${formatDateDisplayVN(analytics.peakDay.dateKey)}`
                      : ''}
                  </span>
                )}
              </div>

              {/* Custom SVG Stacked Bar Chart */}
              <div className="mt-3 overflow-x-auto dual-scroll pb-1">
                {(() => {
                  const rows = analytics.dailyRows;
                  const svgW = Math.max(580, rows.length * 32);
                  const svgH = 220;
                  const padLeft = 36;
                  const padRight = 14;
                  const padTop = 14;
                  const padBottom = 34;
                  const plotW = svgW - padLeft - padRight;
                  const plotH = svgH - padTop - padBottom;
                  const stepW = rows.length > 0 ? plotW / rows.length : plotW;
                  const barW = Math.min(28, Math.max(8, stepW * 0.62));
                  const labelStep = rows.length > 20 ? Math.ceil(rows.length / 10) : rows.length > 12 ? 2 : 1;
                  const gridTicks = [0, 0.25, 0.5, 0.75, 1];

                  return (
                    <svg
                      viewBox={`0 0 ${svgW} ${svgH}`}
                      style={{ minWidth: `${svgW}px` }}
                      className="w-full h-[220px] select-none"
                      role="img"
                      aria-label="Biểu đồ cột số ca chụp X-quang theo từng ngày"
                      onMouseLeave={() => setHoveredDayIdx(null)}
                    >
                      {/* Horizontal grid lines */}
                      {gridTicks.map((ratio) => {
                        const y = padTop + plotH * (1 - ratio);
                        const tickVal = Math.round(chartMaxTotal * ratio);
                        return (
                          <g key={ratio}>
                            <line
                              x1={padLeft}
                              y1={y}
                              x2={svgW - padRight}
                              y2={y}
                              stroke="currentColor"
                              className="text-slate-200 dark:text-slate-800"
                              strokeDasharray={ratio === 0 ? undefined : '3 3'}
                            />
                            <text
                              x={padLeft - 6}
                              y={y + 3.5}
                              textAnchor="end"
                              className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono tabular-nums"
                            >
                              {tickVal}
                            </text>
                          </g>
                        );
                      })}

                      {/* Daily stacked bars */}
                      {rows.map((day, idx) => {
                        const cx = padLeft + idx * stepW + stepW / 2;
                        const x = cx - barW / 2;
                        const isHovered = hoveredDayIdx === idx;
                        let currentTopY = padTop + plotH;

                        return (
                          <g
                            key={day.dateKey}
                            onMouseEnter={() => setHoveredDayIdx(idx)}
                            onClick={() => onOpenScheduleDate(day.dateKey)}
                            className="cursor-pointer"
                          >
                            {/* Full-height hit band */}
                            <rect
                              x={padLeft + idx * stepW}
                              y={padTop}
                              width={stepW}
                              height={plotH + padBottom}
                              fill={isHovered ? 'rgba(13, 78, 166, 0.07)' : 'transparent'}
                              rx={4}
                            />

                            {/* Stacked segments by machine */}
                            {scopedMachines.map((m) => {
                              const val = day.machineCounts[m.key] ?? 0;
                              if (val <= 0) return null;
                              const segH = (val / chartMaxTotal) * plotH;
                              const segY = currentTopY - segH;
                              currentTopY = segY;
                              const mIdx = allMachines.findIndex((am) => am.key === m.key);
                              const palette =
                                MACHINE_SERIES_COLORS[
                                  (mIdx >= 0 ? mIdx : 0) % MACHINE_SERIES_COLORS.length
                                ];
                              return (
                                <rect
                                  key={m.key}
                                  x={x}
                                  y={segY}
                                  width={barW}
                                  height={Math.max(1.5, segH)}
                                  rx={2}
                                  className={palette.fillClass}
                                  opacity={hoveredDayIdx === null || isHovered ? 0.95 : 0.45}
                                />
                              );
                            })}

                            {/* Total value on top when bar count is compact or hovered */}
                            {day.totalChecked > 0 && (rows.length <= 14 || isHovered) && (
                              <text
                                x={cx}
                                y={Math.max(11, currentTopY - 4)}
                                textAnchor="middle"
                                className="fill-[#083578] dark:fill-sky-300 text-[10px] font-mono font-bold tabular-nums"
                              >
                                {day.totalChecked}
                              </text>
                            )}

                            {/* X-axis label */}
                            {(idx % labelStep === 0 || idx === rows.length - 1) && (
                              <text
                                x={cx}
                                y={svgH - 12}
                                textAnchor="middle"
                                className={`text-[10px] font-mono tabular-nums ${
                                  day.dateKey === todayKey
                                    ? 'fill-[#0D4EA6] dark:fill-sky-400 font-bold'
                                    : 'fill-slate-500 dark:fill-slate-400'
                                }`}
                              >
                                {formatShortDateVN(day.dateKey)}
                              </text>
                            )}
                          </g>
                        );
                      })}
                    </svg>
                  );
                })()}
              </div>
            </div>

            {/* Right (5 cols): Per-machine Performance + Hourly Density */}
            <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-800 rounded-xl p-4 sm:p-5 flex flex-col justify-between space-y-5">
              {/* Machine Breakdown */}
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-[#083578] dark:text-slate-100">
                  Hiệu suất theo từng máy
                </h3>
                <div className="mt-3 space-y-3">
                  {scopedMachines.map((m) => {
                    const stats = analytics.machineTotals[m.key];
                    const mIdx = allMachines.findIndex((am) => am.key === m.key);
                    const palette =
                      MACHINE_SERIES_COLORS[(mIdx >= 0 ? mIdx : 0) % MACHINE_SERIES_COLORS.length];
                    return (
                      <div key={m.key} className="space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                          <div className="min-w-0 truncate">
                            <span className="font-bold text-[#0F172A] dark:text-slate-100">
                              {m.name}
                            </span>
                            <span className="text-[#475569] dark:text-slate-400">
                              {' '}
                              · {m.supervisor}
                            </span>
                          </div>
                          <div className="font-mono tabular-nums shrink-0 text-[#0F172A] dark:text-slate-200">
                            <strong>{stats?.checked ?? 0}</strong>/{stats?.totalCapacity ?? 0} ca (
                            {stats?.utilizationPct ?? 0}%)
                          </div>
                        </div>
                        <div className="h-2 w-full rounded-full bg-[#EEF4FB] dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-[width] duration-300 ${palette.barClass}`}
                            style={{
                              width: `${Math.min(100, stats?.utilizationPct ?? 0)}%`,
                            }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#475569] dark:text-slate-400">
                          <span>
                            Sáng: {stats?.morning ?? 0} · Chiều: {stats?.afternoon ?? 0}
                          </span>
                          <span>Công suất: {stats?.capacityPerDay ?? 0} ca/ngày</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Hourly Distribution */}
              <div className="pt-4 border-t border-[#E2EAF2] dark:border-slate-800">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-[#083578] dark:text-slate-100">
                    Mật độ ca theo khung giờ
                  </h3>
                  <span className="text-[11px] font-mono tabular-nums text-[#475569] dark:text-slate-400">
                    {analytics.peakHour ? `Cao điểm: ${analytics.peakHour.label}` : '07:00 – 17:00'}
                  </span>
                </div>

                <div className="mt-3 space-y-1.5">
                  {analytics.hourlySeries.map((hb) => {
                    const pct = Math.round((hb.count / maxHourCount) * 100);
                    const isPeak =
                      analytics.peakHour !== null &&
                      hb.label === analytics.peakHour.label &&
                      hb.count > 0;
                    return (
                      <div key={hb.hour} className="grid grid-cols-[44px_1fr_42px] items-center gap-2 text-xs">
                        <span className="font-mono font-semibold tabular-nums text-[#334155] dark:text-slate-300">
                          {hb.label}
                        </span>
                        <div className="h-2.5 rounded bg-[#EEF4FB] dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded transition-[width] duration-300 ${
                              isPeak
                                ? 'bg-[#D97706] dark:bg-amber-400'
                                : 'bg-[#0D4EA6] dark:bg-sky-400'
                            }`}
                            style={{ width: `${hb.count > 0 ? Math.max(4, pct) : 0}%` }}
                          />
                        </div>
                        <span
                          className={`font-mono text-right tabular-nums ${
                            isPeak
                              ? 'font-extrabold text-[#B45309] dark:text-amber-300'
                              : 'font-semibold text-[#334155] dark:text-slate-300'
                          }`}
                        >
                          {hb.count}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* ===== High-Density Daily Breakdown Table ===== */}
          <section className="bg-white dark:bg-slate-900 border border-[#C7D6E8] dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-[#C7D6E8] dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-[#083578] dark:text-slate-100">
                  Bảng chi tiết số liệu theo ngày
                </h3>
                <p className="text-xs text-[#475569] dark:text-slate-400 mt-0.5">
                  Hiển thị {sortedTableRows.length} / {analytics.dailyRows.length} ngày trong kỳ báo cáo
                </p>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A] dark:text-slate-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={onlyActiveDays}
                  onChange={(e) => setOnlyActiveDays(e.target.checked)}
                  className="xq-checkbox"
                />
                <span>Chỉ hiển thị ngày có số liệu (&gt; 0 ca)</span>
              </label>
            </div>

            <div className="overflow-x-auto dual-scroll">
              <table className="w-full border-collapse text-left text-xs sm:text-[13px]">
                <thead>
                  <tr className="bg-[#EEF4FB] dark:bg-slate-800/80 border-b border-[#C7D6E8] dark:border-slate-700 text-[#083578] dark:text-slate-200">
                    <th className="py-2.5 px-4 font-bold whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSort('date')}
                        className="inline-flex items-center gap-1 hover:underline cursor-pointer"
                      >
                        <span>Ngày</span>
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    {scopedMachines.map((m) => (
                      <th key={m.key} className="py-2.5 px-3 font-bold text-right whitespace-nowrap">
                        {m.name}
                      </th>
                    ))}
                    <th className="py-2.5 px-3 font-bold text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSort('morning')}
                        className="inline-flex items-center gap-1 hover:underline cursor-pointer"
                      >
                        <span>Ca Sáng</span>
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2.5 px-3 font-bold text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSort('afternoon')}
                        className="inline-flex items-center gap-1 hover:underline cursor-pointer"
                      >
                        <span>Ca Chiều</span>
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2.5 px-3 font-bold text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSort('total')}
                        className="inline-flex items-center gap-1 hover:underline cursor-pointer"
                      >
                        <span>Tổng ca</span>
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2.5 px-3 font-bold text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSort('pct')}
                        className="inline-flex items-center gap-1 hover:underline cursor-pointer"
                      >
                        <span>Lấp đầy</span>
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2.5 px-3 font-bold text-right whitespace-nowrap">
                      Cập nhật cuối
                    </th>
                    <th className="py-2.5 px-4 font-bold text-right whitespace-nowrap">
                      Thao tác
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2EAF2] dark:divide-slate-800">
                  {sortedTableRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7 + scopedMachines.length}
                        className="py-8 px-4 text-center text-sm text-[#475569] dark:text-slate-400"
                      >
                        Không có ngày nào khớp điều kiện lọc hiện tại.
                      </td>
                    </tr>
                  ) : (
                    sortedTableRows.map((r) => {
                      const isRowToday = r.dateKey === todayKey;
                      return (
                        <tr
                          key={r.dateKey}
                          className="h-[42px] hover:bg-[#F4F8FF] dark:hover:bg-slate-800/50 transition-colors"
                        >
                          <td className="py-2 px-4 whitespace-nowrap">
                            <span className="font-mono font-bold tabular-nums text-[#0F172A] dark:text-slate-100">
                              {formatDateDisplayVN(r.dateKey)}
                            </span>
                            <span className="text-[#475569] dark:text-slate-400 ml-2">
                              {r.weekdayLabel}
                              {isRowToday ? ' · Hôm nay' : ''}
                            </span>
                          </td>
                          {scopedMachines.map((m) => (
                            <td
                              key={m.key}
                              className="py-2 px-3 text-right font-mono font-semibold tabular-nums text-[#0F172A] dark:text-slate-200 whitespace-nowrap"
                            >
                              {r.machineCounts[m.key] ?? 0}
                            </td>
                          ))}
                          <td className="py-2 px-3 text-right font-mono tabular-nums text-[#334155] dark:text-slate-300 whitespace-nowrap">
                            {r.morningCount}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums text-[#334155] dark:text-slate-300 whitespace-nowrap">
                            {r.afternoonCount}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-extrabold tabular-nums text-[#083578] dark:text-sky-300 whitespace-nowrap">
                            {r.totalChecked}
                            <span className="text-[11px] font-normal text-[#64748B] dark:text-slate-400">
                              /{r.totalCapacity}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2 justify-end">
                              <div className="hidden sm:block w-14 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-[#0D4EA6] dark:bg-sky-400"
                                  style={{ width: `${Math.min(100, r.utilizationPct)}%` }}
                                />
                              </div>
                              <span className="font-mono font-bold tabular-nums text-[#0F172A] dark:text-slate-200 w-11 text-right">
                                {r.utilizationPct}%
                              </span>
                            </div>
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums text-[#475569] dark:text-slate-400 whitespace-nowrap">
                            {r.lastUpdatedLabel}
                          </td>
                          <td className="py-2 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => onOpenScheduleDate(r.dateKey)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-md border border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#083578] dark:text-sky-300 hover:bg-[#DCEBFF] dark:hover:bg-slate-700 transition-colors cursor-pointer"
                            >
                              <span>Mở lịch</span>
                              <ExternalLink className="w-3 h-3" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                {sortedTableRows.length > 0 && (
                  <tfoot>
                    <tr className="bg-[#DCEBFF]/70 dark:bg-sky-950/40 border-t border-[#93BCEB] dark:border-sky-800 text-[#083578] dark:text-sky-200 font-bold">
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        {onlyActiveDays && sortedTableRows.length < analytics.dayCount
                          ? `Tổng cộng toàn kỳ (${analytics.dayCount} ngày)`
                          : `Tổng cộng (${analytics.dayCount} ngày)`}
                      </td>
                      {scopedMachines.map((m) => (
                        <td key={m.key} className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {analytics.machineTotals[m.key]?.checked ?? 0}
                        </td>
                      ))}
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {analytics.totalMorning}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {analytics.totalAfternoon}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {analytics.totalChecked}/{analytics.totalCapacity}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {analytics.utilizationPct}%
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        —
                      </td>
                      <td className="py-2.5 px-4" />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
