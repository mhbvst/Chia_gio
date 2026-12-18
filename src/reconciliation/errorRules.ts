import {
  CustomErrorRule,
  ErrorSeverity,
  ErrorSignalKey,
  ReconciliationValidationConfig,
} from './types';

export interface ErrorSignalDefinition {
  key: ErrorSignalKey;
  label: string;
  shortTag: string;
  category: 'duration' | 'xray_peer' | 'cross_service';
  description: string;
}

export const ERROR_SIGNAL_CATALOG: ErrorSignalDefinition[] = [
  {
    key: 'duration_under_min',
    label: 'Thời gian thực hiện dưới ngưỡng tối thiểu',
    shortTag: 'Thời lượng < ngưỡng',
    category: 'duration',
    description:
      'Ngày kết quả trừ Ngày thực hiện YL nhỏ hơn thời gian thực hiện ca chụp tối thiểu đang cài đặt.',
  },
  {
    key: 'duration_over_max',
    label: 'Thời gian thực hiện vượt ngưỡng tối đa',
    shortTag: 'Thời lượng > ngưỡng tối đa',
    category: 'duration',
    description:
      'Ngày kết quả trừ Ngày thực hiện YL lớn hơn thời gian tối đa cảnh báo đang cài đặt.',
  },
  {
    key: 'same_start_time',
    label: 'Trùng thời gian bắt đầu (Ngày thực hiện YL)',
    shortTag: 'Trùng giờ BĐ',
    category: 'xray_peer',
    description: 'Có ca chụp X-quang khác trùng chính xác mốc thời gian bắt đầu.',
  },
  {
    key: 'same_end_time',
    label: 'Trùng thời gian kết thúc (Ngày kết quả)',
    shortTag: 'Trùng giờ KT',
    category: 'xray_peer',
    description: 'Có ca chụp X-quang khác trùng chính xác mốc thời gian kết thúc.',
  },
  {
    key: 'xray_interval_overlap',
    label: 'Giao khoảng thời gian giữa các ca X-quang',
    shortTag: 'Giao khoảng XQ',
    category: 'xray_peer',
    description:
      'Khoảng [Bắt đầu – Kết thúc] giao hoặc lồng với một ca X-quang khác.',
  },
  {
    key: 'same_machine',
    label: 'Cùng máy thực hiện',
    shortTag: 'Cùng máy',
    category: 'xray_peer',
    description:
      'Các ca X-quang liên quan thực hiện trên cùng một máy X-quang (thường kết hợp với Trùng BĐ, Trùng KT hoặc Giao khoảng).',
  },
  {
    key: 'same_patient_xray',
    label: 'Cùng bệnh nhân (cùng Mã KCB)',
    shortTag: 'Cùng BN',
    category: 'xray_peer',
    description:
      'Các ca X-quang liên quan thuộc cùng một người bệnh (cùng Mã KCB).',
  },
  {
    key: 'ultrasound_overlap',
    label: 'Giao thời gian với dịch vụ Siêu âm',
    shortTag: 'Giao Siêu âm',
    category: 'cross_service',
    description:
      'Khoảng thời gian chụp X-quang giao với dịch vụ Siêu âm của cùng bệnh nhân (cùng Mã KCB) trên GS01.',
  },
  {
    key: 'missing_book_match',
    label: 'Chưa đối chiếu được Sổ X-quang',
    shortTag: 'Chưa khớp sổ',
    category: 'cross_service',
    description:
      'Bản ghi X-quang trên GS01 không tìm thấy lượt tương ứng trong Sổ X-quang.',
  },
];

export const VALID_SIGNAL_SET = new Set<ErrorSignalKey>(
  ERROR_SIGNAL_CATALOG.map((s) => s.key)
);

export const PEER_XRAY_SIGNAL_KEYS = new Set<ErrorSignalKey>([
  'same_start_time',
  'same_end_time',
  'xray_interval_overlap',
  'same_machine',
  'same_patient_xray',
]);

export function createDefaultRules(): CustomErrorRule[] {
  return [
    {
      id: 'rule-err-1',
      code: 'ERR_1',
      codeLabel: 'Lỗi 1',
      title: 'Thời gian thực hiện dưới ngưỡng',
      severity: 'high',
      enabled: true,
      signals: ['duration_under_min'],
    },
    {
      id: 'rule-err-2',
      code: 'ERR_2',
      codeLabel: 'Lỗi 2',
      title: 'Trùng thời gian bắt đầu + Cùng máy',
      severity: 'critical',
      enabled: true,
      signals: ['same_start_time', 'same_machine'],
    },
    {
      id: 'rule-err-3',
      code: 'ERR_3',
      codeLabel: 'Lỗi 3',
      title: 'Trùng thời gian kết thúc',
      severity: 'high',
      enabled: true,
      signals: ['same_end_time'],
    },
    {
      id: 'rule-err-5',
      code: 'ERR_5',
      codeLabel: 'Lỗi 5',
      title: 'Giao thời gian với Siêu âm',
      severity: 'critical',
      enabled: true,
      signals: ['ultrasound_overlap'],
    },
  ];
}

export const DEFAULT_VALIDATION_CONFIG: ReconciliationValidationConfig = {
  minDurationMinutes: 3,
  maxDurationMinutes: 30,
  rules: createDefaultRules(),
};

const VALIDATION_CONFIG_STORAGE_KEY = 'xray_reconcile_validation_config_v1';

