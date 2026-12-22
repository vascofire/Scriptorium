import type { UiLocale } from '../types/editor';
import type {
  SessionActionEntry,
  SessionActionKind,
  SessionCheckpoint,
} from './assistantStorage';
import type { CrossInsight } from './crossReasoning';
import type { MentorNextStep } from './mentorEngine';
import type { ProjectMemorySnapshot } from './projectMemory';

export type WritingRhythmMode =
  | 'steady'
  | 'flow'
  | 'empty-section'
  | 'revising-loop'
  | 'idle-stuck';

export type RhythmCoachShortcut = 'tsac' | 'unstuck' | 'phase';

export interface WritingRhythmSignal {
  mode: WritingRhythmMode;
  label: string;
  shortHint: string;
  ctaLabel?: string;
  target?: {
    tab: 'live' | 'citacoes';
    liveSub?: 'coach' | 'argumentar';
    citationsSub?: 'bib';
    coachSection?: RhythmCoachShortcut;
  };
}

export interface SessionResumeSummary {
  hasMeaningfulHistory: boolean;
  lastSectionHeading: string;
  lastOutlineIndex: number | null;
  wordsCount: number;
  wordsDelta: number;
  sectionsReadyCount: number;
  sectionsTotalCount: number;
  readyDelta: number;
  alertsDelta: number;
  lastUpdatedAt: number;
  elapsedLabel: string;
  lastActionLabel: string;
  focusTitle: string;
  focusReason: string;
  ctaLabel: string;
  targetKind: 'insight' | 'mentor' | 'section';
}

export function getRhythmLabel(mode: WritingRhythmMode, locale: UiLocale = 'pt'): string {
  const en = locale === 'en';
  switch (mode) {
    case 'flow':
      return en ? 'In flow' : 'Em fluxo';
    case 'empty-section':
      return en ? 'Empty section' : 'Secção vazia';
    case 'revising-loop':
      return en ? 'Heavy revision' : 'Reescrita intensa';
    case 'idle-stuck':
      return en ? 'Paused' : 'Em pausa';
    case 'steady':
    default:
      return en ? 'Steady pace' : 'Ritmo normal';
  }
}

export function getSessionActionKindLabel(
  kind: SessionActionKind,
  locale: UiLocale = 'pt'
): string {
  const en = locale === 'en';
  switch (kind) {
    case 'insight-accepted':
      return en ? 'Priority followed' : 'Prioridade seguida';
    case 'mentor-step':
      return en ? 'Advisor step' : 'Passo do orientador';
    case 'section-maturity':
      return en ? 'Section status' : 'Estado de secção';
    case 'alert-dismissed':
      return en ? 'Alert silenced' : 'Aviso silenciado';
    case 'alert-restored':
      return en ? 'Alert restored' : 'Aviso reativado';
  }
}

export function formatRelativeSessionTime(
  timestamp: number,
  now: number,
  locale: UiLocale = 'pt'
): string {
  const en = locale === 'en';
  if (!timestamp || timestamp <= 0) {
    return en ? 'previous session' : 'sessão anterior';
  }
  const diffMs = Math.max(0, now - timestamp);
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return en ? 'just now' : 'agora mesmo';
  if (diffMin < 60) {
    return en ? `${diffMin}m ago` : `há ${diffMin} min`;
  }
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) {
    return en ? `${diffHours}h ago` : `há ${diffHours} h`;
  }
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return en ? 'yesterday' : 'ontem';
  return en ? `${diffDays}d ago` : `há ${diffDays} dias`;
}

export function appendSessionAction(
  existing: SessionActionEntry[],
  entry: Omit<SessionActionEntry, 'id' | 'timestamp'> & { id?: string; timestamp?: number },
  maxItems = 6
): SessionActionEntry[] {
  const timestamp = entry.timestamp ?? Date.now();
  const normalizedLabel = entry.label.trim();
  if (!normalizedLabel) return existing.slice(0, maxItems);

  const id = entry.id || `${entry.kind}:${normalizedLabel.toLowerCase().slice(0, 48)}`;
  const nextEntry: SessionActionEntry = {
    id,
    kind: entry.kind,
    label: normalizedLabel,
    sectionHeading: entry.sectionHeading,
    timestamp,
  };

  // Deduplicate identical consecutive or matching recent entries so the log stays clean
  const filtered = existing.filter(
    (item) => !(item.kind === nextEntry.kind && item.label === nextEntry.label)
  );
  return [nextEntry, ...filtered].slice(0, maxItems);
}

export interface BuildSessionResumeInput {
  previousCheckpoint: SessionCheckpoint | null;
  recentActions: SessionActionEntry[];
  snapshot: ProjectMemorySnapshot;
  currentWordCount: number;
  topInsight: CrossInsight | null;
  mentorNextStep: MentorNextStep;
  locale?: UiLocale;
  now?: number;
}

