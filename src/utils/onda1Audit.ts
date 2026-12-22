import type { CslReference, UiLocale, WorkModeId } from '../types/editor';
import { validateCitations } from './citations';
import { getAcademicModeThresholds } from './modeThresholds';

export type VoicePolicy = 'impersonal' | 'first-person-ok';
export type VoiceOverride = 'auto' | VoicePolicy;
export type WritingPhase = 'draft' | 'review';
export type LocationInTitlePolicy = 'allowed' | 'warn-generalizable';

export interface SmartAcademicProfile {
  modeId: WorkModeId;
  voicePolicy: VoicePolicy;
  voiceIsOverridden: boolean;
  locationInTitlePolicy: LocationInTitlePolicy;
  showPredatoryCheck: boolean;
  labelPt: string;
  labelEn: string;
}

export interface PredatorySignItem {
  id: string;
  labelPt: string;
  labelEn: string;
  hintPt: string;
  hintEn: string;
}

export interface PreDeliveryIssue {
  id: string;
  kind:
    | 'leaked-note'
    | 'mid-paragraph-narrative'
    | 'chart'
    | 'citation'
    | 'broken-citation'
    | 'punctuation-spacing'
    | 'skeleton-depth'
    | 'empty-references';
  severity: 'error' | 'warning' | 'info';
  title: string;
  detail: string;
  excerpt?: string;
  paragraphIndex?: number;
}

export interface PreDeliveryAuditReport {
  issues: PreDeliveryIssue[];
  leakedNoteCount: number;
  midParagraphCiteCount: number;
  chartIssueCount: number;
  citationErrorCount: number;
  citationWarnCount: number;
  predatoryCheckedCount: number;
  predatoryTotalCount: number;
  isClean: boolean;
}

export interface CalibratedStyleAlert {
  id: string;
  rule:
    | 'volpato-wordiness'
    | 'volpato-precision'
    | 'volpato-demonstrative'
    | 'volpato-stat-repeat'
    | 'volpato-city-test'
    | 'gil-vagueness'
    | 'hedging-missing'
    | 'hedging-excessive'
    | 'long-sentence';
  severity: 'warning' | 'info';
  ruleLabel: string;
  title: string;
  detail: string;
  excerpt?: string;
  paragraphIndex?: number;
  fixAction?: { label: string; find: string; replace: string };
}

/**
 * 8 warning signs adapted from Gilson Volpato (2015) to verify a journal before submission.
 * Checked = verified SAFE (user confirms the target journal does NOT show this red flag).
 */
export const PREDATORY_JOURNAL_SIGNS: PredatorySignItem[] = [
  {
    id: 'pred-spam-invite',
    labelPt: 'Não fui atraído por convite genérico por e-mail',
    labelEn: 'Not solicited via generic spam email',
    hintPt: 'Revistas predatórias elogiam trabalhos antigos e convidam para áreas fora do seu foco.',
    hintEn: 'Predatory journals flatter old papers and solicit off-topic submissions.',
  },
  {
    id: 'pred-peer-review-time',
    labelPt: 'Prazo de revisão por pares realista (semanas/meses)',
    labelEn: 'Realistic peer-review timeline (weeks/months)',
    hintPt: 'Desconfie de "aceitação garantida" ou revisão em poucos dias.',
    hintEn: 'Be wary of "guaranteed acceptance" or turnaround in just days.',
  },
  {
    id: 'pred-apc-transparent',
    labelPt: 'Taxas de publicação (APC) claras antes da submissão',
    labelEn: 'Publication fees (APC) disclosed upfront',
    hintPt: 'Sem cobranças surpresa apenas após a carta de aceite.',
    hintEn: 'No surprise invoices sent only after acceptance.',
  },
  {
    id: 'pred-indexing-verified',
    labelPt: 'Indexação confirmada diretamente na base (Scopus/SciELO/DOAJ)',
    labelEn: 'Indexing verified directly on Scopus/DOAJ/SciELO',
    hintPt: 'Não confie apenas nos logótipos exibidos no site da revista.',
    hintEn: 'Do not rely solely on badges shown on the journal homepage.',
  },
  {
    id: 'pred-editorial-board',
    labelPt: 'Corpo editorial verificável e ativo na área',
    labelEn: 'Verifiable, active editorial board',
    hintPt: 'Confirme afiliações institucionais e publicações reais dos editores.',
    hintEn: 'Check institutional affiliations and recent publications of editors.',
  },
  {
    id: 'pred-issn-address',
    labelPt: 'ISSN válido e contactos institucionais consistentes',
    labelEn: 'Valid ISSN and consistent publisher details',
    hintPt: 'Endereço físico real, e-mail de domínio próprio e políticas editoriais claras.',
    hintEn: 'Real address, domain email, and transparent editorial policies.',
  },
  {
    id: 'pred-metrics-real',
    labelPt: 'Métricas legítimas (JCR/SJR/CiteScore, não métricas falsas)',
    labelEn: 'Legitimate metrics (JCR/SJR/CiteScore)',
    hintPt: 'Desconfie de selos como "Global Impact Factor" ou "Universal Impact Factor".',
    hintEn: 'Watch out for counterfeit scores like "Global Impact Factor".',
  },
  {
    id: 'pred-recent-quality',
    labelPt: 'Artigos recentes com boa qualidade e sem erros graves',
    labelEn: 'Recent articles show solid editorial quality',
    hintPt: 'Abra 2 ou 3 artigos publicados e avalie revisão de texto, figuras e escopo.',
    hintEn: 'Inspect 2–3 recent articles for copyediting, figures, and scope fit.',
  },
];

