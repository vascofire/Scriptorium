import type { AcademicPhaseId, MethodologyId } from '../types/editor';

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

function splitSentences(text: string): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  // Keep abbreviations common in Portuguese academic prose together
  const protectedText = cleaned
    .replace(/\b(p|pp|ed|vol|n|fig|tab|et al|op|cit|apud|org|orgs|coord|dr|dra|prof|sr|sra)\./gi, '$1__DOT__')
    .replace(/(\d)\.(\d)/g, '$1__DOT__$2');
  return protectedText
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.replace(/__DOT__/g, '.').trim())
    .filter((s) => s.length >= 4);
}

function tokenizeWords(text: string): string[] {
  return foldAccents(text)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

// ── 1. TSAC Paragraph Workshop (Escrita em Blocos) ───────────────────────────

export type TsacBlockId = 'T' | 'S' | 'A' | 'C';

export interface TsacBlockStatus {
  id: TsacBlockId;
  label: string;
  present: boolean;
  hint: string;
  starter: string;
}

export interface TsacAnalysisResult {
  wordCount: number;
  sentenceCount: number;
  blocks: TsacBlockStatus[];
  presentCount: number;
  mosaicWarning: string | null;
  topicClicheWarning: string | null;
  summaryStatus: 'empty' | 'strong' | 'partial' | 'mosaic';
  recommendedStarter: string | null;
}

const CITATION_PATTERN =
  /(\([A-ZÀ-Úa-zà-ú][^)]{1,45}\b(?:19|20)\d{2}[a-z]?(?:,\s*p\.\s*\d+(?:[-–]\d+)?)?[^)]*\))|\b[A-ZÀ-Ú][a-zà-ú]+(?:\s+et\s+al\.)?\s*\((?:19|20)\d{2}[a-z]?(?:,\s*p\.\s*\d+)?\)|\b(segundo|conforme|de acordo com|para|aponta|afirma|destaca|corrobora|relata)\s+[A-ZÀ-Ú][a-zà-ú]+/i;

const EVIDENCE_DATA_PATTERN =
  /\b(\d+(?:[.,]\d+)?\s*%|\bp\s*[<=>]\s*0[.,]\d+|\bn\s*=\s*\d+|\bsegundo os dados|\bobservou-se|\bverificou-se|\beviden[cs]ia|\bdados mostram|\bfigura\s+\d+|\btabela\s+\d+|\bquadro\s+\d+)\b/i;

const ANALYSIS_CONNECTOR_PATTERN =
  /\b(isso (?:indica|sugere|evidencia|demonstra|significa|revela)|diante disso|nesse sentido|nota-se|percebe-se|cabe destacar|por outro lado|entretanto|contudo|todavia|no entanto|em contraste|diferentemente|ao analisar|essa (?:perspetiva|perspectiva|abordagem|relacao|assimetria|evidencia)|tal cenario|a partir disso|com isso|vale ressaltar|convem notar|em sintese)\b/i;

const CONCLUSION_CLOSER_PATTERN =
  /\b(portanto|assim|logo|desse modo|dessa forma|conclui-se|por conseguinte|em suma|por fim|em sintese|resulta que|reforca-se|sendo assim|diante do exposto|consequentemente|o que (?:exige|permite|aponta|favorece|confirma)|para as proximas|passo seguinte)\b/i;

const TOPIC_CLICHE_PATTERNS: { pattern: RegExp; label: string }[] = [
  { pattern: /^nos dias atuais\b|^atualmente\b/, label: '“Nos dias atuais” / “Atualmente”' },
  { pattern: /^desde os primordios\b|^desde a antiguidade\b/, label: '“Desde os primórdios”' },
  { pattern: /^sabe-se que\b|^e sabido que\b|^e de conhecimento geral\b/, label: '“Sabe-se que”' },
  { pattern: /^hoje em dia\b|^nos ultimos tempos\b/, label: '“Hoje em dia”' },
  { pattern: /^nao ha duvida(?:s)? que\b|^e inegavel que\b|^obviamente\b/, label: 'Abertura absoluta sem evidência' },
];