export function buildSessionResumeSummary(
  input: BuildSessionResumeInput
): SessionResumeSummary {
  const {
    previousCheckpoint,
    recentActions,
    snapshot,
    currentWordCount,
    topInsight,
    mentorNextStep,
  } = input;
  const locale: UiLocale = input.locale || 'pt';
  const en = locale === 'en';
  const now = input.now ?? Date.now();

  const hasCheckpointHistory = Boolean(
    previousCheckpoint &&
      (previousCheckpoint.wordCount > 0 ||
        previousCheckpoint.sectionsReadyCount > 0 ||
        previousCheckpoint.lastSectionHeading.trim().length > 0 ||
        previousCheckpoint.lastUpdatedAt > 0)
  );
  const hasMeaningfulHistory =
    hasCheckpointHistory || recentActions.length > 0;

  if (!hasMeaningfulHistory) {
    return {
      hasMeaningfulHistory: false,
      lastSectionHeading: '',
      lastOutlineIndex: null,
      wordsCount: currentWordCount,
      wordsDelta: 0,
      sectionsReadyCount: snapshot.sectionsReadyCount,
      sectionsTotalCount: snapshot.sectionsTotalCount,
      readyDelta: 0,
      alertsDelta: 0,
      lastUpdatedAt: 0,
      elapsedLabel: '',
      lastActionLabel: '',
      focusTitle: mentorNextStep.title,
      focusReason: mentorNextStep.rationale,
      ctaLabel: mentorNextStep.ctaLabel,
      targetKind: 'mentor',
    };
  }

  const wordsDelta = previousCheckpoint ? currentWordCount - previousCheckpoint.wordCount : 0;
  const readyDelta = previousCheckpoint
    ? snapshot.sectionsReadyCount - previousCheckpoint.sectionsReadyCount
    : 0;
  const alertsDelta = previousCheckpoint
    ? snapshot.activeAlerts.length - previousCheckpoint.activeAlertsCount
    : 0;

  const lastAction = recentActions[0] || null;
  const lastUpdatedAt = Math.max(
    previousCheckpoint?.lastUpdatedAt || 0,
    lastAction?.timestamp || 0
  );

  // Pick highest-impact next step to resume with a clear 1-line "why"
  if (topInsight && topInsight.priority === 'alta') {
    return {
      hasMeaningfulHistory: true,
      lastSectionHeading: previousCheckpoint?.lastSectionHeading || lastAction?.sectionHeading || '',
      lastOutlineIndex: previousCheckpoint?.lastOutlineIndex ?? null,
      wordsCount: currentWordCount,
      wordsDelta,
      sectionsReadyCount: snapshot.sectionsReadyCount,
      sectionsTotalCount: snapshot.sectionsTotalCount,
      readyDelta,
      alertsDelta,
      lastUpdatedAt,
      elapsedLabel: formatRelativeSessionTime(lastUpdatedAt, now, locale),
      lastActionLabel: lastAction?.label || '',
      focusTitle: topInsight.title,
      focusReason: topInsight.detail,
      ctaLabel: en ? 'Resume here' : 'Retomar aqui',
      targetKind: 'insight',
    };
  }

  return {
    hasMeaningfulHistory: true,
    lastSectionHeading: previousCheckpoint?.lastSectionHeading || lastAction?.sectionHeading || '',
    lastOutlineIndex: previousCheckpoint?.lastOutlineIndex ?? null,
    wordsCount: currentWordCount,
    wordsDelta,
    sectionsReadyCount: snapshot.sectionsReadyCount,
    sectionsTotalCount: snapshot.sectionsTotalCount,
    readyDelta,
    alertsDelta,
    lastUpdatedAt,
    elapsedLabel: formatRelativeSessionTime(lastUpdatedAt, now, locale),
    lastActionLabel: lastAction?.label || '',
    focusTitle: mentorNextStep.title,
    focusReason: mentorNextStep.rationale,
    ctaLabel:
      previousCheckpoint?.lastSectionHeading
        ? en
          ? `Continue ${previousCheckpoint.lastSectionHeading}`
          : `Continuar ${previousCheckpoint.lastSectionHeading}`
        : en
          ? 'Resume next step'
          : 'Retomar próximo passo',
    targetKind: previousCheckpoint?.lastOutlineIndex !== null && previousCheckpoint?.lastOutlineIndex !== undefined
      ? 'section'
      : 'mentor',
  };
}

