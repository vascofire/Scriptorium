import type {
  AcademicPhaseId,
  CslReference,
  ProjectConfig,
  UiLocale,
  WorkModeId,
  WritingAnalysisReport,
} from '../types/editor';
import { getAcademicModeThresholds } from './modeThresholds';
import {
  detectActiveSectionKind,
  evaluateAbstractAudit,
  findWeakObjectiveVerb,
  type ActiveSpecialistKind,
} from './journeyEngine';
import {
  resolveEffectiveGlobalGates,
  resolveEffectiveGlobalMinWords,
  resolveEffectivePresetSpec,
  resolveEffectiveSectionTargets,
  type EvaluationCalibrationConfig,
} from './evaluationCalibration';

export type SectionSemanticRole =
  // Principais
  | 'resumo'
  | 'introducao'
  | 'referencial'
  | 'metodologia'
  | 'resultados'
  | 'discussao'
  | 'resultados-discussao'
  | 'conclusao'
  | 'consideracoes-finais'
  | 'referencias'
  | 'anexo'
  // Subsecções dedicadas
  | 'sec-problema'
  | 'sec-objetivos'
  | 'sec-hipotese'
  | 'sec-justificativa'
  // Pré-textuais e pós-textuais / projeto
  | 'dedicatoria'
  | 'agradecimentos'
  | 'epigrafe'
  | 'lista-siglas'
  | 'glossario'
  | 'cronograma'
  | 'orcamento';

export type ItemSemanticRole =
  // Introdução & Resumo
  | 'contexto'
  | 'problema'
  | 'lacuna'
  | 'pergunta-partida'
  | 'tese'
  | 'objetivo-geral'
  | 'objetivo-especifico'
  | 'hipotese'
  | 'justificativa'
  | 'delimitacao'
  | 'palavras-chave'
  // Metodologia
  | 'amostra'
  | 'instrumento'
  | 'procedimento-analise'
  | 'etica'
  | 'criterios-inclusao'
  | 'criterios-exclusao'
  // Resultados, Discussão & Conclusão
  | 'resultado-chave'
  | 'evidencia-dado'
  | 'interpretacao'
  | 'resposta-pergunta'
  | 'contribuicao'
  | 'limitacoes'
  | 'recomendacao';

export type SemanticBlockRole = SectionSemanticRole | ItemSemanticRole;

export interface SemanticRoleGroup<R extends SemanticBlockRole> {
  id: string;
  labelPt: string;
  labelEn: string;
  roles: readonly R[];
}

export const SECTION_SEMANTIC_ROLE_GROUPS: readonly SemanticRoleGroup<SectionSemanticRole>[] = [
  {
    id: 'principais',
    labelPt: 'Secções principais',
    labelEn: 'Main sections',
    roles: [
      'resumo',
      'introducao',
      'referencial',
      'metodologia',
      'resultados',
      'discussao',
      'resultados-discussao',
      'conclusao',
      'consideracoes-finais',
      'referencias',
      'anexo',
    ],
  },
  {
    id: 'subsecoes',
    labelPt: 'Subsecções dedicadas',
    labelEn: 'Dedicated subsections',
    roles: ['sec-problema', 'sec-objetivos', 'sec-hipotese', 'sec-justificativa'],
  },
  {
    id: 'pre-pos',
    labelPt: 'Pré/pós-textuais e projeto',
    labelEn: 'Front/back matter & plan',
    roles: [
      'dedicatoria',
      'agradecimentos',
      'epigrafe',
      'lista-siglas',
      'glossario',
      'cronograma',
      'orcamento',
    ],
  },
] as const;

export const ITEM_SEMANTIC_ROLE_GROUPS: readonly SemanticRoleGroup<ItemSemanticRole>[] = [
  {
    id: 'intro-resumo',
    labelPt: 'Introdução e Resumo',
    labelEn: 'Introduction & Abstract',
    roles: [
      'contexto',
      'problema',
      'lacuna',
      'pergunta-partida',
      'tese',
      'objetivo-geral',
      'objetivo-especifico',
      'hipotese',
      'justificativa',
      'delimitacao',
      'palavras-chave',
    ],
  },
  {
    id: 'metodologia',
    labelPt: 'Metodologia',
    labelEn: 'Methodology',
    roles: [
      'amostra',
      'instrumento',
      'procedimento-analise',
      'etica',
      'criterios-inclusao',
      'criterios-exclusao',
    ],
  },
  {
    id: 'resultados-conclusao',
    labelPt: 'Resultados, Discussão e Conclusão',
    labelEn: 'Results, Discussion & Conclusion',
    roles: [
      'resultado-chave',
      'evidencia-dado',
      'interpretacao',
      'resposta-pergunta',
      'contribuicao',
      'limitacoes',
      'recomendacao',
    ],
  },
] as const;

export const SECTION_SEMANTIC_ROLES: readonly SectionSemanticRole[] =
  SECTION_SEMANTIC_ROLE_GROUPS.flatMap((g) => g.roles);

export const ITEM_SEMANTIC_ROLES: readonly ItemSemanticRole[] =
  ITEM_SEMANTIC_ROLE_GROUPS.flatMap((g) => g.roles);

const SECTION_ROLE_SET = new Set<string>(SECTION_SEMANTIC_ROLES);
const ITEM_ROLE_SET = new Set<string>(ITEM_SEMANTIC_ROLES);

export function isSectionSemanticRole(val: string | null | undefined): val is SectionSemanticRole {
  return Boolean(val && SECTION_ROLE_SET.has(val));
}

export function isItemSemanticRole(val: string | null | undefined): val is ItemSemanticRole {
  return Boolean(val && ITEM_ROLE_SET.has(val));
}

export function parseSemanticBlockRole(raw: string | null | undefined): SemanticBlockRole | null {
  if (!raw) return null;
  const clean = raw.trim().toLowerCase();
  if (SECTION_ROLE_SET.has(clean) || ITEM_ROLE_SET.has(clean)) {
    return clean as SemanticBlockRole;
  }
  return null;
}

export function getSemanticRoleLabel(role: SemanticBlockRole, locale: UiLocale = 'pt'): string {
  const en = locale === 'en';
  const map: Record<SemanticBlockRole, { pt: string; en: string }> = {
    // Sections - Main
    resumo: { pt: 'Resumo', en: 'Abstract' },
    introducao: { pt: 'Introdução', en: 'Introduction' },
    referencial: { pt: 'Enquadramento Teórico', en: 'Literature Review' },
    metodologia: { pt: 'Metodologia', en: 'Methodology' },
    resultados: { pt: 'Resultados', en: 'Results' },
    discussao: { pt: 'Discussão', en: 'Discussion' },
    'resultados-discussao': { pt: 'Resultados e Discussão', en: 'Results & Discussion' },
    conclusao: { pt: 'Conclusão', en: 'Conclusion' },
    'consideracoes-finais': { pt: 'Considerações Finais', en: 'Final Remarks' },
    referencias: { pt: 'Referências', en: 'References' },
    anexo: { pt: 'Anexo / Apêndice', en: 'Appendix' },
    // Sections - Subsections
    'sec-problema': { pt: 'Subsecção: Problema', en: 'Subsection: Problem' },
    'sec-objetivos': { pt: 'Subsecção: Objetivos', en: 'Subsection: Objectives' },
    'sec-hipotese': { pt: 'Subsecção: Hipótese', en: 'Subsection: Hypothesis' },
    'sec-justificativa': { pt: 'Subsecção: Justificativa', en: 'Subsection: Rationale' },
    // Sections - Front/back matter & project
    dedicatoria: { pt: 'Dedicatória', en: 'Dedication' },
    agradecimentos: { pt: 'Agradecimentos', en: 'Acknowledgements' },
    epigrafe: { pt: 'Epígrafe', en: 'Epigraph' },
    'lista-siglas': { pt: 'Lista de Siglas', en: 'Abbreviations' },
    glossario: { pt: 'Glossário', en: 'Glossary' },
    cronograma: { pt: 'Cronograma', en: 'Timeline' },
    orcamento: { pt: 'Orçamento', en: 'Budget' },
    // Items - Intro & Abstract
    contexto: { pt: 'Contexto', en: 'Context' },
    problema: { pt: 'Problema', en: 'Research Problem' },
    lacuna: { pt: 'Lacuna científica', en: 'Research Gap' },
    'pergunta-partida': { pt: 'Pergunta de Partida', en: 'Research Question' },
    tese: { pt: 'Tese / Argumento central', en: 'Central Thesis' },
    'objetivo-geral': { pt: 'Objetivo Geral', en: 'General Objective' },
    'objetivo-especifico': { pt: 'Objetivo Específico', en: 'Specific Objective' },
    hipotese: { pt: 'Hipótese', en: 'Hypothesis' },
    justificativa: { pt: 'Justificativa', en: 'Rationale' },
    delimitacao: { pt: 'Delimitação', en: 'Scope / Delimitation' },
    'palavras-chave': { pt: 'Palavras-chave', en: 'Keywords' },
    // Items - Methodology
    amostra: { pt: 'Amostra / Participantes', en: 'Sample / Participants' },
    instrumento: { pt: 'Instrumento de recolha', en: 'Data Instrument' },
    'procedimento-analise': { pt: 'Procedimento de análise', en: 'Analysis Procedure' },
    etica: { pt: 'Aspetos éticos', en: 'Ethical Considerations' },
    'criterios-inclusao': { pt: 'Critérios de inclusão', en: 'Inclusion Criteria' },
    'criterios-exclusao': { pt: 'Critérios de exclusão', en: 'Exclusion Criteria' },
    // Items - Results, Discussion & Conclusion
    'resultado-chave': { pt: 'Resultado-chave', en: 'Key Finding' },
    'evidencia-dado': { pt: 'Evidência / Dado', en: 'Evidence / Data' },
    interpretacao: { pt: 'Interpretação', en: 'Interpretation' },
    'resposta-pergunta': { pt: 'Resposta à pergunta', en: 'Answer to Question' },
    contribuicao: { pt: 'Contribuição', en: 'Contribution' },
    limitacoes: { pt: 'Limitações', en: 'Limitations' },
    recomendacao: { pt: 'Recomendação', en: 'Recommendation' },
  };
  return en ? map[role].en : map[role].pt;
}

export function resolveEffectiveMatchedSectionRoles(
  role: SectionSemanticRole
): SectionSemanticRole[] {
  if (role === 'resultados-discussao') return ['resultados', 'discussao'];
  if (role === 'consideracoes-finais') return ['conclusao'];
  if (
    role === 'sec-problema' ||
    role === 'sec-objetivos' ||
    role === 'sec-hipotese' ||
    role === 'sec-justificativa'
  ) {
    return ['introducao'];
  }
  return [role];
}

export function mapSectionRoleToSpecialistKind(
  role: SectionSemanticRole | null | undefined
): ActiveSpecialistKind | null {
  if (!role) return null;
  switch (role) {
    case 'resumo':
      return 'resumo';
    case 'introducao':
    case 'sec-problema':
    case 'sec-objetivos':
    case 'sec-hipotese':
    case 'sec-justificativa':
      return 'introducao';
    case 'referencial':
      return 'referencial';
    case 'metodologia':
    case 'cronograma':
    case 'orcamento':
      return 'metodologia';
    case 'resultados':
    case 'resultados-discussao':
      return 'resultados';
    case 'discussao':
      return 'discussao';
    case 'conclusao':
    case 'consideracoes-finais':
      return 'conclusao';
    default:
      return null;
  }
}

export interface RigorGate {
  id: string;
  cap: number;
  reason: string;
}

export interface CriterionCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
  weight?: number;
}

export type ItemDataSource = 'explicit-text' | 'subsection-fallback' | 'compass-only' | 'missing';

export interface ItemEvaluation {
  role: ItemSemanticRole;
  label: string;
  score: number;
  maxPossibleScore: number;
  source: ItemDataSource;
  required: boolean;
  textExcerpt: string;
  paragraphIndex: number | null;
  criteria: CriterionCheck[];
  feedback: string;
}

export interface ExtractedBlock {
  kind: 'heading' | 'paragraph' | 'blockquote' | 'list_item';
  level: number;
  text: string;
  html: string;
  semanticRole: SemanticBlockRole | null;
  paragraphIndex: number;
  startOffset: number;
  endOffset: number;
}

export interface TaggedEntrySummary {
  role: SemanticBlockRole;
  kind: ExtractedBlock['kind'];
  label: string;
  excerpt: string;
  heading: string;
  paragraphIndex: number;
  occurrenceIndex: number;
}

export interface ExtractedSection {
  key: string;
  heading: string;
  level: number;
  role: SectionSemanticRole;
  explicitRole: SectionSemanticRole | null;
  matchedRoles: SectionSemanticRole[];
  origin: 'explicit' | 'auto';
  bodyText: string;
  bodyHtml: string;
  wordCount: number;
  citationCount: number;
  paragraphCount: number;
  startParagraphIndex: number;
  endParagraphIndex: number;
  subsectionCount: number;
  taggedItems: Array<{
    role: ItemSemanticRole;
    text: string;
    paragraphIndex: number;
  }>;
}

export interface SectionEvaluation {
  role: SectionSemanticRole;
  label: string;
  heading: string | null;
  origin: 'explicit' | 'auto' | 'missing';
  presentInDoc: boolean;
  required: boolean;
  weight: number;
  wordCount: number;
  minWords: number;
  citationCount: number;
  minCitations: number;
  proseScore: number;
  itemsScore: number | null;
  rawScore: number;
  score: number;
  status: 'ausente' | 'rascunho' | 'evolucao' | 'solida';
  gates: RigorGate[];
  gatesTriggered: string[];
  criteria: CriterionCheck[];
  items: ItemEvaluation[];
  subsectionCount: number;
}

export interface CoherenceLinkResult {
  id: string;
  label: string;
  score: number;
  passed: boolean;
  detail: string;
}