const ARTICLE_MODES = new Set<WorkModeId>(['artigo-cientifico', 'tese-artigos']);

/**
 * Derives sensible academic defaults from the active document type.
 * Keeps UI simple: 1 document choice automatically configures voice, location check, and submission checklist.
 */
export function resolveAcademicProfileDefaults(
  modeId: WorkModeId,
  voiceOverride: VoiceOverride = 'auto'
): SmartAcademicProfile {
  const isArticle = ARTICLE_MODES.has(modeId);
  const autoVoice: VoicePolicy = isArticle ? 'first-person-ok' : 'impersonal';
  const voicePolicy: VoicePolicy =
    voiceOverride === 'auto' ? autoVoice : voiceOverride;

  return {
    modeId,
    voicePolicy,
    voiceIsOverridden: voiceOverride !== 'auto',
    locationInTitlePolicy: isArticle ? 'warn-generalizable' : 'allowed',
    showPredatoryCheck: isArticle,
    labelPt: isArticle
      ? 'Artigo Científico (IMRaD)'
      : 'Trabalho Académico (TCC / Dissertação / Tese)',
    labelEn: isArticle
      ? 'Scientific Article (IMRaD)'
      : 'Academic Thesis / Monograph',
  };
}

/**
 * Strips HTML blockquotes and inline quoted passages ("...", “...”, «...»)
 * so style/grammar heuristics never falsely flag quoted authors.
 */
export function stripQuotedSegments(input: string): string {
  if (!input) return '';
  let text = input
    .replace(/<blockquote\b[^>]*>[\s\S]*?<\/blockquote>/gi, ' ')
    .replace(/“[^”]{1,600}”/g, ' ')
    .replace(/«[^»]{1,600}»/g, ' ')
    .replace(/"[^"\n]{1,600}"/g, ' ');
  return text.replace(/\s+/g, ' ').trim();
}

function htmlToParagraphsPlain(docHtml: string): string[] {
  if (!docHtml) return [];
  const blockMatches = docHtml.match(/<(p|li)\b[^>]*>[\s\S]*?<\/\1>/gi) || [];
  return blockMatches
    .map((block) =>
      block
        .replace(/<blockquote\b[^>]*>[\s\S]*?<\/blockquote>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&quot;/gi, '"')
        .replace(/&#39;/gi, "'")
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .replace(/\s+/g, ' ')
        .trim()
    )
    .filter(Boolean);
}

function decodeHtmlAttr(raw: string): string {
  return raw
    .replace(/&quot;/gi, '"')
    .replace(/&#34;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&');
}

const TEMPORAL_CATEGORY_RE =
  /^\s*(?:1[89]\d{2}|20\d{2}|jan|fev|feb|mar|abr|apr|mai|may|jun|jul|ago|aug|set|sep|out|oct|nov|dez|dec|t[1-9]\d*|q[1-4]|s[1-9]\d*|sem(?:ana)?\s*\d+|m[eê]s\s*\d+|ano\s*\d+|dia\s*\d+|d\d+|h\d+|\d+(?:[.,]\d+)?\s*(?:%|s|ms|min|h|dias|meses|anos|mg|kg|cm|m|°c)?)\b/i;

function isSequentialOrTemporalCategories(categories: string[]): boolean {
  if (categories.length < 2) return true;
  const numericMatches = categories.filter((c) => /^\s*-?\d+(?:[.,]\d+)?\s*$/.test(c)).length;
  if (numericMatches === categories.length) return true;
  const temporalMatches = categories.filter((c) => TEMPORAL_CATEGORY_RE.test(c.trim())).length;
  return temporalMatches >= Math.ceil(categories.length * 0.65);
}

interface ParsedChartIssue {
  title: string;
  detail: string;
  severity: 'warning' | 'info';
}

/**
 * Inspects embedded chart specs (`data-spec="..."`) for Volpato's Barras vs. Linhas rule
 * and missing caption / source notes.
 */
export function auditEmbeddedCharts(docHtml: string, locale: UiLocale = 'pt'): ParsedChartIssue[] {
  const issues: ParsedChartIssue[] = [];
  if (!docHtml) return issues;

  const attrRegex = /data-spec="([^"]+)"/gi;
  let match: RegExpExecArray | null;
  let idx = 0;
  while ((match = attrRegex.exec(docHtml)) !== null) {
    idx += 1;
    try {
      const parsed = JSON.parse(decodeHtmlAttr(match[1])) as {
        kind?: string;
        title?: string;
        caption?: string;
        sourceNote?: string;
        categories?: string[];
      };
      const label = parsed.title?.trim() || parsed.caption?.trim() || (locale === 'en' ? `Chart ${idx}` : `Gráfico ${idx}`);

      if (
        parsed.kind === 'line' &&
        Array.isArray(parsed.categories) &&
        parsed.categories.length >= 2 &&
        !isSequentialOrTemporalCategories(parsed.categories)
      ) {
        issues.push({
          severity: 'warning',
          title:
            locale === 'en'
              ? `Line chart used for discrete categories (${label})`
              : `Gráfico de linha em categorias discretas (${label})`,
          detail:
            locale === 'en'
              ? 'Connecting unordered categories implies a false trend. Switch to a bar chart unless the X-axis is continuous or chronological.'
              : 'Ligar categorias sem ordem temporal cria uma tendência visual ilusória (regra de Volpato). Prefira gráfico de barras.',
        });
      }

      if (!parsed.caption?.trim() || !parsed.sourceNote?.trim()) {
        issues.push({
          severity: 'info',
          title:
            locale === 'en'
              ? `Incomplete legend or source note (${label})`
              : `Legenda ou fonte incompleta (${label})`,
          detail:
            locale === 'en'
              ? 'Ensure the figure has a self-explanatory caption and explicit source note.'
              : 'Garanta legenda autoexplicativa e indicação de fonte (ex.: "Fonte: elaborado pelo autor").',
        });
      }
    } catch {
      // Ignore malformed spec payloads safely
    }
  }
  return issues;
}

