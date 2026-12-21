import type { BrainstormCard, TwentyQAnswer } from '../types/editor';

const LEGACY_BRAINSTORM_KEY = 'scriptorium-brainstorm-v1';
const LEGACY_REVERSE_CONFIRM_KEY = 'scriptorium-reverse-outline-confirmed-v1';

const PREFIX_BRAINSTORM = 'scriptorium_v5_brainstorm_';
const PREFIX_TWENTY_Q = 'scriptorium_v5_20q_';
const PREFIX_PHASE_MOVES = 'scriptorium_v5_phase_moves_';
const PREFIX_ARGUMENT_DRAFT = 'scriptorium_v5_argument_draft_';
const PREFIX_REVERSE_CONFIRM = 'scriptorium_v5_reverse_confirmed_';
const PREFIX_PRISMA_COUNTS = 'scriptorium_v5_prisma_';
const PREFIX_SCHEME_VALUES = 'scriptorium_v5_scheme_values_';

export interface ScopedSchemeValuesState {
  schemeId: string;
  values: Record<string, string>;
}

export function loadScopedSchemeValues(
  scopeKey: string,
  fallbackSchemeId: string
): ScopedSchemeValuesState {
  const safe = sanitizeScopeKey(scopeKey);
  const parsed = readJson<Partial<ScopedSchemeValuesState>>(`${PREFIX_SCHEME_VALUES}${safe}`);
  if (!parsed || typeof parsed !== 'object') {
    return { schemeId: fallbackSchemeId, values: {} };
  }
  return {
    schemeId: typeof parsed.schemeId === 'string' ? parsed.schemeId : fallbackSchemeId,
    values: parsed.values && typeof parsed.values === 'object' ? parsed.values : {},
  };
}

export function saveScopedSchemeValues(
  scopeKey: string,
  state: ScopedSchemeValuesState
): void {
  const safe = sanitizeScopeKey(scopeKey);
  writeJson(`${PREFIX_SCHEME_VALUES}${safe}`, state);
}

export interface ScopedBrainstormState {
  topic: string;
  cards: BrainstormCard[];
}

export interface ScopedTwentyQState {
  answers: Record<string, TwentyQAnswer>;
  history: string[];
}

export interface ScopedArgumentDraft {
  family: 'walton' | 'classicos';
  waltonId: string;
  classicId: string;
  slots: Record<string, string>;
  leadExpression: string;
  checkedCqs: Record<string, boolean>;
}

export interface ScopedPrismaCounts {
  identified: number;
  duplicatesRemoved: number;
  screened: number;
  excludedScreening: number;
  fullTextAssessed: number;
  excludedFullText: number;
  included: number;
}

export const DEFAULT_PRISMA_COUNTS: ScopedPrismaCounts = {
  identified: 420,
  duplicatesRemoved: 85,
  screened: 335,
  excludedScreening: 270,
  fullTextAssessed: 65,
  excludedFullText: 43,
  included: 22,
};

function sanitizeScopeKey(scopeKey: string): string {
  return (scopeKey || 'standalone').replace(/[^a-zA-Z0-9_-]+/g, '_');
}

function readJson<T>(key: string): T | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

export function loadScopedBrainstorm(scopeKey: string): ScopedBrainstormState {
  const safe = sanitizeScopeKey(scopeKey);
  const direct = readJson<Partial<ScopedBrainstormState>>(`${PREFIX_BRAINSTORM}${safe}`);
  if (direct) {
    return {
      topic: typeof direct.topic === 'string' ? direct.topic : '',
      cards: Array.isArray(direct.cards) ? direct.cards : [],
    };
  }
  if (safe === 'standalone') {
    const legacy = readJson<Partial<ScopedBrainstormState>>(LEGACY_BRAINSTORM_KEY);
    if (legacy) {
      return {
        topic: typeof legacy.topic === 'string' ? legacy.topic : '',
        cards: Array.isArray(legacy.cards) ? legacy.cards : [],
      };
    }
  }
  return { topic: '', cards: [] };
}

export function saveScopedBrainstorm(scopeKey: string, state: ScopedBrainstormState): void {
  const safe = sanitizeScopeKey(scopeKey);
  writeJson(`${PREFIX_BRAINSTORM}${safe}`, state);
}

export function loadScopedTwentyQ(scopeKey: string): ScopedTwentyQState {
  const safe = sanitizeScopeKey(scopeKey);
  const parsed = readJson<Partial<ScopedTwentyQState>>(`${PREFIX_TWENTY_Q}${safe}`);
  if (!parsed) return { answers: {}, history: [] };
  return {
    answers: parsed.answers && typeof parsed.answers === 'object' ? parsed.answers : {},
    history: Array.isArray(parsed.history) ? parsed.history : [],
  };
}