export interface RigorousDocumentEvaluation {
  locale: UiLocale;
  modeId: WorkModeId;
  preset: EvaluationCalibrationConfig['preset'];
  totalBodyWords: number;
  targetMinTotalWords: number;
  totalCitations: number;
  recommendedRefsMin: number;
  planningScore: number;
  sectionsWeightedScore: number;
  coherenceScore: number;
  manuscriptRawScore: number;
  manuscriptScore: number;
  globalGates: RigorGate[];
  globalGatesTriggered: string[];
  statusLabel: string;
  sections: SectionEvaluation[];
  allItems: ItemEvaluation[];
  taggedEntries: TaggedEntrySummary[];
  coherenceLinks: CoherenceLinkResult[];
  activeSection: SectionEvaluation | null;
  activeSectionHeading: string;
  activeSectionOrigin: 'explicit' | 'auto' | 'missing';
  taggedSectionsCount: number;
  taggedItemsCount: number;
  missingRequiredSections: SectionSemanticRole[];
}

export interface EvaluateRigorousInput {
  locale: UiLocale;
  docHtml: string;
  projectConfig: ProjectConfig;
  citations: CslReference[];
  report?: WritingAnalysisReport;
  precedingHeading?: string;
  precedingHeadingRole?: SectionSemanticRole | null;
  activeBlockRole?: SemanticBlockRole | null;
  calibration?: EvaluationCalibrationConfig | null;
}

function fold(text: string): string {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function stripTags(html: string): string {
  return (html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function countWords(text: string): number {
  const clean = text.trim();
  if (!clean) return 0;
  return clean.split(/\s+/).filter(Boolean).length;
}

/**
 * Counts bibliographic citations accurately without double-counting:
 * 1) Structured spans (`data-cite-key="..."`) are counted and stripped first.
 * 2) Pandoc keys (`[@key]`) are counted and stripped next.
 * 3) Remaining plain-text parenthetical `(Author, 2022)` AND narrative
 *    `Author (2022)` / `Harvey et al. (2022, p. 54)` citations are counted.
 */
export function countCitationsInHtml(html: string): number {
  let working = html || '';
  const citeSpanRegex = /<span\b[^>]*data-cite-key\s*=\s*["'][^"']+["'][^>]*>[\s\S]*?<\/span>/gi;
  const citeSpanMatches = working.match(citeSpanRegex) || [];
  let structuredCount = citeSpanMatches.length;
  working = working.replace(citeSpanRegex, ' ');

  // Fallback for self-closing or malformed data-cite-key tags
  const residualCiteAttrs = working.match(/data-cite-key=/gi) || [];
  structuredCount += residualCiteAttrs.length;
  working = working.replace(/<[^>]*data-cite-key=[^>]*>/gi, ' ');

  const pandocMatches = working.match(/\[@[A-Za-z0-9_:-]+/g) || [];
  structuredCount += pandocMatches.length;
  working = working.replace(/\[@[A-Za-z0-9_:-]+[^\]]*\]/g, ' ');

  const plain = stripTags(working);
  // Count parenthetical citations like (Ascher, 2010), (Harvey et al., 2022, p. 54)
  const parentheticalRegex =
    /\([A-ZÀ-Ý][A-Za-zÀ-ÿ'-]+(?:\s+(?:e|and|&)\s+[A-ZÀ-Ý][A-Za-zÀ-ÿ'-]+|\s+et\s+al\.?)?\s*,\s*(?:19|20)\d{2}[a-z]?(?:\s*,\s*pp?\.\s*\d+(?:-\d+)?)?(?:\s*;\s*[^)]*)?\)/g;
  const parentheticalHits = (plain.match(parentheticalRegex) || []).length;
  const withoutParenthetical = plain.replace(parentheticalRegex, ' ');

  // Count narrative citations like Gehl (2013, p. 21) or Harvey et al. (2022)
  const narrativeRegex =
    /\b[A-ZÀ-Ý][A-Za-zÀ-ÿ'-]+(?:\s+(?:e|and)\s+[A-ZÀ-Ý][A-Za-zÀ-ÿ'-]+|\s+et\s+al\.?)?\s*\((?:19|20)\d{2}[a-z]?(?:\s*,\s*pp?\.\s*\d+(?:-\d+)?)?\)/g;
  const narrativeHits = (withoutParenthetical.match(narrativeRegex) || []).length;

  return structuredCount + parentheticalHits + narrativeHits;
}

function extractAttrValue(attrsStr: string, attrName: string): string | null {
  const rx = new RegExp(`${attrName}\\s*=\\s*["']([^"']*)["']`, 'i');
  const m = rx.exec(attrsStr || '');
  return m ? m[1] : null;
}

function normalizeSectionKey(heading: string): string {
  return (
    fold(heading)
      .replace(/^\d+(?:\.\d+)*\s*[-–.)]?\s*/, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'secao'
  );
}

function isReferencesHeading(heading: string): boolean {
  return /\b(referencias|bibliografia|references|works cited)\b/.test(fold(heading));
}

function isAppendixHeading(heading: string): boolean {
  return /\b(anexo|anexos|apendice|apendices|appendix|appendices)\b/.test(fold(heading));
}

function inferSectionRolesFromHeading(
  heading: string,
  allHeadings: string[]
): SectionSemanticRole[] {
  const h = fold(heading);
  if (isReferencesHeading(heading)) return ['referencias'];
  if (isAppendixHeading(heading)) return ['anexo'];
  if (/(^|\b)(resumo|abstract|sumario executivo|executive summary)(\b|$)/.test(h)) {
    return ['resumo'];
  }
  if (/(consideracoes finais|final remarks)/.test(h)) return ['conclusao'];
  if (/(dedicatoria|dedication)/.test(h)) return ['dedicatoria'];
  if (/(agradecimentos|acknowledg)/.test(h)) return ['agradecimentos'];
  if (/(epigrafe|epigraph)/.test(h)) return ['epigrafe'];
  if (/(lista de siglas|abreviaturas|abbreviations)/.test(h)) return ['lista-siglas'];
  if (/(glossario|glossary)/.test(h)) return ['glossario'];
  if (/(cronograma|timeline|schedule)/.test(h)) return ['cronograma'];
  if (/(orcamento|budget)/.test(h)) return ['orcamento'];

  const combined: SectionSemanticRole[] = [];
  if (/(resultad|achad|evidenc|analise dos dados|empiric)/.test(h)) combined.push('resultados');
  if (/(discuss|limitac|implicacoes|confronto)/.test(h)) combined.push('discussao');
  if (combined.length >= 2) return combined;

  const detected = detectActiveSectionKind(heading, allHeadings);
  return [detected];
}

function findEnclosingRanges(html: string, tagName: string): Array<{ start: number; end: number }> {
  const ranges: Array<{ start: number; end: number }> = [];
  const tokenRx = new RegExp(`<(/?)${tagName}\\b[^>]*>`, 'gi');
  const stack: number[] = [];
  let tok: RegExpExecArray | null;
  while ((tok = tokenRx.exec(html)) !== null) {
    if (tok[1] === '/') {
      const start = stack.pop();
      if (start !== undefined && stack.length === 0) {
        ranges.push({ start, end: tok.index + tok[0].length });
      }
    } else {
      stack.push(tok.index);
    }
  }
  return ranges;
}

/**
 * Extracts hierarchical sections (an H1 encompasses its H2/H3 subsections),
 * counts list items without double-counting nested `<p>` elements inside `<li>`,
 * and builds a complete index of all explicitly tagged blocks for the Map view.
 */
export function extractDocumentStructure(docHtml: string, locale: UiLocale = 'pt'): {
  blocks: ExtractedBlock[];
  sections: ExtractedSection[];
  taggedItems: Array<{ role: ItemSemanticRole; text: string; paragraphIndex: number; sectionKey: string }>;
  taggedEntries: TaggedEntrySummary[];
  taggedSectionsCount: number;
  taggedItemsCount: number;
} {
  const html = docHtml || '';
  const liRanges = findEnclosingRanges(html, 'li');
  const isInsideLiContent = (pos: number): boolean =>
    liRanges.some((r) => pos > r.start && pos < r.end);

  const blockRegex = /<(h[1-6]|p|blockquote|li)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
  const blocks: ExtractedBlock[] = [];
  let paraIdx = 0;
  let m: RegExpExecArray | null;

  while ((m = blockRegex.exec(html)) !== null) {
    const tag = m[1].toLowerCase();
    const attrsStr = m[2] || '';
    const innerHtml = m[3] || '';
    // Avoid double-counting `<p>` inside `<li>` (ProseMirror always wraps list item text in `<p>`)
    if (tag === 'p' && isInsideLiContent(m.index)) {
      continue;
    }

    const text = stripTags(innerHtml);
    let rawRole = extractAttrValue(attrsStr, 'data-semantic-role');
    let semanticRole = parseSemanticBlockRole(rawRole);

    // If an `<li>` isn't directly tagged, inherit role from its inner `<p data-semantic-role="...">`
    if (tag === 'li' && !semanticRole) {
      const innerPRoleMatch = /<p\b[^>]*data-semantic-role\s*=\s*["']([^"']+)["'][^>]*>/i.exec(
        innerHtml
      );
      if (innerPRoleMatch) {
        rawRole = innerPRoleMatch[1];
        semanticRole = parseSemanticBlockRole(rawRole);
      }
    }

    if (tag.startsWith('h')) {
      blocks.push({
        kind: 'heading',
        level: Number(tag[1]) || 1,
        text,
        html: m[0],
        semanticRole,
        paragraphIndex: -1,
        startOffset: m.index,
        endOffset: m.index + m[0].length,
      });
    } else if (text || semanticRole) {
      const kind: ExtractedBlock['kind'] =
        tag === 'blockquote' ? 'blockquote' : tag === 'li' ? 'list_item' : 'paragraph';
      blocks.push({
        kind,
        level: 0,
        text,
        html: m[0],
        semanticRole,
        paragraphIndex: paraIdx,
        startOffset: m.index,
        endOffset: m.index + m[0].length,
      });
      if (text) paraIdx += 1;
    }
  }

  const headingBlocks = blocks.filter((b) => b.kind === 'heading' && b.text);
  const allHeadingTexts = headingBlocks.map((b) => b.text);
  const sections: ExtractedSection[] = [];
  const taggedItems: Array<{
    role: ItemSemanticRole;
    text: string;
    paragraphIndex: number;
    sectionKey: string;
  }> = [];

  for (let i = 0; i < headingBlocks.length; i += 1) {
    const hb = headingBlocks[i];
    // Find the end of this hierarchical section: next heading with level <= current level
    let endOffset = html.length;
    let subsectionCount = 0;
    for (let j = i + 1; j < headingBlocks.length; j += 1) {
      if (headingBlocks[j].level <= hb.level) {
        endOffset = headingBlocks[j].startOffset;
        break;
      }
      subsectionCount += 1;
    }

    const innerBlocks = blocks.filter(
      (b) => b.kind !== 'heading' && b.startOffset >= hb.endOffset && b.startOffset < endOffset
    );
    const bodyHtml = html.slice(hb.endOffset, endOffset);
    const bodyText = innerBlocks.map((b) => b.text).filter(Boolean).join(' ');
    const explicitRole = isSectionSemanticRole(hb.semanticRole) ? hb.semanticRole : null;
    const matchedRoles = explicitRole
      ? resolveEffectiveMatchedSectionRoles(explicitRole)
      : inferSectionRolesFromHeading(hb.text, allHeadingTexts);
    const key = normalizeSectionKey(hb.text);

    const sectionTaggedItems: ExtractedSection['taggedItems'] = [];
    for (const ib of innerBlocks) {
      if (isItemSemanticRole(ib.semanticRole) && ib.text) {
        sectionTaggedItems.push({
          role: ib.semanticRole,
          text: ib.text,
          paragraphIndex: ib.paragraphIndex,
        });
      }
    }

    const paraIndices = innerBlocks
      .map((b) => b.paragraphIndex)
      .filter((idx) => idx >= 0);

    sections.push({
      key,
      heading: hb.text,
      level: hb.level,
      role: explicitRole || matchedRoles[0],
      explicitRole,
      matchedRoles,
      origin: explicitRole ? 'explicit' : 'auto',
      bodyText,
      bodyHtml,
      wordCount: countWords(bodyText),
      citationCount: countCitationsInHtml(bodyHtml),
      paragraphCount: innerBlocks.filter((b) => b.text).length,
      startParagraphIndex: paraIndices.length > 0 ? Math.min(...paraIndices) : -1,
      endParagraphIndex: paraIndices.length > 0 ? Math.max(...paraIndices) : -1,
      subsectionCount,
      taggedItems: sectionTaggedItems,
    });
  }

  // Collect globally tagged items and complete taggedEntries map with DOM occurrence index
  const occurrenceCounters = new Map<string, number>();
  const taggedEntries: TaggedEntrySummary[] = [];
  let currentHeading = '';
  let currentSecKey = 'sem-titulo';

  for (const b of blocks) {
    if (b.kind === 'heading' && b.text) {
      currentHeading = b.text;
      currentSecKey = normalizeSectionKey(b.text);
      if (isSectionSemanticRole(b.semanticRole)) {
        const occ = occurrenceCounters.get(b.semanticRole) || 0;
        occurrenceCounters.set(b.semanticRole, occ + 1);
        taggedEntries.push({
          role: b.semanticRole,
          kind: 'heading',
          label: getSemanticRoleLabel(b.semanticRole, locale),
          excerpt: b.text.slice(0, 120),
          heading: b.text,
          paragraphIndex: -1,
          occurrenceIndex: occ,
        });
      }
    } else if (isItemSemanticRole(b.semanticRole) && b.text) {
      const occ = occurrenceCounters.get(b.semanticRole) || 0;
      occurrenceCounters.set(b.semanticRole, occ + 1);
      taggedItems.push({
        role: b.semanticRole,
        text: b.text,
        paragraphIndex: b.paragraphIndex,
        sectionKey: currentSecKey,
      });
      taggedEntries.push({
        role: b.semanticRole,
        kind: b.kind,
        label: getSemanticRoleLabel(b.semanticRole, locale),
        excerpt: b.text.slice(0, 120),
        heading: currentHeading,
        paragraphIndex: b.paragraphIndex,
        occurrenceIndex: occ,
      });
    }
  }

  const taggedSectionsCount = sections.filter((s) => s.origin === 'explicit').length;
  const taggedItemsCount = taggedItems.length;

  return {
    blocks,
    sections,
    taggedItems,
    taggedEntries,
    taggedSectionsCount,
    taggedItemsCount,
  };
}