export function analyzeParagraphTsac(text: string): TsacAnalysisResult {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  const sentences = splitSentences(cleaned);
  const words = cleaned ? cleaned.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;

  if (wordCount === 0) {
    return {
      wordCount: 0,
      sentenceCount: 0,
      blocks: [
        {
          id: 'T',
          label: 'Tópico frasal',
          present: false,
          hint: 'Apresente em 1 frase clara a ideia central deste parágrafo.',
          starter: 'Um fator decisivo neste contexto consiste em ',
        },
        {
          id: 'S',
          label: 'Sustentação',
          present: false,
          hint: 'Apoie a afirmação com citação, dado ou evidência empírica.',
          starter: 'Segundo [Autor] ([Ano]), ',
        },
        {
          id: 'A',
          label: 'Argumentação',
          present: false,
          hint: 'Explique com as suas palavras o que o dado ou autor significa para o seu problema.',
          starter: 'Nesse sentido, essa evidência indica que ',
        },
        {
          id: 'C',
          label: 'Conclusão / Fecho',
          present: false,
          hint: 'Feche o bloco e ligue-o ao parágrafo seguinte.',
          starter: 'Portanto, reforça-se a necessidade de ',
        },
      ],
      presentCount: 0,
      mosaicWarning: null,
      topicClicheWarning: null,
      summaryStatus: 'empty',
      recommendedStarter: 'Um fator decisivo neste contexto consiste em ',
    };
  }

  const firstSentence = sentences[0] || cleaned;
  const firstFolded = foldAccents(firstSentence);
  const bodyFolded = foldAccents(cleaned);
  const lastSentence = sentences.length > 1 ? sentences[sentences.length - 1] : '';
  const lastFolded = foldAccents(lastSentence);

  // Check cliché opener on Topic Sentence
  const matchedCliche = TOPIC_CLICHE_PATTERNS.find((c) => c.pattern.test(firstFolded));
  const topicClicheWarning = matchedCliche
    ? `Evite abrir com ${matchedCliche.label}; vá direto ao conceito ou fenómeno central.`
    : null;

  const firstLooksLikeQuoteOnly = /^["“«]/.test(firstSentence.trim());
  const firstHasCitation = CITATION_PATTERN.test(firstSentence);
  const topicPresent =
    firstSentence.split(/\s+/).length >= 6 &&
    !firstLooksLikeQuoteOnly &&
    !(sentences.length === 1 && firstHasCitation && firstSentence.length > 90 && !ANALYSIS_CONNECTOR_PATTERN.test(bodyFolded));

  // Count how many sentences contain citations or direct quotes
  const citedSentences = sentences.filter(
    (s) => CITATION_PATTERN.test(s) || /["“«][^"”»]{20,}["”»]/.test(s)
  );
  const hasSupport =
    CITATION_PATTERN.test(cleaned) || EVIDENCE_DATA_PATTERN.test(bodyFolded);

  // Strip quoted segments to measure author's own argumentation
  const withoutQuotes = cleaned
    .replace(/["“«][^"”»]*["”»]/g, ' ')
    .replace(/\([^)]*\d{4}[^)]*\)/g, ' ');
  const ownWords = withoutQuotes.split(/\s+/).filter(Boolean).length;
  const hasAnalysisMarker = ANALYSIS_CONNECTOR_PATTERN.test(bodyFolded);
  const hasArgumentation =
    (sentences.length >= 2 && ownWords >= 16 && (hasAnalysisMarker || citedSentences.length < sentences.length)) ||
    (hasAnalysisMarker && ownWords >= 12);

  const hasConclusion =
    sentences.length >= 2 && CONCLUSION_CLOSER_PATTERN.test(lastFolded);

  // Mosaic plagiarism / collage warning (ABNT Cartilha: sequência de citações sem costura própria)
  let mosaicWarning: string | null = null;
  if (
    (sentences.length >= 2 && citedSentences.length === sentences.length && !hasAnalysisMarker) ||
    (wordCount >= 35 && ownWords / wordCount < 0.35 && hasSupport)
  ) {
    mosaicWarning =
      'Risco de parágrafo-mosaico: há excesso de transcrição/citação sem análise própria ligando as ideias. Explique com as suas palavras o que as fontes mostram.';
  }

  const blocks: TsacBlockStatus[] = [
    {
      id: 'T',
      label: 'Tópico frasal',
      present: topicPresent,
      hint: topicPresent
        ? 'Ideia central apresentada na abertura.'
        : 'Abra com 1 frase de autoria própria (sem aspas) anunciando a ideia do parágrafo.',
      starter: 'Um aspeto central para compreender este problema reside em ',
    },
    {
      id: 'S',
      label: 'Sustentação',
      present: hasSupport,
      hint: hasSupport
        ? 'Apoiado em fonte, autor ou evidência numérica.'
        : 'Inclua uma citação indireta, dado ou referência que sustente a afirmação.',
      starter: 'Conforme [Autor] ([Ano]), ',
    },
    {
      id: 'A',
      label: 'Argumentação',
      present: hasArgumentation,
      hint: hasArgumentation
        ? 'Análise própria presente após/entre as evidências.'
        : 'Não termine apenas com a citação: interprete, compare ou relacione com o seu objetivo.',
      starter: 'Diante desse dado, observa-se que ',
    },
    {
      id: 'C',
      label: 'Conclusão / Fecho',
      present: hasConclusion,
      hint: hasConclusion
        ? 'Fecho ou transição identificada no final.'
        : 'Encerre resumindo a implicação do bloco para o próximo parágrafo.',
      starter: 'Portanto, essa relação reforça que ',
    },
  ];

  const presentCount = blocks.filter((b) => b.present).length;
  const firstMissing = blocks.find((b) => !b.present) || null;
  const summaryStatus: TsacAnalysisResult['summaryStatus'] = mosaicWarning
    ? 'mosaic'
    : presentCount >= 4
    ? 'strong'
    : 'partial';

  return {
    wordCount,
    sentenceCount: sentences.length,
    blocks,
    presentCount,
    mosaicWarning,
    topicClicheWarning,
    summaryStatus,
    recommendedStarter: firstMissing?.starter ?? null,
  };
}

// ── 2. Section Verb Tense Checker (AJE Guide, PT-adapted) ────────────────────

export interface SectionVerbTenseReport {
  phaseId: AcademicPhaseId;
  recommendedLabel: string;
  rationale: string;
  status: 'ok' | 'check' | 'empty';
  flaggedExamples: string[];
  tip: string;
}

const TENSE_GUIDE_BY_PHASE: Record<
  AcademicPhaseId,
  { recommendedLabel: string; rationale: string; avoidRegex?: RegExp; avoidHint?: string }
> = {
  introducao: {
    recommendedLabel: 'Presente (factos) + Pretérito (estudos prévios)',
    rationale: 'Use o presente para verdades aceites e o pretérito perfeito/composto para achados anteriores.',
    avoidRegex: /\b(neste trabalho analisaremos|vamos mostrar|irei demonstrar|sera comprovado que)\b/i,
    avoidHint: 'Em versões finais, prefira presente objetivo (“este estudo analisa”) em vez de futuro promissório.',
  },
  referencial: {
    recommendedLabel: 'Pretérito perfeito / Presente histórico',
    rationale: 'Relate o que autores encontraram no passado (“demonstrou”) e conceitos vigentes no presente (“define”).',
  },
  metodologia: {
    recommendedLabel: 'Pretérito perfeito (passado)',
    rationale: 'Descreva procedimentos já executados no passado (“foram aplicadas”, “coletou-se”, “analisaram-se”).',
    avoidRegex: /\b(sera(?:o)?\s+(?:aplicad|coletad|recolhid|analisad|entrevistad|realizad|avaliad)|iremos\s+(?:aplicar|coletar|recolher|analisar)|vai\s+ser\s+(?:aplicad|analisad)|pretende-se\s+(?:aplicar|coletar))\w*/i,
    avoidHint: 'Em relatório/artigo concluído, substitua verbos no futuro pelo pretérito (“foi aplicado”, “coletaram-se”). Se ainda for projeto de pesquisa, manter no futuro é adequado.',
  },
  resultados: {
    recommendedLabel: 'Pretérito (achados) + Presente (figuras/tabelas)',
    rationale: 'Narre o que foi encontrado no passado (“observou-se queda”) e cite quadros/gráficos no presente (“a Tabela 1 mostra”).',
    avoidRegex: /\b(sera(?:o)?\s+(?:observad|encontrad|apresentad)|iremos\s+apresentar)\w*/i,
    avoidHint: 'Evite futuro na secção de Resultados: apresente os achados no passado e referências visuais no presente.',
  },
  discussao: {
    recommendedLabel: 'Pretérito (dados próprios) + Presente (interpretação)',
    rationale: 'Retome dados específicos no passado (“este estudo observou”) e generalize conclusões no presente (“os resultados indicam”).',
  },
  conclusao: {
    recommendedLabel: 'Presente (conclusões) + Futuro (trabalhos futuros)',
    rationale: 'Use o presente para responder ao objetivo (“conclui-se que”) e futuro apenas para recomendações futuras.',
  },
};

export function checkSectionVerbTense(
  phaseId: AcademicPhaseId,
  text: string
): SectionVerbTenseReport {
  const guide = TENSE_GUIDE_BY_PHASE[phaseId];
  const cleaned = text.trim();
  if (!cleaned) {
    return {
      phaseId,
      recommendedLabel: guide.recommendedLabel,
      rationale: guide.rationale,
      status: 'empty',
      flaggedExamples: [],
      tip: guide.rationale,
    };
  }

  if (!guide.avoidRegex) {
    return {
      phaseId,
      recommendedLabel: guide.recommendedLabel,
      rationale: guide.rationale,
      status: 'ok',
      flaggedExamples: [],
      tip: guide.rationale,
    };
  }

  const folded = foldAccents(cleaned);
  const globalRx = new RegExp(guide.avoidRegex.source, 'gi');
  const matches = new Set<string>();
  let m: RegExpExecArray | null;
  while ((m = globalRx.exec(folded)) !== null) {
    matches.add(m[0]);
    if (matches.size >= 3) break;
  }

  if (matches.size > 0) {
    return {
      phaseId,
      recommendedLabel: guide.recommendedLabel,
      rationale: guide.rationale,
      status: 'check',
      flaggedExamples: Array.from(matches),
      tip: guide.avoidHint || guide.rationale,
    };
  }

  return {
    phaseId,
    recommendedLabel: guide.recommendedLabel,
    rationale: guide.rationale,
    status: 'ok',
    flaggedExamples: [],
    tip: `Alinhado ao padrão esperado: ${guide.recommendedLabel.toLowerCase()}.`,
  };
}

// ── 3. Sample Size Calculator (Cochran finite & infinite population) ─────────

export type ConfidenceLevel = 90 | 95 | 99;

export interface SampleSizeInput {
  populationSize: number | null; // null or <= 0 => infinite population
  confidenceLevel: ConfidenceLevel;
  marginOfErrorPct: number; // e.g., 5 for 5%
  proportionPct?: number; // default 50 (conservative maximum variance)
}

export interface SampleSizeResult {
  valid: boolean;
  sampleSize: number;
  infiniteSampleSize: number;
  zScore: number;
  isFinite: boolean;
  errorMessage: string | null;
  formulaSummary: string;
  methodologyHtml: string;
}

const Z_SCORES: Record<ConfidenceLevel, number> = {
  90: 1.645,
  95: 1.96,
  99: 2.576,
};

export function calculateSampleSize(input: SampleSizeInput): SampleSizeResult {
  const z = Z_SCORES[input.confidenceLevel] ?? 1.96;
  const e = input.marginOfErrorPct / 100;
  const p = (input.proportionPct ?? 50) / 100;

  if (!Number.isFinite(e) || e <= 0 || e >= 0.5) {
    return {
      valid: false,
      sampleSize: 0,
      infiniteSampleSize: 0,
      zScore: z,
      isFinite: false,
      errorMessage: 'Informe uma margem de erro entre 0,5% e 49%.',
      formulaSummary: '',
      methodologyHtml: '',
    };
  }
  if (!Number.isFinite(p) || p <= 0 || p >= 1) {
    return {
      valid: false,
      sampleSize: 0,
      infiniteSampleSize: 0,
      zScore: z,
      isFinite: false,
      errorMessage: 'A proporção esperada deve estar entre 1% e 99%.',
      formulaSummary: '',
      methodologyHtml: '',
    };
  }

  const n0Raw = (z * z * p * (1 - p)) / (e * e);
  const n0 = Math.ceil(n0Raw);
  const pop = input.populationSize !== null && input.populationSize > 0 ? Math.floor(input.populationSize) : null;
  const isFinitePop = pop !== null;

  let nFinal = n0;
  if (pop !== null) {
    nFinal = Math.ceil(n0Raw / (1 + (n0Raw - 1) / pop));
    if (nFinal > pop) nFinal = pop;
  }

  const pPct = Math.round(p * 100);
  const formulaSummary = isFinitePop
    ? `N = ${pop} · Z = ${z} (${input.confidenceLevel}%) · e = ${input.marginOfErrorPct}% · p = ${pPct}% → n = ${nFinal}`
    : `População infinita · Z = ${z} (${input.confidenceLevel}%) · e = ${input.marginOfErrorPct}% · p = ${pPct}% → n = ${nFinal}`;

  const methodologyHtml = isFinitePop
    ? `<p>Para uma população finita estimada em <strong>N = ${pop}</strong> indivíduos, adotando nível de confiança de <strong>${input.confidenceLevel}%</strong> (Z = ${z}), margem de erro de <strong>${input.marginOfErrorPct}%</strong> e proporção conservadora de <strong>${pPct}%</strong> (variância máxima), o cálculo pela fórmula de Cochran ajustada indicou uma amostra mínima de <strong>n = ${nFinal}</strong> respondentes.</p>`
    : `<p>Considerando população ampla ou indeterminada, adotando nível de confiança de <strong>${input.confidenceLevel}%</strong> (Z = ${z}), margem de erro de <strong>${input.marginOfErrorPct}%</strong> e proporção conservadora de <strong>${pPct}%</strong>, o cálculo pela fórmula de Cochran indicou uma amostra mínima de <strong>n = ${nFinal}</strong> respondentes.</p>`;

  return {
    valid: true,
    sampleSize: nFinal,
    infiniteSampleSize: n0,
    zScore: z,
    isFinite: isFinitePop,
    errorMessage: null,
    formulaSummary,
    methodologyHtml,
  };
}

// ── 4. Interview Transcription Conventions (Manzini 2006 / Marcuschi 1986) ──

export interface TranscriptionConvention {
  symbol: string;
  meaning: string;
  example: string;
}

export const MANZINI_TRANSCRIPTION_CONVENTIONS: TranscriptionConvention[] = [
  { symbol: '(+)', meaning: 'Pausa curta (~0,5 s)', example: 'eu pensei (+) e aceitei' },
  { symbol: '(2.5)', meaning: 'Pausa cronometrada (>1,5 s)', example: 'foi difícil (2.5) retomar' },
  { symbol: '[ ]', meaning: 'Sobreposição localizada de falas', example: 'P: e o curso [entendi] E: sim' },
  { symbol: '/', meaning: 'Truncamento brusco ou corte', example: 'quando ele che/ decidiu sair' },
  { symbol: '::', meaning: 'Alongamento de vogal', example: 'foi mu::ito longo' },
  { symbol: 'MAIÚSCULA', meaning: 'Ênfase ou acento forte', example: 'eu NÃO esperava isso' },
  { symbol: '(inaudível)', meaning: 'Trecho incompreensível no áudio', example: 'na reunião (inaudível) ontem' },
  { symbol: '(( ))', meaning: 'Comentário do analista / não verbal', example: '((ri)), ((baixa o tom))' },
  { symbol: '...', meaning: 'Recorte / omissão de trecho', example: '[...] segundo o relato' },
];

export function buildManziniTranscriptionTableHtml(): string {
  const rows = MANZINI_TRANSCRIPTION_CONVENTIONS.map(
    (c) =>
      `<tr><td><code>${escapeHtml(c.symbol)}</code></td><td>${escapeHtml(c.meaning)}</td><td><em>${escapeHtml(c.example)}</em></td></tr>`
  ).join('');
  return (
    `<h3>Quadro de Convenções de Transcrição</h3>` +
    `<p><em>Nota metodológica:</em> As entrevistas foram identificadas por siglas anónimas (P1, P2, P3…) para resguardar a confidencialidade ética dos participantes. Quando não se tratar de análise linguística do discurso, pequenos desvios coloquiais podem ser ajustados na versão publicada preservando-se o original (Manzini, 2006; Marcuschi, 1986; Duarte, 2004).</p>` +
    `<table><thead><tr><th>Sinal</th><th>Significado</th><th>Exemplo</th></tr></thead><tbody>${rows}</tbody></table>`
  );
}

// ── 5. Justification Builder (4 parts) & Hypothesis Variables (VI / VD) ──────

export interface JustificationParts {
  whyProblem: string;
  whatProposal: string;
  whoBenefits: string;
  theoreticalBase?: string;
}

export function buildJustificationDraft(parts: JustificationParts): {
  text: string;
  html: string;
  ready: boolean;
} {
  const why = parts.whyProblem.trim().replace(/\.+$/, '');
  const what = parts.whatProposal.trim().replace(/\.+$/, '');
  const who = parts.whoBenefits.trim().replace(/\.+$/, '');
  const base = (parts.theoreticalBase || '').trim().replace(/\.+$/, '');

  if (!why || !what || !who) {
    return { text: '', html: '', ready: false };
  }

  const baseClause = base ? `, com base em ${base}` : '';
  const text =
    `Diante da dificuldade de ${why}, esta pesquisa justifica-se pela necessidade de ${what}${baseClause}. ` +
    `O estudo contribui diretamente para ${who}, oferecendo subsídios fundamentados para compreender e intervir sobre o problema analisado.`;

  return {
    text,
    html: `<p>${escapeHtml(text)}</p>`,
    ready: true,
  };
}

export interface HypothesisVariablesReport {
  hasRelationPattern: boolean;
  independentCandidate: string | null;
  dependentCandidate: string | null;
  requiresVariables: boolean;
  message: string;
  status: 'empty' | 'ok' | 'check' | 'optional';
}

const QUANT_OR_HYPOTHESIS_METHODS = new Set<MethodologyId>([
  'experimental',
  'observacional',
  'survey',
  'mista',
]);

const RELATION_PATTERNS: RegExp[] = [
  /^\s*se\s+(.{4,90}?)[,;]\s*(?:ent[aã]o\s+)?(.{4,120})/i,
  /^(.{4,90}?)\s+(aumenta|reduz|diminui|eleva|melhora|piora|influencia|afeta|determina|impacta|associa-se(?:\s+a)?|correlaciona-se(?:\s+com)?|esta\s+associad[oa]\s+a|está\s+associad[oa]\s+a)\s+(.{4,120})/i,
];

export function extractHypothesisVariables(
  hypothesisText: string,
  methodologyId: MethodologyId
): HypothesisVariablesReport {
  const cleaned = hypothesisText.trim().replace(/\.+$/, '');
  const requiresVariables = QUANT_OR_HYPOTHESIS_METHODS.has(methodologyId);

  if (!cleaned) {
    return {
      hasRelationPattern: false,
      independentCandidate: null,
      dependentCandidate: null,
      requiresVariables,
      status: requiresVariables ? 'empty' : 'optional',
      message: requiresVariables
        ? 'Escreva uma relação testável (ex.: “A variável X reduz/aumenta Y”).'
        : 'Para este desenho qualitativo/exploratório, variáveis VI/VD são opcionais.',
    };
  }

  for (let i = 0; i < RELATION_PATTERNS.length; i++) {
    const match = cleaned.match(RELATION_PATTERNS[i]);
    if (match) {
      const vi = match[1].replace(/^\s*(?:a|o|as|os)\s+/i, '').trim();
      const vd = (i === 0 ? match[2] : match[3]).replace(/^\s*(?:a|o|as|os)\s+/i, '').trim();
      return {
        hasRelationPattern: true,
        independentCandidate: vi,
        dependentCandidate: vd,
        requiresVariables,
        status: 'ok',
        message: 'Relação causa–efeito ou associação identificada entre variáveis.',
      };
    }
  }

  return {
    hasRelationPattern: false,
    independentCandidate: null,
    dependentCandidate: null,
    requiresVariables,
    status: requiresVariables ? 'check' : 'optional',
    message: requiresVariables
      ? 'Não ficou explícito o par causa (VI) → efeito (VD). Tente reformular com verbos como “aumenta”, “reduz”, “influencia” ou “Se…, então…”.'
      : 'Formulações interpretativas são aceitáveis neste método; se quiser testar relações, indique a variável de influência e o resultado esperado.',
  };
}

// ── 6. Offline Paraphrase / Similarity Check (ABNT Cartilha Anti-Plágio) ─────

export interface ParaphraseComparisonResult {
  trigramOverlapPct: number;
  longestSharedPhrase: string;
  longestSharedWords: number;
  sharedPhrases: string[];
  riskLevel: 'empty' | 'low' | 'moderate' | 'high';
  message: string;
}

export function compareParaphraseSimilarity(
  sourceText: string,
  draftText: string
): ParaphraseComparisonResult {
  const srcTokens = tokenizeWords(sourceText);
  const drfTokens = tokenizeWords(draftText);

  if (srcTokens.length < 4 || drfTokens.length < 4) {
    return {
      trigramOverlapPct: 0,
      longestSharedPhrase: '',
      longestSharedWords: 0,
      sharedPhrases: [],
      riskLevel: 'empty',
      message: 'Cole o trecho original e a sua paráfrase (mín. 4 palavras cada) para comparar.',
    };
  }

  // Word 3-gram overlap (% of draft trigrams present in source)
  const srcTrigrams = new Set<string>();
  for (let i = 0; i <= srcTokens.length - 3; i++) {
    srcTrigrams.add(`${srcTokens[i]} ${srcTokens[i + 1]} ${srcTokens[i + 2]}`);
  }
  let sharedTrigramCount = 0;
  const totalDraftTrigrams = Math.max(1, drfTokens.length - 2);
  for (let i = 0; i <= drfTokens.length - 3; i++) {
    const tri = `${drfTokens[i]} ${drfTokens[i + 1]} ${drfTokens[i + 2]}`;
    if (srcTrigrams.has(tri)) sharedTrigramCount++;
  }
  const trigramOverlapPct = Math.round((sharedTrigramCount / totalDraftTrigrams) * 100);

  // Find longest contiguous verbatim sequences (>= 4 words)
  const drfOrigWords = draftText.trim().split(/\s+/).filter(Boolean);
  const sharedPhrasesSet = new Set<string>();
  let longestStart = -1;
  let longestLen = 0;

  // Map source tokens -> positions
  const srcIndex = new Map<string, number[]>();
  for (let j = 0; j < srcTokens.length; j++) {
    const arr = srcIndex.get(srcTokens[j]);
    if (arr) arr.push(j);
    else srcIndex.set(srcTokens[j], [j]);
  }

  let i = 0;
  while (i < drfTokens.length) {
    const positions = srcIndex.get(drfTokens[i]);
    let bestLen = 0;
    if (positions) {
      for (const p of positions) {
        let len = 0;
        while (
          i + len < drfTokens.length &&
          p + len < srcTokens.length &&
          drfTokens[i + len] === srcTokens[p + len]
        ) {
          len++;
        }
        if (len > bestLen) bestLen = len;
      }
    }
    if (bestLen >= 4) {
      const phrase = drfOrigWords
        .slice(i, i + bestLen)
        .join(' ')
        .replace(/^[,.;:!?()"]+|[,.;:!?()"]+$/g, '');
      if (phrase) sharedPhrasesSet.add(phrase);
      if (bestLen > longestLen) {
        longestLen = bestLen;
        longestStart = i;
      }
      i += bestLen;
    } else {
      i++;
    }
  }

  const longestSharedPhrase =
    longestStart >= 0 && longestLen >= 4
      ? drfOrigWords.slice(longestStart, longestStart + longestLen).join(' ')
      : '';
  const sharedPhrases = Array.from(sharedPhrasesSet).slice(0, 4);

  let riskLevel: ParaphraseComparisonResult['riskLevel'] = 'low';
  let message =
    'Baixa sobreposição literal — boa reescrita! Lembre-se: mesmo na paráfrase, citar o autor evita plágio conceitual.';

  if (longestLen >= 7 || trigramOverlapPct >= 45) {
    riskLevel = 'high';
    message =
      'Risco alto de cópia literal ou plágio-mosaico. Reorganize a estrutura da frase e use vocabulário próprio — ou mantenha entre aspas como citação direta com página.';
  } else if (longestLen >= 5 || trigramOverlapPct >= 25) {
    riskLevel = 'moderate';
    message =
      'Sobreposição moderada detetada. Tente alterar a ordem das ideias e substituir expressões repetidas mantendo a citação da fonte.';
  }

  return {
    trigramOverlapPct,
    longestSharedPhrase,
    longestSharedWords: longestLen,
    sharedPhrases,
    riskLevel,
    message,
  };
}
