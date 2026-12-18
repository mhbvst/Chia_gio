import React, { useEffect, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Check,
  Clock,
  Info,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import {
  CustomErrorRule,
  ErrorSeverity,
  ErrorSignalKey,
  ReconciliationValidationConfig,
} from './types';
import {
  clampDurationMinutes,
  createDefaultRules,
  DEFAULT_VALIDATION_CONFIG,
  ERROR_SIGNAL_CATALOG,
  getSignalShortLabel,
  ruleRequiresOnlySameMachineWithoutTime,
} from './errorRules';

interface XRayRuleSettingsPanelProps {
  config: ReconciliationValidationConfig;
  onChangeConfig: (next: ReconciliationValidationConfig) => void;
  onSaveSuccess?: (saved: ReconciliationValidationConfig) => void;
  onClose?: () => void;
}

const DURATION_PRESETS = [2, 3, 4, 5, 10];

const CATEGORY_TITLES: Array<{
  key: 'duration' | 'xray_peer' | 'cross_service';
  title: string;
}> = [
  { key: 'duration', title: '1. Dấu hiệu thời gian thực hiện' },
  { key: 'xray_peer', title: '2. Dấu hiệu trùng / giao giữa các ca X-quang' },
  { key: 'cross_service', title: '3. Dấu hiệu đối chiếu Siêu âm & Sổ X-quang' },
];

export const XRayRuleSettingsPanel: React.FC<XRayRuleSettingsPanelProps> = ({
  config,
  onChangeConfig,
  onSaveSuccess,
  onClose,
}) => {
  const [draftConfig, setDraftConfig] = useState<ReconciliationValidationConfig>(() => ({
    ...config,
    rules: config.rules.map((r) => ({ ...r, signals: [...r.signals] })),
  }));

  useEffect(() => {
    setDraftConfig({
      ...config,
      rules: config.rules.map((r) => ({ ...r, signals: [...r.signals] })),
    });
  }, [config]);

  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const [draftCodeLabel, setDraftCodeLabel] = useState('');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftSeverity, setDraftSeverity] = useState<ErrorSeverity>('high');
  const [draftSignals, setDraftSignals] = useState<ErrorSignalKey[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  const startCreateRule = () => {
    const nextNum = draftConfig.rules.length + 1;
    setIsCreating(true);
    setEditingRuleId(null);
    setDraftCodeLabel(`Cảnh báo ${nextNum}`);
    setDraftTitle('');
    setDraftSeverity('high');
    setDraftSignals([]);
    setFormError(null);
  };

  const startEditRule = (rule: CustomErrorRule) => {
    setIsCreating(false);
    setEditingRuleId(rule.id);
    setDraftCodeLabel(rule.codeLabel);
    setDraftTitle(rule.title);
    setDraftSeverity(rule.severity);
    setDraftSignals([...rule.signals]);
    setFormError(null);
  };

  const cancelDraft = () => {
    setIsCreating(false);
    setEditingRuleId(null);
    setFormError(null);
  };

  const toggleDraftSignal = (sig: ErrorSignalKey) => {
    setDraftSignals((prev) =>
      prev.includes(sig) ? prev.filter((s) => s !== sig) : [...prev, sig]
    );
    setFormError(null);
  };

  const buildNextConfigWithOpenEditor = (): {
    ok: boolean;
    next: ReconciliationValidationConfig;
  } => {
    if (!isCreating && editingRuleId === null) {
      return { ok: true, next: draftConfig };
    }

    const cleanLabel = draftCodeLabel.trim();
    const cleanTitle = draftTitle.trim() || cleanLabel;
    if (!cleanLabel) {
      setFormError('Vui lòng nhập nhãn / mã ngắn cho loại cảnh báo lỗi.');
      return { ok: false, next: draftConfig };
    }
    if (draftSignals.length === 0) {
      setFormError('Vui lòng chọn ít nhất 1 dấu hiệu cho loại cảnh báo lỗi này.');
      return { ok: false, next: draftConfig };
    }

    if (isCreating) {
      const uniqueSuffix = Date.now().toString(36).slice(-4).toUpperCase();
      const code = `CUSTOM_${draftConfig.rules.length + 1}_${uniqueSuffix}`;
      const newRule: CustomErrorRule = {
        id: `rule-${code.toLowerCase()}`,
        code,
        codeLabel: cleanLabel,
        title: cleanTitle,
        severity: draftSeverity,
        enabled: true,
        signals: draftSignals,
      };
      return {
        ok: true,
        next: {
          ...draftConfig,
          rules: [...draftConfig.rules, newRule],
        },
      };
    }

    return {
      ok: true,
      next: {
        ...draftConfig,
        rules: draftConfig.rules.map((r) =>
          r.id === editingRuleId
            ? {
                ...r,
                codeLabel: cleanLabel,
                title: cleanTitle,
                severity: draftSeverity,
                signals: draftSignals,
              }
            : r
        ),
      },
    };
  };

  const handleSaveRule = () => {
    const res = buildNextConfigWithOpenEditor();
    if (!res.ok) return;
    setDraftConfig(res.next);
    cancelDraft();
  };

  const handleToggleRuleEnabled = (ruleId: string) => {
    setDraftConfig((prev) => ({
      ...prev,
      rules: prev.rules.map((r) =>
        r.id === ruleId ? { ...r, enabled: !r.enabled } : r
      ),
    }));
  };

  const handleDeleteRule = (ruleId: string) => {
    if (editingRuleId === ruleId) cancelDraft();
    setDraftConfig((prev) => ({
      ...prev,
      rules: prev.rules.filter((r) => r.id !== ruleId),
    }));
  };

  const handleResetDefaults = () => {
    cancelDraft();
    setDraftConfig({
      minDurationMinutes: DEFAULT_VALIDATION_CONFIG.minDurationMinutes,
      maxDurationMinutes: DEFAULT_VALIDATION_CONFIG.maxDurationMinutes,
      rules: createDefaultRules(),
    });
  };

  const updateMinDuration = (val: unknown) => {
    setDraftConfig((prev) => {
      const nextMin = clampDurationMinutes(val, prev.minDurationMinutes, 0.5, 120);
      return {
        ...prev,
        minDurationMinutes: nextMin,
        maxDurationMinutes: Math.max(prev.maxDurationMinutes, nextMin),
      };
    });
  };

  const updateMaxDuration = (val: unknown) => {
    setDraftConfig((prev) => {
      const nextMax = clampDurationMinutes(
        val,
        prev.maxDurationMinutes,
        Math.max(1, prev.minDurationMinutes),
        480
      );
      return {
        ...prev,
        maxDurationMinutes: nextMax,
      };
    });
  };

  const handleSaveAllAndCollapse = () => {
    const res = buildNextConfigWithOpenEditor();
    if (!res.ok) return;
    cancelDraft();
    onChangeConfig(res.next);
    onSaveSuccess?.(res.next);
    onClose?.();
  };

  const showEditor = isCreating || editingRuleId !== null;

  return (
    <div className="bg-white dark:bg-slate-900 border border-[#0D4EA6]/40 dark:border-sky-700/60 rounded-xl p-4 sm:p-5 space-y-5 shadow-sm">
      {/* Panel Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2EAF2] dark:border-slate-800 pb-3.5">
        <div className="space-y-0.5">
          <h3 className="text-sm sm:text-base font-extrabold text-[#083578] dark:text-slate-100 flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#0D4EA6] dark:text-sky-400 shrink-0" />
            <span>Cài đặt thời gian chụp X-quang & Tùy chỉnh bộ lọc lỗi</span>
          </h3>
          <p className="text-xs text-[#475569] dark:text-slate-400">
            Điều chỉnh ngưỡng thời lượng ca chụp và tự tạo/ghép các dấu hiệu để định nghĩa từng loại cảnh báo lỗi (chỉ báo lỗi khi thỏa mãn{' '}
            <strong>tất cả dấu hiệu</strong> đã chọn).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-bold rounded-lg border border-[#B6CBE3] dark:border-slate-700 bg-[#F4F8FF] dark:bg-slate-800 text-[#083578] dark:text-sky-300 hover:bg-[#DCEBFF] dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Khôi phục mặc định</span>
          </button>

          <button
            type="button"
            onClick={handleSaveAllAndCollapse}
            className="inline-flex items-center gap-1.5 h-8 px-3.5 text-xs font-extrabold rounded-lg bg-[#0D4EA6] hover:bg-[#083578] text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Lưu lại</span>
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 h-8 px-3 text-xs font-bold rounded-lg border border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#334155] dark:text-slate-200 hover:bg-[#EEF4FB] dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Thu gọn</span>
            </button>
          )}
        </div>
      </div>

      {/* Section 1: X-Ray Scan Execution Time Settings */}
      <div className="rounded-xl border border-[#DCE6F2] dark:border-slate-800 bg-[#F8FBFF] dark:bg-slate-800/40 p-3.5 sm:p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-[#083578] dark:text-sky-300">
          <Clock className="w-4 h-4 shrink-0" />
          <span>Cài đặt thời gian thực hiện ca chụp X-quang</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#0F172A] dark:text-slate-200">
              Thời gian thực hiện tối thiểu (phút)
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="number"
                min={0.5}
                max={120}
                step={0.5}
                value={draftConfig.minDurationMinutes}
                onChange={(e) => updateMinDuration(e.target.value)}
                aria-label="Thời gian thực hiện tối thiểu (phút)"
                className="w-24 h-9 px-2.5 text-xs font-mono font-bold tabular-nums rounded-lg border border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-950 text-[#083578] dark:text-sky-300 focus:outline-none focus:ring-2 focus:ring-[#0D4EA6]/30"
              />
              <div className="inline-flex items-center gap-1 flex-wrap">
                {DURATION_PRESETS.map((preset) => {
                  const active = draftConfig.minDurationMinutes === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => updateMinDuration(preset)}
                      className={`h-8 px-2.5 text-xs font-mono font-bold rounded-md border transition-colors cursor-pointer ${
                        active
                          ? 'border-[#0D4EA6] bg-[#0D4EA6] text-white'
                          : 'border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#083578] dark:text-sky-300 hover:bg-[#DCEBFF] dark:hover:bg-slate-800'
                      }`}
                    >
                      {preset}p
                    </button>
                  );
                })}
              </div>
            </div>
            <p className="text-[11px] text-[#475569] dark:text-slate-400">
              Ca có thời lượng nhỏ hơn <strong>{draftConfig.minDurationMinutes} phút</strong> sẽ kích hoạt dấu hiệu{' '}
              <em>Thời lượng &lt; ngưỡng</em> và dùng <strong>{draftConfig.minDurationMinutes} phút</strong> làm giả định khi đề xuất khung giờ thay thế.
            </p>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#0F172A] dark:text-slate-200">
              Thời gian thực hiện tối đa cảnh báo (phút)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={Math.max(1, draftConfig.minDurationMinutes)}
                max={480}
                step={1}
                value={draftConfig.maxDurationMinutes}
                onChange={(e) => updateMaxDuration(e.target.value)}
                aria-label="Thời gian thực hiện tối đa cảnh báo (phút)"
                className="w-24 h-9 px-2.5 text-xs font-mono font-bold tabular-nums rounded-lg border border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-950 text-[#083578] dark:text-sky-300 focus:outline-none focus:ring-2 focus:ring-[#0D4EA6]/30"
              />
              <span className="text-xs text-[#475569] dark:text-slate-400">phút</span>
            </div>
            <p className="text-[11px] text-[#475569] dark:text-slate-400">
              Áp dụng khi một loại cảnh báo lỗi lựa chọn dấu hiệu{' '}
              <em>Thời gian thực hiện vượt ngưỡng tối đa (&gt; {draftConfig.maxDurationMinutes} phút)</em>.
            </p>
          </div>
        </div>
      </div>

      {/* Section 2: Custom Alert Types & Signal Checklist */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs sm:text-sm font-extrabold text-[#083578] dark:text-slate-100">
              Các loại cảnh báo lỗi ({draftConfig.rules.filter((r) => r.enabled).length}/{draftConfig.rules.length} đang bật)
            </h4>
            <p className="text-[11px] text-[#475569] dark:text-slate-400">
              Bấm <strong>Tạo loại cảnh báo lỗi</strong> hoặc <strong>Sửa dấu hiệu</strong> để quy định chính xác tổ hợp dấu hiệu cho mỗi lỗi.
            </p>
          </div>

          <button
            type="button"
            onClick={startCreateRule}
            className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-extrabold rounded-lg bg-[#0D4EA6] hover:bg-[#083578] text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tạo loại cảnh báo lỗi</span>
          </button>
        </div>

        {/* Rule Creator / Editor Box */}
        {showEditor && (
          <div className="rounded-xl border-2 border-[#0D4EA6] dark:border-sky-500 bg-[#F4F8FF] dark:bg-slate-800/70 p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs sm:text-sm font-extrabold text-[#083578] dark:text-sky-300">
                {isCreating ? 'Tạo loại cảnh báo lỗi mới' : `Chỉnh sửa dấu hiệu cho: ${draftCodeLabel}`}
              </div>
              <button
                type="button"
                onClick={cancelDraft}
                aria-label="Hủy chỉnh sửa"
                className="p-1 rounded-md text-[#475569] hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block space-y-1 text-xs">
                <span className="font-bold text-[#334155] dark:text-slate-200">
                  Nhãn lỗi (Mã ngắn) <span className="text-red-600">*</span>
                </span>
                <input
                  type="text"
                  value={draftCodeLabel}
                  onChange={(e) => {
                    setDraftCodeLabel(e.target.value);
                    setFormError(null);
                  }}
                  placeholder="VD: Lỗi 1, Cảnh báo 5..."
                  className="w-full h-9 px-2.5 text-xs font-bold rounded-lg border border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-950 text-[#0F172A] dark:text-slate-100"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-bold text-[#334155] dark:text-slate-200">
                  Tên mô tả cảnh báo
                </span>
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="VD: Trùng giờ bắt đầu + Cùng máy"
                  className="w-full h-9 px-2.5 text-xs rounded-lg border border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-950 text-[#0F172A] dark:text-slate-100"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-bold text-[#334155] dark:text-slate-200">
                  Mức độ cảnh báo
                </span>
                <select
                  value={draftSeverity}
                  onChange={(e) => setDraftSeverity(e.target.value as ErrorSeverity)}
                  className="w-full h-9 px-2.5 text-xs font-bold rounded-lg border border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-950 text-[#0F172A] dark:text-slate-100"
                >
                  <option value="critical">Nghiêm trọng</option>
                  <option value="high">Cao</option>
                  <option value="medium">Trung bình</option>
                </select>
              </label>
            </div>

            {/* Available Signals Checklist */}
            <div className="space-y-3">
              <div className="text-xs font-extrabold text-[#083578] dark:text-slate-100">
                Chọn các dấu hiệu cấu thành lỗi (Phải đáp ứng TẤT CẢ dấu hiệu đã chọn):
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                {CATEGORY_TITLES.map((cat) => {
                  const items = ERROR_SIGNAL_CATALOG.filter((s) => s.category === cat.key);
                  return (
                    <div
                      key={cat.key}
                      className="rounded-lg border border-[#C7D6E8] dark:border-slate-700 bg-white dark:bg-slate-900 p-3 space-y-2"
                    >
                      <div className="text-[11px] font-extrabold text-[#0D4EA6] dark:text-sky-400 uppercase tracking-wide">
                        {cat.title}
                      </div>
                      <div className="space-y-2">
                        {items.map((sig) => {
                          const checked = draftSignals.includes(sig.key);
                          return (
                            <label
                              key={sig.key}
                              className={`flex items-start gap-2 rounded-lg border p-2 cursor-pointer transition-colors ${
                                checked
                                  ? 'border-[#0D4EA6] bg-[#EEF4FB] dark:border-sky-500 dark:bg-sky-950/40'
                                  : 'border-transparent hover:bg-[#F8FBFF] dark:hover:bg-slate-800/60'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleDraftSignal(sig.key)}
                                className="xq-checkbox mt-0.5 shrink-0"
                              />
                              <div className="text-xs leading-snug">
                                <div className="font-bold text-[#0F172A] dark:text-slate-100">
                                  {sig.key === 'duration_under_min'
                                    ? `Thời gian thực hiện < ${draftConfig.minDurationMinutes} phút`
                                    : sig.key === 'duration_over_max'
                                    ? `Thời gian thực hiện > ${draftConfig.maxDurationMinutes} phút`
                                    : sig.label}
                                </div>
                                <div className="text-[11px] text-[#475569] dark:text-slate-400 mt-0.5">
                                  {sig.description}
                                </div>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Live AND Condition Preview */}
            <div className="rounded-lg border border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-xs flex flex-wrap items-center gap-2">
              <Info className="w-4 h-4 text-[#0D4EA6] dark:text-sky-400 shrink-0" />
              <span className="font-bold text-[#083578] dark:text-sky-300">
                Quy tắc áp dụng:
              </span>
              {draftSignals.length === 0 ? (
                <span className="text-[#475569] dark:text-slate-400">
                  Chưa chọn dấu hiệu nào. Hãy tích chọn ít nhất 1 dấu hiệu ở trên.
                </span>
              ) : (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[#334155] dark:text-slate-300">
                    Báo lỗi khi thỏa mãn đồng thời:
                  </span>
                  {draftSignals.map((sig, idx) => (
                    <React.Fragment key={sig}>
                      {idx > 0 && (
                        <span className="font-extrabold text-[#0D4EA6] dark:text-sky-400">
                          +
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-md bg-[#DCEBFF] dark:bg-sky-900/50 text-[#083578] dark:text-sky-200 font-bold">
                        {getSignalShortLabel(
                          sig,
                          draftConfig.minDurationMinutes,
                          draftConfig.maxDurationMinutes
                        )}
                      </span>
                    </React.Fragment>
                  ))}
                </div>
              )}
            </div>

            {ruleRequiresOnlySameMachineWithoutTime(draftSignals) && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <span>
                  Dấu hiệu <strong>Cùng máy thực hiện</strong> nên được chọn kèm với ít nhất một dấu hiệu về thời gian (ví dụ: <em>Trùng giờ BĐ</em>, <em>Trùng giờ KT</em> hoặc <em>Giao khoảng XQ</em>) để không báo trùng toàn bộ ca trong ngày trên cùng máy.
                </span>
              </div>
            )}

            {formError && (
              <div className="text-xs font-bold text-red-700 dark:text-red-400">
                {formError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={cancelDraft}
                className="h-8 px-3 text-xs font-bold rounded-lg border border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#334155] dark:text-slate-200 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleSaveRule}
                className="inline-flex items-center gap-1.5 h-8 px-3.5 text-xs font-extrabold rounded-lg bg-[#0D4EA6] hover:bg-[#083578] text-white cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{isCreating ? 'Thêm loại cảnh báo' : 'Lưu thay đổi'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Existing Rules List */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {draftConfig.rules.map((rule) => {
            const isEditingThis = editingRuleId === rule.id;
            return (
              <div
                key={rule.id}
                className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 transition-colors ${
                  isEditingThis
                    ? 'border-[#0D4EA6] bg-[#EEF4FB]/70 dark:border-sky-500 dark:bg-sky-950/30'
                    : rule.enabled
                    ? 'border-[#C7D6E8] dark:border-slate-700 bg-white dark:bg-slate-900'
                    : 'border-[#E2EAF2] dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 opacity-70'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <label className="flex items-start gap-2.5 cursor-pointer min-w-0">
                    <input
                      type="checkbox"
                      checked={rule.enabled}
                      onChange={() => handleToggleRuleEnabled(rule.id)}
                      className="xq-checkbox mt-0.5 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-extrabold text-[#083578] dark:text-slate-100">
                          {rule.codeLabel}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                            rule.severity === 'critical'
                              ? 'text-red-700 dark:text-red-400'
                              : rule.severity === 'high'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-[#0D4EA6] dark:text-sky-400'
                          }`}
                        >
                          {rule.severity === 'critical' ? (
                            <AlertOctagon className="w-3 h-3 shrink-0" />
                          ) : (
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                          )}
                          <span>
                            {rule.severity === 'critical'
                              ? 'Nghiêm trọng'
                              : rule.severity === 'high'
                              ? 'Cao'
                              : 'Trung bình'}
                          </span>
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-[#334155] dark:text-slate-300 mt-0.5">
                        {rule.title}
                      </div>
                    </div>
                  </label>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEditRule(rule)}
                      title="Sửa dấu hiệu của cảnh báo này"
                      className="inline-flex items-center gap-1 h-7 px-2 text-[11px] font-bold rounded-md border border-[#B6CBE3] dark:border-slate-700 bg-[#F4F8FF] dark:bg-slate-800 text-[#083578] dark:text-sky-300 hover:bg-[#DCEBFF] dark:hover:bg-slate-700 cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Sửa</span>
                    </button>
                    {draftConfig.rules.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteRule(rule.id)}
                        title="Xóa loại cảnh báo lỗi này"
                        className="inline-flex items-center justify-center h-7 w-7 rounded-md border border-red-200 dark:border-red-900/60 bg-white dark:bg-slate-800 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Signal AND Chain */}
                <div className="flex flex-wrap items-center gap-1 text-[11px] pt-1 border-t border-[#E2EAF2] dark:border-slate-800">
                  <span className="text-[#475569] dark:text-slate-400 font-semibold mr-1">
                    Điều kiện (Đáp ứng tất cả):
                  </span>
                  {rule.signals.map((sig, idx) => (
                    <React.Fragment key={sig}>
                      {idx > 0 && (
                        <span className="font-extrabold text-[#0D4EA6] dark:text-sky-400">
                          +
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded bg-[#EEF4FB] dark:bg-slate-800 border border-[#C7D6E8] dark:border-slate-700 font-bold text-[#083578] dark:text-sky-300">
                        {getSignalShortLabel(
                          sig,
                          draftConfig.minDurationMinutes,
                          draftConfig.maxDurationMinutes
                        )}
                      </span>
                    </React.Fragment>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Panel Footer Save Bar */}
      <div className="pt-3 border-t border-[#E2EAF2] dark:border-slate-800 flex flex-wrap items-center justify-end gap-2">
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 h-9 px-3.5 text-xs font-bold rounded-lg border border-[#B6CBE3] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#334155] dark:text-slate-200 hover:bg-[#EEF4FB] dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <span>Đóng</span>
          </button>
        )}
        <button
          type="button"
          onClick={handleSaveAllAndCollapse}
          className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-extrabold rounded-lg bg-[#0D4EA6] hover:bg-[#083578] text-white transition-colors cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          <span>Lưu lại & Áp dụng</span>
        </button>
      </div>
    </div>
  );
};