const STOPWORDS = new Set([
  'para', 'como', 'sobre', 'entre', 'mais', 'menos', 'pelo', 'pela', 'pelos', 'pelas',
  'numa', 'numas', 'este', 'esta', 'estes', 'estas', 'isso', 'aquilo', 'todo', 'toda',
  'todos', 'todas', 'qual', 'quais', 'onde', 'quando', 'porque', 'assim', 'tambem',
  'ainda', 'muito', 'muita', 'pouco', 'pouca', 'cada', 'seus', 'suas', 'nosso', 'nossa',
  'apenas', 'mesmo', 'mesma', 'pode', 'podem', 'deve', 'devem', 'sendo', 'foram', 'sera',
  'serao', 'that', 'this', 'with', 'from', 'into', 'have', 'does', 'they', 'their',
  'about', 'which', 'what', 'when', 'where', 'while', 'were', 'been', 'will', 'would',
]);

/**
 * Lightweight PT/EN academic stemmer so inflections and derivations align
 * (e.g., "desigualdades" ~ "desigualdade", "mobilidade" ~ "mobilidades", "planeamento" ~ "planear").
 */
export function normalizeAcademicStem(rawWord: string): string {
  let w = fold(rawWord).replace(/[^a-z0-9]/g, '');
  if (w.length <= 4) return w;
  w = w
    .replace(/(amentos|imentos|amento|imento)$/, 'a')
    .replace(/(acoes|icoes|acao|icao|ucao|ucoes)$/, 'a')
    .replace(/(idades|idade)$/, 'id')
    .replace(/(mente)$/, '')
    .replace(/(izando|izadas|izados|izada|izado|izar)$/, 'iz')
    .replace(/(ando|endo|indo|ados|adas|idos|idas)$/, '')
    .replace(/(tions|tion|ments|ment|ities|ity|ness|ing)$/, '')
    .replace(/(eis|oes|aes)$/, 'a')
    .replace(/(es|s)$/, '');
  return w.length > 7 ? w.slice(0, 7) : w;
}

function extractKeyTerms(text: string): Set<string> {
  const tokens = fold(text)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w));
  return new Set(tokens.map(normalizeAcademicStem).filter((s) => s.length >= 3));
}

export function computeTermOverlap(a: string, b: string): number {
  const setA = extractKeyTerms(a);
  const setB = extractKeyTerms(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let shared = 0;
  for (const term of setA) {
    if (setB.has(term)) shared += 1;
  }
  return Math.min(1, shared / Math.min(setA.size, setB.size, 5));
}

function averageScores(scores: number[]): number {
  if (scores.length === 0) return 0;
  return Math.round(scores.reduce((sum, s) => sum + s, 0) / scores.length);
}

function methodRequiresHypothesis(methodology: string): boolean {
  return methodology === 'survey' || methodology === 'mista';
}

export function getRequiredSectionRoles(
  modeId: WorkModeId,
  methodology: string
): Array<{ role: SectionSemanticRole; weight: number }> {
  if (modeId === 'projeto-pesquisa') {
    return [
      { role: 'introducao', weight: 2.0 },
      { role: 'referencial', weight: 2.5 },
      { role: 'metodologia', weight: 2.5 },
      { role: 'referencias', weight: 1.0 },
    ];
  }
  if (modeId === 'relatorio-tecnico') {
    return [
      { role: 'resumo', weight: 1.0 },
      { role: 'introducao', weight: 1.5 },
      { role: 'metodologia', weight: 1.5 },
      { role: 'resultados', weight: 2.5 },
      { role: 'conclusao', weight: 1.5 },
      { role: 'referencias', weight: 1.0 },
    ];
  }
  const isReview =
    methodology === 'revisao-sistematica' ||
    methodology === 'revisao-escopo' ||
    methodology === 'revisao-narrativa';
  return [
    { role: 'resumo', weight: 1.0 },
    { role: 'introducao', weight: 1.5 },
    { role: 'referencial', weight: isReview ? 2.5 : 2.0 },
    { role: 'metodologia', weight: 2.0 },
    { role: 'resultados', weight: isReview ? 2.0 : 2.5 },
    { role: 'discussao', weight: 1.5 },
    { role: 'conclusao', weight: 1.5 },
    { role: 'referencias', weight: 1.0 },
  ];
}

// =============================================================================
// LAYER 1 — INDEPENDENT ITEM ANALYZERS (Strict 0–100 rubrics for ALL 24 roles)
// =============================================================================

function scoreCriteria(criteria: CriterionCheck[]): number {
  const totalWeight = criteria.reduce((sum, c) => sum + (c.weight ?? 1), 0);
  if (totalWeight <= 0) return 0;
  const passedWeight = criteria.reduce((sum, c) => sum + (c.passed ? (c.weight ?? 1) : 0), 0);
  return Math.round((passedWeight / totalWeight) * 100);
}

interface ResolvedItem {
  text: string;
  source: ItemDataSource;
  paragraphIndex: number | null;
}

function resolveItemText(params: {
  role: ItemSemanticRole;
  taggedItems: Array<{ role: ItemSemanticRole; text: string; paragraphIndex: number }>;
  subsectionFallbackText?: string;
  compassText?: string;
}): ResolvedItem {
  const matches = params.taggedItems.filter((i) => i.role === params.role && i.text.trim());
  if (matches.length > 0) {
    return {
      text: matches.map((m) => m.text.trim()).join(' '),
      source: 'explicit-text',
      paragraphIndex: matches[0].paragraphIndex,
    };
  }
  if (params.subsectionFallbackText && params.subsectionFallbackText.trim()) {
    return {
      text: params.subsectionFallbackText.trim(),
      source: 'subsection-fallback',
      paragraphIndex: null,
    };
  }
  if (params.compassText && params.compassText.trim()) {
    return {
      text: params.compassText.trim(),
      source: 'compass-only',
      paragraphIndex: null,
    };
  }
  return { text: '', source: 'missing', paragraphIndex: null };
}

function applySourceCap(
  rawScore: number,
  source: ItemDataSource,
  compassOnlyCap = 55
): { score: number; maxPossible: number } {
  if (source === 'missing') return { score: 0, maxPossible: 0 };
  if (source === 'compass-only') {
    return { score: Math.min(compassOnlyCap, rawScore), maxPossible: compassOnlyCap };
  }
  // Both explicit-text and subsection-fallback sit inside the real manuscript body
  return { score: rawScore, maxPossible: 100 };
}

function isInDocumentBody(source: ItemDataSource): boolean {
  return source === 'explicit-text' || source === 'subsection-fallback';
}

function buildPresenceCriterion(
  locale: UiLocale,
  source: ItemDataSource,
  compassOnlyCap: number,
  missingLabel?: string
): CriterionCheck {
  const en = locale === 'en';
  return {
    id: 'present-in-doc',
    label: en ? 'Marked in document text' : 'Marcado no texto',
    passed: isInDocumentBody(source),
    detail:
      source === 'explicit-text'
        ? en ? 'Found in an explicitly tagged block.' : 'Encontrado num bloco etiquetado no editor.'
        : source === 'subsection-fallback'
        ? en ? 'Found inside a dedicated tagged subsection.' : 'Encontrado numa subsecção dedicada etiquetada.'
        : source === 'compass-only'
        ? en
          ? `Exists in planning only — tag it in the editor (max ${compassOnlyCap}%).`
          : `Só existe no planeamento — etiqueta no editor (teto ${compassOnlyCap}%).`
        : missingLabel || (en ? 'Missing from both text and planning.' : 'Em falta no texto e no planeamento.'),
    weight: 1,
  };
}

const STRONG_OBJECTIVE_VERB_RX =
  /\b(analisar|avaliar|comparar|identificar|caracterizar|investigar|verificar|mapear|examinar|descrever|mensurar|propor|determinar|explorar|diagnosticar|classificar|demonstrar|explicar|modelar|testar|estimar|sintetizar|analyze|evaluate|compare|identify|characterize|investigate|examine|describe|measure|propose|determine|explore|classify|demonstrate|explain|model|test|estimate|synthesize)\b/i;

const OBJECTIVE_LEAD_IN_RX =
  /(?:^|\b)(?:o\s+(?:presente\s+)?estudo\s+|esta\s+(?:pesquisa|investigacao|monografia|dissertacao|tese)\s+|este\s+trabalho\s+)?(?:tem\s+(?:como\s+|por\s+)?objetivo(?:\s+geral)?|objetiva(?:-se)?|visa(?:-se)?|busca(?:-se)?|pretende(?:-se)?|propoe(?:-se)?|this\s+(?:study|paper|research)\s+)?(?:aims\s+to|seeks\s+to|intends\s+to|proposes\s+to)?\s*[:,]?\s*([a-z]+)/i;

function detectObjectiveVerb(text: string): {
  weakVerb: string | null;
  hasStrongVerb: boolean;
} {
  const f = fold(text).replace(/^[-•\d.)\s]+/, '');
  if (!f) return { weakVerb: null, hasStrongVerb: false };

  const directWeak = findWeakObjectiveVerb(f);
  if (directWeak) return { weakVerb: directWeak, hasStrongVerb: false };

  // Also check directly after common academic lead-ins ("O presente estudo tem como objetivo geral ...")
  const afterLeadIn = f
    .replace(
      /^(?:o\s+(?:presente\s+)?estudo|esta\s+(?:pesquisa|investigacao|monografia|dissertacao|tese)|este\s+trabalho|the\s+present\s+study|this\s+(?:study|paper|research))\s+/,
      ''
    )
    .replace(
      /^(?:tem\s+(?:como\s+|por\s+)?objetivo(?:\s+geral)?|objetiva(?:-se)?|visa(?:-se)?|busca(?:-se)?|pretende(?:-se)?|propoe(?:-se)?|aims\s+to|seeks\s+to|intends\s+to|proposes\s+to)\s*[:,]?\s*/,
      ''
    )
    .trim();

  const leadInWeak = findWeakObjectiveVerb(afterLeadIn);
  if (leadInWeak) return { weakVerb: leadInWeak, hasStrongVerb: false };

  const firstChunk = afterLeadIn.split(/\s+/).slice(0, 3).join(' ');
  const mDirect = OBJECTIVE_LEAD_IN_RX.exec(f);
  const strongHit =
    STRONG_OBJECTIVE_VERB_RX.test(firstChunk) ||
    STRONG_OBJECTIVE_VERB_RX.test(f.split(/\s+/).slice(0, 3).join(' ')) ||
    (mDirect ? STRONG_OBJECTIVE_VERB_RX.test(mDirect[1]) : false);

  return { weakVerb: null, hasStrongVerb: strongHit };
}

function finalizeItem(params: {
  role: ItemSemanticRole;
  locale: UiLocale;
  resolved: ResolvedItem;
  required: boolean;
  criteria: CriterionCheck[];
  compassOnlyCap: number;
  feedbackOk: string;
  feedbackFix: string;
  threshold?: number;
}): ItemEvaluation {
  const raw = params.resolved.source === 'missing' ? 0 : scoreCriteria(params.criteria);
  const capped = applySourceCap(raw, params.resolved.source, params.compassOnlyCap);
  const thresh = params.threshold ?? 75;
  return {
    role: params.role,
    label: getSemanticRoleLabel(params.role, params.locale),
    score: capped.score,
    maxPossibleScore: capped.maxPossible,
    source: params.resolved.source,
    required: params.required,
    textExcerpt: params.resolved.text.slice(0, 140),
    paragraphIndex: params.resolved.paragraphIndex,
    criteria: params.criteria,
    feedback: capped.score >= thresh ? params.feedbackOk : params.feedbackFix,
  };
}

function evaluateSimpleRubricItem(params: {
  role: ItemSemanticRole;
  locale: UiLocale;
  resolved: ResolvedItem;
  required: boolean;
  compassOnlyCap: number;
  minWords: number;
  maxWords?: number;
  pattern: RegExp;
  patternLabelPt: string;
  patternLabelEn: string;
  patternOkPt: string;
  patternOkEn: string;
  patternFixPt: string;
  patternFixEn: string;
  secondaryPattern?: RegExp;
  secondaryLabelPt?: string;
  secondaryLabelEn?: string;
  secondaryDetailPt?: string;
  secondaryDetailEn?: string;
  feedbackOkPt: string;
  feedbackOkEn: string;
  feedbackFixPt: string;
  feedbackFixEn: string;
}): ItemEvaluation {
  const en = params.locale === 'en';
  const f = fold(params.resolved.text);
  const words = countWords(params.resolved.text);
  const hasPattern = params.pattern.test(f);
  const lenOk = words >= params.minWords && (!params.maxWords || words <= params.maxWords);

  const criteria: CriterionCheck[] = [
    buildPresenceCriterion(params.locale, params.resolved.source, params.compassOnlyCap),
    {
      id: `${params.role}-core`,
      label: en ? params.patternLabelEn : params.patternLabelPt,
      passed: params.resolved.source !== 'missing' && hasPattern,
      detail: hasPattern
        ? en ? params.patternOkEn : params.patternOkPt
        : en ? params.patternFixEn : params.patternFixPt,
      weight: 2,
    },
    {
      id: `${params.role}-length`,
      label: params.maxWords
        ? en
          ? `Adequate length (${params.minWords}–${params.maxWords} words)`
          : `Extensão adequada (${params.minWords}–${params.maxWords} palavras)`
        : en
        ? `Sufficient detail (${params.minWords}+ words)`
        : `Desenvolvimento suficiente (${params.minWords}+ palavras)`,
      passed: lenOk,
      detail: en ? `${words} words.` : `${words} palavras.`,
      weight: 1,
    },
  ];

  if (params.secondaryPattern && params.secondaryLabelPt && params.secondaryLabelEn) {
    const secOk = params.secondaryPattern.test(f);
    criteria.push({
      id: `${params.role}-secondary`,
      label: en ? params.secondaryLabelEn : params.secondaryLabelPt,
      passed: params.resolved.source !== 'missing' && secOk,
      detail: secOk
        ? en ? 'Detected.' : 'Detetado.'
        : en ? params.secondaryDetailEn || '' : params.secondaryDetailPt || '',
      weight: 1.5,
    });
  }

  return finalizeItem({
    role: params.role,
    locale: params.locale,
    resolved: params.resolved,
    required: params.required,
    criteria,
    compassOnlyCap: params.compassOnlyCap,
    feedbackOk: en ? params.feedbackOkEn : params.feedbackOkPt,
    feedbackFix: en ? params.feedbackFixEn : params.feedbackFixPt,
  });
}

