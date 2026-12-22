import { DEFAULT_WORK_MODES } from '../data/academicCatalog';
import type {
  DocumentMeta,
  ProjectConfig,
  UiLocale,
  WorkModeId,
} from '../types/editor';

export type EvolutionTargetModeId = 'monografia' | 'dissertacao' | 'tese';

export const EVOLUTION_TARGET_MODES: EvolutionTargetModeId[] = [
  'monografia',
  'dissertacao',
  'tese',
];

export type EvolutionSectionRole =
  | 'introducao'
  | 'referencial'
  | 'metodologia'
  | 'resultados'
  | 'discussao'
  | 'conclusao'
  | 'referencias'
  | 'apendice'
  | 'extra';

export interface ParsedProposalSection {
  heading: string;
  level: number;
  bodyHtml: string;
  wordCount: number;
  role: EvolutionSectionRole;
}

export interface EvolutionSectionMappingItem {
  targetHeading: string;
  role: EvolutionSectionRole;
  status: 'migrated' | 'new' | 'appendix';
  sourceHeadings: string[];
  wordCount: number;
}

export interface TenseConversionResult {
  html: string;
  replacementsCount: number;
}

export interface EvolutionPlanOptions {
  targetMode: EvolutionTargetModeId;
  targetTitle: string;
  convertFutureTense: boolean;
  moveScheduleToAppendix: boolean;
  locale?: UiLocale;
}

export interface EvolutionPlan {
  targetMode: EvolutionTargetModeId;
  targetModeLabel: string;
  targetTitle: string;
  mappings: EvolutionSectionMappingItem[];
  migratedSectionsCount: number;
  newSectionsCount: number;
  appendixIncluded: boolean;
  tenseReplacementsCount: number;
  evolvedHtml: string;
  preservedSummary: string[];
}

export interface PreEvolutionBackup {
  savedAt: number;
  sourceMode: WorkModeId;
  targetMode: EvolutionTargetModeId;
  meta: DocumentMeta;
  projectConfig: ProjectConfig;
  docHtml: string;
  scopeKey: string;
}

const PREFIX_EVOLUTION_BACKUP = 'scriptorium_v5_pre_evolve_';

function sanitizeScopeKey(scopeKey: string): string {
  return (scopeKey || 'standalone').replace(/[^a-zA-Z0-9_-]+/g, '_');
}

export function savePreEvolutionBackup(scopeKey: string, backup: PreEvolutionBackup): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(
      `${PREFIX_EVOLUTION_BACKUP}${sanitizeScopeKey(scopeKey)}`,
      JSON.stringify(backup)
    );
  } catch {
    // ignore quota errors
  }
}