export interface ClassifyWritingRhythmInput {
  now: number;
  lastDocChangeAt: number;
  wordsAddedRecently: number;
  paragraphEditCount: number;
  activeParagraphWordCount: number;
  precedingHeading: string;
  currentSectionWordCount: number | null;
  isAcademicMode: boolean;
  isReferencesSection?: boolean;
  locale?: UiLocale;
}

/**
 * Classifies the writer's live behavior deterministically (100% offline)
 * so the assistant stays quiet during flow and offers concrete shortcuts
 * when the writer lands in an empty section, revises in circles, or pauses.
 */
export function classifyWritingRhythm(
  input: ClassifyWritingRhythmInput
): WritingRhythmSignal {
  const {
    now,
    lastDocChangeAt,
    wordsAddedRecently,
    paragraphEditCount,
    activeParagraphWordCount,
    precedingHeading,
    currentSectionWordCount,
    isAcademicMode,
    isReferencesSection = false,
  } = input;
  const locale: UiLocale = input.locale || 'pt';
  const en = locale === 'en';
  const msSinceEdit = lastDocChangeAt > 0 ? Math.max(0, now - lastDocChangeAt) : Infinity;

  // 1. Continuous writing burst: stay calm & reduce visual noise
  if (msSinceEdit < 90_000 && wordsAddedRecently >= 10) {
    return {
      mode: 'flow',
      label: getRhythmLabel('flow', locale),
      shortHint: en
        ? 'Reduced alerts while you write continuously.'
        : 'Avisos secundários em silêncio enquanto escreve.',
    };
  }

  // 2. Active cursor in an empty / bare heading section
  if (
    precedingHeading.trim() &&
    currentSectionWordCount !== null &&
    currentSectionWordCount < 15
  ) {
    if (isReferencesSection && isAcademicMode) {
      return {
        mode: 'empty-section',
        label: getRhythmLabel('empty-section', locale),
        shortHint: en
          ? 'This references section is empty — open the Library to insert citations.'
          : 'Esta secção de referências está vazia — abra a Biblioteca para gerar entradas.',
        ctaLabel: en ? 'Open Library' : 'Abrir Biblioteca',
        target: { tab: 'citacoes', citationsSub: 'bib' },
      };
    }

    return {
      mode: 'empty-section',
      label: getRhythmLabel('empty-section', locale),
      shortHint: isAcademicMode
        ? en
          ? `"${precedingHeading}" is still empty — start fast with a structured paragraph or phase guide.`
          : `“${precedingHeading}” ainda está vazia — arranque com a estrutura TSAC ou o Guia da Fase.`
        : en
          ? `"${precedingHeading}" is still empty — open quick help to draft the first paragraph.`
          : `“${precedingHeading}” ainda está vazia — abra o apoio rápido para iniciar o parágrafo.`,
      ctaLabel: isAcademicMode ? (en ? 'Open TSAC' : 'Abrir TSAC') : en ? 'Get started' : 'Começar',
      target: {
        tab: 'live',
        liveSub: 'coach',
        coachSection: isAcademicMode ? 'tsac' : 'unstuck',
      },
    };
  }

  // 3. Repeated edits on the same paragraph without much net word growth
  if (msSinceEdit < 120_000 && paragraphEditCount >= 4 && wordsAddedRecently < 8) {
    return {
      mode: 'revising-loop',
      label: getRhythmLabel('revising-loop', locale),
      shortHint: en
        ? 'You revised this paragraph several times — check its structure before polishing further.'
        : 'Reescreveu este parágrafo várias vezes — teste a força da ideia antes de continuar a polir.',
      ctaLabel: isAcademicMode ? (en ? 'Open Argument' : 'Ver Argumentar') : en ? 'Unstuck' : 'Estou preso',
      target: isAcademicMode
        ? { tab: 'live', liveSub: 'argumentar' }
        : { tab: 'live', liveSub: 'coach', coachSection: 'unstuck' },
    };
  }

  // 4. Paused mid-paragraph after recent editing (between 35s and 10min idle)
  if (
    lastDocChangeAt > 0 &&
    msSinceEdit >= 35_000 &&
    msSinceEdit < 600_000 &&
    activeParagraphWordCount > 0 &&
    activeParagraphWordCount < 45
  ) {
    return {
      mode: 'idle-stuck',
      label: getRhythmLabel('idle-stuck', locale),
      shortHint: en
        ? 'Paused on a short paragraph — try a quick starter or TSAC scaffold to keep moving.'
        : 'Em pausa num parágrafo curto — use um atalho para destravar sem perder o fio.',
      ctaLabel: en ? "I'm stuck" : 'Estou preso',
      target: {
        tab: 'live',
        liveSub: 'coach',
        coachSection: 'unstuck',
      },
    };
  }

  return {
    mode: 'steady',
    label: getRhythmLabel('steady', locale),
    shortHint: '',
  };
}
