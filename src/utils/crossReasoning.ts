import type {
  AcademicPhaseId,
  BrainstormCard,
  BrainstormCategory,
  CslReference,
  ProjectConfig,
  ReadingNoteCard,
  UiLocale,
} from '../types/editor';
import { extractCitedKeysFromHtml } from './citations';
import {
  normalizeSectionMemoryKey,
  type ProjectMemorySnapshot,
  type SectionMemoryEntry,
} from './projectMemory';
import type {
  CompassFocusField,
  MentorAssistantTab,
  MentorJurySubTab,
  MentorLiveSubTab,
  MentorPlanningSubTab,
  MentorReviewSubTab,
} from './mentorEngine';

export type CrossInsightKind =
  | 'desalinhamento'
  | 'fontes'
  | 'aproveitamento'
  | 'revisao';

export type CrossInsightPriority = 'alta' | 'media' | 'baixa';

export interface CrossInsightTarget {
  tab: MentorAssistantTab;
  planningSub?: MentorPlanningSubTab;
  liveSub?: MentorLiveSubTab;
  reviewSub?: MentorReviewSubTab;
  jurySub?: MentorJurySubTab;
  citationsSub?: 'bib' | 'fichamento';
  focusField?: CompassFocusField;
  outlineIndex?: number | null;
}

export interface CrossInsight {
  id: string; // Always prefixed with 'insight:'
  kind: CrossInsightKind;
  priority: CrossInsightPriority;
  score: number; // 0..100 for deterministic prioritization
  title: string;
  detail: string;
  sectionKey?: string;
  sectionHeading?: string;
  isCurrentSection: boolean;
  ctaLabel: string;
  target: CrossInsightTarget;
}

export interface CrossReasoningReport {
  insights: CrossInsight[]; // Active (unsilenced), sorted by score desc
  topInsights: CrossInsight[]; // Top 3 highest-impact
  highPriorityCount: number;
  silencedCount: number;
  generatedAt: number;
}

const STOP_WORDS = new Set([
  'sobre', 'entre', 'desde', 'antes', 'depois', 'contra', 'para', 'pela', 'pelo', 'pelas', 'pelos',
  'como', 'quando', 'onde', 'qual', 'quais', 'quem', 'mais', 'menos', 'muito', 'muita', 'muitos',
  'muitas', 'todo', 'toda', 'todos', 'todas', 'este', 'esta', 'estes', 'estas', 'esse', 'essa',
  'esses', 'essas', 'aquele', 'aquela', 'isto', 'isso', 'aquilo', 'numa', 'numas', 'nuns', 'aqui',
  'assim', 'tambem', 'ainda', 'mesmo', 'mesma', 'outro', 'outra', 'outros', 'outras', 'pode',
  'podem', 'fazer', 'feita', 'feito', 'sendo', 'foram', 'seja', 'sejam', 'esta', 'estao', 'serao',
  'medida', 'forma', 'modo', 'atraves', 'diante', 'partir', 'estudo', 'trabalho', 'pesquisa',
  'analise', 'analisar', 'investigar', 'identificar', 'avaliar', 'compreender', 'examinar',
  'verificar', 'descrever', 'comparar', 'efeito', 'impacto', 'relacao', 'fatores', 'dados',
  'with', 'from', 'that', 'this', 'these', 'those', 'into', 'over', 'after', 'before', 'about',
  'study', 'paper', 'research', 'analysis', 'analyze', 'examine', 'evaluate', 'compare', 'effect',
  'impact', 'between', 'which', 'where', 'when', 'while', 'their', 'there', 'would', 'could',
]);