export function saveScopedTwentyQ(scopeKey: string, state: ScopedTwentyQState): void {
  const safe = sanitizeScopeKey(scopeKey);
  writeJson(`${PREFIX_TWENTY_Q}${safe}`, state);
}

export function loadScopedPhaseMoves(scopeKey: string): Record<string, boolean> {
  const safe = sanitizeScopeKey(scopeKey);
  const parsed = readJson<Record<string, boolean>>(`${PREFIX_PHASE_MOVES}${safe}`);
  return parsed && typeof parsed === 'object' ? parsed : {};
}

export function saveScopedPhaseMoves(
  scopeKey: string,
  moves: Record<string, boolean>
): void {
  const safe = sanitizeScopeKey(scopeKey);
  writeJson(`${PREFIX_PHASE_MOVES}${safe}`, moves);
}

export function loadScopedArgumentDraft(
  scopeKey: string,
  defaults: { waltonId: string; classicId: string }
): ScopedArgumentDraft {
  const safe = sanitizeScopeKey(scopeKey);
  const parsed = readJson<Partial<ScopedArgumentDraft>>(`${PREFIX_ARGUMENT_DRAFT}${safe}`);
  return {
    family: parsed?.family === 'classicos' ? 'classicos' : 'walton',
    waltonId: typeof parsed?.waltonId === 'string' ? parsed.waltonId : defaults.waltonId,
    classicId: typeof parsed?.classicId === 'string' ? parsed.classicId : defaults.classicId,
    slots: parsed?.slots && typeof parsed.slots === 'object' ? parsed.slots : {},
    leadExpression: typeof parsed?.leadExpression === 'string' ? parsed.leadExpression : '',
    checkedCqs:
      parsed?.checkedCqs && typeof parsed.checkedCqs === 'object' ? parsed.checkedCqs : {},
  };
}

export function saveScopedArgumentDraft(
  scopeKey: string,
  draft: ScopedArgumentDraft
): void {
  const safe = sanitizeScopeKey(scopeKey);
  writeJson(`${PREFIX_ARGUMENT_DRAFT}${safe}`, draft);
}

export function loadScopedReverseConfirmed(scopeKey: string): Record<number, boolean> {
  const safe = sanitizeScopeKey(scopeKey);
  const direct = readJson<Record<number, boolean>>(`${PREFIX_REVERSE_CONFIRM}${safe}`);
  if (direct && typeof direct === 'object') return direct;
  if (safe === 'standalone') {
    const legacy = readJson<Record<number, boolean>>(LEGACY_REVERSE_CONFIRM_KEY);
    if (legacy && typeof legacy === 'object') return legacy;
  }
  return {};
}

export function saveScopedReverseConfirmed(
  scopeKey: string,
  confirmed: Record<number, boolean>
): void {
  const safe = sanitizeScopeKey(scopeKey);
  writeJson(`${PREFIX_REVERSE_CONFIRM}${safe}`, confirmed);
}

export function loadScopedPrismaCounts(scopeKey: string): ScopedPrismaCounts {
  const safe = sanitizeScopeKey(scopeKey);
  const parsed = readJson<Partial<ScopedPrismaCounts>>(`${PREFIX_PRISMA_COUNTS}${safe}`);
  if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_PRISMA_COUNTS };
  return { ...DEFAULT_PRISMA_COUNTS, ...parsed };
}

export function saveScopedPrismaCounts(
  scopeKey: string,
  counts: ScopedPrismaCounts
): void {
  const safe = sanitizeScopeKey(scopeKey);
  writeJson(`${PREFIX_PRISMA_COUNTS}${safe}`, counts);
}

const KEY_EXPERIENCE_LEVEL = 'scriptorium_v5_assistant_experience';
const PREFIX_MINIGUIDE_CHECKS = 'scriptorium_v5_miniguide_checks_';
const PREFIX_DEFENSE_CONFIG = 'scriptorium_v5_defense_config_';

export type StoredExperienceLevel = 'iniciante' | 'avancado';

export function loadAssistantExperienceLevel(): StoredExperienceLevel | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(KEY_EXPERIENCE_LEVEL);
    if (raw === 'iniciante' || raw === 'avancado') return raw;
    return null;
  } catch {
    return null;
  }
}

export function saveAssistantExperienceLevel(level: StoredExperienceLevel): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(KEY_EXPERIENCE_LEVEL, level);
  } catch {
    // ignore quota errors
  }
}