export function loadPreEvolutionBackup(scopeKey: string): PreEvolutionBackup | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(`${PREFIX_EVOLUTION_BACKUP}${sanitizeScopeKey(scopeKey)}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PreEvolutionBackup>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof parsed.docHtml !== 'string' ||
      !parsed.meta ||
      !parsed.projectConfig
    ) {
      return null;
    }
    return parsed as PreEvolutionBackup;
  } catch {
    return null;
  }
}

export function clearPreEvolutionBackup(scopeKey: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(`${PREFIX_EVOLUTION_BACKUP}${sanitizeScopeKey(scopeKey)}`);
  } catch {
    // ignore storage errors
  }
}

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

function countWords(htmlOrText: string): number {
  const plain = stripTags(htmlOrText);
  if (!plain) return 0;
  return plain.split(/\s+/).filter(Boolean).length;
}

export function classifySectionRole(heading: string): EvolutionSectionRole {
  const h = foldAscii(heading);
  if (/\b(referencias?|bibliografia|references?|works cited)\b/.test(h)) return 'referencias';
  if (/\b(cronograma|orcamento|viabilidade|schedule|budget|timeline|gantt)\b/.test(h)) {
    return 'apendice';
  }
  if (
    /\b(introducao|tema|delimitacao|problema|justificac|justificativ|relevancia|objetivos?|hipoteses?|pressupostos?|introduction|background|problem|objectives?|hypothes)\b/.test(
      h
    )
  ) {
    return 'introducao';
  }
  if (
    /\b(metodologia|procedimentos|materiais|desenho|etica|consideracoes eticas|amostra|instrumentos|methods?|epistemolog|ethic)\b/.test(
      h
    )
  ) {
    return 'metodologia';
  }
  if (
    /\b(fundamentacao|referencial|enquadramento|revisao|estado da arte|marco teorico|quadro teorico|literature|theoretical|state of the art)\b/.test(
      h
    )
  ) {
    return 'referencial';
  }
  if (/\b(resultados?|achados?|estudo empirico|evidencias?|results?|findings?|empirical)\b/.test(h)) {
    return 'resultados';
  }
  if (/\b(discussao|analise|implicac|discussion)\b/.test(h)) return 'discussao';
  if (/\b(conclus|consideracoes finais|contributos?|conclusion)\b/.test(h)) return 'conclusao';
  return 'extra';
}

export function parseProposalSections(docHtml: string): ParsedProposalSection[] {
  const html = (docHtml || '').trim();
  if (!html) return [];

  const headingRegex = /<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi;
  const matches: { index: number; endIndex: number; level: number; heading: string }[] = [];
  let match: RegExpExecArray | null;
  while ((match = headingRegex.exec(html)) !== null) {
    const heading = stripTags(match[2]);
    if (!heading) continue;
    matches.push({
      index: match.index,
      endIndex: match.index + match[0].length,
      level: Number(match[1]) || 1,
      heading,
    });
  }

  if (matches.length === 0) {
    return [
      {
        heading: 'Introdução',
        level: 1,
        bodyHtml: html,
        wordCount: countWords(html),
        role: 'introducao',
      },
    ];
  }

  const minLevel = Math.min(...matches.map((m) => m.level));
  const topMatches = matches.filter((m) => m.level === minLevel);

  const out: ParsedProposalSection[] = [];
  const leading = html.slice(0, topMatches[0].index).trim();
  if (countWords(leading) > 0) {
    out.push({
      heading: 'Apresentação inicial',
      level: minLevel + 1,
      bodyHtml: leading,
      wordCount: countWords(leading),
      role: 'introducao',
    });
  }

  for (let i = 0; i < topMatches.length; i += 1) {
    const start = topMatches[i].endIndex;
    const end = i + 1 < topMatches.length ? topMatches[i + 1].index : html.length;
    const bodyHtml = html.slice(start, end).trim();
    out.push({
      heading: topMatches[i].heading,
      level: topMatches[i].level,
      bodyHtml,
      wordCount: countWords(bodyHtml),
      role: classifySectionRole(topMatches[i].heading),
    });
  }

  return out;
}

const SAFE_TENSE_RULES: [RegExp, string][] = [
  [/\bo\s+presente\s+projec?to\b/gi, 'o presente trabalho'],
  [/\beste\s+projec?to\b/gi, 'este trabalho'],
  [/\bpretende-se\s+analisar\b/gi, 'procurou-se analisar'],
  [/\bpretende-se\s+investigar\b/gi, 'procurou-se investigar'],
  [/\bpretende-se\s+avaliar\b/gi, 'procurou-se avaliar'],
  [/\bpretende-se\s+identificar\b/gi, 'procurou-se identificar'],
  [/\bpretende-se\s+compreender\b/gi, 'procurou-se compreender'],
  [/\bbusca-se\s+analisar\b/gi, 'procurou-se analisar'],
  [/\bespera-se\s+demonstrar\b/gi, 'procurou-se demonstrar'],
  [/\bespera-se\s+que\b/gi, 'verificou-se que'],
  [/\bser[áa]\s+realizad([oa]s?)\b/gi, 'foi realizad$1'],
  [/\bser[áa]\s+aplicad([oa]s?)\b/gi, 'foi aplicad$1'],
  [/\bser[áa]\s+conduzid([oa]s?)\b/gi, 'foi conduzid$1'],
  [/\bser[áa]\s+utilizad([oa]s?)\b/gi, 'foi utilizad$1'],
  [/\bser[áa]\s+adotad([oa]s?)\b/gi, 'foi adotad$1'],
  [/\bser[áa]\s+analisad([oa]s?)\b/gi, 'foi analisad$1'],
  [/\bser[ãa]o\s+realizad([oa]s?)\b/gi, 'foram realizad$1'],
  [/\bser[ãa]o\s+coletad([oa]s?)\b/gi, 'foram coletad$1'],
  [/\bser[ãa]o\s+recolhid([oa]s?)\b/gi, 'foram recolhid$1'],
  [/\bser[ãa]o\s+analisad([oa]s?)\b/gi, 'foram analisad$1'],
  [/\bser[ãa]o\s+aplicad([oa]s?)\b/gi, 'foram aplicad$1'],
  [/\bser[ãa]o\s+utilizad([oa]s?)\b/gi, 'foram utilizad$1'],
  [/\bser[ãa]o\s+entrevistad([oa]s?)\b/gi, 'foram entrevistad$1'],
  [/\bser[ãa]o\s+selecionad([oa]s?)\b/gi, 'foram selecionad$1'],
];

function preserveInitialCase(source: string, replacement: string): string {
  if (source.length > 0 && source[0] === source[0].toUpperCase() && source[0] !== source[0].toLowerCase()) {
    return replacement.charAt(0).toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

/**
 * Converts common Portuguese proposal-tense expressions (future/intention)
 * into finished report-tense expressions WITHOUT altering HTML tags,
 * citation attributes, or quoted direct citations ("..." / “...”).
 */
export function convertProposalTenseToReport(html: string): TenseConversionResult {
  if (!html) return { html: '', replacementsCount: 0 };

  let replacementsCount = 0;
  // Split into HTML tags vs text nodes; leave tags untouched
  const parts = html.split(/(<[^>]+>)/g);
  let insideDoubleQuote = false;

  const transformed = parts.map((segment) => {
    if (segment.startsWith('<') && segment.endsWith('>')) return segment;

    // Split inside text node around straight/curly quoted spans so direct quotes remain untouched
    const quoteChunks = segment.split(/([“”"])/g);
    return quoteChunks
      .map((chunk) => {
        if (chunk === '“') {
          insideDoubleQuote = true;
          return chunk;
        }
        if (chunk === '”') {
          insideDoubleQuote = false;
          return chunk;
        }
        if (chunk === '"') {
          insideDoubleQuote = !insideDoubleQuote;
          return chunk;
        }
        if (insideDoubleQuote) return chunk;

        let next = chunk;
        for (const [pattern, replacement] of SAFE_TENSE_RULES) {
          next = next.replace(pattern, (...args) => {
            const matched = String(args[0]);
            const resolved = replacement.replace(/\$(\d+)/g, (_, idx) => {
              const group = args[Number(idx)];
              return typeof group === 'string' ? group : '';
            });
            replacementsCount += 1;
            return preserveInitialCase(matched, resolved);
          });
        }
        return next;
      })
      .join('');
  });

  return {
    html: transformed.join(''),
    replacementsCount,
  };
}

function defaultPlaceholderForRole(
  role: EvolutionSectionRole,
  targetMode: EvolutionTargetModeId,
  locale: UiLocale
): string {
  const en = locale === 'en';
  if (role === 'resultados') {
    return en
      ? '[Present empirical findings objectively, using tables, figures, and citations from your sources.]'
      : '[Apresente os resultados obtidos de forma objetiva, articulando tabelas, gráficos e evidências recolhidas.]';
  }
  if (role === 'discussao') {
    return en
      ? '[Compare your results with the theoretical framework, evaluate hypotheses, and discuss limitations.]'
      : '[Confronte os resultados com o enquadramento teórico, avalie hipóteses/proposições e declare limitações.]';
  }
  if (role === 'conclusao') {
    return targetMode === 'tese'
      ? en
        ? '[Answer the central thesis question, highlight your original scientific contribution, and suggest future lines.]'
        : '[Responda à pergunta central, evidencie o contributo original ao conhecimento e indique linhas futuras.]'
      : en
        ? '[Answer your research question directly and summarize how each specific objective was achieved.]'
        : '[Responda diretamente à Pergunta de Partida e sintetize o cumprimento de cada objetivo específico.]';
  }
  if (role === 'referencias') {
    return en
      ? '[References cited in the text will be compiled here according to the chosen citation style.]'
      : '[As referências citadas no texto serão compiladas aqui segundo a norma escolhida.]';
  }
  return en
    ? '[Expand this chapter building on your research proposal.]'
    : '[Desenvolva esta secção com base no planeamento do seu projeto.]';
}

function getTargetSectionSpecs(
  targetMode: EvolutionTargetModeId
): { heading: string; roles: EvolutionSectionRole[]; primaryRole: EvolutionSectionRole }[] {
  const modeDef = DEFAULT_WORK_MODES.find((m) => m.id === targetMode);
  const headings = modeDef?.requiredSections || [
    'Introdução',
    'Enquadramento Teórico',
    'Metodologia',
    'Resultados e Discussão',
    'Conclusão',
    'Referências',
  ];

  return headings.map((heading) => {
    const primary = classifySectionRole(heading);
    const h = foldAscii(heading);
    // Combined chapter like "Apresentação e Discussão dos Resultados" or "Análise e Discussão dos Resultados"
    if (
      (h.includes('resultado') || h.includes('achado') || h.includes('analise')) &&
      h.includes('discuss')
    ) {
      return { heading, roles: ['resultados', 'discussao'], primaryRole: 'resultados' };
    }
    if (primary === 'referencial') {
      return { heading, roles: ['referencial', 'extra'], primaryRole: 'referencial' };
    }
    return { heading, roles: [primary], primaryRole: primary };
  });
}

function renderMergedBodies(sources: ParsedProposalSection[], mergeAsSubheadings: boolean): string {
  const blocks: string[] = [];
  for (const src of sources) {
    const cleanBody = src.bodyHtml.trim();
    const shouldAddSub = mergeAsSubheadings && sources.length > 1;
    if (shouldAddSub) {
      blocks.push(`<h2>${src.heading}</h2>`);
    }
    if (cleanBody) {
      blocks.push(cleanBody);
    } else if (shouldAddSub) {
      blocks.push('<p></p>');
    }
  }
  return blocks.join('\n');
}

export function buildEvolutionPlan(
  sourceHtml: string,
  options: EvolutionPlanOptions
): EvolutionPlan {
  const locale: UiLocale = options.locale || 'pt';
  const en = locale === 'en';
  const modeDef =
    DEFAULT_WORK_MODES.find((m) => m.id === options.targetMode) ||
    DEFAULT_WORK_MODES.find((m) => m.id === 'monografia')!;

  const parsed = parseProposalSections(sourceHtml);
  const specs = getTargetSectionSpecs(options.targetMode);
  const usedIndices = new Set<number>();

  const mappings: EvolutionSectionMappingItem[] = [];
  const htmlParts: string[] = [];

  for (const spec of specs) {
    const matched: ParsedProposalSection[] = [];
    parsed.forEach((sec, idx) => {
      if (usedIndices.has(idx)) return;
      if (sec.role === 'apendice') return;
      if (spec.roles.includes(sec.role)) {
        matched.push(sec);
        usedIndices.add(idx);
      }
    });

    htmlParts.push(`<h1>${spec.heading}</h1>`);
    if (matched.length > 0) {
      const merged = renderMergedBodies(
        matched,
        spec.primaryRole !== 'referencias' && matched.length > 1
      );
      htmlParts.push(merged || `<p>${defaultPlaceholderForRole(spec.primaryRole, options.targetMode, locale)}</p>`);
      const totalWords = matched.reduce((sum, s) => sum + s.wordCount, 0);
      mappings.push({
        targetHeading: spec.heading,
        role: spec.primaryRole,
        status: totalWords > 0 || spec.primaryRole === 'referencias' ? 'migrated' : 'new',
        sourceHeadings: matched.map((m) => m.heading),
        wordCount: totalWords,
      });
    } else {
      htmlParts.push(
        `<p>${defaultPlaceholderForRole(spec.primaryRole, options.targetMode, locale)}</p>`
      );
      mappings.push({
        targetHeading: spec.heading,
        role: spec.primaryRole,
        status: 'new',
        sourceHeadings: [],
        wordCount: 0,
      });
    }
  }

  // Gather schedule/budget/ethics or leftover custom sections into Appendix when toggled ON
  const appendixSources: ParsedProposalSection[] = [];
  parsed.forEach((sec, idx) => {
    if (usedIndices.has(idx)) return;
    if (sec.role === 'apendice' && !options.moveScheduleToAppendix) return;
    if (sec.wordCount === 0 && !sec.bodyHtml.trim()) return;
    appendixSources.push(sec);
    usedIndices.add(idx);
  });

  if (appendixSources.length > 0) {
    const appendixTitle = en
      ? 'Appendix A — Original Proposal Schedule and Viability'
      : 'Apêndice A — Cronograma e Elementos do Projeto Original';
    htmlParts.push(`<h1>${appendixTitle}</h1>`);
    htmlParts.push(renderMergedBodies(appendixSources, appendixSources.length > 1));
    mappings.push({
      targetHeading: appendixTitle,
      role: 'apendice',
      status: 'appendix',
      sourceHeadings: appendixSources.map((a) => a.heading),
      wordCount: appendixSources.reduce((sum, s) => sum + s.wordCount, 0),
    });
  }

  let evolvedHtml = htmlParts.join('\n');
  let tenseReplacementsCount = 0;
  if (options.convertFutureTense) {
    const converted = convertProposalTenseToReport(evolvedHtml);
    evolvedHtml = converted.html;
    tenseReplacementsCount = converted.replacementsCount;
  }

  return {
    targetMode: options.targetMode,
    targetModeLabel: modeDef.name,
    targetTitle: options.targetTitle.trim() || modeDef.shortName,
    mappings,
    migratedSectionsCount: mappings.filter((m) => m.status === 'migrated').length,
    newSectionsCount: mappings.filter((m) => m.status === 'new').length,
    appendixIncluded: appendixSources.length > 0,
    tenseReplacementsCount,
    evolvedHtml,
    preservedSummary: en
      ? ['Research Compass', 'References & inline citations', 'Reading notes', 'Idea Board & 20Q', 'Author metadata']
      : ['Bússola de pesquisa', 'Biblioteca e citações no texto', 'Fichas de leitura', 'Mural de Ideias e 20Q', 'Metadados da capa'],
  };
}