function evaluateProblemItem(locale: UiLocale, resolved: ResolvedItem, compassOnlyCap: number): ItemEvaluation {
  const en = locale === 'en';
  const f = fold(resolved.text);
  const words = countWords(resolved.text);
  const hasGap = /(problem|dificuldad|entrave|carenc|lacuna|falta|desiguald|atraso|compromet|desafio|conflit|contraste|deficit|issue|gap|barrier|challenge|lack)/.test(f);
  const hasContext = /(em |no |na |nos |nas |escola|hospital|cidade|metropol|bairro|organizac|empresa|populac|estudant|alun|comunidad|setor|region|public|urban|in |at )/.test(f);
  const hasSize = words >= 12 && words <= 180;
  return finalizeItem({
    role: 'problema',
    locale,
    resolved,
    required: true,
    compassOnlyCap,
    criteria: [
      buildPresenceCriterion(locale, resolved.source, compassOnlyCap),
      {
        id: 'tension-gap',
        label: en ? 'States a concrete problem or gap' : 'Expõe tensão ou lacuna concreta',
        passed: hasGap,
        detail: hasGap
          ? en ? 'Clear difficulty, gap, or tension detected.' : 'Identificou-se dificuldade, lacuna ou tensão concreta.'
          : en ? 'Make explicit what fails, is lacking, or causes friction.' : 'Explica o que falha, falta ou gera contraste real.',
        weight: 2,
      },
      {
        id: 'context',
        label: en ? 'Defines context or group' : 'Define contexto ou grupo',
        passed: hasContext,
        detail: hasContext
          ? en ? 'Context or affected group is present.' : 'Contexto ou grupo afetado está presente.'
          : en ? 'Specify where and for whom this problem occurs.' : 'Indica onde e para quem o problema acontece.',
        weight: 1.5,
      },
      {
        id: 'length',
        label: en ? 'Concise and complete length' : 'Extensão adequada (12–180 palavras)',
        passed: hasSize,
        detail: en ? `${words} words.` : `${words} palavras.`,
        weight: 1,
      },
    ],
    feedbackOk: en ? 'Problem is concrete and well delimited.' : 'Problema claro e bem delimitado.',
    feedbackFix: en
      ? 'Tighten the concrete gap, context, and tag it inside the Introduction.'
      : 'Refina a lacuna concreta e o contexto, e etiqueta o parágrafo na Introdução.',
  });
}

function evaluateResearchQuestionItem(
  locale: UiLocale,
  resolved: ResolvedItem,
  problemText: string,
  compassOnlyCap: number
): ItemEvaluation {
  const en = locale === 'en';
  const f = fold(resolved.text);
  const words = countWords(resolved.text);
  const hasQuestionMark = resolved.text.includes('?');
  const isYesNoTrap = /^(e |sera |existe |ha |pode |tem |is |are |do |does |can |will )\b/.test(f);
  const goodLength = words >= 8 && words <= 45;
  const linksToProblem = !problemText || computeTermOverlap(resolved.text, problemText) >= 0.2;
  return finalizeItem({
    role: 'pergunta-partida',
    locale,
    resolved,
    required: true,
    compassOnlyCap,
    criteria: [
      buildPresenceCriterion(locale, resolved.source, compassOnlyCap, en ? 'No research question found.' : 'Nenhuma pergunta de partida definida.'),
      {
        id: 'interrogative',
        label: en ? 'Formulated as a direct question (?)' : 'Formulada como pergunta (?)',
        passed: hasQuestionMark,
        detail: hasQuestionMark
          ? en ? 'Interrogative form confirmed.' : 'Forma interrogativa confirmada.'
          : en ? 'End with "?" and state exactly what you want to answer.' : 'Termina com “?” e diz exatamente o que queres responder.',
        weight: 2,
      },
      {
        id: 'open-scope',
        label: en ? 'Avoids simple yes/no answer' : 'Evita resposta fechada (“sim/não”)',
        passed: hasQuestionMark && !isYesNoTrap,
        detail: !isYesNoTrap
          ? en ? 'Open analytical framing.' : 'Formulação aberta e analítica.'
          : en ? 'Try starting with "How", "In what way", or "To what extent".' : 'Prefere “Como”, “De que modo”, “Em que medida” ou “Que relação”.',
        weight: 1.5,
      },
      {
        id: 'length',
        label: en ? 'Focused length (8–45 words)' : 'Tamanho focado (8–45 palavras)',
        passed: goodLength,
        detail: en ? `${words} words.` : `${words} palavras.`,
        weight: 1,
      },
      {
        id: 'problem-alignment',
        label: en ? 'Aligned with the problem' : 'Alinhada ao problema',
        passed: resolved.source !== 'missing' && linksToProblem,
        detail: linksToProblem
          ? en ? 'Shares key concepts with the problem.' : 'Partilha termos-chave com o problema.'
          : en ? 'Echo key terms from your research problem.' : 'Retoma os conceitos principais do problema.',
        weight: 1,
      },
    ],
    feedbackOk: en ? 'Research question is focused and answerable.' : 'Pergunta clara, aberta e respondível.',
    feedbackFix: en
      ? 'Rewrite as a single focused question aligned with your problem.'
      : 'Reescreve numa única pergunta aberta e ligada ao problema.',
  });
}

function evaluateGeneralObjectiveItem(
  locale: UiLocale,
  resolved: ResolvedItem,
  questionText: string,
  compassOnlyCap: number
): ItemEvaluation {
  const en = locale === 'en';
  const words = countWords(resolved.text);
  const { weakVerb, hasStrongVerb } = detectObjectiveVerb(resolved.text);
  const alignedToQuestion = !questionText || computeTermOverlap(resolved.text, questionText) >= 0.2;
  const focusedLength = words >= 6 && words <= 55;
  return finalizeItem({
    role: 'objetivo-geral',
    locale,
    resolved,
    required: true,
    compassOnlyCap,
    criteria: [
      buildPresenceCriterion(locale, resolved.source, compassOnlyCap, en ? 'General objective missing.' : 'Objetivo geral em falta.'),
      {
        id: 'measurable-verb',
        label: en ? 'Uses observable action verb' : 'Usa verbo de ação observável',
        passed: Boolean(resolved.text.trim()) && hasStrongVerb && !weakVerb,
        detail: weakVerb
          ? en
            ? `Replace vague verb "${weakVerb}" with Analyze, Identify, Compare, or Evaluate.`
            : `Substitui o verbo vago “${weakVerb}” por Analisar, Identificar, Comparar ou Avaliar.`
          : hasStrongVerb
          ? en ? 'Measurable action verb detected (even after academic lead-in).' : 'Verbo de ação mensurável detetado (aceita fórmulas académicas).'
          : en ? 'Use a clear infinitive verb (e.g., Analyze, Evaluate, Identify).' : 'Usa um verbo no infinitivo claro (ex.: Analisar, Avaliar, Identificar).',
        weight: 2,
      },
      {
        id: 'question-alignment',
        label: en ? 'Aligned with research question' : 'Alinhado à pergunta de partida',
        passed: resolved.source !== 'missing' && alignedToQuestion,
        detail: alignedToQuestion
          ? en ? 'Matches key concepts of the research question.' : 'Retoma os conceitos centrais da pergunta.'
          : en ? 'Connect the objective wording directly to the research question.' : 'Liga o objetivo diretamente aos termos da pergunta.',
        weight: 1.5,
      },
      {
        id: 'length',
        label: en ? 'Single focused goal (6–55 words)' : 'Meta única e clara (6–55 palavras)',
        passed: focusedLength,
        detail: en ? `${words} words.` : `${words} palavras.`,
        weight: 1,
      },
    ],
    feedbackOk: en ? 'Strong, measurable general objective.' : 'Objetivo geral claro e verificável.',
    feedbackFix: en
      ? 'Use a measurable verb (avoiding vague ones like understand/know) and align with the question.'
      : 'Usa verbo mensurável (evitando verbos vagos como compreender/entender) e alinha com a pergunta.',
  });
}

function evaluateSpecificObjectivesItem(
  locale: UiLocale,
  taggedItems: Array<{ role: ItemSemanticRole; text: string; paragraphIndex: number }>,
  subsectionItems: string[],
  compassObjectives: string[],
  compassOnlyCap: number
): ItemEvaluation {
  const en = locale === 'en';
  const explicitMatches = taggedItems.filter((i) => i.role === 'objetivo-especifico' && i.text.trim());
  const source: ItemDataSource =
    explicitMatches.length > 0
      ? 'explicit-text'
      : subsectionItems.length > 0
      ? 'subsection-fallback'
      : compassObjectives.filter((s) => s.trim()).length > 0
      ? 'compass-only'
      : 'missing';
  const items =
    explicitMatches.length > 0
      ? explicitMatches.map((m) => m.text.trim())
      : subsectionItems.length > 0
      ? subsectionItems
      : compassObjectives.map((s) => s.trim()).filter(Boolean);

  const countOk = items.length >= 2 && items.length <= 5;
  const weakCount = items.filter((t) => Boolean(detectObjectiveVerb(t).weakVerb)).length;
  const firstWords = items.map((t) => fold(t).split(/\s+/)[0]).filter(Boolean);
  const distinctVerbs = new Set(firstWords).size;
  const verbsVarietyOk = items.length >= 2 && distinctVerbs >= Math.min(items.length, 2);

  return finalizeItem({
    role: 'objetivo-especifico',
    locale,
    resolved: {
      text: items.slice(0, 2).join(' · '),
      source,
      paragraphIndex: explicitMatches[0]?.paragraphIndex ?? null,
    },
    required: true,
    compassOnlyCap,
    criteria: [
      buildPresenceCriterion(locale, source, compassOnlyCap, en ? 'No specific objectives recorded.' : 'Nenhum objetivo específico registado.'),
      {
        id: 'count',
        label: en ? 'Between 2 and 5 concrete steps' : 'Entre 2 e 5 passos concretos',
        passed: countOk,
        detail: en ? `${items.length} objective(s) found.` : `${items.length} objetivo(s) encontrado(s).`,
        weight: 2,
      },
      {
        id: 'no-weak-verbs',
        label: en ? 'No vague verbs' : 'Sem verbos vagos',
        passed: items.length > 0 && weakCount === 0,
        detail:
          weakCount === 0 && items.length > 0
            ? en ? 'All verbs are concrete.' : 'Todos os verbos são concretos.'
            : en ? `${weakCount} objective(s) use vague verbs.` : `${weakCount} objetivo(s) usam verbo vago.`,
        weight: 1.5,
      },
      {
        id: 'variety',
        label: en ? 'Distinct verbs in logical progression' : 'Verbos distintos em progressão',
        passed: verbsVarietyOk,
        detail: verbsVarietyOk
          ? en ? `${distinctVerbs} distinct opening verbs.` : `${distinctVerbs} verbos iniciais distintos.`
          : en ? 'Avoid repeating the same verb across objectives.' : 'Evita repetir o mesmo verbo em todos os passos.',
        weight: 1,
      },
    ],
    feedbackOk: en
      ? 'Specific objectives form a clear step-by-step plan.'
      : 'Objetivos específicos formam um plano claro em passos.',
    feedbackFix: en
      ? 'Define 2–4 measurable steps with distinct verbs and tag them in the text.'
      : 'Define 2–4 passos mensuráveis com verbos distintos e etiqueta-os no texto.',
  });
}

function evaluateHypothesisItem(
  locale: UiLocale,
  resolved: ResolvedItem,
  required: boolean,
  questionText: string,
  compassOnlyCap: number
): ItemEvaluation {
  const en = locale === 'en';
  const f = fold(resolved.text);
  const isStatement = resolved.text.trim().length > 0 && !resolved.text.includes('?');
  const hasRelation = /(aument|reduz|influenc|relacion|associad|maior|menor|impact|contribu|melhor|pior|quanto|se |tende|increas|decreas|influenc|relat|associat|higher|lower|impact|improv)/.test(f);
  const aligned = !questionText || computeTermOverlap(resolved.text, questionText) >= 0.15;

  return finalizeItem({
    role: 'hipotese',
    locale,
    resolved,
    required,
    compassOnlyCap,
    criteria: [
      buildPresenceCriterion(
        locale,
        resolved.source,
        compassOnlyCap,
        required
          ? en ? 'Expected for quantitative/mixed studies.' : 'Esperada para estudos quantitativos ou mistos.'
          : en ? 'Optional for this methodology.' : 'Opcional para esta metodologia.'
      ),
      {
        id: 'declarative',
        label: en ? 'Written as a testable statement (not a question)' : 'Afirmação testável (não é pergunta)',
        passed: isStatement,
        detail: isStatement
          ? en ? 'Declarative claim confirmed.' : 'Afirmação declarativa confirmada.'
          : en ? 'Convert the question into a provisional answer.' : 'Transforma a pergunta numa resposta provisória afirmativa.',
        weight: 1.5,
      },
      {
        id: 'relation',
        label: en ? 'States relation or direction' : 'Indica relação ou direção',
        passed: hasRelation,
        detail: hasRelation
          ? en ? 'Relational/directional wording detected.' : 'Direção ou relação clara detetada.'
          : en ? 'Specify what changes, increases, decreases, or associates.' : 'Indica o que aumenta, reduz, influencia ou se relaciona.',
        weight: 2,
      },
      {
        id: 'aligned',
        label: en ? 'Tied to research question' : 'Ligada à pergunta',
        passed: resolved.source !== 'missing' && aligned,
        detail: aligned
          ? en ? 'Shares key terms with the question.' : 'Partilha termos com a pergunta.'
          : en ? 'Keep the same concepts used in the research question.' : 'Usa os mesmos conceitos da pergunta de partida.',
        weight: 1,
      },
    ],
    feedbackOk: en ? 'Hypothesis is testable and aligned.' : 'Hipótese testável e coerente.',
    feedbackFix: !required && resolved.source === 'missing'
      ? en ? 'Optional for this methodology.' : 'Dispensável para esta metodologia.'
      : en
      ? 'State a testable claim with a clear direction or relationship.'
      : 'Escreve uma afirmação testável indicando direção ou relação.',
  });
}

