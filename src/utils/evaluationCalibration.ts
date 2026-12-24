import type { UiLocale } from '../types/editor';

export type RigorPresetId = 'guiado' | 'padrao' | 'rigoroso' | 'personalizado';

export interface SectionCalibrationOverride {
  required?: boolean;
  weight?: number;
  minWords?: number;
  minCitations?: number;
}

export interface EvaluationGateToggles {
  volumeCap: boolean;
  missingSectionsCap: boolean;
  citationsCap: boolean;
  sectionCaps: boolean;
}

export interface EvaluationCalibrationConfig {
  preset: RigorPresetId;
  sectionOverrides: Partial<Record<string, SectionCalibrationOverride>>;
  gates: EvaluationGateToggles;
  globalMinWordsOverride: number | null;
}

export interface PresetMultipliers {
  id: Exclude<RigorPresetId, 'personalizado'>;
  targetMultiplier: number;
  volumeCaps: { veryLow: number; low: number; mid: number };
  missingSectionsCap: number;
  noCitationsCap: number;
  sectionCaps: { under25: number; under50: number; noCitations: number; untaggedIntro: number; shortAbstract: number; emptyRefs: number };
  compassOnlyCap: number;
}

export const RIGOR_PRESET_SPECS: Record<Exclude<RigorPresetId, 'personalizado'>, PresetMultipliers> = {
  guiado: {
    id: 'guiado',
    targetMultiplier: 0.7,
    volumeCaps: { veryLow: 35, low: 55, mid: 75 },
    missingSectionsCap: 70,
    noCitationsCap: 55,
    sectionCaps: {
      under25: 35,
      under50: 55,
      noCitations: 65,
      untaggedIntro: 75,
      shortAbstract: 45,
      emptyRefs: 40,
    },
    compassOnlyCap: 65,
  },
  padrao: {
    id: 'padrao',
    targetMultiplier: 1.0,
    volumeCaps: { veryLow: 20, low: 40, mid: 65 },
    missingSectionsCap: 55,
    noCitationsCap: 35,
    sectionCaps: {
      under25: 25,
      under50: 45,
      noCitations: 55,
      untaggedIntro: 65,
      shortAbstract: 30,
      emptyRefs: 25,
    },
    compassOnlyCap: 55,
  },
  rigoroso: {
    id: 'rigoroso',
    targetMultiplier: 1.25,
    volumeCaps: { veryLow: 15, low: 30, mid: 55 },
    missingSectionsCap: 45,
    noCitationsCap: 25,
    sectionCaps: {
      under25: 15,
      under50: 35,
      noCitations: 45,
      untaggedIntro: 55,
      shortAbstract: 20,
      emptyRefs: 15,
    },
    compassOnlyCap: 45,
  },
};

export function getPresetLabel(preset: RigorPresetId, locale: UiLocale = 'pt'): string {
  const en = locale === 'en';
  switch (preset) {
    case 'guiado':
      return en ? 'Guided' : 'Guiado';
    case 'padrao':
      return en ? 'Standard' : 'Padrão';
    case 'rigoroso':
      return en ? 'Strict board' : 'Banca rigorosa';
    case 'personalizado':
      return en ? 'Custom' : 'Personalizado';
  }
}

export function getDefaultCalibrationConfig(
  preset: Exclude<RigorPresetId, 'personalizado'> = 'padrao'
): EvaluationCalibrationConfig {
  return {
    preset,
    sectionOverrides: {},
    gates: {
      volumeCap: true,
      missingSectionsCap: true,
      citationsCap: true,
      sectionCaps: true,
    },
    globalMinWordsOverride: null,
  };
}

export function applyRigorPreset(
  preset: Exclude<RigorPresetId, 'personalizado'>
): EvaluationCalibrationConfig {
  return getDefaultCalibrationConfig(preset);
}

export function resolveEffectivePresetSpec(
  calibration?: EvaluationCalibrationConfig | null
): PresetMultipliers {
  const preset = calibration?.preset;
  if (preset === 'guiado' || preset === 'padrao' || preset === 'rigoroso') {
    return RIGOR_PRESET_SPECS[preset];
  }
  return RIGOR_PRESET_SPECS.padrao;
}

export function resolveEffectiveGlobalGates(
  calibration?: EvaluationCalibrationConfig | null
): EvaluationGateToggles {
  if (!calibration?.gates) {
    return {
      volumeCap: true,
      missingSectionsCap: true,
      citationsCap: true,
      sectionCaps: true,
    };
  }
  return {
    volumeCap: Boolean(calibration.gates.volumeCap),
    missingSectionsCap: Boolean(calibration.gates.missingSectionsCap),
    citationsCap: Boolean(calibration.gates.citationsCap),
    sectionCaps: Boolean(calibration.gates.sectionCaps),
  };
}