export function clampDurationMinutes(
  val: unknown,
  fallback: number,
  min = 0.5,
  max = 480
): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  const rounded = Math.round(n * 10) / 10;
  return Math.min(max, Math.max(min, rounded));
}

function isValidSeverity(s: unknown): s is ErrorSeverity {
  return s === 'critical' || s === 'high' || s === 'medium';
}

export function sanitizeValidationConfig(
  raw: unknown
): ReconciliationValidationConfig {
  if (!raw || typeof raw !== 'object') {
    return {
      minDurationMinutes: DEFAULT_VALIDATION_CONFIG.minDurationMinutes,
      maxDurationMinutes: DEFAULT_VALIDATION_CONFIG.maxDurationMinutes,
      rules: createDefaultRules(),
    };
  }
  const obj = raw as Record<string, unknown>;
  const minDurationMinutes = clampDurationMinutes(
    obj.minDurationMinutes,
    DEFAULT_VALIDATION_CONFIG.minDurationMinutes,
    0.5,
    120
  );
  const maxDurationMinutes = clampDurationMinutes(
    obj.maxDurationMinutes,
    DEFAULT_VALIDATION_CONFIG.maxDurationMinutes,
    Math.max(1, minDurationMinutes),
    480
  );

  const rawRules = Array.isArray(obj.rules) ? obj.rules : null;
  if (!rawRules || rawRules.length === 0) {
    return {
      minDurationMinutes,
      maxDurationMinutes,
      rules: createDefaultRules(),
    };
  }

  const seenCodes = new Set<string>();
  const rules: CustomErrorRule[] = [];

  for (let i = 0; i < rawRules.length; i++) {
    const item = rawRules[i];
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const rawSignals = Array.isArray(r.signals) ? r.signals : [];
    const signals = Array.from(
      new Set(
        rawSignals.filter(
          (sig): sig is ErrorSignalKey =>
            typeof sig === 'string' && VALID_SIGNAL_SET.has(sig as ErrorSignalKey)
        )
      )
    );
    if (signals.length === 0) continue;

    let code =
      typeof r.code === 'string' && r.code.trim()
        ? r.code.trim()
        : `CUSTOM_${i + 1}`;
    if (seenCodes.has(code)) {
      code = `${code}_${i + 1}`;
    }
    seenCodes.add(code);

    const codeLabel =
      typeof r.codeLabel === 'string' && r.codeLabel.trim()
        ? r.codeLabel.trim()
        : `Cảnh báo ${i + 1}`;
    const title =
      typeof r.title === 'string' && r.title.trim()
        ? r.title.trim()
        : codeLabel;

    rules.push({
      id:
        typeof r.id === 'string' && r.id.trim()
          ? r.id.trim()
          : `rule-${code.toLowerCase()}-${i + 1}`,
      code,
      codeLabel,
      title,
      severity: isValidSeverity(r.severity) ? r.severity : 'high',
      enabled: typeof r.enabled === 'boolean' ? r.enabled : true,
      signals,
    });
  }

  return {
    minDurationMinutes,
    maxDurationMinutes,
    rules: rules.length > 0 ? rules : createDefaultRules(),
  };
}

export function loadValidationConfig(): ReconciliationValidationConfig {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return sanitizeValidationConfig(DEFAULT_VALIDATION_CONFIG);
    }
    const raw = window.localStorage.getItem(VALIDATION_CONFIG_STORAGE_KEY);
    if (!raw) return sanitizeValidationConfig(DEFAULT_VALIDATION_CONFIG);
    return sanitizeValidationConfig(JSON.parse(raw));
  } catch {
    return sanitizeValidationConfig(DEFAULT_VALIDATION_CONFIG);
  }
}

export function saveValidationConfig(config: ReconciliationValidationConfig): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(
        VALIDATION_CONFIG_STORAGE_KEY,
        JSON.stringify(config)
      );
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function getSignalShortLabel(
  signal: ErrorSignalKey,
  minDurationMinutes: number,
  maxDurationMinutes: number
): string {
  switch (signal) {
    case 'duration_under_min':
      return `Thời lượng < ${minDurationMinutes}p`;
    case 'duration_over_max':
      return `Thời lượng > ${maxDurationMinutes}p`;
    case 'same_start_time':
      return 'Trùng giờ BĐ';
    case 'same_end_time':
      return 'Trùng giờ KT';
    case 'xray_interval_overlap':
      return 'Giao khoảng XQ';
    case 'same_machine':
      return 'Cùng máy';
    case 'same_patient_xray':
      return 'Cùng BN';
    case 'ultrasound_overlap':
      return 'Giao Siêu âm';
    case 'missing_book_match':
      return 'Chưa khớp sổ';
    default:
      return signal;
  }
}

export function formatRuleSignalsFormula(
  signals: ErrorSignalKey[],
  minDurationMinutes: number,
  maxDurationMinutes: number
): string {
  return signals
    .map((s) => getSignalShortLabel(s, minDurationMinutes, maxDurationMinutes))
    .join(' + ');
}

export function ruleRequiresOnlySameMachineWithoutTime(
  signals: ErrorSignalKey[]
): boolean {
  const hasSameMachine = signals.includes('same_machine');
  const hasTimeOrPatient =
    signals.includes('same_start_time') ||
    signals.includes('same_end_time') ||
    signals.includes('xray_interval_overlap') ||
    signals.includes('same_patient_xray');
  return hasSameMachine && !hasTimeOrPatient;
}