const LEAKED_NOTE_PATTERNS: Array<{ re: RegExp; labelPt: string; labelEn: string }> = [
  { re: /\b(?:TODO|FIXME|TBD|XXX)\b/, labelPt: 'Marca de rascunho', labelEn: 'Draft marker' },
  { re: /\?{3,}/, labelPt: 'Interrogações de pendência ("???")', labelEn: 'Pending question marks ("???")' },
  {
    re: /\b(?:perguntar|confirmar|checar|verificar)\s+(?:ao|com\s+o|com\s+a|este|esse|essa|o|a)\s+(?:orientador|coordenador|dado|n[uú]mero|fonte|ano|p[aá]gina|valor)/i,
    labelPt: 'Recado interno pendente',
    labelEn: 'Internal reminder note',
  },
  {
    re: /\[\s*(?:inserir|adicionar|completar|citar|ref|refer[eê]ncia|pend[eê]ncia|falta|verificar)[^\]]{0,60}\]/i,
    labelPt: 'Espaço reservado entre colchetes',
    labelEn: 'Bracketed placeholder',
  },
  {
    re: /\b(?:citar|colocar)\s+(?:aqui|depois|artigo|autor|fonte|fulano)\b/i,
    labelPt: 'Nota para inserir citação',
    labelEn: 'Note to add citation',
  },
];

// Matches narrative citation like "Silva (2020)" or "Silva e Costa (2020, p. 12)" or "Silva et al. (2021)"
const NARRATIVE_CITE_RE =
  /\b[A-ZÁÀÂÃÉÊÍÓÔÕÚÇ][a-záàâãéêíóôõúç]+(?:\s+(?:e|and|&)\s+[A-ZÁÀÂÃÉÊÍÓÔÕÚÇ][a-záàâãéêíóôõúç]+|\s+et\s+al\.)?\s*\(\s*(?:19|20)\d{2}[a-z]?(?:,\s*p{1,2}\.\s*\d+(?:[–-]\d+)?)?\s*\)/;