export function resolveEffectiveSectionTargets(params: {
  role: string;
  baseRequired: boolean;
  baseWeight: number;
  baseMinWords: number;
  baseMinCitations: number;
  calibration?: EvaluationCalibrationConfig | null;
}): {
  required: boolean;
  weight: number;
  minWords: number;
  minCitations: number;
} {
  const spec = resolveEffectivePresetSpec(params.calibration);
  const ov = params.calibration?.sectionOverrides?.[params.role];

  const scaledMinWords = Math.max(
    10,
    Math.round(params.baseMinWords * spec.targetMultiplier)
  );
  const scaledMinCitations =
    params.baseMinCitations > 0
      ? Math.max(1, Math.round(params.baseMinCitations * spec.targetMultiplier))
      : 0;

  return {
    required: typeof ov?.required === 'boolean' ? ov.required : params.baseRequired,
    weight:
      typeof ov?.weight === 'number' && Number.isFinite(ov.weight) && ov.weight >= 0.1
        ? Math.round(ov.weight * 10) / 10
        : params.baseWeight,
    minWords:
      typeof ov?.minWords === 'number' && Number.isFinite(ov.minWords) && ov.minWords >= 10
        ? Math.round(ov.minWords)
        : scaledMinWords,
    minCitations:
      typeof ov?.minCitations === 'number' &&
      Number.isFinite(ov.minCitations) &&
      ov.minCitations >= 0
        ? Math.round(ov.minCitations)
        : scaledMinCitations,
  };
}

export function resolveEffectiveGlobalMinWords(
  baseMinTotalWords: number,
  calibration?: EvaluationCalibrationConfig | null
): number {
  if (
    typeof calibration?.globalMinWordsOverride === 'number' &&
    Number.isFinite(calibration.globalMinWordsOverride) &&
    calibration.globalMinWordsOverride >= 50
  ) {
    return Math.round(calibration.globalMinWordsOverride);
  }
  const spec = resolveEffectivePresetSpec(calibration);
  return Math.max(100, Math.round(baseMinTotalWords * spec.targetMultiplier));
}

const CALIBRATION_STORAGE_PREFIX = 'scriptorium:eval-calibration:v1:';

function safeStorageKey(scopeKey: string): string {
  return `${CALIBRATION_STORAGE_PREFIX}${(scopeKey || 'standalone').trim() || 'standalone'}`;
}

export function loadScopedEvaluationCalibration(
  scopeKey: string
): EvaluationCalibrationConfig {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return getDefaultCalibrationConfig('padrao');
    }
    const raw = window.localStorage.getItem(safeStorageKey(scopeKey));
    if (!raw) return getDefaultCalibrationConfig('padrao');
    const parsed = JSON.parse(raw) as Partial<EvaluationCalibrationConfig>;
    const validPreset: RigorPresetId =
      parsed.preset === 'guiado' ||
      parsed.preset === 'padrao' ||
      parsed.preset === 'rigoroso' ||
      parsed.preset === 'personalizado'
        ? parsed.preset
        : 'padrao';
    const rawGates = parsed.gates;
    const rawOverrides =
      parsed.sectionOverrides && typeof parsed.sectionOverrides === 'object'
        ? parsed.sectionOverrides
        : {};
    const cleanOverrides: Partial<Record<string, SectionCalibrationOverride>> = {};
    for (const [k, v] of Object.entries(rawOverrides)) {
      if (!v || typeof v !== 'object') continue;
      const entry: SectionCalibrationOverride = {};
      if (typeof v.required === 'boolean') entry.required = v.required;
      if (typeof v.weight === 'number' && Number.isFinite(v.weight) && v.weight >= 0.1) {
        entry.weight = Math.min(10, Math.round(v.weight * 10) / 10);
      }
      if (typeof v.minWords === 'number' && Number.isFinite(v.minWords) && v.minWords >= 10) {
        entry.minWords = Math.round(v.minWords);
      }
      if (
        typeof v.minCitations === 'number' &&
        Number.isFinite(v.minCitations) &&
        v.minCitations >= 0
      ) {
        entry.minCitations = Math.round(v.minCitations);
      }
      if (Object.keys(entry).length > 0) cleanOverrides[k] = entry;
    }
    return {
      preset: validPreset,
      sectionOverrides: cleanOverrides,
      gates: {
        volumeCap: typeof rawGates?.volumeCap === 'boolean' ? rawGates.volumeCap : true,
        missingSectionsCap:
          typeof rawGates?.missingSectionsCap === 'boolean'
            ? rawGates.missingSectionsCap
            : true,
        citationsCap:
          typeof rawGates?.citationsCap === 'boolean' ? rawGates.citationsCap : true,
        sectionCaps: typeof rawGates?.sectionCaps === 'boolean' ? rawGates.sectionCaps : true,
      },
      globalMinWordsOverride:
        typeof parsed.globalMinWordsOverride === 'number' &&
        Number.isFinite(parsed.globalMinWordsOverride) &&
        parsed.globalMinWordsOverride >= 50
          ? Math.round(parsed.globalMinWordsOverride)
          : null,
    };
  } catch {
    return getDefaultCalibrationConfig('padrao');
  }
}

export function saveScopedEvaluationCalibration(
  scopeKey: string,
  config: EvaluationCalibrationConfig
): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(safeStorageKey(scopeKey), JSON.stringify(config));
  } catch {
    // ignore quota/private-mode storage errors
  }
}