// =============================================================================
// LAYER 2 — SECTION ANALYZERS (Prose + Sub-items + Typed Rigor Gates)
// =============================================================================

function phaseKeyForSection(role: SectionSemanticRole): AcademicPhaseId | null {
  if (
    role === 'introducao' ||
    role === 'referencial' ||
    role === 'metodologia' ||
    role === 'resultados' ||
    role === 'discussao' ||
    role === 'conclusao'
  ) {
    return role;
  }
  return null;
}

function sectionMoveCheck(
  role: SectionSemanticRole,
  bodyText: string,
  locale: UiLocale
): CriterionCheck | null {
  const en = locale === 'en';
  const f = fold(bodyText);
  if (role === 'metodologia') {
    const ok = /(abordag|qualitativ|quantitativ|mista|revisao|estudo de caso|amostra|participantes|questionari|entrevist|instrument|criterios|analise|fontes|survey|sample|interview|method|design|protocol)/.test(f);
    return {
      id: 'moves-metodologia',
      label: en ? 'States approach, data source, or analysis' : 'Indica abordagem, fontes ou análise',
      passed: ok,
      detail: ok
        ? en ? 'Methodological cues detected.' : 'Elementos de método identificados.'
        : en ? 'Specify design, participants/sources, and analysis procedure.' : 'Descreve tipo de estudo, amostra/fontes e como analisaste.',
    };
  }
  if (role === 'resultados') {
    const ok = /(resultad|observ|evidenc|verific|encontr|dados|percent|%|tabela|figura|contraste|padrao|tendenc|finding|show|result|data|table|figure)/.test(f);
    return {
      id: 'moves-resultados',
      label: en ? 'Reports concrete evidence or patterns' : 'Apresenta evidências ou padrões concretos',
      passed: ok,
      detail: ok
        ? en ? 'Evidence/findings cues detected.' : 'Indícios de evidências e achados presentes.'
        : en ? 'Present concrete findings, comparisons, or data points.' : 'Mostra achados concretos, comparações ou dados.',
    };
  }
  if (role === 'discussao') {
    const ok = /(dialog|confront|corrobor|diverg|contraste|segundo|evidenc|signific|implic|explic|demonstra|aponta|compar|interpret|suggest|align)/.test(f);
    return {
      id: 'moves-discussao',
      label: en ? 'Interprets findings against literature' : 'Interpreta achados à luz da literatura',
      passed: ok,
      detail: ok
        ? en ? 'Interpretive cues detected.' : 'Interpretação ou confronto teórico detetado.'
        : en ? 'Compare your findings with cited authors and explain why they matter.' : 'Confronta os teus achados com autores citados e explica o significado.',
    };
  }
  if (role === 'conclusao') {
    const ok = /(conclu|em sintese|em suma|por fim|objetiv|resposta|pergunta|contribu|recomenda|futur|conclud|summary|objective|contribution|recommend|future)/.test(f);
    return {
      id: 'moves-conclusao',
      label: en ? 'Answers the goal and closes clearly' : 'Retoma o objetivo e fecha com síntese',
      passed: ok,
      detail: ok
        ? en ? 'Closing synthesis cues detected.' : 'Fecho sintético presente.'
        : en ? 'Explicitly state how the objectives were answered.' : 'Responde explicitamente à pergunta e retoma os objetivos.',
    };
  }
  return null;
}

function classifySectionStatus(
  presentInDoc: boolean,
  score: number
): SectionEvaluation['status'] {
  if (!presentInDoc) return 'ausente';
  if (score >= 75) return 'solida';
  if (score >= 40) return 'evolucao';
  return 'rascunho';
}

function evaluateAbstractFromSectionText(
  locale: UiLocale,
  sectionText: string,
  hasSection: boolean
) {
  const en = locale === 'en';
  const folded = fold(sectionText);
  const words = countWords(sectionText);
  const targetMin = 150;
  const targetMax = 250;
  const hasKeywords = /(palavras[-\s]?chave|keywords)\s*:/.test(folded);
  const hasContext = /(objetiv|propoe|pretend|visou|analis|estud|purpose|aim|investigat|context|proble)/.test(folded);
  const hasMethod = /(metod|pesquis|abordag|questionari|entrevist|revisa|amostra|qualitativ|quantitativ|method|survey|interview|sample|design|review)/.test(folded);
  const hasResults = /(resultad|observ|evidenc|identific|demonstr|encontr|revel|result|finding|show|reveal|indicat)/.test(folded);
  const hasConclusion = /(conclu|recomenda|implic|contribu|sintese|conclud|implicat|recommend|contribut)/.test(folded);
  const lengthOk = words >= targetMin && words <= targetMax;
  const moves = [
    { id: 'context', label: en ? 'Context & objective' : 'Contexto e objetivo', detected: hasContext, hint: en ? 'State what the study addresses.' : 'Apresenta o problema e o objetivo.' },
    { id: 'method', label: en ? 'Method / approach' : 'Método / abordagem', detected: hasMethod, hint: en ? 'Explain briefly how data was gathered.' : 'Indica como o estudo foi realizado.' },
    { id: 'results', label: en ? 'Main findings' : 'Principais resultados', detected: hasResults, hint: en ? 'Summarize the core finding.' : 'Resume o achado central.' },
    { id: 'conclusion', label: en ? 'Conclusion / impact' : 'Conclusão / impacto', detected: hasConclusion, hint: en ? 'Close with key implication.' : 'Fecha com a principal conclusão.' },
  ];
  const score = hasSection
    ? Math.round(
        ((moves.filter((mv) => mv.detected).length + (hasKeywords ? 1 : 0) + (lengthOk ? 1 : 0)) /
          6) *
          100
      )
    : 0;
  return { hasSection, wordCount: words, targetMin, targetMax, hasKeywords, moves, readinessPct: score };
}

// =============================================================================
// LAYER 3 — GLOBAL DOCUMENT EVALUATOR (Weighted + Coherence + Typed Rigor Gates)
// =============================================================================