function splitSentences(paragraph: string): string[] {
  return paragraph
    .split(/(?<=[.!?])\s+(?=[A-ZÁÀÂÃÉÊÍÓÔÕÚÇ“"«(])/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

/**
 * Combined "Blindagem pré-entrega" audit run before export/submission.
 * Merges leaked draft notes, mid-paragraph narrative citation ambiguity, chart checks,
 * existing 1:1 citation/retraction checks, and predatory journal checklist status.
 */
export function runPreDeliveryAudit(params: {
  docHtml: string;
  library: CslReference[];
  modeId: WorkModeId;
  predatoryChecks?: Record<string, boolean>;
  locale?: UiLocale;
}): PreDeliveryAuditReport {
  const { docHtml, library, modeId, predatoryChecks = {}, locale = 'pt' } = params;
  const issues: PreDeliveryIssue[] = [];
  const paragraphs = htmlToParagraphsPlain(docHtml);
  let leakedNoteCount = 0;
  let midParagraphCiteCount = 0;

  // 1. Leaked internal notes
  paragraphs.forEach((p, idx) => {
    const clean = stripQuotedSegments(p);
    for (const pat of LEAKED_NOTE_PATTERNS) {
      const m = clean.match(pat.re);
      if (m) {
        leakedNoteCount += 1;
        issues.push({
          id: `pre-leak-${idx}-${m.index ?? 0}`,
          kind: 'leaked-note',
          severity: 'error',
          paragraphIndex: idx,
          excerpt: m[0],
          title:
            locale === 'en'
              ? `${pat.labelEn} found: "${m[0]}"`
              : `${pat.labelPt} detetada: "${m[0]}"`,
          detail:
            locale === 'en'
              ? 'Remove internal reminders or placeholders before submitting or exporting the manuscript.'
              : 'Remova lembretes internos ou marcações provisórias antes de exportar ou entregar o trabalho.',
        });
        break;
      }
    }

    // 2. Mid-paragraph narrative citation ambiguity
    // Only flag when there is at least 1 sentence before AND 1 sentence after the sentence containing the narrative citation
    const sentences = splitSentences(clean);
    if (sentences.length >= 3) {
      for (let sIdx = 1; sIdx < sentences.length - 1; sIdx += 1) {
        const m = sentences[sIdx].match(NARRATIVE_CITE_RE);
        if (m) {
          midParagraphCiteCount += 1;
          issues.push({
            id: `pre-midcite-${idx}-${sIdx}`,
            kind: 'mid-paragraph-narrative',
            severity: 'warning',
            paragraphIndex: idx,
            excerpt: m[0],
            title:
              locale === 'en'
                ? `Ambiguous mid-paragraph citation: ${m[0]}`
                : `Citação narrativa no meio do parágrafo: ${m[0]}`,
            detail:
              locale === 'en'
                ? 'Placing a narrative citation in the middle of a paragraph makes it unclear whether the next sentence still belongs to that author. Prefer closing the sentence with a parenthetical citation.'
                : 'No meio do parágrafo fica ambíguo se a frase seguinte ainda é do autor citado ou sua. Prefira fechar a ideia com citação entre parênteses.',
          });
          break;
        }
      }
    }
  });

  // 2b. Broken attribution (e.g. "Segundo ,", "Conforme ,", "de acordo com ,")
  // Parse <p> blocks while removing inline tags WITHOUT inserting synthetic spaces
  // so `<span>(Silva, 2024)</span>.` stays `(Silva, 2024).` and never triggers a false positive.
  const BROKEN_ATTRIBUTION_RE =
    /\b(?:segundo|conforme|de\s+acordo\s+com|consoante|para|apud|according\s+to)\s*[,;:]/i;
  const STRAY_PUNCT_SPACE_RE = /[^\s<]\s+([.,;:!?])(?=\s|$|["'»”)]|<)/;
  const rawParagraphBlocks = [...docHtml.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map((m) =>
    m[1]
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/\s{2,}/g, ' ')
      .trim()
  );
  const punctParagraphs = rawParagraphBlocks.length > 0 ? rawParagraphBlocks : paragraphs;
  punctParagraphs.forEach((cleanP, idx) => {
    const brokenMatch = cleanP.match(BROKEN_ATTRIBUTION_RE);
    if (brokenMatch) {
      issues.push({
        id: `pre-broken-cite-${idx}`,
        kind: 'broken-citation',
        severity: 'error',
        paragraphIndex: idx,
        excerpt: brokenMatch[0],
        title:
          locale === 'en'
            ? `Incomplete author attribution: "${brokenMatch[0]}"`
            : `Atribuição sem autor: "${brokenMatch[0]}"`,
        detail:
          locale === 'en'
            ? 'An author/source citation is missing after the introductory expression. Reinsert the reference chip or complete Author (Year).'
            : 'Falta o autor/obra após a expressão introdutória. Volte a inserir a citação ou indique Autor (Ano).',
      });
    }
    const spaceMatch = cleanP.match(STRAY_PUNCT_SPACE_RE);
    if (spaceMatch) {
      issues.push({
        id: `pre-punct-space-${idx}`,
        kind: 'punctuation-spacing',
        severity: 'warning',
        paragraphIndex: idx,
        excerpt: spaceMatch[0].trim(),
        title:
          locale === 'en'
            ? `Stray space before punctuation ("${spaceMatch[0].trim()}")`
            : `Espaço indevido antes de pontuação ("${spaceMatch[0].trim()}")`,
        detail:
          locale === 'en'
            ? 'Remove the extra space before the punctuation mark (this often happens if a citation chip was lost during copy-paste or typed before a dot).'
            : 'Remova o espaço antes do sinal de pontuação (comum quando falta uma citação perdida ao copiar/colar ou após inserir referência antes do ponto).',
      });
    }
  });

  // 2c. Multi-section academic depth & empty Referências check
  // Only evaluate when the HTML looks like a structured manuscript (>= 2 headings),
  // keeping single-paragraph unit snippets unaffected.
  const headingMatches = [...docHtml.matchAll(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi)];
  if (headingMatches.length >= 2) {
    const refHeadingIdx = headingMatches.findIndex((m) => {
      const t = m[2]
        .replace(/<[^>]+>/g, ' ')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
      return /\b(referencias|bibliografia|references|works cited)\b/.test(t);
    });
    if (refHeadingIdx >= 0) {
      const refStart = (headingMatches[refHeadingIdx].index ?? 0) + headingMatches[refHeadingIdx][0].length;
      const refEnd =
        refHeadingIdx + 1 < headingMatches.length
          ? headingMatches[refHeadingIdx + 1].index ?? docHtml.length
          : docHtml.length;
      const refWords = docHtml
        .slice(refStart, refEnd)
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .trim()
        .split(/\s+/)
        .filter(Boolean).length;
      if (refWords < 5) {
        issues.push({
          id: 'pre-empty-references',
          kind: 'empty-references',
          severity: 'warning',
          title:
            locale === 'en'
              ? 'References section is empty in the manuscript'
              : 'Secção de Referências vazia no manuscrito',
          detail:
            locale === 'en'
              ? 'Generate or insert the formatted bibliography under the References heading before delivering.'
              : 'Gere ou insira a lista formatada de referências sob o título Referências antes de entregar o trabalho.',
        });
      }
    }

    const th = getAcademicModeThresholds(modeId);
    const bodyHtmlWithoutRefs =
      refHeadingIdx >= 0
        ? docHtml.slice(0, headingMatches[refHeadingIdx].index ?? docHtml.length)
        : docHtml;
    const bodyWords = bodyHtmlWithoutRefs
      .replace(/<h[1-6][^>]*>[\s\S]*?<\/h[1-6]>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;

    if (th.isLongAcademic && bodyWords < th.skeletonMaxWords) {
      issues.push({
        id: 'pre-skeleton-depth',
        kind: 'skeleton-depth',
        severity: 'warning',
        title:
          locale === 'en'
            ? `Early skeleton (${bodyWords} / ${th.minTotalWords.toLocaleString('en-US')} min words)`
            : `Esqueleto inicial (${bodyWords} / ${th.minTotalWords.toLocaleString('pt-PT')} palavras mínimas)`,
        detail:
          locale === 'en'
            ? `This document is still far below the usual minimum depth for this work type (recommended starting reference: ~${th.minTotalWords.toLocaleString('en-US')} words).`
            : `O texto ainda está muito abaixo da extensão mínima habitual para este tipo de trabalho (referência orientadora: ~${th.minTotalWords.toLocaleString('pt-PT')} palavras).`,
      });
    }
    if (th.isLongAcademic && library.length < th.recommendedRefsMin) {
      issues.push({
        id: 'pre-low-references',
        kind: 'skeleton-depth',
        severity: 'warning',
        title:
          locale === 'en'
            ? `Few sources registered (${library.length} / ${th.recommendedRefsMin} recommended)`
            : `Poucas fontes registadas (${library.length} / ${th.recommendedRefsMin} recomendadas)`,
        detail:
          locale === 'en'
            ? 'Long academic works need a broader theoretical foundation with peer-reviewed and foundational sources.'
            : 'Trabalhos académicos longos exigem fundamentação bibliográfica mais ampla com obras de base e artigos revistos por pares.',
      });
    }
  }

  // 3. Embedded chart audit (Barras vs. Linhas + captions)
  const chartIssues = auditEmbeddedCharts(docHtml, locale);
  chartIssues.forEach((ci, idx) => {
    issues.push({
      id: `pre-chart-${idx}`,
      kind: 'chart',
      severity: ci.severity,
      title: ci.title,
      detail: ci.detail,
    });
  });

  // 4. Reuse existing 1:1 citation / retracted / apud audit (no duplicate logic)
  const citationIssues = validateCitations(docHtml, library);
  let citationErrorCount = 0;
  let citationWarnCount = 0;
  citationIssues.forEach((ci) => {
    if (ci.severity === 'error') citationErrorCount += 1;
    if (ci.severity === 'warning') citationWarnCount += 1;
    issues.push({
      id: `pre-${ci.id}`,
      kind: 'citation',
      severity: ci.severity,
      title: ci.title,
      detail: ci.detail,
    });
  });

  const predatoryTotalCount = PREDATORY_JOURNAL_SIGNS.length;
  const predatoryCheckedCount = PREDATORY_JOURNAL_SIGNS.filter((s) =>
    Boolean(predatoryChecks[s.id])
  ).length;

  const isArticle = ARTICLE_MODES.has(modeId);
  const blockingIssues = issues.filter((i) => i.severity === 'error' || i.severity === 'warning');

  return {
    issues,
    leakedNoteCount,
    midParagraphCiteCount,
    chartIssueCount: chartIssues.length,
    citationErrorCount,
    citationWarnCount,
    predatoryCheckedCount: isArticle ? predatoryCheckedCount : 0,
    predatoryTotalCount: isArticle ? predatoryTotalCount : 0,
    isClean: blockingIssues.length === 0,
  };
}

const VOLPATO_EXACT_FIXES: Array<{
  id: string;
  re: RegExp;
  replace: string;
  labelPt: string;
  labelEn: string;
  detailPt: string;
  detailEn: string;
  rule: 'volpato-wordiness' | 'volpato-precision';
}> = [
  {
    id: 'causou-aumento',
    re: /\bcausou\s+(?:um\s+)?aumento\b/i,
    replace: 'aumentou',
    labelPt: 'Prefira verbo direto ("aumentou")',
    labelEn: 'Prefer direct verb ("increased")',
    detailPt: 'Cortar palavras redundantes deixa a frase científica mais precisa e direta (Volpato).',
    detailEn: 'Cutting redundant words sharpens scientific prose (Volpato).',
    rule: 'volpato-wordiness',
  },
  {
    id: 'causou-reducao',
    re: /\bcausou\s+(?:uma\s+)?redu[cç][aã]o\b/i,
    replace: 'reduziu',
    labelPt: 'Prefira verbo direto ("reduziu")',
    labelEn: 'Prefer direct verb ("reduced")',
    detailPt: 'Substitua "causou uma redução" por "reduziu" para maior concisão (Volpato).',
    detailEn: 'Use a direct verb for clearer scientific prose.',
    rule: 'volpato-wordiness',
  },
  {
    id: 'e-importante-destacar',
    re: /\b[eé]\s+importante\s+(?:destacar|ressaltar|salientar|notar)\s+que\s+/i,
    replace: '',
    labelPt: 'Corte "é importante destacar que"',
    labelEn: 'Cut "it is important to highlight that"',
    detailPt: 'Não anuncie que algo é importante: apresente o facto diretamente e demonstre a sua relevância (Volpato).',
    detailEn: 'State the finding directly instead of announcing its importance.',
    rule: 'volpato-wordiness',
  },
  {
    id: 'corrobora',
    re: /\bcorrobora(m|r|ndo|da|do)?\b/i,
    replace: 'sustenta',
    labelPt: 'Prefira "sustenta" a "corrobora"',
    labelEn: 'Prefer simpler verb ("supports")',
    detailPt: 'Na redação científica clara, termos simples como "sustenta" ou "apoia" reduzem empolamento (Volpato).',
    detailEn: 'Simple words improve clarity and international readability.',
    rule: 'volpato-precision',
  },
  {
    id: 'prova-que',
    re: /\bprova(?:m)?\s+que\b/i,
    replace: 'indica que',
    labelPt: 'Use "evidência / indica" em vez de "prova"',
    labelEn: 'Use "evidence / indicates" instead of "proves"',
    detailPt: 'Na ciência empírica raramente se "prova" em definitivo; fale em evidências que sustentam ou indicam.',
    detailEn: 'Empirical research provides evidence rather than absolute proof.',
    rule: 'volpato-precision',
  },
];

const VAGUENESS_RE =
  /\b(recentemente|quase\s+todos|muitos\s+autores|grande\s+parte\s+dos|enorme(?:s)?|muito\s+pequen[oa]s?|provavelmente)\b/i;

const AMBIGUOUS_DEMO_START_RE =
  /^(Isso|Isto|Essa|Esse|Este|Esta)\s+(?:mostra|indica|demonstra|evidencia|faz|gera|ocorre|acontece|significa|[eé])\b/;

const EMPIRICAL_DATA_RE =
  /(?:\b\d+(?:[.,]\d+)?\s*%|\bp\s*[<>=]\s*0?[.,]\d+|\bn\s*=\s*\d+|\b(?:IC|RR|OR)\s*[:=]?\s*\d|\b(?:Tabela|Figura|Gr[aá]fico|Table|Figure)\s+\d)/i;

const STRONG_CLAIM_RE =
  /\b(?:estudos\s+mostram|pesquisas\s+indicam|sabe-se\s+que|a\s+maioria\s+dos|aumenta\s+significativamente|reduz\s+drasticamente|comprova|garante\s+que)\b/i;

const WEAK_HEDGE_RE =
  /\b(?:talvez|aparentemente|possivelmente|parece\s+sugerir|pode-se\s+talvez|aparenta\s+indicar)\b/gi;

const IN_TEXT_CITE_HINT_RE =
  /(?:\([^)]*(?:19|20)\d{2}[^)]*\)|\[\d+\]|\b(?:19|20)\d{2}[a-z]?\)|\b(?:segundo|conforme|de\s+acordo\s+com)\s+[A-ZÁÀÂÃÉÊÍÓÔÕÚÇ])/i;

const CITY_OR_LOCAL_ANCHOR_RE =
  /\b(?:no\s+munic[ií]pio\s+de|na\s+cidade\s+de|na\s+empresa|no\s+hospital|na\s+escola|na\s+universidade|em\s+(?:Luanda|Benguela|Huambo|Lobito|S[aã]o\s+Paulo|Rio\s+de\s+Janeiro|Bras[ií]lia|Lisboa|Porto|Coimbra|Maputo))\b/i;

const CONCLUSION_OR_DISCUSSION_RE =
  /\b(?:conclus[aã]o|conclus[oõ]es|considera[cç][oõ]es\s+finais|discuss[aã]o|conclusion|discussion)\b/i;

const STAT_SIG_RE = /\bestatisticamente\s+significativ[oa]s?\b/i;
const TABLE_FIG_REF_RE = /\b(?:Tabela|Figura|Gr[aá]fico|Table|Figure)\s+\d+/i;

/**
 * Calibrated offline style checks (Volpato + Gil + Double Hedging + City Test).
 * Automatically ignores quoted passages and respects active document profile and dismissed IDs.
 */
export function runCalibratedStyleChecks(params: {
  title: string;
  objective?: string;
  paragraphs: string[];
  headings?: string[];
  modeId: WorkModeId;
  voiceOverride?: VoiceOverride;
  dismissedIds?: Record<string, boolean>;
  locale?: UiLocale;
}): CalibratedStyleAlert[] {
  const {
    title,
    objective = '',
    paragraphs,
    headings = [],
    modeId,
    voiceOverride = 'auto',
    dismissedIds = {},
    locale = 'pt',
  } = params;

  const profile = resolveAcademicProfileDefaults(modeId, voiceOverride);
  const alerts: CalibratedStyleAlert[] = [];
  const push = (alert: CalibratedStyleAlert) => {
    if (!dismissedIds[alert.id]) {
      alerts.push(alert);
    }
  };

  // 1. Teste de "Mudar de Cidade/País" (Volpato) — ONLY in generalizable article modes
  if (profile.locationInTitlePolicy === 'warn-generalizable') {
    const titleCity = title.match(CITY_OR_LOCAL_ANCHOR_RE);
    const objCity = !titleCity ? objective.match(CITY_OR_LOCAL_ANCHOR_RE) : null;
    const hit = titleCity || objCity;
    if (hit) {
      push({
        id: 'onda1-city-test',
        rule: 'volpato-city-test',
        severity: 'info',
        ruleLabel: locale === 'en' ? 'Volpato · Scope test' : 'Volpato · Teste da cidade',
        title:
          locale === 'en'
            ? `Local anchor in ${titleCity ? 'title' : 'objective'}: "${hit[0].trim()}"`
            : `Localização específica no ${titleCity ? 'título' : 'objetivo'}: "${hit[0].trim()}"`,
        detail:
          locale === 'en'
            ? 'If the goal still holds in another city/country, consider moving the site name to Methods to keep the article generalizable.'
            : 'Se o objetivo continuaria válido noutra cidade ou instituição, considere mover o local para Métodos (artigo mais generalizável).',
        excerpt: hit[0].trim(),
      });
    }
  }

  const hasConclusionHeading = headings.some((h) => CONCLUSION_OR_DISCUSSION_RE.test(h));
  const seenExactFix = new Set<string>();
  let vaguenessCount = 0;
  let longSentenceCount = 0;
  let statRepeatCount = 0;

  paragraphs.forEach((rawP, idx) => {
    const clean = stripQuotedSegments(rawP);
    if (clean.length < 25) return;

    // 2. Volpato wordiness & lexical precision (1 alert per rule type to stay calm!)
    for (const rule of VOLPATO_EXACT_FIXES) {
      if (seenExactFix.has(rule.id)) continue;
      const m = clean.match(rule.re);
      if (m) {
        seenExactFix.add(rule.id);
        push({
          id: `onda1-volpato-${rule.id}-${idx}`,
          rule: rule.rule,
          severity: 'info',
          paragraphIndex: idx,
          ruleLabel: locale === 'en' ? 'Scientific clarity' : 'Clareza científica',
          title: locale === 'en' ? rule.labelEn : rule.labelPt,
          detail: locale === 'en' ? rule.detailEn : rule.detailPt,
          excerpt: m[0].trim(),
          fixAction: {
            label: locale === 'en' ? `Replace with "${rule.replace || '(cut)'}"` : rule.replace ? `Trocar por "${rule.replace}"` : 'Cortar expressão',
            find: m[0],
            replace: rule.replace,
          },
        });
      }
    }

    // 3. Repeated "estatisticamente significativo" alongside Figure/Table reference
    if (statRepeatCount < 1 && STAT_SIG_RE.test(clean) && TABLE_FIG_REF_RE.test(clean)) {
      statRepeatCount += 1;
      push({
        id: `onda1-stat-repeat-${idx}`,
        rule: 'volpato-stat-repeat',
        severity: 'info',
        paragraphIndex: idx,
        ruleLabel: locale === 'en' ? 'Volpato · Results' : 'Volpato · Resultados',
        title:
          locale === 'en'
            ? 'Avoid repeating "statistically significant" with table/figure'
            : 'Evite repetir "estatisticamente significativo" se já está na tabela/figura',
        detail:
          locale === 'en'
            ? 'Let the figure legend/asterisks report p-values and focus the text on the effect direction and magnitude.'
            : 'Deixe a indicação estatística na tabela/legenda e use o texto para explicar a direção e o sentido do efeito.',
      });
    }

    // 4. Ambiguous sentence-initial demonstrative ("Isso mostra...", "Este faz...")
    const sentences = splitSentences(clean);
    for (const s of sentences) {
      if (AMBIGUOUS_DEMO_START_RE.test(s)) {
        const hit = s.slice(0, 38);
        push({
          id: `onda1-demo-${idx}`,
          rule: 'volpato-demonstrative',
          severity: 'info',
          paragraphIndex: idx,
          ruleLabel: locale === 'en' ? 'Volpato · Cohesion' : 'Volpato · Coesão',
          title:
            locale === 'en'
              ? 'Standalone demonstrative at sentence start'
              : 'Demonstrativo solto no início da frase',
          detail:
            locale === 'en'
              ? 'Name the noun it refers to (e.g. "This reduction shows…") to avoid ambiguity.'
              : 'Especifique o substantivo retomado (ex.: "Essa redução demonstra…") para eliminar ambiguidade.',
          excerpt: `${hit}…`,
        });
        break;
      }
    }

    // 5. Gil anti-vagueza (max 2 alerts across document)
    if (vaguenessCount < 2) {
      const vm = clean.match(VAGUENESS_RE);
      if (vm) {
        vaguenessCount += 1;
        push({
          id: `onda1-vague-${idx}-${vm[0].toLowerCase().replace(/\s+/g, '_')}`,
          rule: 'gil-vagueness',
          severity: 'info',
          paragraphIndex: idx,
          ruleLabel: locale === 'en' ? 'Gil · Precision' : 'Gil · Precisão',
          title:
            locale === 'en'
              ? `Vague qualifier outside quotes: "${vm[0]}"`
              : `Termo vago fora de citação: "${vm[0]}"`,
          detail:
            locale === 'en'
              ? 'Replace imprecise adverbs/quantifiers with dates, ranges, percentages, or specific references when available.'
              : 'Sempre que possível, troque expressões imprecisas por período, percentagem, quantidade ou fonte específica.',
          excerpt: vm[0],
        });
      }
    }

    // 6. Smart double hedging
    const hasNumbers = EMPIRICAL_DATA_RE.test(clean);
    const hasCiteHint = IN_TEXT_CITE_HINT_RE.test(rawP);
    const isLikelyClosingSection =
      hasConclusionHeading && idx >= Math.max(1, paragraphs.length - 3);

    if (!hasCiteHint && !hasNumbers && STRONG_CLAIM_RE.test(clean)) {
      const cm = clean.match(STRONG_CLAIM_RE);
      push({
        id: `onda1-hedge-miss-${idx}`,
        rule: 'hedging-missing',
        severity: 'warning',
        paragraphIndex: idx,
        ruleLabel: locale === 'en' ? 'Evidence & caution' : 'Evidência & cautela',
        title:
          locale === 'en'
            ? 'Strong claim without source or data'
            : 'Afirmação forte sem fonte ou dado no parágrafo',
        detail:
          locale === 'en'
            ? 'Add a citation/data point, or soften the phrasing if it expresses a working interpretation.'
            : 'Se parecer dado, precisa de fonte; se for interpretação própria, suavize o tom ("sugere", "pode indicar").',
        excerpt: cm?.[0],
      });
    } else if (isLikelyClosingSection && hasNumbers) {
      const weakMatches = clean.match(WEAK_HEDGE_RE) || [];
      if (weakMatches.length >= 2) {
        push({
          id: `onda1-hedge-excess-${idx}`,
          rule: 'hedging-excessive',
          severity: 'info',
          paragraphIndex: idx,
          ruleLabel: locale === 'en' ? 'Volpato · Assertiveness' : 'Volpato · Assertividade',
          title:
            locale === 'en'
              ? 'Excessive hedging next to concrete data'
              : 'Cautela excessiva junto a dados concretos',
          detail:
            locale === 'en'
              ? 'You already report numbers/evidence here; avoid weakening supported conclusions with piled-up qualifiers ("maybe", "apparently").'
              : 'Este trecho já apresenta dados ou resultados. Evite enfraquecer a conclusão com excesso de "talvez / aparentemente".',
          excerpt: weakMatches.join(', '),
        });
      }
    }

    // 7. Calibrated long sentences (>32 words in Portuguese academic prose, skipping quotes)
    if (longSentenceCount < 2) {
      for (const s of sentences) {
        const words = s.split(/\s+/).filter(Boolean).length;
        if (words > 32) {
          longSentenceCount += 1;
          push({
            id: `onda1-long-${idx}`,
            rule: 'long-sentence',
            severity: 'info',
            paragraphIndex: idx,
            ruleLabel: locale === 'en' ? 'Readability' : 'Legibilidade',
            title:
              locale === 'en'
                ? `Long sentence (${words} words)`
                : `Frase longa (${words} palavras)`,
            detail:
              locale === 'en'
                ? 'Consider splitting this sentence into two shorter ones so the reader tracks the main idea effortlessly.'
                : 'Se não for uma enumeração ou citação, dividir em duas frases melhora a leitura e evita perda de foco.',
            excerpt: `${s.split(/\s+/).slice(0, 10).join(' ')}…`,
          });
          break;
        }
      }
    }
  });

  // Sort: warnings before info
  alerts.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'warning' ? -1 : 1));
  return alerts;
}

/**
 * Returns true if an existing issue from `writingAssistant.ts` should be suppressed
 * under the resolved voice policy (e.g., 1st person singular allowed in IMRaD articles).
 */
export function isIssueSuppressedByVoice(
  issueTitle: string,
  voicePolicy: VoicePolicy
): boolean {
  if (voicePolicy !== 'first-person-ok') return false;
  return /1[ªa]\s+pessoa\s+do\s+singular/i.test(issueTitle);
}

/**
 * Caps visible alerts to avoid overwhelming the author (default max 3 priority tips).
 */
export function capPriorityAlerts<T>(items: T[], maxVisible = 3): {
  visible: T[];
  hiddenCount: number;
} {
  if (items.length <= maxVisible) {
    return { visible: items, hiddenCount: 0 };
  }
  return {
    visible: items.slice(0, maxVisible),
    hiddenCount: items.length - maxVisible,
  };
}
