import type { CitationStyleId } from '../types/editor';

// ── Shared helpers ───────────────────────────────────────────────────────────

function foldAccents(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function toTitleCaseSurname(raw: string): string {
  const cleaned = raw.trim().replace(/,+$/, '');
  if (!cleaned) return '';
  // Preserve multi-part names like "Silva & Costa" or "Harvey et al."
  return cleaned
    .split(/(\s+)/)
    .map((part) => {
      if (!part.trim()) return part;
      const lower = part.toLowerCase();
      if (['e', 'de', 'da', 'do', 'das', 'dos', 'et', 'al.', '&'].includes(lower)) {
        return lower;
      }
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join('');
}

function toUpperSurname(raw: string): string {
  const cleaned = raw.trim().replace(/,+$/, '');
  if (!cleaned) return '';
  return cleaned
    .replace(/\bet\s+al\./gi, '__ETAL__')
    .toUpperCase()
    .replace(/__ETAL__/g, 'et al.');
}

function formatPage(raw: string): string {
  const cleaned = raw.trim().replace(/^p\.?\s*/i, '');
  if (!cleaned) return '';
  return cleaned.includes('-') || cleaned.includes('–') ? `pp. ${cleaned}` : `p. ${cleaned}`;
}

function stripHtmlBlock(block: string): string {
  return block
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

// ── 1. Apud (Secondary Citation) Builder ─────────────────────────────────────

export type ApudMode = 'parenthetical' | 'narrative';
export type ApudKind = 'indirect' | 'direct';

export interface ApudBuilderInput {
  originalAuthor: string;
  originalYear: string;
  originalPage?: string;
  sourceAuthor: string;
  sourceYear: string;
  sourcePage?: string;
  styleId: CitationStyleId;
  mode: ApudMode;
  kind: ApudKind;
}

export interface ApudBuilderResult {
  ready: boolean;
  formatted: string;
  html: string;
  ruleLabel: string;
  referenceReminder: string;
  missingPageWarning: string | null;
}

export function formatApudCitation(input: ApudBuilderInput): ApudBuilderResult {
  const origRaw = input.originalAuthor.trim();
  const origYear = input.originalYear.trim();
  const srcRaw = input.sourceAuthor.trim();
  const srcYear = input.sourceYear.trim();
  const origPg = input.kind === 'direct' ? formatPage(input.originalPage || '') : '';
  const srcPg = input.kind === 'direct' ? formatPage(input.sourcePage || '') : '';

  const isAbnt2002 = input.styleId === 'abnt-2002';
  const isAbnt2023 = input.styleId === 'abnt-2023';
  const isApa = input.styleId === 'apa-7' || input.styleId === 'apa-6';

  const ruleLabel = isAbnt2023
    ? 'ABNT Atual (NBR 10520:2023 — minúsculas nos parênteses)'
    : isAbnt2002
    ? 'ABNT Anterior (NBR 10520:2002 — CAIXA ALTA nos parênteses)'
    : isApa
    ? input.styleId === 'apa-6'
      ? 'APA 6.ª ed. (Legado — “como citado em”)'
      : 'APA 7.ª ed. (Atual — “como citado em”)'
    : 'Padrão autor-data (“apud”)';

  if (!origRaw || !origYear || !srcRaw || !srcYear) {
    return {
      ready: false,
      formatted: '',
      html: '',
      ruleLabel,
      referenceReminder: 'Preencha autor e ano das duas obras (original e lida) para gerar a citação.',
      missingPageWarning: null,
    };
  }

  const origNarrative = toTitleCaseSurname(origRaw);
  const origParen = isAbnt2002 ? toUpperSurname(origRaw) : toTitleCaseSurname(origRaw);
  const srcParen = isAbnt2002 ? toUpperSurname(srcRaw) : toTitleCaseSurname(srcRaw);

  const origDatePart = origPg ? `${origYear}, ${origPg}` : origYear;
  const srcDatePart = srcPg ? `${srcYear}, ${srcPg}` : srcYear;
  const connector = isApa ? ', como citado em ' : ' apud ';

  const formatted =
    input.mode === 'narrative'
      ? `${origNarrative} (${origDatePart}${connector}${srcParen}, ${srcDatePart})`
      : `(${origParen}, ${origDatePart}${connector}${srcParen}, ${srcDatePart})`;

  const missingPageWarning =
    input.kind === 'direct' && (!origPg || !srcPg)
      ? 'Em citação direta com apud, indique o número da página nas duas obras sempre que disponível.'
      : null;

  const referenceReminder = `Nas Referências finais, inclua apenas a obra efetivamente lida (${toTitleCaseSurname(srcRaw)}, ${srcYear}). Evite excesso de apud: prefira consultar o original.`;

  return {
    ready: true,
    formatted,
    html: escapeHtml(formatted),
    ruleLabel,
    referenceReminder,
    missingPageWarning,
  };
}

// ── 2. Plagiarism Types & Creative Commons Guide (ABNT Cartilha) ─────────────

export interface PlagiarismTypeItem {
  id: 'integral' | 'parcial' | 'conceitual';
  title: string;
  definition: string;
  avoidTip: string;
}

export const PLAGIARISM_TYPES_GUIDE: PlagiarismTypeItem[] = [
  {
    id: 'integral',
    title: 'Integral',
    definition: 'Cópia palavra por palavra de um texto inteiro (ou longos trechos) sem aspas nem fonte.',
    avoidTip: 'Use aspas ou recuo de citação direta e indique sempre Autor, ano e página.',
  },
  {
    id: 'parcial',
    title: 'Parcial (Mosaico)',
    definition: '“Colcha de retalhos” feita com frases de vários autores, mudando só 1 ou 2 sinónimos.',
    avoidTip: 'Reorganize a estrutura frasal e costure os autores com a sua própria análise.',
  },
  {
    id: 'conceitual',
    title: 'Conceitual',
    definition: 'Uso da ideia ou argumento de outro autor reescrito com palavras próprias, mas sem citá-lo.',
    avoidTip: 'Mesmo em paráfrase bem-feita, dê crédito à fonte original (Autor, ano).',
  },
];

export interface CreativeCommonsItem {
  code: string;
  name: string;
  commercialOk: boolean;
  derivativesOk: boolean;
  shareAlike: boolean;
  note: string;
}

export const CREATIVE_COMMONS_LICENSES: CreativeCommonsItem[] = [
  {
    code: 'CC BY',
    name: 'Atribuição',
    commercialOk: true,
    derivativesOk: true,
    shareAlike: false,
    note: 'Mais livre: permite reutilizar, adaptar e publicar comercialmente citando o autor.',
  },
  {
    code: 'CC BY-SA',
    name: 'Atribuição · Mesma Licença',
    commercialOk: true,
    derivativesOk: true,
    shareAlike: true,
    note: 'Permite adaptar e usar comercialmente se a obra derivada mantiver a mesma licença.',
  },
  {
    code: 'CC BY-ND',
    name: 'Atribuição · Sem Derivadas',
    commercialOk: true,
    derivativesOk: false,
    shareAlike: false,
    note: 'Permite redistribuir fielmente (sem modificar a figura/texto), citando o autor.',
  },
  {
    code: 'CC BY-NC',
    name: 'Atribuição · Não Comercial',
    commercialOk: false,
    derivativesOk: true,
    shareAlike: false,
    note: 'Permite adaptar para fins académicos/não comerciais, citando a fonte.',
  },
  {
    code: 'CC BY-NC-SA',
    name: 'Atribuição · Não Comercial · Mesma Licença',
    commercialOk: false,
    derivativesOk: true,
    shareAlike: true,
    note: 'Uso não comercial com adaptações sob a mesma licença CC BY-NC-SA.',
  },
  {
    code: 'CC BY-NC-ND',
    name: 'Atribuição · Não Comercial · Sem Derivadas',
    commercialOk: false,
    derivativesOk: false,
    shareAlike: false,
    note: 'Mais restritiva: só permite partilha integral sem fins comerciais nem edição.',
  },
];

// ── 3. Document Rigour Audit (Peterson Reading Ratio + Orphan Citations) ─────

export interface OrphanCitationItem {
  paragraphIndex: number; // 0-based among body paragraphs
  excerpt: string;
}

export interface ParagraphLengthAlert {
  paragraphIndex: number; // 0-based
  wordCount: number;
  kind: 'short' | 'long';
  excerpt: string;
}

export interface DocumentRigourReport {
  bodyWordCount: number;
  libraryCount: number;
  recommendedRefsMin: number;
  recommendedRefsMax: number;
  readingRatioStatus: 'ok' | 'low' | 'draft-short';
  readingRatioMessage: string;
  orphanCitations: OrphanCitationItem[];
  lengthAlerts: ParagraphLengthAlert[];
  apudCount: number;
  apudWarning: string | null;
}

const END_CITATION_REGEX =
  /\([A-ZÀ-Úa-zà-ú][^)]{1,60}\b(?:19|20)\d{2}[a-z]?(?:,\s*p{1,2}\.\s*\d+(?:[-–]\d+)?)?(?:\s+apud\s+[^)]+|\s+como\s+citado\s+em\s+[^)]+)?\)\s*\.?\s*$/;

export function auditDocumentRigour(
  docHtml: string,
  libraryCount: number
): DocumentRigourReport {
  // Split at Referências / References heading so bibliography entries aren't audited as prose
  const mainHtml = docHtml.split(/<h[1-3][^>]*>\s*(?:\d+[.\s-]*)?(?:refer[eê]ncias|bibliografia|references)\b/i)[0] || docHtml;

  const pMatches = mainHtml.match(/<p\b[^>]*>[\s\S]*?<\/p>/gi) || [];
  const paragraphs = pMatches
    .map((m) => stripHtmlBlock(m))
    .filter((txt) => txt.length > 0 && !/^\[.+\]$/.test(txt));

  const bodyWordCount = paragraphs.reduce(
    (sum, p) => sum + p.split(/\s+/).filter(Boolean).length,
    0
  );

  // Peterson Part 3: 5–10 sources per 1,000 words (minimum floor of 3 for drafts >= 300 words)
  const recommendedRefsMin = Math.max(2, Math.round((bodyWordCount / 1000) * 5));
  const recommendedRefsMax = Math.max(5, Math.round((bodyWordCount / 1000) * 10));

  let readingRatioStatus: DocumentRigourReport['readingRatioStatus'] = 'ok';
  let readingRatioMessage = '';

  if (bodyWordCount < 250) {
    readingRatioStatus = 'draft-short';
    readingRatioMessage = `Rascunho inicial (${bodyWordCount} palavras · ${libraryCount} fonte(s)). Referência prática: 5–10 fontes a cada 1.000 palavras.`;
  } else if (libraryCount < recommendedRefsMin) {
    readingRatioStatus = 'low';
    readingRatioMessage = `Densidade baixa: ${libraryCount} fonte(s) para ${bodyWordCount} palavras. Meta recomendada: ${recommendedRefsMin}–${recommendedRefsMax} fontes (5–10 / 1.000 pal.).`;
  } else {
    readingRatioStatus = 'ok';
    readingRatioMessage = `Equilíbrio adequado: ${libraryCount} fonte(s) para ${bodyWordCount} palavras (faixa Peterson: ${recommendedRefsMin}–${recommendedRefsMax}).`;
  }

  const orphanCitations: OrphanCitationItem[] = [];
  const lengthAlerts: ParagraphLengthAlert[] = [];

  paragraphs.forEach((p, idx) => {
    const words = p.split(/\s+/).filter(Boolean).length;

    // Paragraph length benchmark (Peterson Part 2: ~100–300 words; alert gently outside 30–280)
    if (words > 280) {
      lengthAlerts.push({
        paragraphIndex: idx,
        wordCount: words,
        kind: 'long',
        excerpt: `${p.slice(0, 72)}…`,
      });
    } else if (words < 28 && !END_CITATION_REGEX.test(p)) {
      lengthAlerts.push({
        paragraphIndex: idx,
        wordCount: words,
        kind: 'short',
        excerpt: p.length > 72 ? `${p.slice(0, 72)}…` : p,
      });
    }

    // Orphan citation check: paragraph ends directly with parenthetical citation after only 1 sentence or quote
    const endsWithCitation = END_CITATION_REGEX.test(p);
    if (endsWithCitation) {
      const sentenceCount = p
        .replace(/\bet\s+al\./gi, 'et al__')
        .replace(/\bp{1,2}\./gi, 'p__')
        .split(/(?<=[.!?])\s+/)
        .filter((s) => s.trim().length > 4).length;
      const isDirectQuoteEnding = /["”»]\s*\([^)]+\)\s*\.?\s*$/.test(p);
      if (sentenceCount <= 1 || isDirectQuoteEnding) {
        orphanCitations.push({
          paragraphIndex: idx,
          excerpt: p.length > 88 ? `${p.slice(0, 88)}…` : p,
        });
      }
    }
  });

  const plainBody = paragraphs.join(' ');
  const apudMatches = plainBody.match(/\b(?:apud|como citado em|as cited in)\b/gi) || [];
  const apudCount = apudMatches.length;
  const apudWarning =
    apudCount >= 3
      ? `Há ${apudCount} citações secundárias (“apud”). Sempre que possível, consulte e cite as fontes primárias.`
      : null;

  return {
    bodyWordCount,
    libraryCount,
    recommendedRefsMin,
    recommendedRefsMax,
    readingRatioStatus,
    readingRatioMessage,
    orphanCitations: orphanCitations.slice(0, 5),
    lengthAlerts: lengthAlerts.slice(0, 5),
    apudCount,
    apudWarning,
  };
}

// ── 4. Concision Workshop (Peterson 15–25% Trim) ─────────────────────────────

interface FillerRule {
  pattern: RegExp;
  label: string;
  replacement: string;
  matchText: string;
}

const PT_FILLER_RULES: FillerRule[] = [
  {
    pattern: /\ba fim de que\b/gi,
    matchText: 'a fim de que',
    label: 'a fim de que',
    replacement: 'para que',
  },
  {
    pattern: /\bem virtude do fato de que\b/gi,
    matchText: 'em virtude do fato de que',
    label: 'em virtude do fato de que',
    replacement: 'porque',
  },
  {
    pattern: /\bem virtude dos fatos mencionados,?\s*/gi,
    matchText: 'em virtude dos fatos mencionados',
    label: 'em virtude dos fatos mencionados',
    replacement: 'assim, ',
  },
  {
    pattern: /\bcom o objetivo de\b/gi,
    matchText: 'com o objetivo de',
    label: 'com o objetivo de',
    replacement: 'para',
  },
  {
    pattern: /\bno sentido de\b/gi,
    matchText: 'no sentido de',
    label: 'no sentido de',
    replacement: 'para',
  },
  {
    pattern: /\bpor meio de\b/gi,
    matchText: 'por meio de',
    label: 'por meio de',
    replacement: 'com',
  },
  {
    pattern: /\bpor meio do\b/gi,
    matchText: 'por meio do',
    label: 'por meio do',
    replacement: 'pelo',
  },
  {
    pattern: /\bpor meio da\b/gi,
    matchText: 'por meio da',
    label: 'por meio da',
    replacement: 'pela',
  },
  {
    pattern: /\b[eé]\s+importante destacar que\s+/gi,
    matchText: 'é importante destacar que',
    label: 'é importante destacar que',
    replacement: '',
  },
  {
    pattern: /\bvale ressaltar que\s+/gi,
    matchText: 'vale ressaltar que',
    label: 'vale ressaltar que',
    replacement: '',
  },
  {
    pattern: /\bno que diz respeito a[os]?\b/gi,
    matchText: 'no que diz respeito a',
    label: 'no que diz respeito a',
    replacement: 'quanto a',
  },
  {
    pattern: /\btendo em vista que\b/gi,
    matchText: 'tendo em vista que',
    label: 'tendo em vista que',
    replacement: 'pois',
  },
  {
    pattern: /\bde forma a\b/gi,
    matchText: 'de forma a',
    label: 'de forma a',
    replacement: 'para',
  },
  {
    pattern: /\bna medida em que\b/gi,
    matchText: 'na medida em que',
    label: 'na medida em que',
    replacement: 'pois',
  },
  {
    pattern: /\bcom vistas a\b/gi,
    matchText: 'com vistas a',
    label: 'com vistas a',
    replacement: 'para',
  },
];

export interface DetectedFiller {
  found: string;
  suggestion: string;
  count: number;
}

export interface ConcisionAnalysisResult {
  wordCount: number;
  targetMinWords: number; // -25%
  targetMaxWords: number; // -15%
  fillers: DetectedFiller[];
  tightenedText: string;
  tightenedWordCount: number;
  savedWords: number;
  savedPct: number;
  status: 'empty' | 'tight' | 'trimmable';
}

export function analyzeConcision(text: string): ConcisionAnalysisResult {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  const wordCount = cleaned ? cleaned.split(/\s+/).filter(Boolean).length : 0;

  if (wordCount === 0) {
    return {
      wordCount: 0,
      targetMinWords: 0,
      targetMaxWords: 0,
      fillers: [],
      tightenedText: '',
      tightenedWordCount: 0,
      savedWords: 0,
      savedPct: 0,
      status: 'empty',
    };
  }

  const targetMinWords = Math.max(1, Math.round(wordCount * 0.75));
  const targetMaxWords = Math.max(1, Math.round(wordCount * 0.85));

  const fillers: DetectedFiller[] = [];
  let tightened = cleaned;

  for (const rule of PT_FILLER_RULES) {
    const matches = cleaned.match(rule.pattern);
    if (matches && matches.length > 0) {
      fillers.push({
        found: rule.label,
        suggestion: rule.replacement.trim() || '(cortar abertura)',
        count: matches.length,
      });
      tightened = tightened.replace(rule.pattern, (m) => {
        const isCap = m[0] === m[0].toUpperCase() && m[0] !== m[0].toLowerCase();
        const rep = rule.replacement;
        if (!rep) return '';
        if (isCap) return rep.charAt(0).toUpperCase() + rep.slice(1);
        return rep;
      });
    }
  }

  tightened = tightened
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

  // Capitalize start if an opener was removed
  if (tightened) {
    tightened = tightened.charAt(0).toUpperCase() + tightened.slice(1);
  }

  const tightenedWordCount = tightened ? tightened.split(/\s+/).filter(Boolean).length : 0;
  const savedWords = Math.max(0, wordCount - tightenedWordCount);
  const savedPct = wordCount > 0 ? Math.round((savedWords / wordCount) * 100) : 0;

  return {
    wordCount,
    targetMinWords,
    targetMaxWords,
    fillers,
    tightenedText: tightened,
    tightenedWordCount,
    savedWords,
    savedPct,
    status: fillers.length > 0 ? 'trimmable' : 'tight',
  };
}

// ── 5. Theoretical Chapter 4-Block Scaffold (Modelo Capítulo Básico) ─────────

export interface ChapterScaffoldInput {
  concept: string;
  authorA?: string;
  authorB?: string;
}

export function buildTheoreticalChapterDraft(input: ChapterScaffoldInput): {
  ready: boolean;
  html: string;
  previewBlocks: { step: number; label: string; text: string }[];
} {
  const concept = input.concept.trim();
  if (!concept) {
    return { ready: false, html: '', previewBlocks: [] };
  }
  const a = input.authorA?.trim() || 'Autor A (ano)';
  const b = input.authorB?.trim() || 'Autor B (ano)';

  const previewBlocks = [
    {
      step: 1,
      label: 'Tópico frasal do subtítulo',
      text: `${concept} constitui um conceito central para compreender o problema analisado neste estudo, reunindo dimensões teóricas e práticas amplamente debatidas na literatura recente.`,
    },
    {
      step: 2,
      label: 'Base teórica (Autor A)',
      text: `Conforme ${a}, [apresente em paráfrase fiel a definição ou achado principal do primeiro autor, preservando o sentido original].`,
    },
    {
      step: 3,
      label: 'Diálogo crítico (Autor B + voz própria)',
      text: `Por outro lado, ${b} [indique convergência, complemento ou contraste]. Ao cruzar ambas as perspetivas, observa-se que [explique com as suas palavras o que isso significa para o seu objeto de estudo].`,
    },
    {
      step: 4,
      label: 'Síntese / ponte',
      text: `Portanto, a articulação entre essas contribuições fundamenta [indique como este subtítulo prepara o próximo tópico ou os procedimentos metodológicos].`,
    },
  ];

  const html =
    `<h2>${escapeHtml(concept)}</h2>` +
    previewBlocks.map((blk) => `<p>${escapeHtml(blk.text)}</p>`).join('');

  return { ready: true, html, previewBlocks };
}

export function isFoldedMatch(a: string, b: string): boolean {
  return foldAccents(a) === foldAccents(b);
}