export function loadScopedMiniGuideChecks(scopeKey: string): Record<string, boolean> {
  const safe = sanitizeScopeKey(scopeKey);
  const parsed = readJson<Record<string, boolean>>(`${PREFIX_MINIGUIDE_CHECKS}${safe}`);
  return parsed && typeof parsed === 'object' ? parsed : {};
}

export function saveScopedMiniGuideChecks(
  scopeKey: string,
  checks: Record<string, boolean>
): void {
  const safe = sanitizeScopeKey(scopeKey);
  writeJson(`${PREFIX_MINIGUIDE_CHECKS}${safe}`, checks);
}

export interface ScopedDefenseConfig {
  durationMinutes: number;
  selectedArea?: string;
}

export function loadScopedDefenseConfig(scopeKey: string): ScopedDefenseConfig {
  const safe = sanitizeScopeKey(scopeKey);
  const parsed = readJson<Partial<ScopedDefenseConfig>>(`${PREFIX_DEFENSE_CONFIG}${safe}`);
  const duration =
    typeof parsed?.durationMinutes === 'number' && parsed.durationMinutes >= 5
      ? parsed.durationMinutes
      : 15;
  return {
    durationMinutes: duration,
    selectedArea: typeof parsed?.selectedArea === 'string' ? parsed.selectedArea : undefined,
  };
}

export function saveScopedDefenseConfig(
  scopeKey: string,
  config: ScopedDefenseConfig
): void {
  const safe = sanitizeScopeKey(scopeKey);
  writeJson(`${PREFIX_DEFENSE_CONFIG}${safe}`, config);
}

const PREFIX_WRITING_PHASE = 'scriptorium_v5_writing_phase_';
const PREFIX_VOICE_OVERRIDE = 'scriptorium_v5_voice_override_';
const PREFIX_DISMISSED_ALERTS = 'scriptorium_v5_dismissed_alerts_';
const PREFIX_PREDATORY_CHECKS = 'scriptorium_v5_predatory_checks_';

export type StoredWritingPhase = 'draft' | 'review';
export type StoredVoiceOverride = 'auto' | 'impersonal' | 'first-person-ok';

export function loadScopedWritingPhase(scopeKey: string): StoredWritingPhase {
  const safe = sanitizeScopeKey(scopeKey);
  const raw = readJson<string>(`${PREFIX_WRITING_PHASE}${safe}`);
  return raw === 'draft' ? 'draft' : 'review';
}

export function saveScopedWritingPhase(scopeKey: string, phase: StoredWritingPhase): void {
  const safe = sanitizeScopeKey(scopeKey);
  writeJson(`${PREFIX_WRITING_PHASE}${safe}`, phase);
}

export function loadScopedVoiceOverride(scopeKey: string): StoredVoiceOverride {
  const safe = sanitizeScopeKey(scopeKey);
  const raw = readJson<string>(`${PREFIX_VOICE_OVERRIDE}${safe}`);
  if (raw === 'impersonal' || raw === 'first-person-ok') return raw;
  return 'auto';
}

export function saveScopedVoiceOverride(scopeKey: string, voice: StoredVoiceOverride): void {
  const safe = sanitizeScopeKey(scopeKey);
  writeJson(`${PREFIX_VOICE_OVERRIDE}${safe}`, voice);
}

export function loadScopedDismissedAlerts(scopeKey: string): Record<string, boolean> {
  const safe = sanitizeScopeKey(scopeKey);
  const parsed = readJson<Record<string, boolean>>(`${PREFIX_DISMISSED_ALERTS}${safe}`);
  return parsed && typeof parsed === 'object' ? parsed : {};
}

export function saveScopedDismissedAlerts(
  scopeKey: string,
  dismissed: Record<string, boolean>
): void {
  const safe = sanitizeScopeKey(scopeKey);
  writeJson(`${PREFIX_DISMISSED_ALERTS}${safe}`, dismissed);
}

export function loadScopedPredatoryChecks(scopeKey: string): Record<string, boolean> {
  const safe = sanitizeScopeKey(scopeKey);
  const parsed = readJson<Record<string, boolean>>(`${PREFIX_PREDATORY_CHECKS}${safe}`);
  return parsed && typeof parsed === 'object' ? parsed : {};
}

export function saveScopedPredatoryChecks(
  scopeKey: string,
  checks: Record<string, boolean>
): void {
  const safe = sanitizeScopeKey(scopeKey);
  writeJson(`${PREFIX_PREDATORY_CHECKS}${safe}`, checks);
}