export function evaluateDocumentRigorously(
  input: EvaluateRigorousInput
): RigorousDocumentEvaluation {
  const {
    locale,
    docHtml,
    projectConfig,
    citations,
    report,
    precedingHeading = '',
    precedingHeadingRole = null,
    calibration = null,
  } = input;
  const en = locale === 'en';
  const compass = projectConfig.compass;
  const thresholds = getAcademicModeThresholds(projectConfig.mode);
  const presetSpec = resolveEffectivePresetSpec(calibration);
  const gateToggles = resolveEffectiveGlobalGates(calibration);
  const effectiveGlobalMinWords = resolveEffectiveGlobalMinWords(
    thresholds.minTotalWords,
    calibration
  );
  const extracted = extractDocumentStructure(docHtml, locale);

  // Extract fallback text from dedicated tagged subsections (`sec-problema`, `sec-objetivos`, ...)
  const subsectionTextFor = (role: SectionSemanticRole): string =>
    extracted.sections
      .filter((s) => s.explicitRole === role)
      .map((s) => s.bodyText)
      .filter(Boolean)
      .join(' ')
      .trim();

  const secObjLines = extracted.sections
    .filter((s) => s.explicitRole === 'sec-objetivos')
    .flatMap((s) =>
      extracted.blocks
        .filter(
          (b) =>
            b.kind !== 'heading' &&
            b.text.trim() &&
            b.startOffset >= 0 &&
            s.bodyHtml.includes(b.html.slice(0, Math.min(24, b.html.length)))
        )
        .map((b) => b.text.trim())
    );

  // Layer 1: Independent Item Evaluations for ALL 24 roles
  const problemRes = resolveItemText({
    role: 'problema',
    taggedItems: extracted.taggedItems,
    subsectionFallbackText: subsectionTextFor('sec-problema'),
    compassText: compass.problem,
  });
  const questionRes = resolveItemText({
    role: 'pergunta-partida',
    taggedItems: extracted.taggedItems,
    compassText: compass.researchQuestion,
  });
  const generalObjRes = resolveItemText({
    role: 'objetivo-geral',
    taggedItems: extracted.taggedItems,
    subsectionFallbackText: secObjLines[0] || '',
    compassText: compass.generalObjective,
  });
  const hypRes = resolveItemText({
    role: 'hipotese',
    taggedItems: extracted.taggedItems,
    subsectionFallbackText: subsectionTextFor('sec-hipotese'),
    compassText: compass.hypothesis,
  });
  const justRes = resolveItemText({
    role: 'justificativa',
    taggedItems: extracted.taggedItems,
    subsectionFallbackText: subsectionTextFor('sec-justificativa'),
  });

  const hypRequired = methodRequiresHypothesis(projectConfig.methodology);
  const compassSpecifics = (compass.specificObjectives || []).map((o) => o.text || '');
  const subsecSpecifics = secObjLines.length > 1 ? secObjLines.slice(1) : [];
  const cap = presetSpec.compassOnlyCap;

  const evalByRole: Record<ItemSemanticRole, ItemEvaluation> = {
    contexto: evaluateSimpleRubricItem({
      role: 'contexto',
      locale,
      resolved: resolveItemText({ role: 'contexto', taggedItems: extracted.taggedItems }),
      required: false,
      compassOnlyCap: cap,
      minWords: 15,
      maxWords: 220,
      pattern: /(atualmente|ultimos|crescent|cenario|contexto|panorama|tendenc|sociedade|educac|saude|cidade|mercado|setor|global|currently|recent|context|landscape|trend|society)/,
      patternLabelPt: 'Situa cenário ou contexto atual',
      patternLabelEn: 'Frames current context',
      patternOkPt: 'Contexto e enquadramento detetados.',
      patternOkEn: 'Context framing detected.',
      patternFixPt: 'Apresenta o cenário amplo onde o tema se insere.',
      patternFixEn: 'Outline the broader setting of the topic.',
      feedbackOkPt: 'Contexto bem situado.',
      feedbackOkEn: 'Well-framed context.',
      feedbackFixPt: 'Contextualiza o tema em poucas linhas antes do problema.',
      feedbackFixEn: 'Frame the broader context before introducing the problem.',
    }),
    problema: evaluateProblemItem(locale, problemRes, cap),
    lacuna: evaluateSimpleRubricItem({
      role: 'lacuna',
      locale,
      resolved: resolveItemText({ role: 'lacuna', taggedItems: extracted.taggedItems }),
      required: false,
      compassOnlyCap: cap,
      minWords: 10,
      maxWords: 160,
      pattern: /(lacuna|escassez|pouco estud|ainda nao|carece|insuficient|falta de evidenc|ausencia|inexplorad|divergenc|gap|scarce|understudied|lack of|insufficient|unexplored)/,
      patternLabelPt: 'Aponta lacuna na literatura ou prática',
      patternLabelEn: 'Identifies research or practical gap',
      patternOkPt: 'Lacuna identificada com clareza.',
      patternOkEn: 'Gap clearly stated.',
      patternFixPt: 'Indica o que a literatura ainda não respondeu ou falha em cobrir.',
      patternFixEn: 'Clarify what remains unanswered or under-researched.',
      feedbackOkPt: 'Lacuna científica clara.',
      feedbackOkEn: 'Clear research gap.',
      feedbackFixPt: 'Mostra exatamente o que ainda falta estudar.',
      feedbackFixEn: 'Specify what is missing in existing studies.',
    }),
    'pergunta-partida': evaluateResearchQuestionItem(locale, questionRes, problemRes.text, cap),
    tese: evaluateSimpleRubricItem({
      role: 'tese',
      locale,
      resolved: resolveItemText({ role: 'tese', taggedItems: extracted.taggedItems }),
      required: false,
      compassOnlyCap: cap,
      minWords: 10,
      maxWords: 120,
      pattern: /(defende|argumenta|sustenta|propoe|evidencia|demonstra|exige|mostra que|afirma que|argue|claim|contend|demonstrat|propos|thesis)/,
      patternLabelPt: 'Apresenta posição ou argumento central',
      patternLabelEn: 'States central claim or thesis',
      patternOkPt: 'Posição argumentativa detetada.',
      patternOkEn: 'Clear argumentative stance detected.',
      patternFixPt: 'Formula a ideia central defendida de forma clara e defensável.',
      patternFixEn: 'State the core claim your work defends.',
      feedbackOkPt: 'Tese clara e defensável.',
      feedbackOkEn: 'Clear and defensible thesis.',
      feedbackFixPt: 'Explica numa frase a posição central que vais sustentar.',
      feedbackFixEn: 'Write one clear sentence stating your central thesis.',
    }),
    'objetivo-geral': evaluateGeneralObjectiveItem(locale, generalObjRes, questionRes.text, cap),
    'objetivo-especifico': evaluateSpecificObjectivesItem(
      locale,
      extracted.taggedItems,
      subsecSpecifics,
      compassSpecifics,
      cap
    ),
    hipotese: evaluateHypothesisItem(locale, hypRes, hypRequired, questionRes.text, cap),
    justificativa: evaluateSimpleRubricItem({
      role: 'justificativa',
      locale,
      resolved: justRes,
      required: true,
      compassOnlyCap: cap,
      minWords: 15,
      pattern: /(relevanc|importanc|contribu|benefic|impact|necessidad|justific|urgenc|valor|social|cientific|pratic|economic|politic|relevan|contribut|benefit|need|value|practical)/,
      patternLabelPt: 'Explica relevância prática ou científica',
      patternLabelEn: 'Explains practical or scientific relevance',
      patternOkPt: 'Argumentos de relevância presentes.',
      patternOkEn: 'Clear relevance markers found.',
      patternFixPt: 'Explica porque o estudo importa e quem beneficia.',
      patternFixEn: 'Clarify why the study matters and who benefits.',
      feedbackOkPt: 'Justificativa clara e bem fundamentada.',
      feedbackOkEn: 'Clear, well-grounded rationale.',
      feedbackFixPt: 'Mostra quem beneficia e porque vale fazer este trabalho.',
      feedbackFixEn: 'State who benefits and why this work is worth doing now.',
    }),
    delimitacao: evaluateSimpleRubricItem({
      role: 'delimitacao',
      locale,
      resolved: resolveItemText({ role: 'delimitacao', taggedItems: extracted.taggedItems }),
      required: false,
      compassOnlyCap: cap,
      minWords: 10,
      maxWords: 150,
      pattern: /(recorte|delimit|escopo|abrange|limita-se|periodo|20\d{2}|19\d{2}|municipio|cidade|regiao|escola|setor|nao inclui|exclui|scope|delimit|limited to|period|region|sector|does not include)/,
      patternLabelPt: 'Define fronteiras (tempo, lugar ou escopo)',
      patternLabelEn: 'Defines boundaries (time, place, or scope)',
      patternOkPt: 'Delimitação temporal, espacial ou temática presente.',
      patternOkEn: 'Scope boundaries detected.',
      patternFixPt: 'Indica claramente o período, local e o que fica de fora.',
      patternFixEn: 'Specify timeframe, location, and exclusions.',
      feedbackOkPt: 'Recorte claro e realista.',
      feedbackOkEn: 'Clear and realistic scope.',
      feedbackFixPt: 'Delimita espaço, período e o que não será abordado.',
      feedbackFixEn: 'Specify time, place, and what is excluded.',
    }),
    'palavras-chave': evaluateSimpleRubricItem({
      role: 'palavras-chave',
      locale,
      resolved: resolveItemText({ role: 'palavras-chave', taggedItems: extracted.taggedItems }),
      required: false,
      compassOnlyCap: cap,
      minWords: 2,
      maxWords: 20,
      pattern: /[,;·]/,
      patternLabelPt: 'Lista de 3 a 6 descritores separados',
      patternLabelEn: '3–6 separated descriptors',
      patternOkPt: 'Separadores de descritores detetados.',
      patternOkEn: 'Descriptor separators detected.',
      patternFixPt: 'Separa 3 a 5 palavras-chave por ponto e vírgula ou vírgula.',
      patternFixEn: 'Separate 3–5 keywords using semicolons or commas.',
      feedbackOkPt: 'Palavras-chave bem formatadas.',
      feedbackOkEn: 'Keywords formatted properly.',
      feedbackFixPt: 'Usa 3 a 5 termos curtos que representem o trabalho.',
      feedbackFixEn: 'Use 3–5 concise terms capturing the topic.',
    }),
    amostra: evaluateSimpleRubricItem({
      role: 'amostra',
      locale,
      resolved: resolveItemText({ role: 'amostra', taggedItems: extracted.taggedItems }),
      required: false,
      compassOnlyCap: cap,
      minWords: 10,
      maxWords: 180,
      pattern: /(amostra|participante|entrevistad|respondente|populac|universo|sujeito|artigos|documentos|n\s*=|\d+\s*(pessoas|alunos|docentes|pacientes|empresas|estudos)|sample|participant|respondent|population|articles|n\s*=)/,
      patternLabelPt: 'Descreve população, tamanho ou seleção',
      patternLabelEn: 'Describes population, size, or selection',
      patternOkPt: 'Dados da amostra ou corpus detetados.',
      patternOkEn: 'Sample or corpus details detected.',
      patternFixPt: 'Indica quem/o que foi estudado e a quantidade aproximada.',
      patternFixEn: 'Specify who/what was studied and approximate size.',
      feedbackOkPt: 'Amostra clara e rastreável.',
      feedbackOkEn: 'Clear and traceable sample.',
      feedbackFixPt: 'Indica perfil dos participantes/corpus e número (N).',
      feedbackFixEn: 'Specify participant/corpus profile and size (N).',
    }),
    instrumento: evaluateSimpleRubricItem({
      role: 'instrumento',
      locale,
      resolved: resolveItemText({ role: 'instrumento', taggedItems: extracted.taggedItems }),
      required: false,
      compassOnlyCap: cap,
      minWords: 10,
      maxWords: 180,
      pattern: /(questionari|escala|likert|guiao|entrevista|formulario|observac|teste|software|protocolo|rubrica|matriz|survey|questionnaire|scale|interview guide|protocol|form|rubric)/,
      patternLabelPt: 'Nomeia o instrumento de recolha',
      patternLabelEn: 'Names the data collection instrument',
      patternOkPt: 'Instrumento identificado.',
      patternOkEn: 'Instrument identified.',
      patternFixPt: 'Identifica questionário, guião, escala, formulário ou protocolo.',
      patternFixEn: 'Name the questionnaire, guide, scale, or protocol.',
      feedbackOkPt: 'Instrumento bem descrito.',
      feedbackOkEn: 'Instrument well described.',
      feedbackFixPt: 'Descreve o instrumento usado e como recolheste os dados.',
      feedbackFixEn: 'Describe the instrument and how data was collected.',
    }),
    'procedimento-analise': evaluateSimpleRubricItem({
      role: 'procedimento-analise',
      locale,
      resolved: resolveItemText({ role: 'procedimento-analise', taggedItems: extracted.taggedItems }),
      required: false,
      compassOnlyCap: cap,
      minWords: 10,
      maxWords: 200,
      pattern: /(analise de conteudo|analise tematica|bardin|regressao|correlac|estatistic|descritiv|anova|t-test|codificac|spss|r\b|python|excel|triangulac|content analysis|thematic|regression|correlation|statistic|coding)/,
      patternLabelPt: 'Explica técnica ou software de análise',
      patternLabelEn: 'Explains analysis technique or tool',
      patternOkPt: 'Técnica de análise detetada.',
      patternOkEn: 'Analysis technique detected.',
      patternFixPt: 'Diz como organizaste, codificaste ou calculaste os resultados.',
      patternFixEn: 'Explain how data was coded, analyzed, or tested.',
      feedbackOkPt: 'Procedimento de análise reprodutível.',
      feedbackOkEn: 'Reproducible analysis procedure.',
      feedbackFixPt: 'Detalha o método de análise (ex.: temática, estatística, comparativa).',
      feedbackFixEn: 'Detail the analysis method (e.g., thematic, statistical).',
    }),
    etica: evaluateSimpleRubricItem({
      role: 'etica',
      locale,
      resolved: resolveItemText({ role: 'etica', taggedItems: extracted.taggedItems }),
      required: false,
      compassOnlyCap: cap,
      minWords: 10,
      maxWords: 160,
      pattern: /(consentiment|anonimat|confidencial|comissao|comite|etica|etica|privacidade|rgpd|lgpd|voluntari|sigilo|consent|anonym|confidential|ethics|committee|irb|privacy|voluntary)/,
      patternLabelPt: 'Aborda consentimento, anonimato ou ética',
      patternLabelEn: 'Covers consent, anonymity, or approval',
      patternOkPt: 'Salvaguardas éticas presentes.',
      patternOkEn: 'Ethical safeguards detected.',
      patternFixPt: 'Menciona consentimento livre, anonimato e confidencialidade.',
      patternFixEn: 'Mention informed consent, anonymity, and confidentiality.',
      feedbackOkPt: 'Aspetos éticos bem salvaguardados.',
      feedbackOkEn: 'Ethical considerations well addressed.',
      feedbackFixPt: 'Indica consentimento, sigilo ou parecer ético aplicável.',
      feedbackFixEn: 'State consent, confidentiality, or ethics approval.',
    }),
    'criterios-inclusao': evaluateSimpleRubricItem({
      role: 'criterios-inclusao',
      locale,
      resolved: resolveItemText({ role: 'criterios-inclusao', taggedItems: extracted.taggedItems }),
      required: false,
      compassOnlyCap: cap,
      minWords: 8,
      maxWords: 180,
      pattern: /(inclui|inclusao|selecionad|elegiv|publicad|revisad|idioma|periodo|20\d{2}|19\d{2}|includ|inclusion|eligib|selected|published|peer|language)/,
      patternLabelPt: 'Define regras claras de inclusão',
      patternLabelEn: 'Defines clear inclusion criteria',
      patternOkPt: 'Critérios de seleção detetados.',
      patternOkEn: 'Selection criteria detected.',
      patternFixPt: 'Especifica idioma, janela temporal, tipo de estudo ou perfil incluído.',
      patternFixEn: 'Specify language, timeframe, study type, or included profile.',
      feedbackOkPt: 'Critérios de inclusão claros.',
      feedbackOkEn: 'Clear inclusion criteria.',
      feedbackFixPt: 'Lista objetivamente o que entra na amostra ou revisão.',
      feedbackFixEn: 'List objective rules for what enters the study.',
    }),
    'criterios-exclusao': evaluateSimpleRubricItem({
      role: 'criterios-exclusao',
      locale,
      resolved: resolveItemText({ role: 'criterios-exclusao', taggedItems: extracted.taggedItems }),
      required: false,
      compassOnlyCap: cap,
      minWords: 8,
      maxWords: 180,
      pattern: /(exclui|exclusao|descart|duplicad|fora do|nao atend|incompleto|exclud|exclusion|discard|duplicate|outside|incomplete)/,
      patternLabelPt: 'Define regras claras de exclusão',
      patternLabelEn: 'Defines clear exclusion criteria',
      patternOkPt: 'Critérios de exclusão detetados.',
      patternOkEn: 'Exclusion rules detected.',
      patternFixPt: 'Indica o que foi descartado (ex.: duplicados, fora do período).',
      patternFixEn: 'Explain what was excluded (e.g., duplicates, out of scope).',
      feedbackOkPt: 'Critérios de exclusão objetivos.',
      feedbackOkEn: 'Objective exclusion criteria.',
      feedbackFixPt: 'Esclarece o que fica excluído para garantir transparência.',
      feedbackFixEn: 'Clarify exclusion rules for transparency.',
    }),
    'resultado-chave': evaluateSimpleRubricItem({
      role: 'resultado-chave',
      locale,
      resolved: resolveItemText({ role: 'resultado-chave', taggedItems: extracted.taggedItems }),
      required: false,
      compassOnlyCap: cap,
      minWords: 10,
      maxWords: 200,
      pattern: /(resultad|achad|evidenci|verific|observ|demonstr|revel|apont|destac|contraste|padrao|tendenc|\d+\s*%|finding|result|show|reveal|pattern|trend)/,
      patternLabelPt: 'Declara um achado concreto',
      patternLabelEn: 'States a concrete finding',
      patternOkPt: 'Achado principal identificado.',
      patternOkEn: 'Core finding identified.',
      patternFixPt: 'Resume o que os dados efetivamente mostraram sem adjetivos vagos.',
      patternFixEn: 'Summarize what the data actually showed.',
      feedbackOkPt: 'Resultado-chave objetivo.',
      feedbackOkEn: 'Objective key finding.',
      feedbackFixPt: 'Torna o achado mais concreto e verificável.',
      feedbackFixEn: 'Make the finding more concrete and verifiable.',
    }),
    'evidencia-dado': evaluateSimpleRubricItem({
      role: 'evidencia-dado',
      locale,
      resolved: resolveItemText({ role: 'evidencia-dado', taggedItems: extracted.taggedItems }),
      required: false,
      compassOnlyCap: cap,
      minWords: 8,
      maxWords: 220,
      pattern: /(\d+|tabela|figura|quadro|grafico|excerto|relato|depoiment|p\s*<|media|desvio|percent|%|table|figure|chart|excerpt|quote|mean|sd)/,
      patternLabelPt: 'Ancora-se em número, tabela, figura ou excerto',
      patternLabelEn: 'Anchored in number, table, figure, or excerpt',
      patternOkPt: 'Referência empírica/visual detetada.',
      patternOkEn: 'Empirical anchor detected.',
      patternFixPt: 'Junta um número, percentagem, tabela, figura ou excerto concreto.',
      patternFixEn: 'Add a figure, percentage, table, chart, or direct excerpt.',
      feedbackOkPt: 'Evidência concreta e auditável.',
      feedbackOkEn: 'Concrete, auditable evidence.',
      feedbackFixPt: 'Liga esta evidência a um dado, tabela ou excerto específico.',
      feedbackFixEn: 'Tie this evidence to a concrete data point or excerpt.',
    }),
    interpretacao: evaluateSimpleRubricItem({
      role: 'interpretacao',
      locale,
      resolved: resolveItemText({ role: 'interpretacao', taggedItems: extracted.taggedItems }),
      required: false,
      compassOnlyCap: cap,
      minWords: 12,
      maxWords: 240,
      pattern: /(suger|indica|signific|implic|corrobor|diverg|alinh|contrasta|explic|conforme|segundo|autores|literatura|suggest|indicat|impli|corroborat|diverg|align|contrast|explain|literature)/,
      patternLabelPt: 'Explica o significado e dialoga com autores',
      patternLabelEn: 'Explains meaning and connects to authors',
      patternOkPt: 'Leitura interpretativa detetada.',
      patternOkEn: 'Interpretive framing detected.',
      patternFixPt: 'Explica porque o achado ocorreu e se confirma ou contradiz a literatura.',
      patternFixEn: 'Explain why it happened and how it compares to literature.',
      feedbackOkPt: 'Interpretação madura e contextualizada.',
      feedbackOkEn: 'Mature, contextualized interpretation.',
      feedbackFixPt: 'Confronta o achado com outros autores e explica as causas prováveis.',
      feedbackFixEn: 'Compare the finding against cited authors and explain why.',
    }),
    'resposta-pergunta': evaluateSimpleRubricItem({
      role: 'resposta-pergunta',
      locale,
      resolved: resolveItemText({ role: 'resposta-pergunta', taggedItems: extracted.taggedItems }),
      required: false,
      compassOnlyCap: cap,
      minWords: 10,
      maxWords: 180,
      pattern: /(responde|resposta|conclui-se|verificou-se|constatou-se|em resposta|retomando|pergunta|objetivo|demonstr|answer|conclud|objective|research question|findings show)/,
      patternLabelPt: 'Responde diretamente à pergunta inicial',
      patternLabelEn: 'Directly answers the research question',
      patternOkPt: 'Resposta explícita à pergunta detetada.',
      patternOkEn: 'Direct answer detected.',
      patternFixPt: 'Começa por responder diretamente à pergunta de partida.',
      patternFixEn: 'Open by directly answering your research question.',
      secondaryPattern: questionRes.text
        ? new RegExp(
            Array.from(extractKeyTerms(questionRes.text))
              .slice(0, 4)
              .join('|') || '.+'
          )
        : undefined,
      secondaryLabelPt: 'Retoma conceitos da pergunta',
      secondaryLabelEn: 'Echoes terms from the question',
      secondaryDetailPt: 'Retoma pelo menos um conceito-chave da tua pergunta de partida.',
      secondaryDetailEn: 'Echo at least one core concept from your research question.',
      feedbackOkPt: 'Fecho coerente com a pergunta de partida.',
      feedbackOkEn: 'Closes the loop with the research question.',
      feedbackFixPt: 'Liga esta conclusão diretamente aos termos da pergunta inicial.',
      feedbackFixEn: 'Link this conclusion directly back to the initial question.',
    }),
    contribuicao: evaluateSimpleRubricItem({
      role: 'contribuicao',
      locale,
      resolved: resolveItemText({ role: 'contribuicao', taggedItems: extracted.taggedItems }),
      required: false,
      compassOnlyCap: cap,
      minWords: 10,
      maxWords: 180,
      pattern: /(contribu|aporta|avanca|original|inov|subsidi|utilidade|pratic|teoric|metodologic|politicas|gestores|docentes|contribut|advanc|original|novel|implicat|practition|policy)/,
      patternLabelPt: 'Explicita contributo teórico ou prático',
      patternLabelEn: 'States theoretical or practical contribution',
      patternOkPt: 'Contributo do trabalho explicitado.',
      patternOkEn: 'Contribution clearly articulated.',
      patternFixPt: 'Diz o que este trabalho acrescenta à área ou à prática.',
      patternFixEn: 'State what new insight or utility this work provides.',
      feedbackOkPt: 'Contribuição clara e defensável.',
      feedbackOkEn: 'Clear and defensible contribution.',
      feedbackFixPt: 'Mostra o que muda ou avança graças aos teus resultados.',
      feedbackFixEn: 'Highlight what advances thanks to your findings.',
    }),
    limitacoes: evaluateSimpleRubricItem({
      role: 'limitacoes',
      locale,
      resolved: resolveItemText({ role: 'limitacoes', taggedItems: extracted.taggedItems }),
      required: false,
      compassOnlyCap: cap,
      minWords: 10,
      pattern: /(limitac|restric|escassez|tamanho da amostra|recorte|prazo|vies|nao permit|generaliz|limit|constraint|sample size|cannot generalize)/,
      patternLabelPt: 'Limitações reconhecidas',
      patternLabelEn: 'Limitations acknowledged',
      patternOkPt: 'Limitação explícita detetada.',
      patternOkEn: 'Clear constraint or limitation detected.',
      patternFixPt: 'Reconhece pelo menos uma limitação real do estudo.',
      patternFixEn: 'Name at least one realistic constraint of your study.',
      secondaryPattern: /(futur|recomenda|proxim|suger|ampliar|aprofundar|future|recommend|next|expand|further)/,
      secondaryLabelPt: 'Sugere próximos passos ou estudos futuros',
      secondaryLabelEn: 'Suggests next steps / future work',
      secondaryDetailPt: 'Sugere 1 pista concreta para estudos futuros.',
      secondaryDetailEn: 'Close with 1 concrete suggestion for future work.',
      feedbackOkPt: 'Limitações honestas e bons próximos passos.',
      feedbackOkEn: 'Balanced limitations and next steps.',
      feedbackFixPt: 'Assume 1 limitação honesta e propõe estudos futuros.',
      feedbackFixEn: 'Acknowledge 1 constraint and suggest future studies.',
    }),
    recomendacao: evaluateSimpleRubricItem({
      role: 'recomendacao',
      locale,
      resolved: resolveItemText({ role: 'recomendacao', taggedItems: extracted.taggedItems }),
      required: false,
      compassOnlyCap: cap,
      minWords: 10,
      maxWords: 200,
      pattern: /(recomenda|suger|propoe|implementar|adotar|investir|priorizar|politica|acao|estrategia|futuros estudos|recommend|suggest|propos|implement|adopt|invest|priorit|policy|action|future)/,
      patternLabelPt: 'Ação ou recomendação concreta',
      patternLabelEn: 'Concrete recommendation or action',
      patternOkPt: 'Recomendação acionável detetada.',
      patternOkEn: 'Actionable recommendation detected.',
      patternFixPt: 'Formula quem deve agir e que medida prática adotar.',
      patternFixEn: 'Specify who should act and what practical step to take.',
      feedbackOkPt: 'Recomendação prática e bem dirigida.',
      feedbackOkEn: 'Practical and well-directed recommendation.',
      feedbackFixPt: 'Torna a recomendação acionável (quem, o quê e para quê).',
      feedbackFixEn: 'Make the recommendation actionable (who, what, why).',
    }),
  };

  // Core always-reported items + any optional item explicitly tagged in the document
  const coreItemRoles: ItemSemanticRole[] = [
    'problema',
    'pergunta-partida',
    'objetivo-geral',
    'objetivo-especifico',
    'hipotese',
    'justificativa',
    'limitacoes',
  ];
  const coreSet = new Set<ItemSemanticRole>(coreItemRoles);
  const allItems: ItemEvaluation[] = [...coreItemRoles.map((r) => evalByRole[r])];
  for (const role of ITEM_SEMANTIC_ROLES) {
    if (!coreSet.has(role) && evalByRole[role].source !== 'missing') {
      allItems.push(evalByRole[role]);
    }
  }

  // Separate Planning Score (strictly from compass readiness)
  const planningItems: number[] = [
    evaluateProblemItem(locale, { text: compass.problem, source: compass.problem.trim() ? 'explicit-text' : 'missing', paragraphIndex: null }, cap).score,
    evaluateResearchQuestionItem(locale, { text: compass.researchQuestion, source: compass.researchQuestion.trim() ? 'explicit-text' : 'missing', paragraphIndex: null }, compass.problem, cap).score,
    evaluateGeneralObjectiveItem(locale, { text: compass.generalObjective, source: compass.generalObjective.trim() ? 'explicit-text' : 'missing', paragraphIndex: null }, compass.researchQuestion, cap).score,
    evaluateSpecificObjectivesItem(locale, [], [], compassSpecifics, cap).source === 'missing'
      ? 0
      : Math.min(100, Math.round((compassSpecifics.filter((s) => s.trim()).length / 3) * 100)),
  ];
  if (hypRequired) {
    planningItems.push(
      evaluateHypothesisItem(locale, { text: compass.hypothesis, source: compass.hypothesis.trim() ? 'explicit-text' : 'missing', paragraphIndex: null }, true, compass.researchQuestion, cap).score
    );
  }
  const planningScore = averageScores(planningItems);

  // Layer 2: Evaluate each section (honoring calibration overrides!)
  const baseRequiredSpecs = getRequiredSectionRoles(projectConfig.mode, projectConfig.methodology);
  const sectionEvals: SectionEvaluation[] = [];

  const findSectionsForRole = (role: SectionSemanticRole) =>
    extracted.sections.filter((s) => s.matchedRoles.includes(role));

  for (const baseReq of baseRequiredSpecs) {
    const matched = findSectionsForRole(baseReq.role);
    const presentInDoc = matched.length > 0;
    const primary = matched[0] || null;
    const wordCount = matched.reduce((sum, s) => sum + s.wordCount, 0);
    const citationCount = matched.reduce((sum, s) => sum + s.citationCount, 0);
    const subsectionCount = matched.reduce((sum, s) => sum + s.subsectionCount, 0);
    const bodyText = matched.map((s) => s.bodyText).join(' ');
    const origin: SectionEvaluation['origin'] = !presentInDoc
      ? 'missing'
      : matched.some((s) => s.origin === 'explicit')
      ? 'explicit'
      : 'auto';

    const phaseKey = phaseKeyForSection(baseReq.role);
    const baseMinWords =
      baseReq.role === 'resumo'
        ? 150
        : baseReq.role === 'referencias'
        ? Math.max(15, thresholds.recommendedRefsMin * 8)
        : phaseKey
        ? thresholds.minWordsByPhase[phaseKey]
        : thresholds.minChapterWordsDefault;
    const baseMinCitations =
      baseReq.role === 'resumo' || baseReq.role === 'referencias' || baseReq.role === 'conclusao'
        ? 0
        : phaseKey
        ? thresholds.minCitationsByPhase[phaseKey]
        : 1;

    const eff = resolveEffectiveSectionTargets({
      role: baseReq.role,
      baseRequired: true,
      baseWeight: baseReq.weight,
      baseMinWords,
      baseMinCitations,
      calibration,
    });

    const criteria: CriterionCheck[] = [];
    const gates: RigorGate[] = [];
    let proseScore = 0;

    if (!presentInDoc) {
      criteria.push({
        id: 'section-present',
        label: en ? 'Section exists in document' : 'Secção presente no documento',
        passed: false,
        detail: en ? 'Add or explicitly tag this section.' : 'Adiciona ou etiqueta esta secção no editor.',
      });
    } else if (baseReq.role === 'resumo') {
      // Honor explicit `data-semantic-role="resumo"` section text directly!
      const localAbstract =
        matched.length > 0
          ? evaluateAbstractFromSectionText(locale, bodyText, true)
          : evaluateAbstractAudit(docHtml, locale);
      proseScore = localAbstract.readinessPct;
      criteria.push({
        id: 'abstract-length',
        label: en ? `Length (${localAbstract.targetMin}–${localAbstract.targetMax} words)` : `Extensão (${localAbstract.targetMin}–${localAbstract.targetMax} palavras)`,
        passed: localAbstract.wordCount >= localAbstract.targetMin && localAbstract.wordCount <= localAbstract.targetMax,
        detail: `${localAbstract.wordCount} ${en ? 'words' : 'palavras'}.`,
      });
      criteria.push({
        id: 'abstract-keywords',
        label: en ? 'Includes keywords' : 'Inclui palavras-chave',
        passed: localAbstract.hasKeywords,
        detail: localAbstract.hasKeywords
          ? en ? 'Keywords detected.' : 'Palavras-chave detetadas.'
          : en ? 'Add "Palavras-chave: ..."' : 'Adiciona “Palavras-chave: ...”',
      });
      for (const mv of localAbstract.moves) {
        criteria.push({
          id: `abstract-${mv.id}`,
          label: mv.label,
          passed: mv.detected,
          detail: mv.hint,
        });
      }
      if (gateToggles.sectionCaps && localAbstract.wordCount < 50) {
        const capVal = presetSpec.sectionCaps.shortAbstract;
        gates.push({
          id: 'short-abstract',
          cap: capVal,
          reason: en
            ? `Abstract too short (<50 words) — capped at ${capVal}%.`
            : `Resumo muito curto (<50 palavras) — teto ${capVal}%.`,
        });
      }
    } else if (baseReq.role === 'referencias') {
      const hasBodyLines = wordCount >= 10;
      const qtyRatio = Math.min(1, citations.length / Math.max(1, thresholds.recommendedRefsMin));
      proseScore = hasBodyLines ? Math.round(qtyRatio * 100) : Math.round(qtyRatio * 35);
      criteria.push({
        id: 'refs-rendered',
        label: en ? 'References rendered in text' : 'Referências listadas no texto',
        passed: hasBodyLines,
        detail: hasBodyLines
          ? `${wordCount} ${en ? 'words' : 'palavras'}.`
          : en ? 'Heading exists, but bibliography list is empty.' : 'O título existe, mas a lista de referências está vazia.',
      });
      criteria.push({
        id: 'refs-count',
        label: en ? `Target sources (${thresholds.recommendedRefsMin}+)` : `Meta de fontes (${thresholds.recommendedRefsMin}+)`,
        passed: citations.length >= thresholds.recommendedRefsMin,
        detail: `${citations.length} / ${thresholds.recommendedRefsMin}`,
      });
      if (gateToggles.sectionCaps && !hasBodyLines) {
        const capVal = presetSpec.sectionCaps.emptyRefs;
        gates.push({
          id: 'empty-refs',
          cap: capVal,
          reason: en
            ? `References list is empty — capped at ${capVal}%.`
            : `Lista de referências vazia — teto ${capVal}%.`,
        });
      }
    } else {
      const wordRatio = Math.min(1, wordCount / Math.max(1, eff.minWords));
      const citeRatio = eff.minCitations > 0 ? Math.min(1, citationCount / eff.minCitations) : 1;
      const moveCheck = sectionMoveCheck(baseReq.role, bodyText, locale);
      const moveScore = moveCheck ? (moveCheck.passed ? 1 : 0.15) : 1;
      const blockingErrors = report
        ? report.issues.filter(
            (iss) =>
              iss.severity === 'error' &&
              primary &&
              primary.endParagraphIndex >= primary.startParagraphIndex &&
              typeof iss.paragraphIndex === 'number' &&
              iss.paragraphIndex >= primary.startParagraphIndex &&
              iss.paragraphIndex <= primary.endParagraphIndex
          ).length
        : 0;

      const weighted =
        eff.minCitations > 0
          ? wordRatio * 0.55 + citeRatio * 0.25 + moveScore * 0.2
          : wordRatio * 0.72 + moveScore * 0.28;
      proseScore = Math.max(0, Math.round(weighted * 100) - blockingErrors * 10);

      criteria.push({
        id: 'word-depth',
        label: en ? `Depth (${wordCount}/${eff.minWords} body words)` : `Profundidade (${wordCount}/${eff.minWords} pal. corpo)`,
        passed: wordCount >= eff.minWords,
        detail: `${Math.round(wordRatio * 100)}% ${en ? 'of target minimum' : 'do mínimo calibrado'}.`,
      });
      if (eff.minCitations > 0) {
        criteria.push({
          id: 'citations-depth',
          label: en ? `Citations (${citationCount}/${eff.minCitations})` : `Citações (${citationCount}/${eff.minCitations})`,
          passed: citationCount >= eff.minCitations,
          detail:
            citationCount >= eff.minCitations
              ? en ? 'Adequate grounding.' : 'Fundamentação mínima atingida.'
              : en ? `Add ${eff.minCitations - citationCount} more citation(s).` : `Faltam ${eff.minCitations - citationCount} citação(ões).`,
        });
      }
      if (moveCheck) criteria.push(moveCheck);
      if (blockingErrors > 0) {
        criteria.push({
          id: 'blocking-errors',
          label: en ? 'No severe writing errors' : 'Sem erros graves',
          passed: false,
          detail: en ? `${blockingErrors} error(s) in this section.` : `${blockingErrors} erro(s) grave(s) nesta secção.`,
        });
      }

      if (gateToggles.sectionCaps) {
        if (wordCount < Math.round(eff.minWords * 0.25)) {
          const capVal = presetSpec.sectionCaps.under25;
          gates.push({
            id: 'under-25-depth',
            cap: capVal,
            reason: en
              ? `Below 25% of minimum depth (${wordCount}/${eff.minWords} words) — capped at ${capVal}%.`
              : `Abaixo de 25% do mínimo (${wordCount}/${eff.minWords} palavras) — teto ${capVal}%.`,
          });
        } else if (wordCount < Math.round(eff.minWords * 0.5)) {
          const capVal = presetSpec.sectionCaps.under50;
          gates.push({
            id: 'under-50-depth',
            cap: capVal,
            reason: en
              ? `Below 50% of minimum depth (${wordCount}/${eff.minWords} words) — capped at ${capVal}%.`
              : `Abaixo de 50% do mínimo (${wordCount}/${eff.minWords} palavras) — teto ${capVal}%.`,
          });
        }
        if (eff.minCitations > 0 && citationCount === 0) {
          const capVal = presetSpec.sectionCaps.noCitations;
          gates.push({
            id: 'no-citations',
            cap: capVal,
            reason: en
              ? `Missing citations in this section — capped at ${capVal}%.`
              : `Sem citações nesta secção — teto ${capVal}%.`,
          });
        }
      }
    }

    // Attach Layer 1 items belonging to this section (required + any explicitly tagged optional items!)
    const pushIfPresent = (arr: ItemEvaluation[], role: ItemSemanticRole) => {
      if (evalByRole[role].source !== 'missing') arr.push(evalByRole[role]);
    };

    const itemsForSection: ItemEvaluation[] = [];
    if (baseReq.role === 'resumo') {
      pushIfPresent(itemsForSection, 'palavras-chave');
    } else if (baseReq.role === 'introducao') {
      itemsForSection.push(
        evalByRole.problema,
        evalByRole['pergunta-partida'],
        evalByRole['objetivo-geral'],
        evalByRole['objetivo-especifico'],
        evalByRole.justificativa
      );
      pushIfPresent(itemsForSection, 'contexto');
      pushIfPresent(itemsForSection, 'lacuna');
      pushIfPresent(itemsForSection, 'tese');
      pushIfPresent(itemsForSection, 'delimitacao');

      if (
        gateToggles.sectionCaps &&
        presentInDoc &&
        (!isInDocumentBody(questionRes.source) || !isInDocumentBody(generalObjRes.source))
      ) {
        const capVal = presetSpec.sectionCaps.untaggedIntro;
        gates.push({
          id: 'untagged-intro-core',
          cap: capVal,
          reason: en
            ? `Tag Research Question and General Objective in text — capped at ${capVal}%.`
            : `Pergunta de Partida / Objetivo Geral sem etiqueta no texto — teto ${capVal}%.`,
        });
      }
    } else if (baseReq.role === 'metodologia') {
      if (hypRequired || hypRes.source !== 'missing') itemsForSection.push(evalByRole.hipotese);
      pushIfPresent(itemsForSection, 'amostra');
      pushIfPresent(itemsForSection, 'instrumento');
      pushIfPresent(itemsForSection, 'procedimento-analise');
      pushIfPresent(itemsForSection, 'etica');
      pushIfPresent(itemsForSection, 'criterios-inclusao');
      pushIfPresent(itemsForSection, 'criterios-exclusao');
    } else if (baseReq.role === 'resultados') {
      pushIfPresent(itemsForSection, 'resultado-chave');
      pushIfPresent(itemsForSection, 'evidencia-dado');
    } else if (baseReq.role === 'discussao') {
      pushIfPresent(itemsForSection, 'interpretacao');
      pushIfPresent(itemsForSection, 'evidencia-dado');
    } else if (baseReq.role === 'conclusao') {
      itemsForSection.push(evalByRole.limitacoes);
      pushIfPresent(itemsForSection, 'resposta-pergunta');
      pushIfPresent(itemsForSection, 'contribuicao');
      pushIfPresent(itemsForSection, 'recomendacao');
    }

    // Score only required items + any optional item present in doc/compass
    const scoredItems = itemsForSection.filter((i) => i.required || i.source !== 'missing');
    const itemsScore =
      scoredItems.length > 0 ? averageScores(scoredItems.map((i) => i.score)) : null;

    let rawScore = 0;
    if (presentInDoc) {
      rawScore =
        itemsScore !== null ? Math.round(proseScore * 0.55 + itemsScore * 0.45) : proseScore;
    }

    // Apply typed numeric caps strictly (NO string matching!)
    let score = rawScore;
    for (const g of gates) {
      score = Math.min(score, g.cap);
    }
    if (!presentInDoc) score = 0;

    sectionEvals.push({
      role: baseReq.role,
      label: getSemanticRoleLabel(baseReq.role, locale),
      heading: primary?.heading || null,
      origin,
      presentInDoc,
      required: eff.required,
      weight: eff.weight,
      wordCount,
      minWords: eff.minWords,
      citationCount,
      minCitations: eff.minCitations,
      proseScore,
      itemsScore,
      rawScore,
      score,
      status: classifySectionStatus(presentInDoc, score),
      gates,
      gatesTriggered: gates.map((g) => g.reason),
      criteria,
      items: itemsForSection,
      subsectionCount,
    });
  }

  // Cross-section coherence links (Layer 3)
  const introText = extracted.sections.filter((s) => s.matchedRoles.includes('introducao')).map((s) => s.bodyText).join(' ');
  const methodText = extracted.sections.filter((s) => s.matchedRoles.includes('metodologia')).map((s) => s.bodyText).join(' ');
  const resultsText = extracted.sections.filter((s) => s.matchedRoles.includes('resultados') || s.matchedRoles.includes('discussao')).map((s) => s.bodyText).join(' ');
  const conclText = extracted.sections.filter((s) => s.matchedRoles.includes('conclusao')).map((s) => s.bodyText).join(' ');

  const qToObjOverlap = computeTermOverlap(questionRes.text, generalObjRes.text);
  const objToMethodOverlap = computeTermOverlap(generalObjRes.text || introText, methodText);
  const resultsToConclOverlap = computeTermOverlap(resultsText || introText, conclText);

  const coherenceLinks: CoherenceLinkResult[] = [
    {
      id: 'q-obj',
      label: en ? 'Question ↔ General Objective' : 'Pergunta ↔ Objetivo Geral',
      score: Math.round(qToObjOverlap * 100),
      passed: qToObjOverlap >= 0.25,
      detail:
        qToObjOverlap >= 0.25
          ? en ? 'Aligned core terminology.' : 'Termos-chave alinhados.'
          : en ? 'Align question and general objective explicitly.' : 'Alinha os conceitos da pergunta e do objetivo geral.',
    },
    {
      id: 'obj-method',
      label: en ? 'Objective / Intro ↔ Methodology' : 'Objetivo / Intro ↔ Metodologia',
      score: Math.round(objToMethodOverlap * 100),
      passed: objToMethodOverlap >= 0.2,
      detail:
        objToMethodOverlap >= 0.2
          ? en ? 'Method connects to stated focus.' : 'Método ligado ao foco declarado.'
          : en ? 'Show how the method answers the stated goal.' : 'Mostra como o método responde ao objetivo.',
    },
    {
      id: 'res-concl',
      label: en ? 'Results / Intro ↔ Conclusion' : 'Resultados / Intro ↔ Conclusão',
      score: Math.round(resultsToConclOverlap * 100),
      passed: resultsToConclOverlap >= 0.2,
      detail:
        resultsToConclOverlap >= 0.2
          ? en ? 'Conclusion closes the loop.' : 'Conclusão retoma o que foi apresentado.'
          : en ? 'Anchor conclusion explicitly to your findings and initial question.' : 'Liga a conclusão aos resultados e à pergunta inicial.',
    },
  ];
  const coherenceScore = averageScores(coherenceLinks.map((c) => c.score));

  // Weighted roll-up across REQUIRED sections (missing required = 0!)
  const weightedSections = sectionEvals.filter((s) => s.required);
  const totalWeight = weightedSections.reduce((sum, s) => sum + s.weight, 0);
  const sectionsWeightedScore =
    totalWeight > 0
      ? Math.round(weightedSections.reduce((sum, s) => sum + s.score * s.weight, 0) / totalWeight)
      : 0;

  const nonBodyRoles = new Set<SectionSemanticRole>([
    'referencias',
    'anexo',
    'dedicatoria',
    'agradecimentos',
    'epigrafe',
    'lista-siglas',
    'glossario',
  ]);
  const totalBodyWords = extracted.sections
    .filter((s) => !nonBodyRoles.has(s.role))
    .reduce((sum, s) => sum + s.wordCount, 0);

  const manuscriptRawScore = Math.round(sectionsWeightedScore * 0.85 + coherenceScore * 0.15);
  let manuscriptScore = manuscriptRawScore;
  const globalGates: RigorGate[] = [];

  const volumeRatio = totalBodyWords / Math.max(1, effectiveGlobalMinWords);
  const missingRequiredSections = weightedSections
    .filter((s) => !s.presentInDoc || s.wordCount < 15)
    .map((s) => s.role);

  if (gateToggles.volumeCap) {
    if (volumeRatio < 0.15) {
      const capVal = presetSpec.volumeCaps.veryLow;
      globalGates.push({
        id: 'volume-very-low',
        cap: capVal,
        reason: en
          ? `Capped at ${capVal}%: body has ${totalBodyWords} of ${effectiveGlobalMinWords} target words.`
          : `Limitada a ${capVal}%: o corpo tem ${totalBodyWords} de ${effectiveGlobalMinWords} palavras alvo.`,
      });
    } else if (volumeRatio < 0.35) {
      const capVal = presetSpec.volumeCaps.low;
      globalGates.push({
        id: 'volume-low',
        cap: capVal,
        reason: en
          ? `Capped at ${capVal}%: manuscript is at ${Math.round(volumeRatio * 100)}% of target length.`
          : `Limitada a ${capVal}%: o manuscrito está em ${Math.round(volumeRatio * 100)}% da extensão alvo.`,
      });
    } else if (volumeRatio < 0.6) {
      const capVal = presetSpec.volumeCaps.mid;
      globalGates.push({
        id: 'volume-mid',
        cap: capVal,
        reason: en
          ? `Capped at ${capVal}%: manuscript is at ${Math.round(volumeRatio * 100)}% of target length.`
          : `Limitada a ${capVal}%: o manuscrito está em ${Math.round(volumeRatio * 100)}% da extensão alvo.`,
      });
    }
  }

  if (gateToggles.missingSectionsCap && missingRequiredSections.length >= 2) {
    const capVal = presetSpec.missingSectionsCap;
    globalGates.push({
      id: 'missing-required-sections',
      cap: capVal,
      reason: en
        ? `Capped at ${capVal}%: ${missingRequiredSections.length} required section(s) missing or empty.`
        : `Limitada a ${capVal}%: ${missingRequiredSections.length} secção(ões) obrigatória(s) em falta ou vazias.`,
    });
  }

  if (gateToggles.citationsCap && citations.length === 0 && projectConfig.mode !== 'relatorio-tecnico') {
    const capVal = presetSpec.noCitationsCap;
    globalGates.push({
      id: 'no-saved-references',
      cap: capVal,
      reason: en
        ? `Capped at ${capVal}%: no references saved in the library.`
        : `Limitada a ${capVal}%: nenhuma referência bibliográfica registada.`,
    });
  }

  for (const g of globalGates) {
    manuscriptScore = Math.min(manuscriptScore, g.cap);
  }

  const statusLabel =
    manuscriptScore >= 80
      ? en ? 'Solid manuscript' : 'Manuscrito sólido'
      : manuscriptScore >= 55
      ? en ? 'Developing draft' : 'Em desenvolvimento'
      : manuscriptScore >= 25
      ? en ? 'Early draft' : 'Rascunho inicial'
      : en ? 'Initial outline' : 'Esboço inicial';

  // Resolve active section under cursor (explicit role takes absolute priority!)
  const activeRole: SectionSemanticRole | null = precedingHeadingRole
    ? resolveEffectiveMatchedSectionRoles(precedingHeadingRole)[0]
    : precedingHeading.trim()
    ? inferSectionRolesFromHeading(
        precedingHeading,
        extracted.sections.map((s) => s.heading)
      )[0]
    : null;

  const activeSection =
    (activeRole && sectionEvals.find((s) => s.role === activeRole)) ||
    (precedingHeading.trim()
      ? sectionEvals.find(
          (s) => s.heading && fold(s.heading) === fold(precedingHeading)
        )
      : null) ||
    sectionEvals[0] ||
    null;

  return {
    locale,
    modeId: projectConfig.mode,
    preset: calibration?.preset || 'padrao',
    totalBodyWords,
    targetMinTotalWords: effectiveGlobalMinWords,
    totalCitations: citations.length,
    recommendedRefsMin: thresholds.recommendedRefsMin,
    planningScore,
    sectionsWeightedScore,
    coherenceScore,
    manuscriptRawScore,
    manuscriptScore,
    globalGates,
    globalGatesTriggered: globalGates.map((g) => g.reason),
    statusLabel,
    sections: sectionEvals,
    allItems,
    taggedEntries: extracted.taggedEntries,
    coherenceLinks,
    activeSection,
    activeSectionHeading: precedingHeading || activeSection?.heading || '',
    activeSectionOrigin: precedingHeadingRole
      ? 'explicit'
      : activeSection?.origin || 'missing',
    taggedSectionsCount: extracted.taggedSectionsCount,
    taggedItemsCount: extracted.taggedItemsCount,
    missingRequiredSections,
  };
}