function foldAscii(text: string): string {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function stripTags(html: string): string {
  return (html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractReasoningTerms(text: string): string[] {
  const tokens = foldAscii(text).split(/[^a-z0-9]+/);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const tok of tokens) {
    if (tok.length < 5 || STOP_WORDS.has(tok) || seen.has(tok)) continue;
    seen.add(tok);
    out.push(tok);
  }
  return out;
}

function stemMatches(corpusFolded: string, term: string): boolean {
  const stem = term.length >= 7 ? term.slice(0, term.length - 2) : term.length >= 6 ? term.slice(0, term.length - 1) : term;
  return corpusFolded.includes(stem);
}

function countTermOverlap(terms: string[], targetFolded: string): number {
  if (terms.length === 0 || !targetFolded) return 0;
  let hits = 0;
  for (const term of terms) {
    if (stemMatches(targetFolded, term)) hits += 1;
  }
  return hits;
}

function sliceSectionBodiesByKey(docHtml: string): Map<string, string> {
  const html = docHtml || '';
  const map = new Map<string, string>();
  const headingRegex = /<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi;
  const matches: { index: number; endIndex: number; text: string }[] = [];
  let match: RegExpExecArray | null;
  while ((match = headingRegex.exec(html)) !== null) {
    const text = stripTags(match[2]);
    if (!text) continue;
    matches.push({ index: match.index, endIndex: match.index + match[0].length, text });
  }
  const seen = new Map<string, number>();
  for (let i = 0; i < matches.length; i += 1) {
    const base = normalizeSectionMemoryKey(matches[i].text);
    const n = (seen.get(base) || 0) + 1;
    seen.set(base, n);
    const key = n === 1 ? base : `${base}-${n}`;
    const start = matches[i].endIndex;
    const end = i + 1 < matches.length ? matches[i + 1].index : html.length;
    map.set(key, stripTags(html.slice(start, end)));
  }
  return map;
}

function isReferencesOrAbstractHeading(heading: string): boolean {
  const folded = foldAscii(heading);
  return /\b(referencias|bibliografia|references|works cited|resumo|abstract|apendice|anexo|sumario|indice)\b/.test(folded);
}

function phaseNeedsSources(phase: AcademicPhaseId, heading: string): boolean {
  if (isReferencesOrAbstractHeading(heading)) return false;
  return (
    phase === 'introducao' ||
    phase === 'referencial' ||
    phase === 'metodologia' ||
    phase === 'discussao'
  );
}

function preferredPhasesForBrainstormCategory(category: BrainstormCategory): AcademicPhaseId[] {
  switch (category) {
    case 'tese':
    case 'causa':
      return ['introducao', 'referencial'];
    case 'evidencia':
      return ['referencial', 'resultados', 'discussao'];
    case 'contraponto':
    case 'consequencia':
    case 'argumento':
      return ['discussao', 'referencial', 'introducao'];
    case 'conclusao':
      return ['conclusao'];
  }
}

function formatShortRefLabel(ref: CslReference): string {
  const firstAuthor = ref.authors?.[0]?.family?.trim();
  const year = ref.issuedYear ? String(ref.issuedYear).trim() : '';
  if (firstAuthor && year) return `${firstAuthor} (${year})`;
  if (firstAuthor) return firstAuthor;
  return ref.title.length > 36 ? `${ref.title.slice(0, 35)}…` : ref.title;
}

function scoreToPriority(score: number): CrossInsightPriority {
  if (score >= 80) return 'alta';
  if (score >= 52) return 'media';
  return 'baixa';
}

function isSilenced(id: string, dismissedFlags: Record<string, boolean>): boolean {
  const raw = id.replace(/^insight:/, '');
  return Boolean(dismissedFlags[id] || dismissedFlags[raw]);
}

export function getCrossInsightKindLabel(kind: CrossInsightKind, locale: UiLocale = 'pt'): string {
  const en = locale === 'en';
  switch (kind) {
    case 'desalinhamento':
      return en ? 'Alignment' : 'Alinhamento';
    case 'fontes':
      return en ? 'Sources' : 'Fontes';
    case 'aproveitamento':
      return en ? 'Unused asset' : 'Por usar';
    case 'revisao':
      return en ? 'Review' : 'Revisão';
  }
}

export function getCrossInsightPriorityLabel(
  priority: CrossInsightPriority,
  locale: UiLocale = 'pt'
): string {
  const en = locale === 'en';
  switch (priority) {
    case 'alta':
      return en ? 'High' : 'Alta';
    case 'media':
      return en ? 'Medium' : 'Média';
    case 'baixa':
      return en ? 'Low' : 'Baixa';
  }
}

export interface EvaluateCrossReasoningInput {
  snapshot: ProjectMemorySnapshot;
  projectConfig: ProjectConfig;
  isAcademicMode: boolean;
  docHtml: string;
  precedingHeading?: string;
  citations?: CslReference[];
  readingNotes?: ReadingNoteCard[];
  brainstormCards?: BrainstormCard[];
  dismissedFlags?: Record<string, boolean>;
  locale?: UiLocale;
  now?: number;
}

export function evaluateCrossReasoning(
  input: EvaluateCrossReasoningInput
): CrossReasoningReport {
  const {
    snapshot,
    projectConfig,
    isAcademicMode,
    docHtml,
    precedingHeading = '',
    citations = [],
    readingNotes = [],
    brainstormCards = [],
    dismissedFlags = {},
  } = input;
  const locale: UiLocale = input.locale || projectConfig.uiLocale || 'pt';
  const en = locale === 'en';
  const now = input.now ?? Date.now();
  const compass = projectConfig.compass;

  const sectionBodies = sliceSectionBodiesByKey(docHtml);
  const fullDocFolded = foldAscii(stripTags(docHtml));
  const currentKey = precedingHeading ? normalizeSectionMemoryKey(precedingHeading) : '';
  const currentSection = currentKey
    ? snapshot.sections.find((s) => s.key === currentKey || normalizeSectionMemoryKey(s.heading) === currentKey) || null
    : null;

  const candidates: CrossInsight[] = [];
  const seenIds = new Set<string>();
  let silencedCount = 0;

  const addInsight = (raw: Omit<CrossInsight, 'priority' | 'score'> & { baseScore: number }) => {
    if (seenIds.has(raw.id)) return;
    seenIds.add(raw.id);
    if (isSilenced(raw.id, dismissedFlags)) {
      silencedCount += 1;
      return;
    }
    const boost = raw.isCurrentSection ? 12 : 0;
    const score = Math.min(100, raw.baseScore + boost);
    candidates.push({
      id: raw.id,
      kind: raw.kind,
      priority: scoreToPriority(score),
      score,
      title: raw.title,
      detail: raw.detail,
      sectionKey: raw.sectionKey,
      sectionHeading: raw.sectionHeading,
      isCurrentSection: raw.isCurrentSection,
      ctaLabel: raw.ctaLabel,
      target: raw.target,
    });
  };

  // ------------------------------------------------------------------
  // 1. Pergunta de Partida vs Objetivos & Introdução (cross-alignment)
  // ------------------------------------------------------------------
  if (isAcademicMode && compass?.researchQuestion?.trim()) {
    const qTerms = extractReasoningTerms(compass.researchQuestion);
    const hasObjectives =
      Boolean(compass.generalObjective?.trim()) ||
      (Array.isArray(compass.specificObjectives) && compass.specificObjectives.length > 0);

    if (qTerms.length >= 3 && hasObjectives) {
      const objText = [
        compass.generalObjective || '',
        ...(compass.specificObjectives || []).map((o) => o.text),
      ].join(' ');
      const objFolded = foldAscii(objText);
      const overlap = countTermOverlap(qTerms, objFolded);
      const ratio = overlap / qTerms.length;

      if (ratio < 0.25 && overlap <= 1) {
        addInsight({
          id: 'insight:q-vs-objectives',
          kind: 'desalinhamento',
          baseScore: 92,
          title: en
            ? 'Research question and objectives appear misaligned'
            : 'Pergunta de Partida desalinhada dos Objetivos',
          detail: en
            ? `Only ${overlap}/${qTerms.length} core terms of your Research Question appear in the Objectives. Confirm both point to the same investigation.`
            : `Apenas ${overlap}/${qTerms.length} termos centrais da Pergunta de Partida aparecem nos Objetivos. Confirme se ambos apontam para a mesma investigação.`,
          isCurrentSection: false,
          ctaLabel: en ? 'Review Objectives in Compass' : 'Rever Objetivos na Bússola',
          target: {
            tab: 'planejar',
            planningSub: 'bussola',
            focusField: 'objective',
          },
        });
      }
    }

    const introSection = snapshot.sections.find((s) => s.phaseId === 'introducao');
    if (qTerms.length >= 3 && introSection && introSection.wordCount >= 25 && introSection.maturity !== 'pronta') {
      const introBodyFolded = foldAscii(sectionBodies.get(introSection.key) || '');
      const introOverlap = countTermOverlap(qTerms, introBodyFolded);
      const introRatio = introOverlap / qTerms.length;
      if (introRatio < 0.25 && introOverlap <= 1) {
        const isCurrent = Boolean(currentSection && currentSection.key === introSection.key);
        addInsight({
          id: 'insight:q-vs-intro',
          kind: 'desalinhamento',
          baseScore: 86,
          title: en
            ? 'Introduction does not reflect the Research Question'
            : 'Introdução ainda não reflete a Pergunta de Partida',
          detail: en
            ? `Your Introduction shares only ${introOverlap}/${qTerms.length} key terms with the Compass question. Anchor the opening paragraph to it.`
            : `A Introdução partilha apenas ${introOverlap}/${qTerms.length} termos centrais com a pergunta da Bússola. Ancore o arranque nela.`,
          sectionKey: introSection.key,
          sectionHeading: introSection.heading,
          isCurrentSection: isCurrent,
          ctaLabel: en ? `Go to ${introSection.heading}` : `Ir para ${introSection.heading}`,
          target: {
            tab: 'live',
            liveSub: 'coach',
            outlineIndex: introSection.outlineIndex,
          },
        });
      }
    }
  }

  // ------------------------------------------------------------------
  // 2. Section source density (prioritizing currently open chapter)
  // ------------------------------------------------------------------
  if (isAcademicMode) {
    const sourceCandidates = snapshot.sections.filter(
      (s) =>
        s.maturity !== 'pronta' &&
        phaseNeedsSources(s.phaseId, s.heading) &&
        ((s.wordCount >= 35 && s.citationCount === 0) || (s.wordCount >= 140 && s.citationCount < 2))
    );

    const prioritizedSourceSection: SectionMemoryEntry | null =
      sourceCandidates.find((s) => currentSection && s.key === currentSection.key) ||
      sourceCandidates.sort((a, b) => b.wordCount - a.wordCount)[0] ||
      null;

    if (prioritizedSourceSection) {
      const isCurrent = Boolean(currentSection && currentSection.key === prioritizedSourceSection.key);
      const isZero = prioritizedSourceSection.citationCount === 0;
      addInsight({
        id: `insight:sources-low:${prioritizedSourceSection.key}`,
        kind: 'fontes',
        baseScore: isZero ? 74 : 58,
        title: isZero
          ? en
            ? `${prioritizedSourceSection.heading} has no citations yet`
            : `${prioritizedSourceSection.heading} ainda sem citações`
          : en
            ? `Low source density in ${prioritizedSourceSection.heading}`
            : `Poucas fontes em ${prioritizedSourceSection.heading}`,
        detail: isZero
          ? en
            ? `${prioritizedSourceSection.wordCount} words written without backing references. Cite at least one source from your library.`
            : `${prioritizedSourceSection.wordCount} palavras escritas sem apoio bibliográfico. Insira pelo menos uma fonte da biblioteca.`
          : en
            ? `${prioritizedSourceSection.wordCount} words with only ${prioritizedSourceSection.citationCount} citation(s). Adding a second author strengthens the argument.`
            : `${prioritizedSourceSection.wordCount} palavras com apenas ${prioritizedSourceSection.citationCount} citação(ões). Juntar outra fonte reforça o argumento.`,
        sectionKey: prioritizedSourceSection.key,
        sectionHeading: prioritizedSourceSection.heading,
        isCurrentSection: isCurrent,
        ctaLabel: en ? 'Open Library' : 'Abrir Biblioteca',
        target: {
          tab: 'citacoes',
          citationsSub: 'bib',
          outlineIndex: prioritizedSourceSection.outlineIndex,
        },
      });
    }
  }

  // ------------------------------------------------------------------
  // 3. Orphan library references suggested for best-matching chapter
  // ------------------------------------------------------------------
  if (isAcademicMode && citations.length > 0 && snapshot.sources.orphanReferencesCount > 0) {
    const citedKeys = new Set(extractCitedKeysFromHtml(docHtml || ''));
    const orphanRefs = citations.filter((ref) => !citedKeys.has(ref.citeKey));
    if (orphanRefs.length > 0) {
      const sampleRef = orphanRefs[0];
      const refTerms = extractReasoningTerms(
        `${sampleRef.title} ${sampleRef.containerTitle || ''}`
      );
      const writableSections = snapshot.sections.filter((s) => !isReferencesOrAbstractHeading(s.heading));

      let bestSection: SectionMemoryEntry | null = null;
      let bestHits = 0;
      for (const sec of writableSections) {
        const body = `${sec.heading} ${sectionBodies.get(sec.key) || ''}`;
        const hits = countTermOverlap(refTerms, foldAscii(body));
        if (hits > bestHits) {
          bestHits = hits;
          bestSection = sec;
        }
      }
      if (!bestSection && currentSection && !isReferencesOrAbstractHeading(currentSection.heading)) {
        bestSection = currentSection;
      }

      const refLabel = formatShortRefLabel(sampleRef);
      const extraCount = orphanRefs.length - 1;
      const isCurrent = Boolean(bestSection && currentSection && bestSection.key === currentSection.key);

      addInsight({
        id: `insight:orphan-ref:${sampleRef.citeKey}`,
        kind: 'fontes',
        baseScore: 54,
        title: en
          ? `Uncited source: ${refLabel}${extraCount > 0 ? ` (+${extraCount})` : ''}`
          : `Fonte por citar: ${refLabel}${extraCount > 0 ? ` (+${extraCount})` : ''}`,
        detail: bestSection
          ? en
            ? `Already saved in your library and fits well in "${bestSection.heading}". Cite or remove if unused.`
            : `Já está na biblioteca e encaixa bem em “${bestSection.heading}”. Cite-a ou remova se não for usar.`
          : en
            ? `${orphanRefs.length} reference(s) in your library are not cited in the text yet.`
            : `${orphanRefs.length} referência(s) na biblioteca ainda não foram citadas no texto.`,
        sectionKey: bestSection?.key,
        sectionHeading: bestSection?.heading,
        isCurrentSection: isCurrent,
        ctaLabel: en ? 'Cite from Library' : 'Citar na Biblioteca',
        target: {
          tab: 'citacoes',
          citationsSub: 'bib',
          outlineIndex: bestSection?.outlineIndex ?? null,
        },
      });
    }
  }

  // ------------------------------------------------------------------
  // 4. Unused Reading Note (Zettelkasten) matched to best section
  // ------------------------------------------------------------------
  if (readingNotes.length > 0 && snapshot.sections.length > 0) {
    const writableSections = snapshot.sections.filter((s) => !isReferencesOrAbstractHeading(s.heading));
    let bestNote: { note: ReadingNoteCard; section: SectionMemoryEntry | null; hits: number } | null = null;

    for (const note of readingNotes) {
      const noteText = `${note.title || ''} ${note.quoteText || ''} ${note.comment || ''}`;
      const noteTerms = extractReasoningTerms(noteText);
      const alreadyUsed =
        (note.quoteText.trim().length >= 18 &&
          fullDocFolded.includes(foldAscii(note.quoteText.trim().slice(0, 28)))) ||
        (noteTerms.length >= 3 && countTermOverlap(noteTerms, fullDocFolded) / noteTerms.length >= 0.65);

      if (alreadyUsed) continue;

      let matchedSec: SectionMemoryEntry | null = null;
      let maxHits = 0;
      for (const sec of writableSections) {
        const body = `${sec.heading} ${sectionBodies.get(sec.key) || ''}`;
        const hits = countTermOverlap(noteTerms, foldAscii(body));
        if (hits > maxHits) {
          maxHits = hits;
          matchedSec = sec;
        }
      }
      if (!matchedSec && currentSection && !isReferencesOrAbstractHeading(currentSection.heading)) {
        matchedSec = currentSection;
      }

      if (!bestNote || maxHits > bestNote.hits) {
        bestNote = { note, section: matchedSec, hits: maxHits };
      }
    }

    if (bestNote) {
      const label =
        bestNote.note.title?.trim() ||
        (bestNote.note.quoteText.trim().length > 34
          ? `${bestNote.note.quoteText.trim().slice(0, 33)}…`
          : bestNote.note.quoteText.trim()) ||
        (en ? 'Reading note' : 'Ficha de leitura');
      const isCurrent = Boolean(
        bestNote.section && currentSection && bestNote.section.key === currentSection.key
      );

      addInsight({
        id: `insight:unused-note:${bestNote.note.id}`,
        kind: 'aproveitamento',
        baseScore: 50,
        title: en ? `Unused note: "${label}"` : `Ficha por aproveitar: “${label}”`,
        detail: bestNote.section
          ? en
            ? `Not yet integrated in the draft. It relates well to "${bestNote.section.heading}".`
            : `Ainda não entrou no texto. Liga-se bem à secção “${bestNote.section.heading}”.`
          : en
            ? 'This saved reading note is not reflected in your draft yet.'
            : 'Esta ficha guardada ainda não foi integrada no rascunho.',
        sectionKey: bestNote.section?.key,
        sectionHeading: bestNote.section?.heading,
        isCurrentSection: isCurrent,
        ctaLabel: en ? 'Open Reading Notes' : 'Abrir Fichamento',
        target: {
          tab: 'citacoes',
          citationsSub: 'fichamento',
          outlineIndex: bestNote.section?.outlineIndex ?? null,
        },
      });
    }
  }

  // ------------------------------------------------------------------
  // 5. Unused Brainstorm Card mapped by rhetorical category to section
  // ------------------------------------------------------------------
  if (brainstormCards.length > 0 && snapshot.sections.length > 0) {
    const writableSections = snapshot.sections.filter((s) => !isReferencesOrAbstractHeading(s.heading));
    const unusedCard = brainstormCards.find((card) => {
      const terms = extractReasoningTerms(card.text);
      if (terms.length === 0) return false;
      const hits = countTermOverlap(terms, fullDocFolded);
      return hits === 0 || (terms.length >= 3 && hits / terms.length < 0.35);
    });

    if (unusedCard) {
      const preferredPhases = preferredPhasesForBrainstormCategory(unusedCard.category);
      let targetSec: SectionMemoryEntry | null = null;
      for (const phase of preferredPhases) {
        const found = writableSections.find((s) => s.phaseId === phase);
        if (found) {
          targetSec = found;
          break;
        }
      }
      if (!targetSec) targetSec = currentSection || writableSections[0] || null;
      const cardPreview =
        unusedCard.text.trim().length > 38
          ? `${unusedCard.text.trim().slice(0, 37)}…`
          : unusedCard.text.trim();
      const isCurrent = Boolean(targetSec && currentSection && targetSec.key === currentSection.key);

      addInsight({
        id: `insight:unused-idea:${unusedCard.id}`,
        kind: 'aproveitamento',
        baseScore: 44,
        title: en ? `Idea not drafted yet: "${cardPreview}"` : `Ideia ainda fora do texto: “${cardPreview}”`,
        detail: targetSec
          ? en
            ? `Saved in Idea Board and suggested for "${targetSec.heading}".`
            : `Guardada no Mural de Ideias e sugerida para “${targetSec.heading}”.`
          : en
            ? 'Saved in Idea Board and not yet used in the manuscript.'
            : 'Guardada no Mural de Ideias e ainda não usada no manuscrito.',
        sectionKey: targetSec?.key,
        sectionHeading: targetSec?.heading,
        isCurrentSection: isCurrent,
        ctaLabel: en ? 'Open Idea Board' : 'Ver Mural de Ideias',
        target: {
          tab: 'planejar',
          planningSub: 'ideias',
          outlineIndex: targetSec?.outlineIndex ?? null,
        },
      });
    }
  }

  // ------------------------------------------------------------------
  // 6. Active alert concentration in a specific section (not manual Ready)
  // ------------------------------------------------------------------
  const sectionWithAlerts = snapshot.sections
    .filter(
      (s) =>
        s.maturity !== 'pronta' &&
        (s.alertCount >= 2 || (currentSection && s.key === currentSection.key && s.alertCount >= 1))
    )
    .sort((a, b) => {
      const aCur = currentSection && a.key === currentSection.key ? 1 : 0;
      const bCur = currentSection && b.key === currentSection.key ? 1 : 0;
      if (bCur !== aCur) return bCur - aCur;
      return b.alertCount - a.alertCount;
    })[0];

  if (sectionWithAlerts) {
    const isCurrent = Boolean(currentSection && currentSection.key === sectionWithAlerts.key);
    addInsight({
      id: `insight:alert-cluster:${sectionWithAlerts.key}`,
      kind: 'revisao',
      baseScore: sectionWithAlerts.alertCount >= 2 ? 78 : 66,
      title: en
        ? `${sectionWithAlerts.alertCount} active alert(s) in ${sectionWithAlerts.heading}`
        : `${sectionWithAlerts.alertCount} aviso(s) ativo(s) em ${sectionWithAlerts.heading}`,
      detail: en
        ? `Resolving alerts concentrated in "${sectionWithAlerts.heading}" raises its maturity quickly.`
        : `Resolver os avisos concentrados em “${sectionWithAlerts.heading}” faz a secção avançar mais rápido.`,
      sectionKey: sectionWithAlerts.key,
      sectionHeading: sectionWithAlerts.heading,
      isCurrentSection: isCurrent,
      ctaLabel: en ? 'Review now' : 'Rever agora',
      target: {
        tab: 'revisao',
        reviewSub: 'revisao',
        outlineIndex: sectionWithAlerts.outlineIndex,
      },
    });
  }

  candidates.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.id.localeCompare(b.id);
  });

  return {
    insights: candidates,
    topInsights: candidates.slice(0, 3),
    highPriorityCount: candidates.filter((c) => c.priority === 'alta').length,
    silencedCount,
    generatedAt: now,
  };
}
