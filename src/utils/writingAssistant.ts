import {
  CONNECTOR_GROUPS,
  DISSERTATION_SCHEMES,
  SCHEME_IDEAL_CARD_ORDER,
  TWENTY_Q_QUESTIONS,
  TWENTY_Q_TARGETS,
  WORD_SYNONYMS,
  WRITING_STYLES,
} from '../data/editorialData';
import type {
  BrainstormCard,
  BrainstormCategory,
  BrainstormPrompt,
  ConnectorItem,
  ContextualSuggestion,
  DiagnosticIssue,
  IdealCardOrderResult,
  ParagraphCoachReport,
  ParagraphRole,
  ParagraphStep,
  RepetitionAlert,
  SchemeId,
  TwentyQAnswer,
  TwentyQCandidate,
  TwentyQQuestion,
  TwentyQTargetId,
  WritingAnalysisReport,
  WritingStyleId,
} from '../types/editor';

export interface AnalysisInput {
  metaTitle: string;
  headingTitle: string;
  paragraphs: string[];
}

const STOPWORDS = new Set([
  'para', 'como', 'mais', 'muito', 'muita', 'muitos', 'muitas', 'sobre', 'entre',
  'pelo', 'pela', 'pelos', 'pelas', 'este', 'esta', 'estes', 'estas', 'esse',
  'essa', 'esses', 'essas', 'isso', 'isto', 'aquilo', 'aquele', 'aquela',
  'quando', 'onde', 'porque', 'pois', 'como', 'assim', 'ainda', 'tambem',
  'também', 'alem', 'além', 'disso', 'dessa', 'desse', 'desta', 'deste',
  'numa', 'numas', 'porem', 'porém', 'contudo', 'todavia', 'entretanto',
  'portanto', 'logo', 'entao', 'então', 'mesmo', 'mesma', 'mesmos', 'mesmas',
  'cada', 'todo', 'toda', 'todos', 'todas', 'outro', 'outra', 'outros', 'outras',
  'pode', 'podem', 'deve', 'devem', 'sido', 'esta', 'está', 'estao', 'estão',
  'foram', 'eram', 'seja', 'sejam', 'fazer', 'feito', 'feita', 'forma', 'modo',
  'parte', 'tempo', 'vezes', 'quais', 'qual', 'quem', 'cujo', 'cuja', 'aqui',
  'agora', 'sempre', 'nunca', 'apenas', 'quasi', 'quase', 'através', 'atraves',
  'diante', 'enquanto', 'embora', 'apesar', 'sobretudo', 'conforme', 'segundo',
  'contra', 'desde', 'havia', 'houve', 'terem', 'sendo', 'tendo', 'nosso', 'nossa',
  'nossos', 'nossas', 'seus', 'suas', 'deles', 'delas', 'eles', 'elas', 'voce',
  'você', 'voces', 'vocês',
]);

const COMMON_TITLE_VERBS = new Set([
  'é', 'são', 'era', 'eram', 'foi', 'foram', 'está', 'estão', 'estava', 'tem',
  'têm', 'tinha', 'há', 'existe', 'existem', 'faz', 'fazem', 'fez', 'deve',
  'devem', 'pode', 'podem', 'precisa', 'precisam', 'enfrenta', 'enfrentam',
  'consegue', 'conseguem', 'cresce', 'crescem', 'aumenta', 'aumentam',
  'diminui', 'diminuem', 'mostra', 'mostram', 'revela', 'revelam', 'provoca',
  'provocam', 'causa', 'causam', 'influi', 'influencia', 'influenciam',
  'prejudica', 'prejudicam', 'melhora', 'melhoram', 'piora', 'pioram',
  'destroi', 'destrói', 'transforma', 'transformam', 'leva', 'levam', 'traz',
  'trazem', 'gera', 'geram', 'passa', 'passam', 'vive', 'vivem', 'sofre', 'sofrem',
]);

const TRANSITION_MARKERS = [
  'além disso', 'além do mais', 'ademais', 'outrossim', 'em consequência',
  'consequentemente', 'por conseguinte', 'por outro lado', 'em contrapartida',
  'entretanto', 'contudo', 'todavia', 'outro fator', 'outra preocupação',
  'outra questão', 'em primeiro lugar', 'em tempos passados', 'no passado',
  'posteriormente', 'atualmente', 'por um lado', 'convém ainda', 'importa salientar',
  'cabe ressaltar', 'observando', 'analisando',
];

const CONCLUSION_STARTERS = [
  'em virtude', 'dessa forma', 'desse modo', 'sendo assim', 'em vista',
  'assim,', 'assim ', 'levando-se em conta', 'levando em conta',
  'por todas estas', 'por todas essas', 'tendo em vista', 'por tudo isso',
  'dado o exposto', 'posto isto', 'portanto,', 'em síntese', 'em suma',
  'diante do exposto', 'resta saber', 'pela observação',
];

function normalizeWord(w: string): string {
  return w
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z]/g, '');
}

function extractKeywords(text: string): string[] {
  const tokens = (text || '').toLowerCase().match(/[a-zà-úç]+/gi) || [];
  return tokens
    .map((t) => normalizeWord(t))
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w));
}

const DISCOURSE_FILLERS = new Set([
  'evidente', 'notorio', 'notório', 'indiscutivel', 'indiscutível', 'comenta',
  'observa', 'observamos', 'verificamos', 'constatamos', 'entendemos', 'nota',
  'grandes', 'grande', 'serios', 'sérios', 'serias', 'sérias', 'muitos',
  'muitas', 'diariamente', 'atualmente', 'oferecem', 'impares', 'ímpares',
  'aspetos', 'aspectos', 'questao', 'questão', 'fator', 'fatores', 'tema',
  'assunto', 'problema', 'problemas', 'desafios', 'desafio', 'vida',
]);

function buildSynonymLookup(): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  const addLink = (a: string, b: string) => {
    const na = normalizeWord(a);
    const nb = normalizeWord(b);
    if (!na || !nb || na === nb) return;
    if (!map.has(na)) map.set(na, new Set());
    if (!map.has(nb)) map.set(nb, new Set());
    map.get(na)!.add(nb);
    map.get(nb)!.add(na);
  };

  for (const [k, list] of Object.entries(WORD_SYNONYMS)) {
    for (const syn of list) {
      addLink(k, syn);
      for (const syn2 of list) {
        addLink(syn, syn2);
      }
    }
  }

  // Morphological & semantic clusters common in Portuguese dissertation writing
  const extraClusters = [
    ['urbana', 'urbano', 'urbanas', 'urbanos', 'cidade', 'cidades', 'metropole', 'metropoles', 'metropolitano', 'metropolitana'],
    ['habitante', 'habitantes', 'morador', 'moradores', 'cidadao', 'cidadaos', 'populacao', 'pessoa', 'pessoas'],
    ['vinculo', 'vinculos', 'relacao', 'relacoes', 'relacionam', 'convivio', 'convivencia', 'comunitario', 'familiar', 'isolamento'],
    ['mobilidade', 'transporte', 'congestionamento', 'deslocamentos', 'vias', 'veiculos'],
    ['desigualdade', 'assimetria', 'contraste', 'exclusao', 'periferia', 'perifericos', 'centro', 'centrais'],
    ['qualidade', 'habitaveis', 'justos', 'saude', 'saneamento', 'lazer', 'atendimento'],
    ['desafio', 'desafios', 'entrave', 'entraves', 'problema', 'problemas', 'dificuldade', 'dificuldades', 'obstaculo', 'obstaculos'],
    ['campo', 'rural', 'agrario', 'lavoura', 'agricultor', 'trabalhador'],
    ['migracao', 'migratorio', 'migratorios', 'exodo', 'deslocam', 'contingente'],
    ['escola', 'escolar', 'educacao', 'ensino', 'docente', 'estudantes', 'curriculo'],
  ];
  for (const group of extraClusters) {
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        addLink(group[i], group[j]);
      }
    }
  }
  return map;
}

const SYNONYM_LOOKUP = buildSynonymLookup();

function wordsAreRelated(a: string, b: string): boolean {
  if (a === b) return true;
  const minPrefix = Math.min(a.length, b.length) >= 5 ? 5 : 4;
  if (a.length >= minPrefix && b.length >= minPrefix && a.slice(0, minPrefix) === b.slice(0, minPrefix)) {
    return true;
  }
  const synsA = SYNONYM_LOOKUP.get(a);
  if (synsA && synsA.has(b)) return true;
  return false;
}

function hasVerbInText(text: string): boolean {
  const words = (text || '').toLowerCase().match(/[a-zà-úç]+/gi) || [];
  for (const w of words) {
    if (COMMON_TITLE_VERBS.has(w)) return true;
    if (/(ando|endo|indo|aram|eram|iram|amos|emos|imos|ava|avam|ria|riam)$/.test(w)) {
      return true;
    }
  }
  return false;
}

export function analyzeDissertation(input: AnalysisInput): WritingAnalysisReport {
  const effectiveTitle = (input.headingTitle || input.metaTitle || '').trim();
  const paragraphs = input.paragraphs.map((p) => p.trim()).filter(Boolean);
  const fullText = [effectiveTitle, ...paragraphs].filter(Boolean).join('\n\n');
  const issues: DiagnosticIssue[] = [];
  let issueSeq = 1;
  const nextId = () => `diag-${issueSeq++}`;

  // 1. Avaliação Título vs. Tema (Cap. VII)
  const titleWords = effectiveTitle ? effectiveTitle.split(/\s+/).filter(Boolean) : [];
  const hasForbiddenPrefix = /^(t[ií]tulo|tema)\s*:/i.test(effectiveTitle);
  const hasQuotes = /^["'«“].+["'»”]$/.test(effectiveTitle);
  const titleLowerWords = effectiveTitle.toLowerCase().match(/[a-zà-úç]+/gi) || [];
  const hasVerbWarning =
    titleLowerWords.length > 0 &&
    titleLowerWords.some((w) => COMMON_TITLE_VERBS.has(w));

  if (!effectiveTitle) {
    issues.push({
      id: nextId(),
      category: 'tema-titulo',
      severity: 'warning',
      ruleRef: 'Cap. VII',
      title: 'Título ausente',
      detail: 'Defina um título curto (sem aspas e sem escrever a palavra "Título:") no topo do texto ou nos Metadados.',
    });
  } else {
    if (hasForbiddenPrefix) {
      issues.push({
        id: nextId(),
        category: 'tema-titulo',
        severity: 'error',
        ruleRef: 'Cap. VII',
        title: 'Evite escrever "Título:" no início',
        detail: 'Segundo o guia, não se deve esclarecer o óbvio escrevendo a palavra "Título:" antes do enunciado.',
        excerpt: effectiveTitle,
      });
    }
    if (hasQuotes) {
      issues.push({
        id: nextId(),
        category: 'tema-titulo',
        severity: 'warning',
        ruleRef: 'Cap. VII',
        title: 'Remova as aspas do título',
        detail: 'O título deve ser direto e limpo, sem aspas a envolvê-lo.',
        excerpt: effectiveTitle,
      });
    }
    if (hasVerbWarning || titleWords.length > 10) {
      issues.push({
        id: nextId(),
        category: 'tema-titulo',
        severity: 'info',
        ruleRef: 'Cap. VII — Tema vs. Título',
        title: hasVerbWarning ? 'Título com verbo conjugado' : 'Título demasiado longo',
        detail:
          'O título é apenas uma referência curta e vaga ao assunto (geralmente sem verbo). Reserve a afirmação completa com verbo para o TEMA na Introdução.',
        excerpt: effectiveTitle,
      });
    }
  }

  // Opening proposition (Tema) & Keyword coverage (Cap. XIV item 11)
  const openingPara = paragraphs[0] || '';
  const hasOpeningProposition =
    openingPara.split(/\s+/).filter(Boolean).length >= 8 && hasVerbInText(openingPara);

  if (paragraphs.length > 0 && !hasOpeningProposition) {
    issues.push({
      id: nextId(),
      category: 'tema-titulo',
      severity: 'warning',
      ruleRef: 'Cap. VII & VIII',
      title: 'Introdução sem afirmação clara do Tema',
      detail:
        'O primeiro parágrafo deve apresentar o TEMA como uma oração completa (com verbo e tomada de posição) e anunciar os argumentos.',
      paragraphIndex: 0,
    });
  }

  const titleKeywords = extractKeywords(effectiveTitle);
  const openingCoreKeywords = extractKeywords(openingPara).filter(
    (w) => !DISCOURSE_FILLERS.has(w)
  );
  const themeKeywords = Array.from(new Set([...titleKeywords, ...openingCoreKeywords])).slice(0, 14);
  const laterParagraphs = paragraphs.slice(1);
  const bodyLater = laterParagraphs.join(' ');
  const laterKeywords = Array.from(new Set(extractKeywords(bodyLater)));

  let matchedCount = 0;
  for (const kw of themeKeywords) {
    if (laterKeywords.some((lk) => wordsAreRelated(kw, lk))) {
      matchedCount++;
    }
  }

  let connectedParas = 0;
  for (const lp of laterParagraphs) {
    const lpWords = extractKeywords(lp);
    if (lpWords.some((lw) => themeKeywords.some((tk) => wordsAreRelated(tk, lw)))) {
      connectedParas++;
    }
  }

  const coreDenom = Math.max(1, Math.min(themeKeywords.length, 8));
  const coreCoverage = Math.min(1, matchedCount / coreDenom);
  const paraContinuity =
    laterParagraphs.length === 0 ? 1 : connectedParas / laterParagraphs.length;

  const keywordCoveragePct =
    themeKeywords.length === 0
      ? 100
      : laterParagraphs.length === 0
      ? 100
      : Math.round((0.6 * paraContinuity + 0.4 * coreCoverage) * 100);

  if (paragraphs.length >= 3 && themeKeywords.length >= 3 && keywordCoveragePct < 30) {
    issues.push({
      id: nextId(),
      category: 'tema-titulo',
      severity: 'warning',
      ruleRef: 'Cap. XIV (Item 11 — Fuga ao Tema)',
      title: 'Baixa continuidade lexical com o Tema',
      detail:
        'Poucos termos-chave do título e da introdução reaparecem no desenvolvimento. Verifique se não derivou para um assunto paralelo.',
    });
  }

  // 2. Estrutura Dissertativa & Esquema (Cap. VIII–XIII)
  const hasIntro = paragraphs.length >= 1;
  const hasDevelopment = paragraphs.length >= 3;
  const hasConclusion = paragraphs.length >= 3;
  const lastParaLower = (paragraphs[paragraphs.length - 1] || '').toLowerCase();
  const hasConclusionConnector = CONCLUSION_STARTERS.some((s) =>
    lastParaLower.startsWith(s) || lastParaLower.slice(0, 80).includes(s)
  );

  let transitionCount = 0;
  for (let i = 1; i < paragraphs.length; i++) {
    const pLow = paragraphs[i].toLowerCase().slice(0, 140);
    if (TRANSITION_MARKERS.some((m) => pLow.includes(m))) {
      transitionCount++;
    }
  }

  if (paragraphs.length > 0 && paragraphs.length < 3) {
    issues.push({
      id: nextId(),
      category: 'estrutura',
      severity: 'info',
      ruleRef: 'Cap. VIII',
      title: 'Estrutura incompleta (Introdução, Desenvolvimento e Conclusão)',
      detail:
        'Uma dissertação completa organiza-se idealmente em 4 a 5 parágrafos: Introdução, 2 a 3 parágrafos de Desenvolvimento e Conclusão.',
    });
  }

  if (paragraphs.length >= 3 && transitionCount === 0) {
    issues.push({
      id: nextId(),
      category: 'coesao',
      severity: 'warning',
      ruleRef: 'Cap. VIII — Ligação entre parágrafos',
      title: 'Parágrafos sem partículas de ligação',
      detail:
        'Inicie os parágrafos do Desenvolvimento com expressões conectivas ("Além disso,", "Em consequência disso,", "Por outro lado,") para evidenciar a relação entre ideias.',
    });
  }

  if (paragraphs.length >= 3 && !hasConclusionConnector) {
    issues.push({
      id: nextId(),
      category: 'estrutura',
      severity: 'info',
      ruleRef: 'Cap. VIII — Conclusão',
      title: 'Conclusão sem expressão inicial de síntese',
      detail:
        'Comece o último parágrafo com uma expressão inicial ("Em virtude dos fatos mencionados,", "Dessa forma,", "Sendo assim,", "Dado o exposto,") seguida da reafirmação do tema e observação final.',
      paragraphIndex: paragraphs.length - 1,
    });
  }

  // Scheme detection using weighted structural signals
  const fullLower = fullText.toLowerCase();
  const introLower = openingPara.toLowerCase();
  const schemeScores: Record<SchemeId, number> = {
    'esquema-1': 1, // baseline default
    'esquema-2': 0,
    'esquema-3': 0,
    'esquema-4': 0,
    'esquema-5-v1': 0,
    'esquema-5-v2': 0,
    'esquema-6': 0,
    'piramide-invertida': 0,
    scqa: 0,
    toulmin: 0,
    'problema-solucao': 0,
    dialetica: 0,
    tutorial: 0,
    recensao: 0,
  };

  if (/\bpois\b/.test(introLower)) schemeScores['esquema-1'] += 2;
  if (/al[ée]m do mais/.test(introLower)) schemeScores['esquema-1'] += 2;
  if (/em primeiro lugar/.test(fullLower)) schemeScores['esquema-1'] += 2;
  if (/al[ée]m disso/.test(fullLower)) schemeScores['esquema-1'] += 1;
  if (/outro fator|outra preocupa[çc][ãa]o|outra quest[ãa]o/.test(fullLower)) schemeScores['esquema-1'] += 2;
  if (/em virtude dos fatos mencionados/.test(fullLower)) schemeScores['esquema-1'] += 2;

  if (/\bcausas?\b|examinarmos.*causa|origem desse/.test(fullLower)) schemeScores['esquema-2'] += 3;
  if (/em consequ[êe]ncia disso|consequ[êe]ncia|em raz[ãa]o disso|acarreta/.test(fullLower)) {
    schemeScores['esquema-2'] += 3;
  }

  if (/(defensores|favor[áa]veis|pr[óo]s|aspectos favor|aspetos favor)/.test(fullLower)) {
    schemeScores['esquema-3'] += 3;
  }
  if (/(outros, por[ée]m|contr[áa]rios|aspectos contr|aspetos contr|pol[êe]mic|legaliza[çc][ãa]o|pena de morte)/.test(fullLower)) {
    schemeScores['esquema-3'] += 3;
  }

  if (/(em tempos passados|no passado|outrora|antigamente|[ée]poca mais distante)/.test(fullLower)) {
    schemeScores['esquema-4'] += 3;
  }
  if (/(atualmente|neste s[ée]culo|dias atuais|[ée]poca mais pr[óo]xima e atualidade)/.test(fullLower)) {
    schemeScores['esquema-4'] += 2;
  }

  const geoMatches =
    fullLower.match(
      /\b(regi[ãa]o|regi[õo]es|nordeste|sudeste|hemisf[ée]rio|pa[íi]ses ricos|pa[íi]ses pobres|[áa]reas geogr[áa]ficas|realidades geogr[áa]ficas|primeira regi[ãa]o|segunda regi[ãa]o)\b/g
    ) || [];
  if (geoMatches.length >= 2) schemeScores['esquema-5-v1'] += 4;
  if (/quanto [àa]s condi[çc][õo]es|no plano socioecon[ôo]mico|compara[çc][ãa]o pelo/.test(fullLower)) {
    schemeScores['esquema-5-v2'] += 4;
  }
  if (geoMatches.length >= 1 && /(por outro lado|em contrapartida|ao passo que)/.test(fullLower)) {
    schemeScores['esquema-5-v1'] += 2;
  }

  if (/(dif[íi]cil compreender|lament[áa]vel|resta saber|an[áa]lise cr[íi]tica|fa[ct]tos de conhecimento p[úu]blico)/.test(fullLower)) {
    schemeScores['esquema-6'] += 4;
  }

  // Signals for newly added publicly documented schemes
  if (/(pir[âa]mide invertida|segundo levantamentos|de acordo com registos|dados essenciais|antecedentes)/.test(fullLower)) {
    schemeScores['piramide-invertida'] += 4;
  }
  if (/(complica[çc][ãa]o|quest[ãa]o central|resposta principal|situa[çc][ãa]o.*complica)/.test(fullLower) || (introLower.includes('?') && /resposta|solu[çc][ãa]o/.test(fullLower))) {
    schemeScores.scqa += 4;
  }
  if (/(garantia l[óo]gica|refuta[çc][ãa]o|obje[çc][õo]es|alega[çc][ãa]o|cr[íi]ticos podem alegar)/.test(fullLower)) {
    schemeScores.toulmin += 4;
  }
  if (/(proposta de interven[çc][ãa]o|ra[íi]zes estruturais|viabilidade|para reverter esse cen[áa]rio|agente|finalidade mensur[áa]vel)/.test(fullLower)) {
    schemeScores['problema-solucao'] += 4;
  }
  if (/(ant[íi]tese|s[íi]ntese superadora|numa primeira leitura|tese.*ant[íi]tese)/.test(fullLower)) {
    schemeScores.dialetica += 4;
  }
  if (/(\bpasso\s*1\b|\bpr[ée]-requisitos\b|verifica[çc][ãa]o final|neste guia pr[áa]tico)/.test(fullLower)) {
    schemeScores.tutorial += 5;
  }
  if (/(recens[ãa]o|obra analisada|publicad[oa] por|pontos fortes e limita[çc][õo]es|o autor argumenta)/.test(fullLower)) {
    schemeScores.recensao += 5;
  }

  const bestEntry = (Object.entries(schemeScores) as [SchemeId, number][]).sort(
    (a, b) => b[1] - a[1]
  )[0];
  const bestId = bestEntry[0];
  const bestScore = bestEntry[1];

  const SCHEME_META: Record<
    SchemeId,
    { label: string; reason: string }
  > = {
    'esquema-1': {
      label: 'Esquema nº 1 — Argumentos por "Por quê?"',
      reason: 'Estrutura sequencial de tese na introdução desdobrada em argumentos nos parágrafos seguintes.',
    },
    'esquema-2': {
      label: 'Esquema nº 2 — Causa e Consequência',
      reason: 'Presença de relações explícitas entre origem do fenómeno e desdobramento resultante.',
    },
    'esquema-3': {
      label: 'Esquema nº 3 — Temas Polêmicos (Prós e Contras)',
      reason: 'Contraposição explícita entre argumentos favoráveis e contrários antes do posicionamento final.',
    },
    'esquema-4': {
      label: 'Esquema nº 4 — Retrospectiva Histórica',
      reason: 'Progressão temporal comparando época distante e cenário contemporâneo.',
    },
    'esquema-5-v1': {
      label: 'Esquema nº 5 — Localização Espacial',
      reason: 'Análise contrastiva situada em duas áreas ou polos geográficos.',
    },
    'esquema-5-v2': {
      label: 'Esquema nº 5 (V2) — Comparação por Aspetos',
      reason: 'Contraste paralelo entre duas realidades geográficas segundo aspetos temáticos.',
    },
    'esquema-6': {
      label: 'Esquema nº 6 — Predominância Crítica',
      reason: 'Tom de perplexidade crítica apoiado em factos públicos e consideração final.',
    },
    'piramide-invertida': {
      label: 'Pirâmide Invertida (Jornalismo / Lead)',
      reason: 'Facto principal ou conclusão logo na abertura, seguido por evidências e antecedentes.',
    },
    scqa: {
      label: 'Método SCQA (Barbara Minto)',
      reason: 'Progressão de Situação consensual para Complicação, Questão e Resposta fundamentada.',
    },
    toulmin: {
      label: 'Argumentação Toulmin (Com Refutação)',
      reason: 'Combina alegação qualificada, evidências, garantia lógica e refutação antecipada.',
    },
    'problema-solucao': {
      label: 'Problema → Causa → Solução (Monroe)',
      reason: 'Diagnóstico do problema e causas seguido por proposta interventiva concreta.',
    },
    dialetica: {
      label: 'Estrutura Dialética (Tese → Antítese → Síntese)',
      reason: 'Confronto entre tese inicial e antítese crítica rumo a uma síntese superior.',
    },
    tutorial: {
      label: 'Tutorial Prático Passo a Passo',
      reason: 'Guia orientado à execução com pré-requisitos, etapas e verificação final.',
    },
    recensao: {
      label: 'Recensão Crítica de Obra ou Estudo',
      reason: 'Contextualização de obra, síntese fiel, avaliação de méritos/limites e conclusão.',
    },
  };

  const detectedScheme: WritingAnalysisReport['detectedScheme'] = {
    id: bestId,
    label: SCHEME_META[bestId].label,
    confidence: bestScore >= 5 ? 'alta' : bestScore >= 3 ? 'média' : paragraphs.length >= 4 ? 'média' : 'inicial',
    reason: SCHEME_META[bestId].reason,
  };

  // 3. Cap. XIV — Detector de Anti-padrões
  const firstSingRegex =
    /\b(eu|meu|minha|meus|minhas|comigo|mim|acho|penso|acredito|entendo|verifico|espero|considero|analiso|observo|constato|notei|percebi|vejo|sinto)\b/gi;
  const firstPluralRegex =
    /\b(n[óo]s|nosso|nossa|nossos|nossas|conosco|acreditamos|entendemos|analisamos|verificamos|observamos|constatamos|esperamos|percebemos|notamos|vemos|consideramos)\b/gi;

  const singMatches = fullText.match(firstSingRegex) || [];
  const pluralMatches = fullText.match(firstPluralRegex) || [];

  const VERB_TO_PLURAL: Record<string, string> = {
    acredito: 'acreditamos',
    entendo: 'entendemos',
    verifico: 'verificamos',
    espero: 'esperamos',
    penso: 'pensamos',
    analiso: 'analisamos',
    observo: 'observamos',
    constato: 'constatamos',
    considero: 'consideramos',
    acho: 'entendemos',
    vejo: 'observamos',
    percebo: 'percebemos',
    notei: 'notamos',
    percebi: 'percebemos',
  };

  paragraphs.forEach((p, pIdx) => {
    // 1ª pessoa do singular
    const pSing = p.match(firstSingRegex);
    if (pSing && pSing.length > 0) {
      const sample = pSing[0];
      const lowerSample = sample.toLowerCase();
      const pluralFix = VERB_TO_PLURAL[lowerSample];
      issues.push({
        id: nextId(),
        category: 'cap-xiv',
        severity: 'error',
        ruleRef: 'Cap. XIV (Atenção! — 1ª Pessoa)',
        title: `Uso de 1ª pessoa do singular ("${sample}")`,
        detail:
          'Na dissertação, utilize sempre a 1ª pessoa do plural ("acreditamos", "entendemos", "verificamos") ou voz impessoal, nunca relatos individuais em 1ª do singular.',
        excerpt: sample,
        paragraphIndex: pIdx,
        suggestion: pluralFix ? `Substituir "${sample}" por "${pluralFix}"` : 'Reescreva na 1ª pessoa do plural ou impessoal.',
        fixAction: pluralFix
          ? { label: `Corrigir para "${pluralFix}"`, find: sample, replace: pluralFix }
          : undefined,
      });
    }

    // Gírias e coloquialismos
    const slangMatch = p.match(
      /\b(todo mundo|muita gente|gente da pesada|dar a m[íi]nima|curtir|baratinho|meganha|meganhas|baita|tipo assim|galera|grana|rol[êe]|papo furado|t[áa]|n[ée])\b/i
    );
    if (slangMatch) {
      issues.push({
        id: nextId(),
        category: 'cap-xiv',
        severity: 'error',
        ruleRef: 'Cap. XIV (Item 1 — Sem Gírias)',
        title: `Expressão coloquial ou gíria ("${slangMatch[0]}")`,
        detail:
          'Gírias são adequadas apenas em diálogos narrativos. A dissertação exige linguagem formal, clara e cuidada.',
        excerpt: slangMatch[0],
        paragraphIndex: pIdx,
      });
    }

    // Provérbios / ditos populares
    const proverbMatch = p.match(
      /(dize-me com quem andas|quem espera sempre alcan[çc]a|[áa]gua mole em pedra dura|nem tudo que reluz|cada macaco no seu galho|antes tarde do que nunca|de gr[ãa]o em gr[ãa]o|pau que nasce torto|a uni[ãa]o faz a for[çc]a|em terra de cego)/i
    );
    if (proverbMatch) {
      issues.push({
        id: nextId(),
        category: 'cap-xiv',
        severity: 'warning',
        ruleRef: 'Cap. XIV (Item 2 — Sem Provérbios)',
        title: `Provérbio ou frase feita ("${proverbMatch[0]}")`,
        detail:
          'Provérbios e ditos populares empobrecem a argumentação e sugerem falta de originalidade.',
        excerpt: proverbMatch[0],
        paragraphIndex: pIdx,
      });
    }

    // Abreviações
    const abbrMatch = p.match(/(?:^|\s)(c\/|p\/|tb|tbm|vc|vcs|pq|qdo|mto?)(?=\s|$|[.,;!?])/i);
    if (abbrMatch) {
      issues.push({
        id: nextId(),
        category: 'cap-xiv',
        severity: 'error',
        ruleRef: 'Cap. XIV (Item 7 — Evite Abreviações)',
        title: `Abreviação informal ("${abbrMatch[1]}")`,
        detail: 'Escreva todas as palavras por extenso ("com", "para", "também", "você", "quando").',
        excerpt: abbrMatch[1],
        paragraphIndex: pIdx,
      });
    }

    // Emoções exageradas
    const emoMatch = p.match(
      /(\b(?:monstruosas?|monstros|amaldi[çc]oados|malditos|exterminados|podrid[ãa]o|morte aos|cadeira el[ée]trica)\b|!!+)/i
    );
    if (emoMatch) {
      issues.push({
        id: nextId(),
        category: 'cap-xiv',
        severity: 'warning',
        ruleRef: 'Cap. XIV (Item 5 — Contenção Emocional)',
        title: `Tom emocional exagerado ("${emoMatch[0]}")`,
        detail:
          'Evite explosões passionais e adjetivos violentos. Prefira o comedimento, a argumentação lógica e o eufemismo.',
        excerpt: emoMatch[0],
        paragraphIndex: pIdx,
      });
    }

    // Doutrinas religiosas como argumento
    const dogmaMatch = p.match(
      /(jesus cristo|derramou seu sangue|nosso mestre e senhor|mandou seu [úu]nico filho|fogo do inferno|castigo divino)/i
    );
    if (dogmaMatch) {
      issues.push({
        id: nextId(),
        category: 'cap-xiv',
        severity: 'warning',
        ruleRef: 'Cap. XIV (Item 4 — Dogmas)',
        title: 'Apelo a dogma religioso na argumentação',
        detail:
          'A dissertação fundamenta-se na lógica e em evidências constatáveis, não na propagação de doutrinas de fé.',
        excerpt: dogmaMatch[0],
        paragraphIndex: pIdx,
      });
    }

    // Exemplos privados não públicos
    const privMatch = p.match(
      /\b(minha vizinha|meu vizinho|meu primo|minha prima|meu tio|minha tia|meu av[ôo]|minha av[óo]|dona [A-ZÀ-Ú][a-zà-ú]+)\b/
    );
    if (privMatch) {
      issues.push({
        id: nextId(),
        category: 'cap-xiv',
        severity: 'warning',
        ruleRef: 'Cap. XIV (Item 6 — Exemplos Públicos)',
        title: `Exemplo particular sem domínio público ("${privMatch[0]}")`,
        detail:
          'Substitua relatos de conhecidos ou familiares por factos históricos ou acontecimentos de conhecimento público.',
        excerpt: privMatch[0],
        paragraphIndex: pIdx,
      });
    }

    // 4. Radar Gramatical Contextual
    // Más / Mas / Mais
    const masParaMais = p.match(
      /\b(cada vez mas|mas um pouco|ainda mas|muito mas|mas importante|mas dif[íi]cil|mas f[áa]cil|mas grave|mas r[áa]pido|mas longe|mas perto|mas alto|mas atrasado)\b/i
    );
    if (masParaMais) {
      const fixed = masParaMais[0].replace(/\bmas\b/i, 'mais');
      issues.push({
        id: nextId(),
        category: 'gramatica',
        severity: 'error',
        ruleRef: 'Cap. VIII — Más / Mas / Mais',
        title: `Possível troca de "mais" por "mas" em "${masParaMais[0]}"`,
        detail: 'Use "mais" para indicar acréscimo ou intensidade; use "mas" apenas quando equivaler a "porém".',
        excerpt: masParaMais[0],
        paragraphIndex: pIdx,
        fixAction: { label: `Corrigir para "${fixed}"`, find: masParaMais[0], replace: fixed },
      });
    }

    const maisParaMas = p.match(/,\s*mais\s+(n[ãa]o|infelizmente|ningu[ée]m|ainda assim|tamb[ée]m)/i);
    if (maisParaMas) {
      const fixed = maisParaMas[0].replace(/\bmais\b/i, 'mas');
      issues.push({
        id: nextId(),
        category: 'gramatica',
        severity: 'error',
        ruleRef: 'Cap. VIII — Más / Mas / Mais',
        title: `Provável confusão entre "mais" e "mas" (porém)`,
        detail: 'Quando puder substituir pela palavra "porém", escreva "mas" sem o "i".',
        excerpt: maisParaMas[0],
        paragraphIndex: pIdx,
        fixAction: { label: `Corrigir para "${fixed}"`, find: maisParaMas[0], replace: fixed },
      });
    }

    const nounPlusMas = p.match(/\b(condi[çc][õo]es|pessoas|inten[çc][õo]es|escolhas|atitudes)\s+(mas|mais)\b/i);
    if (nounPlusMas) {
      const fixed = `${nounPlusMas[1]} más`;
      issues.push({
        id: nextId(),
        category: 'gramatica',
        severity: 'warning',
        ruleRef: 'Cap. VIII — Más / Mas / Mais',
        title: `Verifique o uso de "más" (plural de má)`,
        detail: 'Quando significa "ruins", o adjetivo leva acento agudo: "más".',
        excerpt: nounPlusMas[0],
        paragraphIndex: pIdx,
        fixAction: { label: `Corrigir para "${fixed}"`, find: nounPlusMas[0], replace: fixed },
      });
    }

    // Porquês
    const oPorque = p.match(/\b(o|um)\s+porque\b/i);
    if (oPorque) {
      const fixed = `${oPorque[1]} porquê`;
      issues.push({
        id: nextId(),
        category: 'gramatica',
        severity: 'error',
        ruleRef: 'Cap. IX — Porquês',
        title: `Falta acento em "${oPorque[0]}"`,
        detail: 'Quando antecedido de artigo ("o" ou "um"), "porquê" é substantivo e leva acento circunflexo.',
        excerpt: oPorque[0],
        paragraphIndex: pIdx,
        fixAction: { label: `Corrigir para "${fixed}"`, find: oPorque[0], replace: fixed },
      });
    }

    const endPorque = p.match(/\b(porque|por que)\s*\?/i);
    if (endPorque) {
      issues.push({
        id: nextId(),
        category: 'gramatica',
        severity: 'error',
        ruleRef: 'Cap. IX — Porquês',
        title: `Em fim de frase interrogativa use "por quê?"`,
        detail: 'No final da oração interrogativa, "por quê" escreve-se separado e com acento circunflexo.',
        excerpt: endPorque[0],
        paragraphIndex: pIdx,
        fixAction: { label: 'Corrigir para "por quê?"', find: endPorque[0], replace: 'por quê?' },
      });
    }

    // Mau / Mal
    const malComSubst = p.match(
      /\bmal\s+(neg[óo]cio|h[áa]bito|elemento|comerciante|exemplo|costume|administrador|aluno|investimento|humor|comportamento|aproveitamento)\b/i
    );
    if (malComSubst) {
      const fixed = `mau ${malComSubst[1]}`;
      issues.push({
        id: nextId(),
        category: 'gramatica',
        severity: 'error',
        ruleRef: 'Cap. X & XI — Mau / Mal',
        title: `Use "mau" (adjetivo) em "${malComSubst[0]}"`,
        detail: '"Mau" qualifica o substantivo (oposto de bom); "mal" é substantivo, advérbio ou conjunção (oposto de bem).',
        excerpt: malComSubst[0],
        paragraphIndex: pIdx,
        fixAction: { label: `Corrigir para "${fixed}"`, find: malComSubst[0], replace: fixed },
      });
    }

    const oMauSubst = p.match(/\b(o|do|contra o)\s+mau\s+(se|est[áa]|deve|que|maior|[ée])\b/i);
    if (oMauSubst) {
      const fixed = `${oMauSubst[1]} mal ${oMauSubst[2]}`;
      issues.push({
        id: nextId(),
        category: 'gramatica',
        severity: 'error',
        ruleRef: 'Cap. X — Mau / Mal',
        title: `Substantivo pede "mal" em "${oMauSubst[0]}"`,
        detail: 'Antecedido por artigo ("o mal") sem substantivo depois, utiliza-se "mal" com L.',
        excerpt: oMauSubst[0],
        paragraphIndex: pIdx,
        fixAction: { label: `Corrigir para "${fixed}"`, find: oMauSubst[0], replace: fixed },
      });
    }

    // Vírgula antes de "e" em enumeração simples (Cap. XII)
    const commaBeforeE = p.match(/,\s*[a-zà-úç]+,\s+e\s+[a-zà-úç]+/i);
    if (commaBeforeE) {
      issues.push({
        id: nextId(),
        category: 'gramatica',
        severity: 'info',
        ruleRef: 'Cap. XII — Pontuação',
        title: 'Vírgula antes do "e" em enumeração',
        detail:
          'Numa enumeração simples de elementos da mesma função, não se utiliza vírgula antes da conjunção final "e".',
        excerpt: commaBeforeE[0],
        paragraphIndex: pIdx,
      });
    }

    // Acentuação pós-Acordo & Ortografia (Cap. XIII)
    const oldAccent = p.match(/\b(lêem|vêem|dêem|crêem)\b/i);
    if (oldAccent) {
      const fixed = oldAccent[0].replace('ê', 'e');
      issues.push({
        id: nextId(),
        category: 'gramatica',
        severity: 'warning',
        ruleRef: 'Cap. XIII — Acentuação',
        title: `Acento eliminado em "${oldAccent[0]}"`,
        detail: 'Pelo Acordo Ortográfico vigente, "leem", "veem", "deem" e "creem" não recebem acento circunflexo.',
        excerpt: oldAccent[0],
        paragraphIndex: pIdx,
        fixAction: { label: `Atualizar para "${fixed}"`, find: oldAccent[0], replace: fixed },
      });
    }

    const orthoPairs: [RegExp, string][] = [
      [/\bexe[çc][ãa]o\b/i, 'exceção'],
      [/\bacens[ãa]o\b/i, 'ascensão'],
      [/\bpretencioso\b/i, 'pretensioso'],
      [/\bprecindir\b/i, 'prescindir'],
      [/\banalizar\b/i, 'analisar'],
      [/\bparalizar\b/i, 'paralisar'],
      [/\becesso\b/i, 'excesso'],
      [/\bcaj[úu]\b/i, 'caju'],
      [/\b[íi]tem\b/i, 'item'],
    ];
    for (const [rx, correct] of orthoPairs) {
      const m = p.match(rx);
      if (m && m[0].toLowerCase() !== correct) {
        issues.push({
          id: nextId(),
          category: 'gramatica',
          severity: 'error',
          ruleRef: 'Cap. XIII — Ortografia',
          title: `Grafia incorreta: "${m[0]}"`,
          detail: `A forma ortográfica correta é "${correct}".`,
          excerpt: m[0],
          paragraphIndex: pIdx,
          fixAction: { label: `Corrigir para "${correct}"`, find: m[0], replace: correct },
        });
      }
    }
  });

  // Análise unilateral (Cap. XIV item 10)
  const absoluteMatches = fullText.match(/\b(sempre|nunca|jamais|absolutamente|única solução|mal do século)\b/gi) || [];
  const hasCounterBalance = /(por outro lado|entretanto|contudo|todavia|embora|em certa medida)/i.test(fullText);
  if (absoluteMatches.length >= 2 && !hasCounterBalance) {
    issues.push({
      id: nextId(),
      category: 'cap-xiv',
      severity: 'info',
      ruleRef: 'Cap. XIV (Item 10 — Ponderação)',
      title: 'Análise com termos absolutos sem contraponto',
      detail:
        'Evite abordar o assunto sob apenas um ângulo radical ("sempre", "nunca", "única solução"). Considere incluir ressalvas ponderadas.',
      excerpt: absoluteMatches.slice(0, 3).join(', '),
    });
  }

  // Repetições excessivas de palavras significativas (Cap. XIV item 8)
  const wordCounts = new Map<string, { display: string; count: number }>();
  const allWords = fullText.match(/[a-zà-úç]{4,}/gi) || [];
  for (const raw of allWords) {
    const norm = normalizeWord(raw);
    if (norm.length < 4 || STOPWORDS.has(norm)) continue;
    const prev = wordCounts.get(norm);
    if (prev) {
      prev.count++;
    } else {
      wordCounts.set(norm, { display: raw.toLowerCase(), count: 1 });
    }
  }

  const repetitions: RepetitionAlert[] = [];
  for (const [norm, entry] of wordCounts.entries()) {
    if (entry.count >= 4) {
      const syns = WORD_SYNONYMS[entry.display] || WORD_SYNONYMS[norm] || [
        'recorra a sinónimo ou pronome referencial',
      ];
      repetitions.push({ word: entry.display, count: entry.count, synonyms: syns });
    }
  }
  repetitions.sort((a, b) => b.count - a.count);

  if (repetitions.length > 0) {
    const top = repetitions[0];
    issues.push({
      id: nextId(),
      category: 'cap-xiv',
      severity: 'warning',
      ruleRef: 'Cap. XIV (Item 8 — Repetição Vocabular)',
      title: `Repetição frequente da palavra "${top.word}" (${top.count}x)`,
      detail: `Substitua algumas ocorrências por sinónimos para enriquecer o vocabulário: ${top.synonyms.slice(0, 4).join(', ')}.`,
    });
  }

  return {
    detectedScheme,
    titleEval: {
      hasTitle: effectiveTitle.length > 0,
      hasVerbWarning,
      hasForbiddenPrefix,
      hasQuotes,
      wordCount: titleWords.length,
      message: !effectiveTitle
        ? 'Adicione um título curto (referência vaga ao assunto).'
        : hasVerbWarning
        ? 'Contém verbo — considere resumir para expressão nominal.'
        : 'Título conciso e adequado ao padrão dissertativo.',
    },
    themeEval: {
      hasOpeningProposition,
      keywordCoveragePct,
      message: hasOpeningProposition
        ? `Tema afirmado na abertura · Coesão temática de ${keywordCoveragePct}% nos parágrafos seguintes.`
        : 'Formule o Tema como oração afirmativa completa no 1º parágrafo.',
    },
    structureEval: {
      paragraphCount: paragraphs.length,
      hasIntro,
      hasDevelopment,
      hasConclusion,
      hasConclusionConnector,
      transitionCount,
      summary: `${paragraphs.length} parágrafo(s) · ${transitionCount} transição(ões) interparágrafo`,
    },
    issues,
    repetitions: repetitions.slice(0, 6),
    personVoice: {
      firstSingularCount: singMatches.length,
      firstPluralCount: pluralMatches.length,
      status: singMatches.length > 0 ? 'warning' : 'ok',
    },
  };
}

export function buildSchemeDraftHtml(
  schemeId: SchemeId,
  values: Record<string, string>
): { title: string; html: string } {
  const v = (k: string, fallback: string) => (values[k] || '').trim() || fallback;

  switch (schemeId) {
    case 'esquema-1': {
      const title = v('title', 'Os desafios da vida contemporânea');
      const tema = v('tema', 'A sociedade atual enfrenta desafios estruturais que exigem reflexão coletiva');
      const arg1 = v('arg1', 'a desigualdade de oportunidades limita o desenvolvimento humano');
      const arg2 = v('arg2', 'os serviços essenciais ainda apresentam lacunas regionais');
      const arg3 = v('arg3', 'o debate público carece de planeamento de longo prazo');
      const obsFinal = v('obsFinal', 'Esperamos que medidas consistentes e solidárias conduzam a uma sociedade mais justa para as futuras gerações.');
      return {
        title,
        html: `<h1>${title}</h1>
<p>${tema.replace(/\.$/, '')}, pois ${arg1}, ${arg2} e, além do mais, ${arg3}.</p>
<h2>Primeiro argumento</h2>
<p>Em primeiro lugar, observamos que ${arg1}. Fatos amplamente noticiados demonstram a urgência de enfrentar essa questão com seriedade e exemplos concretos de domínio público.</p>
<h2>Segundo argumento</h2>
<p>Além disso, constatamos que ${arg2}. Tal cenário evidencia a necessidade de políticas contínuas que promovam equilíbrio e acesso universal.</p>
<h2>Terceiro argumento</h2>
<p>Outra preocupação constante refere-se ao facto de que ${arg3}. Sem uma visão integrada, os entraves tendem a repetir-se ao longo das décadas.</p>
<h2>Conclusão</h2>
<p>Em virtude dos fatos mencionados, reafirmamos que ${tema.charAt(0).toLowerCase() + tema.slice(1).replace(/\.$/, '')}. ${obsFinal}</p>`,
      };
    }

    case 'esquema-2': {
      const title = v('title', 'Causas e efeitos de uma questão atual');
      const tema = v('tema', 'Observa-se, nos últimos anos, um fenómeno social que merece análise atenta.');
      const causa = v('causa', 'Diversos fatores estruturais e carências acumuladas explicam a origem desse processo.');
      const conseq = v('consequencia', 'Os impactos refletem-se diretamente na rotina e nas condições de vida da população.');
      const obsFinal = v('obsFinal', 'Fazem-se necessárias ações preventivas voltadas para a raiz do problema.');
      return {
        title,
        html: `<h1>${title}</h1>
<p>${tema}</p>
<h2>Análise da causa</h2>
<p>Ao examinarmos algumas das causas desse quadro, verificamos que ${causa.charAt(0).toLowerCase() + causa.slice(1)}</p>
<h2>Desdobramento e consequência</h2>
<p>Em consequência disso, notamos que ${conseq.charAt(0).toLowerCase() + conseq.slice(1)}</p>
<h2>Conclusão</h2>
<p>Por tudo isso, admitimos a gravidade dessa relação entre origem e efeito. ${obsFinal}</p>`,
      };
    }

    case 'esquema-3': {
      const title = v('title', 'Um debate em aberto');
      const tema = v('tema', 'Muito se tem discutido recentemente acerca desta questão controversa na esfera pública.');
      const fav = v('favoraveis', 'Os defensores da medida argumentam que ela traria ganhos práticos e maior eficiência.');
      const con = v('contrarios', 'Outros, porém, apontam riscos éticos e impactos sociais indesejáveis.');
      const pos = v('posicao', 'Entendemos que o equilíbrio entre inovação e responsabilidade deve nortear qualquer decisão.');
      return {
        title,
        html: `<h1>${title}</h1>
<p>${tema} Muitos aspetos devem ser analisados na abordagem dessa questão.</p>
<h2>Aspetos favoráveis</h2>
<p>${fav}</p>
<h2>Aspetos contrários</h2>
<p>${con}</p>
<h2>Conclusão e posicionamento</h2>
<p>Por todos esses aspetos, percebemos a complexidade do debate. ${pos}</p>`,
      };
    }

    case 'esquema-4': {
      const title = v('title', 'Transformações através do tempo');
      const tema = v('tema', 'É indiscutível a profunda transformação observada neste domínio ao longo dos séculos.');
      const dist = v('distante', 'Em tempos passados, o ritmo das mudanças era lento e restrito a poucos grupos.');
      const prox = v('proxima', 'Foi somente a partir do século XX, com o avanço técnico e social, que o cenário ganhou nova escala.');
      const obsFinal = v('obsFinal', 'Dessa forma, compreendemos como o percurso histórico moldou os desafios do presente.');
      return {
        title,
        html: `<h1>${title}</h1>
<p>${tema}</p>
<h2>Época mais distante</h2>
<p>${dist}</p>
<h2>Época mais próxima e atualidade</h2>
<p>${prox}</p>
<h2>Conclusão histórica</h2>
<p>${obsFinal}</p>`,
      };
    }

    case 'esquema-5-v1': {
      const title = v('title', 'Contrastes entre territórios');
      const tema = v('tema', 'Comenta-se com frequência o contraste acentuado entre distintas áreas geográficas.');
      const a1 = v('area1', 'A primeira região enfrenta limitações de infraestrutura e maior vulnerabilidade socioeconómica.');
      const a2 = v('area2', 'Por outro lado, a segunda área concentra polos produtivos e melhores indicadores de acesso.');
      const obsFinal = v('obsFinal', 'Pela observação dos aspetos analisados, políticas de integração tornam-se indispensáveis.');
      return {
        title,
        html: `<h1>${title}</h1>
<p>${tema}</p>
<h2>Realidade da primeira região</h2>
<p>${a1}</p>
<h2>Realidade da segunda região</h2>
<p>${a2}</p>
<h2>Conclusão comparativa</h2>
<p>${obsFinal}</p>`,
      };
    }

    case 'esquema-5-v2': {
      const title = v('title', 'Duas realidades em comparação');
      const tema = v('tema', 'Nota-se uma distância significativa quando comparamos duas realidades geográficas distintas.');
      const aspA = v('aspetoA', 'Quanto às condições físicas e de infraestrutura, observa-se uma nítida disparidade de recursos.');
      const aspB = v('aspetoB', 'No plano socioeconómico, em contrapartida, os contrastes aprofundam-se nos indicadores de renda e trabalho.');
      const obsFinal = v('obsFinal', 'Em vista do que foi observado, urge equilibrar oportunidades entre ambas as regiões.');
      return {
        title,
        html: `<h1>${title}</h1>
<p>${tema}</p>
<h2>Comparação pelo primeiro aspeto</h2>
<p>${aspA}</p>
<h2>Comparação pelo segundo aspeto</h2>
<p>${aspB}</p>
<h2>Conclusão</h2>
<p>${obsFinal}</p>`,
      };
    }

    case 'esquema-6': {
      const title = v('title', 'Reflexão crítica sobre o presente');
      const tema = v('tema', 'Torna-se difícil compreender a persistência de graves contradições apesar dos recursos disponíveis.');
      const fatos = v('fatos', 'Diversos registos noticiosos e estudos públicos evidenciam lacunas recorrentes na garantia de direitos básicos.');
      const critica = v('critica', 'Tal quadro expõe escolhas institucionais que, com frequência, adiam soluções duradouras em nome de interesses imediatos.');
      const obsFinal = v('obsFinal', 'Resta saber por quanto tempo a coletividade aceitará o adiamento de respostas justas e eficazes.');
      return {
        title,
        html: `<h1>${title}</h1>
<p>${tema}</p>
<h2>Factos de conhecimento público</h2>
<p>${fatos}</p>
<h2>Análise crítica</h2>
<p>${critica}</p>
<h2>Considerações finais</h2>
<p>${obsFinal}</p>`,
      };
    }

    case 'piramide-invertida': {
      const title = v('title', 'Síntese factual e impacto imediato');
      const lead = v('lead', 'Segundo levantamentos públicos recentes, a transformação analisada já altera diretamente indicadores essenciais de acesso e eficiência.');
      const detalhes = v('detalhes', 'Os dados mais expressivos revelam ganhos mensuráveis nos setores prioritários, ainda que persistam assimetrias regionais.');
      const contexto = v('contexto', 'Para compreender esse cenário, convém observar os antecedentes institucionais acumulados nas últimas décadas.');
      const fecho = v('fecho', 'Dessa forma, o acompanhamento contínuo das próximas medidas determinará o ritmo de consolidação dos resultados.');
      return {
        title,
        html: `<h1>${title}</h1>
<p>${lead}</p>
<h2>Dados essenciais e impacto</h2>
<p>${detalhes}</p>
<h2>Contexto e antecedentes</h2>
<p>${contexto}</p>
<h2>Perspetivas</h2>
<p>${fecho}</p>`,
      };
    }

    case 'scqa': {
      const title = v('title', 'Diagnóstico e resposta estratégica');
      const situacao = v('situacao', 'Durante anos, modelos tradicionais asseguraram previsibilidade e estabilidade operacional no setor.');
      const complicacao = v('complicacao', 'Entretanto, novas pressões estruturais alteraram o equilíbrio existente e elevaram os custos de inação.');
      const questao = v('questao', 'Como responder com eficácia sem comprometer a sustentabilidade de longo prazo?');
      const resposta = v('resposta', 'A resposta consiste em modernizar processos centrais com metas claras, capacitação contínua e avaliação periódica.');
      return {
        title,
        html: `<h1>${title}</h1>
<p>${situacao.replace(/\.$/, '')}. ${complicacao.replace(/\.$/, '')}, o que impõe uma questão central: ${questao}</p>
<h2>Resposta principal (Tese)</h2>
<p>Para enfrentar esse impasse, entendemos que ${resposta.charAt(0).toLowerCase() + resposta.slice(1)}</p>
<h2>Evidências e pilares de sustentação</h2>
<p>Em primeiro lugar, levantamentos públicos comprovam que organizações que integram planeamento e formação obtêm maior resiliência. Além disso, a transparência de metas reduz desperdícios.</p>
<h2>Encaminhamento prático</h2>
<p>Sendo assim, a implementação coordenada destas diretrizes transforma a complicação inicial em oportunidade duradoura.</p>`,
      };
    }

    case 'toulmin': {
      const title = v('title', 'Argumentação fundamentada e refutação');
      const alegacao = v('alegacao', 'Na maioria dos contextos verificáveis, políticas baseadas em evidências produzem resultados superiores quando acompanhadas de avaliação contínua.');
      const dados = v('dados', 'Dados comparativos de domínio público indicam redução consistente de falhas operacionais sempre que há critérios transparentes.');
      const garantia = v('garantia', 'Tal vínculo justifica-se porque metas mensuráveis orientam os recursos para onde o impacto social é comprovadamente maior.');
      const refutacao = v('refutacao', 'Embora críticos apontem custos iniciais de adaptação, a economia gerada pela redução de retrabalho compensa esse investimento no médio prazo.');
      return {
        title,
        html: `<h1>${title}</h1>
<p>${alegacao}</p>
<h2>Dados e evidências de apoio</h2>
<p>Como se observa nos registos disponíveis, ${dados.charAt(0).toLowerCase() + dados.slice(1)}</p>
<h2>Garantia lógica</h2>
<p>${garantia}</p>
<h2>Objeções previsíveis e refutação</h2>
<p>Críticos podem alegar reservas quanto à execução imediata. Contudo, ${refutacao.charAt(0).toLowerCase() + refutacao.slice(1)}</p>
<h2>Conclusão qualificada</h2>
<p>Dado o exposto, a tese sustenta-se com solidez dentro das condições institucionais analisadas.</p>`,
      };
    }

    case 'problema-solucao': {
      const title = v('title', 'Caminhos para superar um entrave estrutural');
      const problema = v('problema', 'Torna-se urgente enfrentar um problema persistente que compromete o bem-estar coletivo e amplia desigualdades.');
      const causa = v('causa', 'Ao examinarmos as raízes desse impasse, verificamos lacunas históricas de investimento e coordenação.');
      const solucao = v('solucao', 'Para reverter esse quadro, cabe ao poder público e às instituições parceiras implementar ações preventivas contínuas, a fim de garantir acesso equitativo.');
      const viabilidade = v('viabilidade', 'Dessa forma, em contraste com os custos da omissão, assegura-se progresso sustentável e mensurável para toda a população.');
      return {
        title,
        html: `<h1>${title}</h1>
<p>${problema}</p>
<h2>Raízes estruturais e impacto</h2>
<p>${causa}</p>
<h2>Proposta de intervenção e viabilidade</h2>
<p>${solucao}</p>
<h2>Projeção e conclusão</h2>
<p>${viabilidade}</p>`,
      };
    }

    case 'dialetica': {
      const title = v('title', 'Entre dois polos: busca de síntese');
      const tema = v('tema', 'O debate contemporâneo revela uma tensão profunda entre dois valores aparentemente opostos.');
      const tese = v('tese', 'Numa primeira leitura, a tese dominante enfatiza ganhos de escala, velocidade e padronização.');
      const antitese = v('antitese', 'Por outro lado, a antítese crítica evidencia que tal modelo, isolado, gera exclusão e perda de autonomia.');
      const sintese = v('sintese', 'Portanto, uma síntese superadora exige integrar eficiência técnica com salvaguardas éticas e participação humana.');
      return {
        title,
        html: `<h1>${title}</h1>
<p>${tema}</p>
<h2>Tese inicial</h2>
<p>${tese}</p>
<h2>Antítese crítica</h2>
<p>${antitese}</p>
<h2>Síntese superadora</h2>
<p>${sintese}</p>`,
      };
    }

    case 'tutorial': {
      const title = v('title', 'Como executar este processo passo a passo');
      const objetivo = v('objetivo', 'Neste guia prático, apresentamos o percurso completo e os pré-requisitos para concluir a tarefa com segurança.');
      const passo1 = v('passo1', 'Em primeiro lugar, organize os materiais de base e valide as configurações iniciais antes de avançar.');
      const passo2 = v('passo2', 'Em seguida, execute o procedimento principal seguindo a sequência recomendada sem omitir validações.');
      const verificacao = v('verificacao', 'Por fim, verifique os critérios finais de qualidade para confirmar que o resultado corresponde ao esperado.');
      return {
        title,
        html: `<h1>${title}</h1>
<p>${objetivo}</p>
<h2>Passo 1 — Preparação</h2>
<p>${passo1}</p>
<h2>Passo 2 — Execução</h2>
<p>${passo2}</p>
<h2>Verificação final</h2>
<p>${verificacao}</p>`,
      };
    }

    case 'recensao': {
      const title = v('title', 'Leitura crítica da obra analisada');
      const apresentacao = v('apresentacao', 'Publicada recentemente, a obra examina questões centrais da atualidade a partir de sólida pesquisa contextual.');
      const sintese = v('sintese', 'Ao longo dos capítulos principais, o autor sustenta que transformações estruturais exigem novas categorias de análise.');
      const critica = v('critica', 'Por um lado, a clareza expositiva fortalece a leitura; por outro, alguns argumentos carecem de maior evidência empírica comparada.');
      const fecho = v('fecho', 'Em síntese, trata-se de leitura recomendável para quem procura compreender o tema com rigor e senso crítico.');
      return {
        title,
        html: `<h1>${title}</h1>
<p>${apresentacao}</p>
<h2>Síntese dos argumentos centrais</h2>
<p>${sintese}</p>
<h2>Pontos fortes e limitações</h2>
<p>${critica}</p>
<h2>Apreciação final</h2>
<p>${fecho}</p>`,
      };
    }
  }
}

export interface ParagraphContextInput {
  blockTag: string;
  paragraphIndex: number; // 0-based index among paragraphs
  totalParagraphs: number;
  precedingHeading: string;
  paragraphText: string;
  textBeforeCursor: string;
  metaTitle: string;
  styleId: WritingStyleId;
  docIssues: DiagnosticIssue[];
  isAcademicMode?: boolean;
}

export function analyzeParagraphContext(ctx: ParagraphContextInput): ParagraphCoachReport {
  const headingLower = (ctx.precedingHeading || '').toLowerCase();
  const text = (ctx.paragraphText || '').trim();
  const before = (ctx.textBeforeCursor || '').trim();
  const lower = text.toLowerCase();
  const words = text ? text.split(/\s+/).filter(Boolean) : [];
  const styleMeta = WRITING_STYLES.find((s) => s.id === ctx.styleId) || WRITING_STYLES[0];

  // Determine paragraph role
  let role: ParagraphRole = 'desenvolvimento';
  let roleLabel = `Desenvolvimento · Parágrafo ${Math.max(1, ctx.paragraphIndex + 1)}`;

  if (/^H[1-6]$/.test(ctx.blockTag)) {
    role = 'titulo';
    roleLabel = ctx.blockTag === 'H1' ? 'Título Principal (H1)' : `Subtítulo de Secção (${ctx.blockTag})`;
  } else if (
    ctx.paragraphIndex <= 0 ||
    /introdu[çc][ãa]o|abertura|tema/.test(headingLower)
  ) {
    role = 'introducao';
    roleLabel = 'Introdução (Abertura & Tema)';
  } else if (
    /conclus[ãa]o|considera[çc][õo]es finais|fecho|s[íi]ntese|verifica[çc][ãa]o final/.test(
      headingLower
    ) ||
    (ctx.totalParagraphs >= 3 && ctx.paragraphIndex >= ctx.totalParagraphs - 1)
  ) {
    role = 'conclusao';
    roleLabel = 'Conclusão (Síntese & Fecho)';
  }

  // Filter diagnostics belonging to the active paragraph
  const warnings = ctx.docIssues.filter(
    (issue) =>
      typeof issue.paragraphIndex === 'number' && issue.paragraphIndex === ctx.paragraphIndex
  );
  // Local paragraph integrity checks (broken citation attribution, direct quote without year/page, stray punct space)
  if (/\b(?:segundo|conforme|de\s+acordo\s+com|consoante|para|apud|according\s+to)\s*[,;:]/i.test(text)) {
    warnings.push({
      id: `coach-broken-cite-${ctx.paragraphIndex}`,
      category: 'estrutura',
      severity: 'error',
      ruleRef: 'Citações',
      title: 'Atribuição sem autor detetada',
      detail: 'Falta indicar o autor/obra logo após "Segundo", "Conforme" ou expressão equivalente.',
      paragraphIndex: ctx.paragraphIndex,
    });
  } else if (
    /"[^"]{15,}"/.test(text) &&
    !/\(\s*[A-ZÀ-Ý][^\)]{1,45}\d{4}/.test(text) &&
    !/[A-ZÀ-Ý][a-zà-ý]+(?:\s+et\s+al\.)?\s*\(\d{4}/.test(text)
  ) {
    warnings.push({
      id: `coach-quote-no-source-${ctx.paragraphIndex}`,
      category: 'estrutura',
      severity: 'warning',
      ruleRef: 'Citações Diretas',
      title: 'Citação direta sem autor/ano/página',
      detail: 'Toda citação entre aspas deve indicar Autor, Ano e Página (ex.: Gehl, 2013, p. 21).',
      paragraphIndex: ctx.paragraphIndex,
    });
  }
  if (/[^\s]\s+([.,;:!?])(?=\s|$|["'»”)])/.test(text)) {
    warnings.push({
      id: `coach-stray-space-${ctx.paragraphIndex}`,
      category: 'cap-xiv',
      severity: 'warning',
      ruleRef: 'Revisão',
      title: 'Espaço antes de sinal de pontuação',
      detail: 'Remova o espaço antes do ponto ou vírgula (verifique se falta alguma referência).',
      paragraphIndex: ctx.paragraphIndex,
    });
  }

  // Build step-by-step coach checklist & contextual connector paths
  const steps: ParagraphStep[] = [];
  const suggestions: ContextualSuggestion[] = [];
  let nextMoveSummary = '';

  const endsWithCommaOrClause = /[,;:]$/.test(before);
  const atParagraphStart = before.length < 18;
  const hasOpeningConnector = TRANSITION_MARKERS.some((m) => lower.slice(0, 90).includes(m));
  const hasIntroCausal = /\b(pois|porque|uma vez que|visto que|j[áa] que)\b/i.test(text);
  const hasTwoOrMoreClauses = (text.match(/,|;| e /g) || []).length >= 2 || words.length >= 26;
  const hasExampleOrEvidence =
    /(por exemplo|como se observa|dados|not[íi]ci|estudos|estat[íi]stic|hist[óo]ric|pesquisa|relat[óo]rio|isto [ée]|ou seja|em consequ[êe]ncia)/i.test(
      text
    );
  const hasConclusionOpener = CONCLUSION_STARTERS.some((s) =>
    lower.slice(0, 90).includes(s)
  );

  if (role === 'titulo') {
    const hasVerb = hasVerbInText(text);
    const shortEnough = words.length > 0 && words.length <= 8;
    steps.push(
      {
        id: 't-conciso',
        label: 'Referência curta ao assunto (2 a 8 palavras)',
        done: shortEnough,
        hint: 'Prefira uma expressão nominal limpa que desperte curiosidade sem esgotar a tese.',
      },
      {
        id: 't-sem-verbo',
        label: 'Evitar verbo conjugado no título (Cap. VII)',
        done: text.length > 0 && !hasVerb,
        hint: 'Guarde a afirmação completa com verbo para o Tema na Introdução.',
      },
      {
        id: 't-limpo',
        label: 'Sem aspas nem rótulo "Título:"',
        done: text.length > 0 && !/^["'«“]|^t[íi]tulo\s*:/i.test(text),
        hint: 'Escreva diretamente o enunciado limpo.',
      }
    );
    nextMoveSummary =
      'Após definir o título nominal, passe para o 1º parágrafo e apresente o Tema com verbo e justificativa.';
    suggestions.push(
      {
        id: 's-tit-1',
        connector: 'Os desafios de ',
        pathLabel: 'Enquadramento analítico',
        why: 'Ótimo arranque nominal sem verbo para dissertações clássicas.',
        exampleSnippet: 'Os desafios da mobilidade nas grandes metrópoles',
      },
      {
        id: 's-tit-2',
        connector: 'Contrastes e caminhos da ',
        pathLabel: 'Abordagem crítica ou comparativa',
        why: 'Funciona bem nos Esquemas nº 3, nº 5 e nº 6.',
        exampleSnippet: 'Contrastes e caminhos da educação pública contemporânea',
      }
    );
  } else if (role === 'introducao') {
    const hasTemaVerb = words.length >= 8 && hasVerbInText(text);

    if (ctx.styleId === 'tutorial') {
      steps.push(
        {
          id: 'i-tut-obj',
          label: 'Definir claramente o objetivo prático do guia',
          done: hasTemaVerb,
          hint: 'Diga ao leitor exatamente o que conseguirá fazer no fim.',
          insertSample: 'Neste guia prático, apresentamos o percurso completo para ',
        },
        {
          id: 'i-tut-esc',
          label: 'Indicar âmbito e pré-requisitos principais',
          done: words.length >= 18,
          hint: 'Mencione o nível esperado ou recursos necessários antes dos passos.',
        }
      );
      nextMoveSummary = 'Contextualizado o objetivo, avance para uma secção H2 de Pré-requisitos ou Passo 1.';
      suggestions.push(
        {
          id: 's-tut-1',
          connector: 'Com o objetivo de ',
          pathLabel: 'Explicar finalidade',
          why: 'Liga o propósito do tutorial à ação prática.',
          exampleSnippet: 'Com o objetivo de automatizar revisões, configuraremos um fluxo de trabalho em três etapas.',
        },
        {
          id: 's-tut-2',
          connector: 'Em primeiro lugar,',
          pathLabel: 'Abrir sequência',
          why: 'Prepara a transição para o primeiro passo.',
          exampleSnippet: 'Em primeiro lugar, confirme se os ficheiros de base estão organizados na pasta do projeto.',
        }
      );
    } else if (ctx.styleId === 'piramide-invertida' || ctx.styleId === 'informativo') {
      steps.push(
        {
          id: 'i-pi-lead',
          label: 'Entregar o facto central (O quê, Quem e Impacto) logo no Lead',
          done: hasTemaVerb && words.length >= 12,
          hint: 'Na Pirâmide Invertida, a conclusão principal abre o texto sem suspense.',
          insertSample: 'Segundo levantamentos recentes, ',
        },
        {
          id: 'i-pi-scope',
          label: 'Delimitar contexto espacial ou temporal do acontecimento',
          done: words.length >= 22,
          hint: 'Indique onde, quando ou a quem o facto central diz respeito.',
        }
      );
      nextMoveSummary =
        'No Lead da Pirâmide Invertida, entregue o essencial primeiro e deixe detalhes para os parágrafos seguintes.';
      suggestions.push(
        {
          id: 's-pi-1',
          connector: 'De acordo com',
          pathLabel: 'Ancorar o Lead em fonte',
          why: 'Credibiliza imediatamente o facto principal de abertura.',
          exampleSnippet: 'De acordo com registos setoriais recentes, o transporte ferroviário reduziu em 30% os atrasos matinais.',
        },
        {
          id: 's-pi-2',
          connector: 'Nos últimos meses,',
          pathLabel: 'Enquadramento temporal',
          why: 'Situa rapidamente a relevância atual da notícia ou análise.',
          exampleSnippet: 'Nos últimos meses, transformações regulatórias alteraram a rotina de pequenas empresas.',
        }
      );
    } else if (ctx.styleId === 'scqa') {
      const hasQuestionOrTension = /\?|\b(entretanto|contudo|por[ée]m|todavia|imp[õo]e|desafio)\b/i.test(text);
      steps.push(
        {
          id: 'i-scqa-s',
          label: 'Estabelecer a Situação consensual (facto que o leitor aceita)',
          done: hasTemaVerb,
          hint: 'Comece com uma verdade partilhada antes de introduzir o conflito.',
          insertSample: 'Atualmente, observa-se que ',
        },
        {
          id: 'i-scqa-cq',
          label: 'Introduzir a Complicação e a Questão central',
          done: hasQuestionOrTension && words.length >= 20,
          hint: 'Mostre o que rompeu a estabilidade e formule a pergunta que o corpo responderá.',
          insertSample: ' Entretanto, surgiu um novo impasse: como ',
        }
      );
      nextMoveSummary =
        'No método SCQA, una Situação + Complicação + Questão na abertura para apresentar a Resposta no 2º parágrafo.';
      suggestions.push(
        {
          id: 's-scqa-1',
          connector: 'Entretanto,',
          pathLabel: 'Introduzir Complicação (C)',
          why: 'Marca o ponto de viragem entre a situação estável e o problema.',
          exampleSnippet: 'Durante anos, o modelo presencial bastou; entretanto, a dispersão das equipas exigiu novas regras.',
        },
        {
          id: 's-scqa-2',
          connector: 'o que acarreta',
          pathLabel: 'Evidenciar urgência da Questão',
          why: 'Conecta a complicação à necessidade de uma resposta estratégica.',
          exampleSnippet: '...o que acarreta queda de retenção e levanta uma questão central sobre a gestão híbrida.',
        }
      );
    } else if (ctx.styleId === 'toulmin') {
      const hasQualifier = /\b(na maioria|em geral|em certa medida|frequentemente|tende a|desde que)\b/i.test(text);
      steps.push(
        {
          id: 'i-tl-claim',
          label: 'Formular Alegação clara (Claim) com escopo preciso',
          done: hasTemaVerb,
          hint: 'Declare a tese de forma defensável perante dados e objeções.',
          insertSample: 'Entendemos que, na maioria dos contextos verificáveis, ',
        },
        {
          id: 'i-tl-qual',
          label: 'Qualificar o alcance da afirmação (evitando absolutismos)',
          done: hasQualifier || words.length >= 20,
          hint: 'Expressões como "na maioria dos casos" ou "em certa medida" protegem a tese de refutações fáceis.',
          insertSample: ' em certa medida, desde que ',
        }
      );
      nextMoveSummary =
        'No modelo Toulmin, apresente uma Alegação qualificada e prepare os Dados e a Garantia lógica no Desenvolvimento.';
      suggestions.push(
        {
          id: 's-tl-1',
          connector: 'Em certa medida,',
          pathLabel: 'Qualificador Toulmin',
          why: 'Delimita condições em que a alegação é válida sem exagero.',
          exampleSnippet: 'Em certa medida, a flexibilidade laboral eleva o desempenho, desde que existam metas objetivas.',
        },
        {
          id: 's-tl-2',
          connector: 'uma vez que',
          pathLabel: 'Antecipar Garantia lógica',
          why: 'Indica o princípio que sustentará as evidências do próximo parágrafo.',
          exampleSnippet: 'A medida justifica-se, uma vez que equipas autónomas respondem mais depressa a imprevistos.',
        }
      );
    } else if (ctx.styleId === 'problema-solucao') {
      steps.push(
        {
          id: 'i-ps-prob',
          label: 'Diagnosticar o Problema central e a sua urgência social',
          done: hasTemaVerb,
          hint: 'Mostre quem é afetado e por que o problema exige resposta imediata.',
          insertSample: 'Torna-se urgente enfrentar o agravamento de ',
        },
        {
          id: 'i-ps-ponte',
          label: 'Indicar que o artigo analisará causas e proporá solução viável',
          done: words.length >= 20,
          hint: 'Crie expectativa para a análise das raízes e o plano de intervenção.',
        }
      );
      nextMoveSummary =
        'Delimite o Problema com clareza na abertura; no parágrafo seguinte, investigue as causas estruturais.';
      suggestions.push(
        {
          id: 's-ps-1',
          connector: 'É indiscutível que',
          pathLabel: 'Firmar urgência do problema',
          why: 'Evita aberturas genéricas e coloca o problema no centro.',
          exampleSnippet: 'É indiscutível que a evasão escolar compromete o desenvolvimento social e económico do país.',
        },
        {
          id: 's-ps-2',
          connector: 'visto que',
          pathLabel: 'Provar gravidade imediata',
          why: 'Relaciona o diagnóstico a um impacto visível.',
          exampleSnippet: 'O tema exige resposta imediata, visto que afeta diretamente milhares de jovens em idade formativa.',
        }
      );
    } else if (ctx.styleId === 'esquema-3' || ctx.styleId === 'dialetica' || ctx.styleId === 'recensao') {
      steps.push(
        {
          id: 'i-e3-tema',
          label:
            ctx.styleId === 'recensao'
              ? 'Apresentar autor, obra e questão central examinada'
              : 'Apresentar o assunto ou tensão conceitual de forma equilibrada',
          done: hasTemaVerb,
          hint:
            ctx.styleId === 'recensao'
              ? 'Situe o leitor sobre quem escreveu a obra, quando surgiu e qual problema aborda.'
              : 'Pode formular como constatação do debate público ou tensão entre duas perspetivas.',
          insertSample:
            ctx.styleId === 'recensao'
              ? 'Publicada por [Autor], a obra examina com profundidade '
              : 'Muito se tem discutido recentemente acerca de ',
        },
        {
          id: 'i-e3-ponte',
          label:
            ctx.styleId === 'recensao'
              ? 'Anunciar que serão avaliados os argumentos e limites da obra'
              : 'Anunciar os dois polos a examinar antes da síntese/posição final',
          done: words.length >= 22,
          hint: 'Reserve o juízo final ou síntese para depois de apresentar ambos os ângulos.',
          insertSample: ' Diversos aspetos merecem análise ponderada antes de qualquer conclusão.',
        }
      );
      nextMoveSummary =
        ctx.styleId === 'recensao'
          ? 'Apresentada a obra, dedique o próximo parágrafo à síntese fiel das teses do autor.'
          : 'Apresente a tensão sem tomar partido absoluto e prepare os dois polos no Desenvolvimento.';
      suggestions.push(
        {
          id: 's-e3-1',
          connector: 'Embora',
          pathLabel: 'Reconhecer tensão inicial',
          why: 'Excelente para introduzir nuance num tema dividido ou obra complexa.',
          exampleSnippet: 'Embora a automação acelere processos industriais, suscita sérias reservas quanto à proteção do emprego.',
        },
        {
          id: 's-e3-2',
          connector: 'uma vez que',
          pathLabel: 'Justificar relevância da análise',
          why: 'Explica por que o debate ou obra merece leitura atenta hoje.',
          exampleSnippet: 'O tema divide opiniões, uma vez que contrapõe eficiência económica e coesão social.',
        }
      );
    } else if (ctx.isAcademicMode) {
      const hasProblemOrGap =
        /\b(problema|quest[aã]o|lacuna|entrave|desafio|desigualdad|pergunta|em que medida|como\s+[a-z])/i.test(
          text
        );
      const hasObjectiveCue =
        /\b(objetiv|prop[oõ]e-se|busca-se|pretende-se|visa\b|analisar|investigar|compreender|avaliar|verificar|examinar|identificar|comparar)/i.test(
          text
        );
      const hasStructureCue =
        /\b(est[ae]\s+(?:monografia|trabalho|disserta[cç][aã]o|tese|estudo|artigo)|cap[ií]tulo|sec[cç][aã]o|organiza-se|divide-se|metodologia|enquadramento)/i.test(
          text
        );
      steps.push(
        {
          id: 'i-acad-tema',
          label: 'Contextualizar o tema e delimitar o problema/lacuna',
          done: hasTemaVerb && hasProblemOrGap && words.length >= 25,
          hint: 'Apresente o fenómeno e aponte claramente o problema de investigação (não apenas uma frase genérica).',
          insertSample: 'No contexto atual, observa-se um entrave relevante em ',
        },
        {
          id: 'i-acad-obj',
          label: 'Enunciar a Pergunta de Partida e/ou o Objetivo Geral',
          done: hasObjectiveCue,
          hint: 'Use verbos no infinitivo (analisar, comparar, avaliar) ou formule explicitamente a pergunta de investigação.',
          insertSample: ' Diante disso, o presente trabalho tem como objetivo geral analisar ',
        },
        {
          id: 'i-acad-just',
          label: 'Justificar relevância e apresentar a estrutura do trabalho',
          done: hasIntroCausal && hasStructureCue,
          hint: 'Explique por que o estudo importa e indique brevemente o que será abordado nos capítulos seguintes.',
          insertSample: ' A pesquisa justifica-se pela sua relevância social e organiza-se em ',
        }
      );
      if (!hasProblemOrGap) {
        nextMoveSummary = 'Delimite o problema ou lacuna concreta antes de avançar.';
      } else if (!hasObjectiveCue) {
        nextMoveSummary = 'Enuncie o Objetivo Geral ou a Pergunta de Partida desta investigação.';
      } else if (!hasStructureCue) {
        nextMoveSummary = 'Acrescente um parágrafo com a justificação, metodologia e roteiro dos capítulos.';
      } else {
        nextMoveSummary = 'Introdução académica encaminhada — confira se está alinhada com a Bússola e apoiada por fontes.';
      }
      if (atParagraphStart) {
        suggestions.push(
          {
            id: 's-acad-open1',
            connector: 'No contexto atual,',
            pathLabel: 'Situar fenómeno e lacuna',
            why: 'Abre a introdução científica ancorada num problema observável.',
            exampleSnippet: 'No contexto atual, observa-se um entrave persistente na integração entre transporte público e habitação periférica.',
          },
          {
            id: 's-acad-open2',
            connector: 'Esta investigação tem como objetivo',
            pathLabel: 'Explicitar objetivo geral',
            why: 'Liga diretamente o texto à Pergunta de Partida definida na Bússola.',
            exampleSnippet: 'Esta investigação tem como objetivo analisar em que medida corredores dedicados reduzem o tempo médio de deslocação.',
          }
        );
      } else {
        suggestions.push(
          {
            id: 's-acad-mid1',
            connector: 'Diante desse problema, questiona-se:',
            pathLabel: 'Formular Pergunta de Partida',
            why: 'Explicitamente delimita o foco investigativo da monografia/dissertação.',
            exampleSnippet: 'Diante desse problema, questiona-se: de que forma o planeamento integrado reduz assimetrias urbanas?',
          },
          {
            id: 's-acad-mid2',
            connector: 'O trabalho organiza-se em',
            pathLabel: 'Roteiro dos capítulos',
            why: 'Orienta o leitor e a banca sobre a arquitetura da monografia.',
            exampleSnippet: 'O trabalho organiza-se em quatro capítulos: enquadramento teórico, metodologia, análise de resultados e conclusão.',
          }
        );
      }
    } else {
      steps.push(
        {
          id: 'i-tema',
          label: 'Afirmar o Tema em oração completa (com verbo e posição)',
          done: hasTemaVerb,
          hint: 'Evite começar vazio; declare o facto ou problema central logo na primeira frase.',
          insertSample: 'É evidente que ',
        },
        {
          id: 'i-pois',
          label: 'Ligar à justificação ("pois", "uma vez que", "visto que")',
          done: hasIntroCausal || ctx.styleId === 'esquema-2' || ctx.styleId === 'esquema-4',
          hint: 'Responda à pergunta "Por quê?" logo após afirmar o Tema.',
          insertSample: ', pois ',
        },
        {
          id: 'i-args',
          label: 'Anunciar 2 ou 3 argumentos que serão desenvolvidos',
          done: hasTwoOrMoreClauses,
          hint: 'Cada argumento citado aqui ganhará um parágrafo próprio no Desenvolvimento.',
          insertSample: ' e, além do mais, ',
        }
      );

      if (!hasTemaVerb) {
        nextMoveSummary = 'Comece afirmando o Tema como oração completa com verbo no presente.';
      } else if (!hasIntroCausal) {
        nextMoveSummary = 'Tema afirmado! Agora ligue aos motivos com um conector causal.';
      } else {
        nextMoveSummary = 'Introdução encadeada! Feche enumerando o último argumento com "e, além do mais,".';
      }

      if (atParagraphStart) {
        suggestions.push(
          {
            id: 's-in-open1',
            connector: 'É indiscutível que',
            pathLabel: 'Abertura firme do Tema',
            why: 'Coloca a tese logo na primeira frase sem rodeios.',
            exampleSnippet: 'É indiscutível que o crescimento desordenado das cidades agrava as desigualdades urbanas.',
          },
          {
            id: 's-in-open2',
            connector: 'Observamos que',
            pathLabel: 'Constatação coletiva (1ª plural)',
            why: 'Cumpre o Cap. XIV evitando "eu acho" ou "eu observo".',
            exampleSnippet: 'Observamos que a leitura crítica enfrenta obstáculos crescentes no ambiente digital.',
          },
          {
            id: 's-in-open3',
            connector: 'Embora',
            pathLabel: 'Introdução por contraste',
            why: 'Reconhece um lado positivo antes de apontar o entrave central.',
            exampleSnippet: 'Embora existam avanços tecnológicos notáveis, persistem lacunas no acesso à educação básica.',
          }
        );
      } else if (endsWithCommaOrClause || !hasIntroCausal) {
        suggestions.push(
          {
            id: 's-in-mid1',
            connector: 'pois',
            pathLabel: 'Responder "Por quê?" (Esquema nº 1)',
            why: 'Partícula clássica para unir o Tema aos argumentos na Introdução.',
            exampleSnippet: 'A vida urbana enfrenta graves entraves, pois o transporte é insuficiente e a habitação encareceu.',
          },
          {
            id: 's-in-mid2',
            connector: 'uma vez que',
            pathLabel: 'Justificativa formal',
            why: 'Alternativa elegante a "pois" em frases mais extensas.',
            exampleSnippet: 'A preservação ambiental exige ação urgente, uma vez que os recursos hídricos dão sinais de escassez.',
          },
          {
            id: 's-in-mid3',
            connector: 'visto que',
            pathLabel: 'Evidência partilhada',
            why: 'Indica causa amplamente conhecida pelo leitor.',
            exampleSnippet: 'O planeamento escolar torna-se essencial, visto que a evasão compromete o futuro profissional dos jovens.',
          },
          {
            id: 's-in-mid4',
            connector: 'além do mais,',
            pathLabel: 'Somar último argumento',
            why: 'Fecha a enumeração de argumentos da Introdução.',
            exampleSnippet: '...faltam investimentos na periferia e, além do mais, a coordenação entre municípios é frágil.',
          }
        );
      } else {
        suggestions.push(
          {
            id: 's-in-end1',
            connector: 'além do mais,',
            pathLabel: 'Acrescentar 3º argumento',
            why: 'Prepara a ponte para o terceiro parágrafo do Desenvolvimento.',
            exampleSnippet: '...compromete o atendimento básico e, além do mais, desestimula a permanência de profissionais qualificados.',
          },
          {
            id: 's-in-end2',
            connector: 'sobretudo',
            pathLabel: 'Dar ênfase ao ponto principal',
            why: 'Recorta o foco antes de fechar a Introdução.',
            exampleSnippet: 'Esse quadro afeta toda a coletividade, sobretudo as famílias que dependem exclusivamente da rede pública.',
          }
        );
      }
    }
  } else if (role === 'conclusao') {
    const restatesTheme =
      words.length >= 14 &&
      extractKeywords(ctx.metaTitle).some((tk) =>
        extractKeywords(text).some((pw) => wordsAreRelated(tk, pw))
      );
    const hasFinalLook = words.length >= 22;

    steps.push(
      {
        id: 'c-expr',
        label:
          ctx.styleId === 'dialetica'
            ? 'Abrir com expressão de síntese superadora ("Portanto,", "Em síntese,")'
            : ctx.styleId === 'toulmin'
            ? 'Abrir com fecho lógico qualificado ("Dado o exposto,", "Sendo assim,")'
            : 'Abrir com expressão inicial de conclusão (Cap. VIII)',
        done: hasConclusionOpener,
        hint: 'Sinalize ao leitor o fechamento lógico com uma fórmula conclusiva.',
        insertSample:
          ctx.styleId === 'dialetica'
            ? 'Em síntese, '
            : ctx.styleId === 'toulmin'
            ? 'Dado o exposto, '
            : 'Em virtude dos fatos mencionados, ',
      },
      {
        id: 'c-tema',
        label:
          ctx.styleId === 'dialetica'
            ? 'Integrar os contributos válidos da Tese e da Antítese'
            : 'Reafirmar o Tema à luz dos argumentos expostos',
        done: restatesTheme || words.length >= 16,
        hint: 'Retome a ideia central com novas palavras, sem copiar literalmente a introdução.',
      },
      {
        id: 'c-obs',
        label:
          ctx.styleId === 'problema-solucao'
            ? 'Contrastar futuro positivo com o custo de não agir (Visualização)'
            : 'Fechar com observação final, encaminhamento ou expectativa',
        done: hasFinalLook,
        hint: 'Aponte caminho construtivo, agente responsável ou alerta ponderado.',
        insertSample: ' Esperamos, assim, que medidas consistentes promovam avanços duradouros.',
      }
    );

    if (!hasConclusionOpener) {
      nextMoveSummary = 'Inicie a Conclusão com uma partícula de síntese antes de retomar o Tema.';
    } else if (!hasFinalLook) {
      nextMoveSummary = 'Agora feche com uma observação final construtiva ou proposta de encaminhamento.';
    } else {
      nextMoveSummary = 'Conclusão bem estruturada! Revise repetição de palavras e pontuação final.';
    }

    if (atParagraphStart || !hasConclusionOpener) {
      suggestions.push(
        {
          id: 's-co-1',
          connector: 'Em virtude dos fatos mencionados,',
          pathLabel: 'Conclusão clássica (Cap. VIII)',
          why: 'Fórmula tradicional ideal para Esquemas nº 1 e nº 2.',
          exampleSnippet: 'Em virtude dos fatos mencionados, entendemos que o investimento contínuo na educação é inadiável.',
        },
        {
          id: 's-co-2',
          connector: 'Dessa forma,',
          pathLabel: 'Fecho direto e fluido',
          why: 'Conecta rapidamente o desenvolvimento à síntese final.',
          exampleSnippet: 'Dessa forma, políticas integradas de transporte e habitação tornam-se indispensáveis para equilibrar a cidade.',
        },
        {
          id: 's-co-3',
          connector: 'Sendo assim,',
          pathLabel: 'Dedução natural',
          why: 'Funciona bem após ponderação de prós e contras ou dialética.',
          exampleSnippet: 'Sendo assim, cabe conciliar inovação tecnológica com garantias reais para os trabalhadores.',
        },
        {
          id: 's-co-4',
          connector: 'Dado o exposto,',
          pathLabel: 'Fecho formal incisivo',
          why: 'Muito indicado para Toulmin, SCQA e análises críticas.',
          exampleSnippet: 'Dado o exposto, fica evidente que a transparência orçamental depende de fiscalização participativa.',
        }
      );
    } else {
      suggestions.push(
        {
          id: 's-co-m1',
          connector: 'Para tanto,',
          pathLabel: 'Introduzir meios de solução',
          why: 'Retoma a meta e indica quem ou o que deve agir.',
          exampleSnippet: 'Para tanto, o poder público deve priorizar a formação docente e a manutenção das escolas.',
        },
        {
          id: 's-co-m2',
          connector: 'a fim de que',
          pathLabel: 'Apontar finalidade positiva',
          why: 'Projeta o benefício futuro da medida proposta.',
          exampleSnippet: '...ampliando as linhas férreas, a fim de que o trajeto diário deixe de comprometer a saúde da população.',
        },
        {
          id: 's-co-m3',
          connector: 'Com o objetivo de',
          pathLabel: 'Ação institucional concreta',
          why: 'Evita fechos vagos como "esperamos que tudo melhore".',
          exampleSnippet: 'Com o objetivo de reduzir essas disparidades, impõe-se a criação de metas anuais auditáveis.',
        }
      );
    }
  } else {
    // DESENVOLVIMENTO
    steps.push(
      {
        id: 'd-lig',
        label: 'Iniciar ligando ao parágrafo anterior ou ordenando o argumento',
        done: hasOpeningConnector,
        hint: 'Use partículas como "Em primeiro lugar,", "Além disso,", "Em consequência disso," ou "Por outro lado,".',
        insertSample: ctx.paragraphIndex <= 1 ? 'Em primeiro lugar, ' : 'Além disso, ',
      },
      {
        id: 'd-foco',
        label: 'Desenvolver 1 argumento claro com extensão suficiente (>= 25 palavras)',
        done: words.length >= 25,
        hint: 'Evite parágrafos telegráficos de uma única frase solta.',
      },
      {
        id: 'd-evid',
        label: 'Sustentar com facto de domínio público, exemplo ou consequência',
        done: hasExampleOrEvidence,
        hint: 'Substitua opiniões vagas por factos noticiados, relações de causa/efeito ou explicações claras.',
        insertSample: ' Como se observa em ',
      }
    );

    if (!hasOpeningConnector) {
      nextMoveSummary = 'Comece com uma partícula de ligação adequada ao estilo escolhido.';
    } else if (!hasExampleOrEvidence) {
      nextMoveSummary = 'Amplie o argumento com um facto público, esclarecimento ("isto é,") ou impacto causal.';
    } else {
      nextMoveSummary = 'Parágrafo sólido! Verifique se mantém ligação lexical com o Tema e tom impessoal.';
    }

    if (atParagraphStart) {
      if (ctx.styleId === 'esquema-2') {
        suggestions.push(
          {
            id: 's-d2-1',
            connector: 'Ao examinarmos as causas desse quadro,',
            pathLabel: 'Caminho Causal (Parágrafo 2)',
            why: 'Abre a explicação da origem no Esquema nº 2.',
            exampleSnippet: 'Ao examinarmos as causas desse quadro, notamos que a ausência de planeamento agrário impulsiona o êxodo.',
          },
          {
            id: 's-d2-2',
            connector: 'Em consequência disso,',
            pathLabel: 'Caminho Consequência (Parágrafo 3)',
            why: 'Marca a transição explícita da causa para o efeito.',
            exampleSnippet: 'Em consequência disso, as periferias crescem rapidamente sem redes adequadas de saneamento.',
          }
        );
      } else if (ctx.styleId === 'esquema-3' || ctx.styleId === 'dialetica' || ctx.styleId === 'recensao') {
        suggestions.push(
          {
            id: 's-d3-1',
            connector: 'Por um lado,',
            pathLabel: ctx.styleId === 'dialetica' ? 'Formula a Tese' : 'Lado favorável / Méritos',
            why: 'Abre a primeira perspetiva de modo estruturado.',
            exampleSnippet: 'Por um lado, defensores da medida destacam o ganho imediato de flexibilidade para equipas remotas.',
          },
          {
            id: 's-d3-2',
            connector: 'Por outro lado,',
            pathLabel: ctx.styleId === 'dialetica' ? 'Introduz a Antítese' : 'Contraponto / Limitações',
            why: 'Introduz as objeções e tensões antes da síntese final.',
            exampleSnippet: 'Por outro lado, críticos apontam o isolamento profissional e a sobrecarga fora do horário laboral.',
          }
        );
      } else if (ctx.styleId === 'esquema-4') {
        suggestions.push(
          {
            id: 's-d4-1',
            connector: 'Em tempos passados,',
            pathLabel: 'Época distante',
            why: 'Recua no tempo para mostrar a origem histórica.',
            exampleSnippet: 'Em tempos passados, a transmissão de notícias dependia de semanas de travessia marítima ou postal.',
          },
          {
            id: 's-d4-2',
            connector: 'Atualmente,',
            pathLabel: 'Cenário contemporâneo',
            why: 'Conecta o processo histórico à realidade presente.',
            exampleSnippet: 'Atualmente, qualquer cidadão acompanha acontecimentos globais em segundos, o que exige maior senso crítico.',
          }
        );
      } else if (ctx.styleId === 'esquema-5-v1' || ctx.styleId === 'esquema-5-v2') {
        suggestions.push(
          {
            id: 's-d5-1',
            connector: 'Por um lado,',
            pathLabel: 'Primeira região / critério',
            why: 'Situa o leitor no primeiro polo geográfico.',
            exampleSnippet: 'Por um lado, os municípios litorâneos concentram portos, universidades e serviços especializados.',
          },
          {
            id: 's-d5-2',
            connector: 'Em contrapartida,',
            pathLabel: 'Segunda região em contraste',
            why: 'Salienta a disparidade espacial no parágrafo seguinte.',
            exampleSnippet: 'Em contrapartida, regiões do interior enfrentam longas distâncias até centros hospitalares de referência.',
          }
        );
      } else if (ctx.styleId === 'scqa' || ctx.styleId === 'piramide-invertida' || ctx.styleId === 'informativo') {
        suggestions.push(
          {
            id: 's-dsc-1',
            connector: 'Para responder a esse desafio,',
            pathLabel: 'Apresentar Resposta (R)',
            why: 'Entrega a tese ou resposta central logo após a abertura SCQA.',
            exampleSnippet: 'Para responder a esse desafio, entendemos que a formação contínua deve acompanhar metas operacionais claras.',
          },
          {
            id: 's-dsc-2',
            connector: 'De acordo com',
            pathLabel: 'Sustentar com dados objetivos',
            why: 'Reforça o argumento com evidência empírica logo no início do parágrafo.',
            exampleSnippet: 'De acordo com levantamentos setoriais, organizações com avaliação periódica reduzem desperdícios em até 25%.',
          }
        );
      } else if (ctx.styleId === 'toulmin') {
        suggestions.push(
          {
            id: 's-dtl-1',
            connector: 'Como se observa em',
            pathLabel: 'Apresentar Dados (Grounds)',
            why: 'Sustenta a alegação inicial com factos públicos concretos.',
            exampleSnippet: 'Como se observa em relatórios recentes, programas com mentoria duplicam a retenção no primeiro ano.',
          },
          {
            id: 's-dtl-2',
            connector: 'Contudo,',
            pathLabel: 'Refutar objeção (Rebuttal)',
            why: 'Responde diretamente a críticas previsíveis sem perder rigor.',
            exampleSnippet: 'Contudo, o receio de custos elevados não se confirma quando contabilizamos a queda na rotatividade.',
          }
        );
      } else if (ctx.styleId === 'problema-solucao') {
        suggestions.push(
          {
            id: 's-dps-1',
            connector: 'Ao examinarmos as causas desse quadro,',
            pathLabel: 'Raízes do problema',
            why: 'Explica por que o problema persiste antes de propor intervenção.',
            exampleSnippet: 'Ao examinarmos as causas desse quadro, identificamos falta de continuidade orçamental e formação desigual.',
          },
          {
            id: 's-dps-2',
            connector: 'Para reverter esse cenário,',
            pathLabel: 'Proposta de solução (Agente + Meio)',
            why: 'Introduz a intervenção prática com clareza executável.',
            exampleSnippet: 'Para reverter esse cenário, cabe às secretarias instituir acompanhamento pedagógico contínuo.',
          }
        );
      } else {
        if (ctx.paragraphIndex <= 1) {
          suggestions.push(
            {
              id: 's-d1-1',
              connector: 'Em primeiro lugar,',
              pathLabel: 'Abrir 1º argumento',
              why: 'Sinaliza a ordem exata anunciada na Introdução.',
              exampleSnippet: 'Em primeiro lugar, verificamos que a falta de transporte coletivo penaliza quem vive longe do centro.',
            },
            {
              id: 's-d1-2',
              connector: 'É indiscutível que',
              pathLabel: 'Abertura assertiva',
              why: 'Apresenta evidência inicial com firmeza e clareza.',
              exampleSnippet: 'É indiscutível que a subvalorização da carreira docente afasta novos talentos das salas de aula.',
            }
          );
        } else {
          suggestions.push(
            {
              id: 's-dn-1',
              connector: 'Além disso,',
              pathLabel: 'Somar novo argumento',
              why: 'Mantém a progressão fluida entre argumentos paralelos.',
              exampleSnippet: 'Além disso, a escassez de áreas verdes eleva a temperatura urbana e reduz a qualidade de vida.',
            },
            {
              id: 's-dn-2',
              connector: 'Outra preocupação constante é',
              pathLabel: '3º argumento (Cap. VIII)',
              why: 'Fórmula recomendada para encerrar o Desenvolvimento.',
              exampleSnippet: 'Outra preocupação constante é a insegurança alimentar que atinge comunidades historicamente vulneráveis.',
            },
            {
              id: 's-dn-3',
              connector: 'Por outro lado,',
              pathLabel: 'Inserir contraponto',
              why: 'Evita visão unilateral ao mostrar outro ângulo.',
              exampleSnippet: 'Por outro lado, iniciativas comunitárias locais já demonstram resultados encorajadores na reciclagem.',
            }
          );
        }
      }
    } else {
      // Mid-paragraph continuation paths
      suggestions.push(
        {
          id: 's-dm-ex',
          connector: 'Por exemplo,',
          pathLabel: 'Provar com facto público',
          why: 'Evite afirmações soltas; ilustre com realidade notória.',
          exampleSnippet: 'Por exemplo, levantamentos municipais recentes revelam atrasos médios superiores a duas horas no trânsito.',
        },
        {
          id: 's-dm-cl',
          connector: 'Isto é,',
          pathLabel: 'Esclarecer ideia complexa',
          why: 'Aumenta a precisão conceitual no meio do parágrafo.',
          exampleSnippet: 'Isto é, não basta ampliar o orçamento se não houver fiscalização transparente da sua execução.',
        },
        {
          id: 's-dm-ef',
          connector: 'O que acarreta',
          pathLabel: 'Mostrar impacto direto',
          why: 'Liga o facto analisado ao seu desdobramento social.',
          exampleSnippet: '...o que acarreta sobrecarga nos hospitais e queda imediata no rendimento escolar.',
        },
        {
          id: 's-dm-mod',
          connector: 'Em certa medida,',
          pathLabel: 'Moderar generalização',
          why: 'Preserva o equilíbrio e evita absolutismos (Cap. XIV).',
          exampleSnippet: 'Em certa medida, programas de capacitação atenuam o problema, embora não substituam reformas estruturais.',
        }
      );
    }
  }

  return {
    role,
    roleLabel,
    styleId: ctx.styleId,
    styleLabel: styleMeta.label,
    paragraphIndex: ctx.paragraphIndex,
    paragraphCount: ctx.totalParagraphs,
    wordCount: words.length,
    steps,
    suggestions,
    warnings,
    nextMoveSummary,
  };
}

// 20Q-Style Bayesian/Information-Gain Decision Engine for Article Structure
export function evaluateTwentyQ(
  answers: Record<string, TwentyQAnswer>
): { candidates: TwentyQCandidate[]; answeredCount: number } {
  const targetIds = Object.keys(TWENTY_Q_TARGETS) as TwentyQTargetId[];
  const rawScores: Record<TwentyQTargetId, number> = {
    'esquema-1': 0.5, // slight prior for most versatile classical scheme
    'esquema-2': 0,
    'esquema-3': 0,
    'esquema-4': 0,
    'esquema-5-v1': 0,
    'esquema-5-v2': 0,
    'esquema-6': 0,
    'piramide-invertida': 0,
    scqa: 0.1,
    toulmin: 0,
    'problema-solucao': 0.1,
    dialetica: 0,
    tutorial: -0.2,
    recensao: -0.2,
  };

  let answeredCount = 0;
  for (const q of TWENTY_Q_QUESTIONS) {
    const ans = answers[q.id];
    if (!ans) continue;
    answeredCount++;
    const mult = ans === 'sim' ? 1.0 : ans === 'nao' ? -0.9 : ans === 'parcial' ? 0.45 : 0;
    if (mult === 0) continue;
    for (const tid of targetIds) {
      const w = q.weights[tid];
      if (typeof w === 'number') {
        rawScores[tid] += w * mult;
      }
    }
  }

  // Softmax normalization to percentages summing cleanly around 100
  const maxVal = Math.max(...targetIds.map((id) => rawScores[id]));
  const exps = targetIds.map((id) => Math.exp((rawScores[id] - maxVal) * 0.75));
  const sumExp = exps.reduce((a, b) => a + b, 0) || 1;

  const candidates: TwentyQCandidate[] = targetIds
    .map((id, i) => ({
      id,
      title: TWENTY_Q_TARGETS[id].title,
      subtitle: TWENTY_Q_TARGETS[id].subtitle,
      why: TWENTY_Q_TARGETS[id].why,
      probability: Math.round((exps[i] / sumExp) * 100),
    }))
    .sort((a, b) => b.probability - a.probability);

  return { candidates, answeredCount };
}

export function pickNextTwentyQQuestion(
  answers: Record<string, TwentyQAnswer>
): TwentyQQuestion | null {
  const unanswered = TWENTY_Q_QUESTIONS.filter((q) => !answers[q.id]);
  if (unanswered.length === 0) return null;

  const { candidates, answeredCount } = evaluateTwentyQ(answers);

  // Stop early if one candidate already clearly dominates after at least 3 answers
  if (answeredCount >= 3 && candidates[0] && candidates[0].probability >= 80) {
    return null;
  }

  const probMap = new Map<TwentyQTargetId, number>(
    candidates.map((c) => [c.id, c.probability])
  );

  // Strict dependency & branch-pruning filter: NEVER ask follow-ups for rejected/irrelevant branches
  const eligible = unanswered.filter((q) => {
    // 1. Spatial criteria question ONLY makes sense when geographic contrast was confirmed ('sim' or 'parcial')
    if (q.id === 'q-criterio-espaco') {
      const espacoAns = answers['q-espaco'];
      if (espacoAns !== 'sim' && espacoAns !== 'parcial') return false;
      const spatialProb = (probMap.get('esquema-5-v1') || 0) + (probMap.get('esquema-5-v2') || 0);
      if (spatialProb < 10) return false;
    }

    // 2. Debate impartiality follow-up is irrelevant if debate & dialectic were rejected or tutorial/review won
    if (q.id === 'q-imparcial') {
      if (answers['q-debate'] === 'nao' && answers['q-dialetica'] !== 'sim') return false;
      if (answers['q-tutorial'] === 'sim' || answers['q-recensao'] === 'sim') return false;
    }

    // 3. Toulmin rebuttal follow-up is skipped if user answered 'sim' to tutorial/recensao or explicitly 'nao' to debate & refutacao
    if (q.id === 'q-refutacao') {
      if (answers['q-tutorial'] === 'sim' || answers['q-recensao'] === 'sim') return false;
    }

    // 4. If user explicitly chose practical step-by-step tutorial or obra recensão, prune unrelated dissertation sub-branches
    if (answers['q-tutorial'] === 'sim' && (probMap.get('tutorial') || 0) >= 55) {
      return q.id === 'q-recensao';
    }
    if (answers['q-recensao'] === 'sim' && (probMap.get('recensao') || 0) >= 55) {
      return q.id === 'q-tutorial';
    }

    // 5. General branch pruning: if all strong positive targets of a question fell below 8% after >= 1 answer, skip it
    if (answeredCount >= 1) {
      const positiveTargets = (Object.entries(q.weights) as [TwentyQTargetId, number][])
        .filter(([, w]) => w > 1.0)
        .map(([id]) => id);
      if (positiveTargets.length > 0) {
        const combinedPositiveProb = positiveTargets.reduce(
          (sum, id) => sum + (probMap.get(id) || 0),
          0
        );
        if (combinedPositiveProb < 8) return false;
      }
    }

    return true;
  });

  if (eligible.length === 0) return null;

  const topIds = candidates.slice(0, 5).map((c) => c.id);
  let bestQ: TwentyQQuestion | null = null;
  let bestScore = -1;

  for (const q of eligible) {
    const vals = topIds.map(
      (id, idx) => Math.abs(q.weights[id] || 0) * ((candidates[idx]?.probability || 0) / 100)
    );
    const spread = vals.reduce((a, b) => a + b, 0);
    if (spread > bestScore) {
      bestScore = spread;
      bestQ = q;
    }
  }

  return bestQ;
}

export function styleIdToSchemeId(styleId: WritingStyleId): SchemeId {
  return styleId === 'informativo' ? 'piramide-invertida' : styleId;
}

export function findConnectorDetails(term: string): ConnectorItem | null {
  const normTarget = term
    .toLowerCase()
    .replace(/[,:;.\s]+$/g, '')
    .trim();
  if (!normTarget) return null;

  for (const group of CONNECTOR_GROUPS) {
    for (const item of group.items) {
      const normItem = item.term
        .toLowerCase()
        .replace(/[,:;.\s]+$/g, '')
        .trim();
      if (normItem === normTarget || normTarget.includes(normItem) || normItem.includes(normTarget)) {
        return item;
      }
    }
  }
  return null;
}

// Brainstorming Workshop Helpers (Offline, grounded in Técnicas de Redação + Public Frameworks)
export const BRAINSTORM_CATEGORY_META: Record<
  BrainstormCategory,
  { label: string; badge: string }
> = {
  tese: { label: 'Tese / Posição', badge: 'Tese' },
  argumento: { label: 'Argumento ("Por quê?")', badge: 'Argumento' },
  causa: { label: 'Causa / Raiz', badge: 'Causa' },
  consequencia: { label: 'Consequência / Efeito', badge: 'Efeito' },
  evidencia: { label: 'Facto Público / Exemplo', badge: 'Facto' },
  contraponto: { label: 'Contraponto / Objeção', badge: 'Contraponto' },
  conclusao: { label: 'Encaminhamento / Fecho', badge: 'Fecho' },
};

export function generateBrainstormPrompts(
  rawTopic: string,
  styleId: WritingStyleId = 'esquema-1',
  existingCards: BrainstormCard[] = [],
  docIssues: DiagnosticIssue[] = []
): BrainstormPrompt[] {
  const topic = rawTopic.trim() || 'este tema';
  const schemeId = styleIdToSchemeId(styleId);
  const orderCfg = SCHEME_IDEAL_CARD_ORDER[schemeId] || SCHEME_IDEAL_CARD_ORDER['esquema-1'];
  const coveredCats = new Set(existingCards.map((c) => c.category));

  const issueText = docIssues.map((i) => `${i.title} ${i.ruleRef}`).join(' ').toLowerCase();
  const needsCounterpoint = /absolutos sem contraponto|unilateral|contraponto/.test(issueText);
  const needsThesis = /tema ausente|sem afirmação clara|fuga ao tema|baixa continuidade/.test(issueText);
  const needsConclusion = /conclusão sem expressão/.test(issueText);

  const basePrompts: Omit<BrainstormPrompt, 'orderIndex' | 'orderRationale' | 'covered' | 'fromDiagnostic'>[] = [
    {
      id: 'bp-tese',
      category: 'tese',
      label: 'Definir Tese / Lead Central',
      question: `Qual é a afirmação principal (com verbo e posição clara) que quer defender sobre "${topic}"?`,
      starter: `Observamos que "${topic}" exige planeamento consistente para responder às necessidades coletivas.`,
    },
    {
      id: 'bp-por-que',
      category: 'argumento',
      label: 'Perguntar "Por quê?" (Cap. VIII)',
      question: `Por que razão "${topic}" merece atenção urgente ou constitui um desafio atual?`,
      starter: `Porque ${topic.toLowerCase()} revela falhas na organização e no acesso igualitário.`,
    },
    {
      id: 'bp-raiz',
      category: 'causa',
      label: 'Investigar a Raiz / Complicação (Cap. IX)',
      question: `Qual é a origem histórica, económica ou estrutural que alimenta "${topic}"?`,
      starter: `A principal causa reside na falta de planeamento contínuo e investimentos prioritários.`,
    },
    {
      id: 'bp-efeito',
      category: 'consequencia',
      label: 'Mapear Impactos (Cap. IX)',
      question: `Que consequências concretas "${topic}" gera na vida coletiva se nada mudar?`,
      starter: `Como efeito direto, agravam-se as desigualdades e sobrecarrega-se a rede pública.`,
    },
    {
      id: 'bp-facto',
      category: 'evidencia',
      label: 'Ancorar em Facto Público (Cap. XIV)',
      question: `Que dado noticiado, estudo público ou marco histórico comprova "${topic}" sem recorrer a casos privados?`,
      starter: `Registos públicos e levantamentos recentes confirmam essa tendência em diversos municípios.`,
    },
    {
      id: 'bp-contra',
      category: 'contraponto',
      label: 'Testar o Outro Lado / Antítese (Cap. X)',
      question: `Que argumento contrário ou limitação legítima um crítico apontaria sobre "${topic}"?`,
      starter: `Por outro lado, defensores da perspetiva oposta apontam custos elevados e riscos práticos.`,
    },
    {
      id: 'bp-fecho',
      category: 'conclusao',
      label: 'Esboçar Solução / Síntese Final (Cap. VIII)',
      question: `Que medida viável e quem deve agir para encaminhar "${topic}"?`,
      starter: `Impõe-se combinar políticas públicas contínuas com fiscalização participativa da sociedade.`,
    },
  ];

  const orderIndexOf = (cat: BrainstormCategory) => {
    const idx = orderCfg.order.indexOf(cat);
    return idx === -1 ? 99 : idx;
  };

  const sorted = [...basePrompts].sort(
    (a, b) => orderIndexOf(a.category) - orderIndexOf(b.category)
  );

  return sorted.map((p, idx) => ({
    ...p,
    orderIndex: idx + 1,
    orderRationale:
      orderCfg.stepReasons[p.category] ||
      `Posição ${idx + 1} na sequência recomendada para manter coesão progressiva.`,
    covered: coveredCats.has(p.category),
    fromDiagnostic:
      (p.category === 'contraponto' && needsCounterpoint) ||
      (p.category === 'tese' && needsThesis) ||
      (p.category === 'conclusao' && needsConclusion),
  }));
}

export function suggestSchemeFromCards(cards: BrainstormCard[]): {
  schemeId: SchemeId;
  reason: string;
} {
  const counts: Record<BrainstormCategory, number> = {
    tese: 0,
    argumento: 0,
    causa: 0,
    consequencia: 0,
    evidencia: 0,
    contraponto: 0,
    conclusao: 0,
  };
  cards.forEach((c) => {
    counts[c.category] = (counts[c.category] || 0) + 1;
  });

  if (counts.contraponto >= 1 && counts.evidencia >= 1 && counts.argumento >= 1) {
    return {
      schemeId: 'toulmin',
      reason: 'Reúne tese, evidência pública e contraponto — excelente para Argumentação Toulmin com Refutação.',
    };
  }
  if (counts.causa >= 1 && counts.conclusao >= 1 && counts.consequencia >= 1) {
    return {
      schemeId: 'problema-solucao',
      reason: 'Combina raízes, impactos e encaminhamento prático — ideal para Problema → Causa → Solução.',
    };
  }
  if (counts.contraponto >= 1 && (counts.argumento >= 1 || counts.tese >= 1)) {
    return {
      schemeId: 'esquema-3',
      reason: 'Inclui contraponto e argumentos — ideal para Debate Equilibrado (Esquema nº 3).',
    };
  }
  if (counts.causa >= 1 && counts.consequencia >= 1) {
    return {
      schemeId: 'esquema-2',
      reason: 'Combina raízes e efeitos — encaixa perfeitamente em Causa e Consequência (Esquema nº 2).',
    };
  }
  if (counts.evidencia >= 2 && counts.argumento <= 1) {
    return {
      schemeId: 'esquema-6',
      reason: 'Forte base factual para análise crítica fundamentada (Esquema nº 6).',
    };
  }
  return {
    schemeId: 'esquema-1',
    reason: 'Base clássica de tese e razões ("Por quê?") — ideal para o Esquema nº 1.',
  };
}

export function computeIdealCardOrder(
  cards: BrainstormCard[],
  styleId?: WritingStyleId
): IdealCardOrderResult {
  const inferred = suggestSchemeFromCards(cards);
  const schemeId: SchemeId = styleId ? styleIdToSchemeId(styleId) : inferred.schemeId;
  const cfg = SCHEME_IDEAL_CARD_ORDER[schemeId] || SCHEME_IDEAL_CARD_ORDER['esquema-1'];
  const schemeMeta = DISSERTATION_SCHEMES.find((s) => s.id === schemeId);

  const rankMap = new Map<BrainstormCategory, number>();
  cfg.order.forEach((cat, i) => rankMap.set(cat, i));

  const orderedCards = cards
    .map((card, originalIndex) => ({ card, originalIndex }))
    .sort((a, b) => {
      const ra = rankMap.get(a.card.category) ?? 99;
      const rb = rankMap.get(b.card.category) ?? 99;
      if (ra !== rb) return ra - rb;
      return a.originalIndex - b.originalIndex;
    })
    .map((entry) => entry.card);

  const countByCat = new Map<BrainstormCategory, number>();
  orderedCards.forEach((c) => {
    countByCat.set(c.category, (countByCat.get(c.category) || 0) + 1);
  });

  const sequenceSteps = cfg.order
    .filter((cat) => (countByCat.get(cat) || 0) > 0)
    .map((cat) => ({
      category: cat,
      label: BRAINSTORM_CATEGORY_META[cat].badge,
      count: countByCat.get(cat) || 0,
    }));

  const changed =
    orderedCards.length > 1 && orderedCards.some((c, idx) => c.id !== cards[idx]?.id);

  return {
    orderedCards,
    schemeId,
    schemeTitle: schemeMeta ? schemeMeta.title : schemeId,
    sequenceSteps,
    rationale: cfg.rationale,
    changed,
  };
}

export function mapBrainstormCardsToSchemeFields(
  rawTopic: string,
  cards: BrainstormCard[],
  schemeId: SchemeId
): Record<string, string> {
  const title = rawTopic.trim();
  const byCat = (cat: BrainstormCategory) => cards.filter((c) => c.category === cat).map((c) => c.text.trim());
  const theses = byCat('tese');
  const args = byCat('argumento');
  const causes = byCat('causa');
  const effects = byCat('consequencia');
  const evidences = byCat('evidencia');
  const counters = byCat('contraponto');
  const conclusions = byCat('conclusao');

  const out: Record<string, string> = {};
  if (title) out.title = title;

  switch (schemeId) {
    case 'esquema-1':
      if (theses[0]) out.tema = theses[0];
      if (args[0] || causes[0]) out.arg1 = args[0] || causes[0];
      if (args[1] || evidences[0]) out.arg2 = args[1] || evidences[0];
      if (args[2] || effects[0] || counters[0]) out.arg3 = args[2] || effects[0] || counters[0];
      if (conclusions[0]) out.obsFinal = conclusions[0];
      break;
    case 'esquema-2':
      if (theses[0]) out.tema = theses[0];
      if (causes[0] || args[0]) out.causa = causes[0] || args[0];
      if (effects[0] || evidences[0]) out.consequencia = effects[0] || evidences[0];
      if (conclusions[0]) out.obsFinal = conclusions[0];
      break;
    case 'esquema-3':
      if (theses[0]) out.tema = theses[0];
      if (args[0] || evidences[0]) out.favoraveis = [...args, ...evidences].slice(0, 2).join(' ');
      if (counters[0]) out.contrarios = counters.join(' ');
      if (conclusions[0]) out.posicao = conclusions[0];
      break;
    case 'esquema-6':
      if (theses[0]) out.tema = theses[0];
      if (evidences[0]) out.fatos = evidences.join(' ');
      if (args[0] || counters[0]) out.critica = [...args, ...counters].slice(0, 2).join(' ');
      if (conclusions[0]) out.obsFinal = conclusions[0];
      break;
    case 'piramide-invertida':
      if (theses[0]) out.lead = theses[0];
      if (evidences[0] || effects[0]) out.detalhes = [...evidences, ...effects].slice(0, 2).join(' ');
      if (causes[0] || args[0]) out.contexto = [...causes, ...args].slice(0, 2).join(' ');
      if (conclusions[0]) out.fecho = conclusions[0];
      break;
    case 'scqa':
      if (theses[0]) out.situacao = theses[0];
      if (causes[0] || effects[0]) out.complicacao = causes[0] || effects[0];
      if (title) out.questao = `Como enfrentar os desafios ligados a ${title.toLowerCase()}?`;
      if (args[0] || conclusions[0]) out.resposta = [...args, ...conclusions].slice(0, 2).join(' ');
      break;
    case 'toulmin':
      if (theses[0]) out.alegacao = theses[0];
      if (evidences[0]) out.dados = evidences.join(' ');
      if (args[0] || causes[0]) out.garantia = args[0] || causes[0];
      if (counters[0]) out.refutacao = counters.join(' ');
      break;
    case 'problema-solucao':
      if (theses[0] || effects[0]) out.problema = theses[0] || effects[0];
      if (causes[0]) out.causa = causes[0];
      if (conclusions[0] || args[0]) out.solucao = conclusions[0] || args[0];
      if (evidences[0] || counters[0]) out.viabilidade = [...evidences, ...counters].slice(0, 2).join(' ');
      break;
    case 'dialetica':
      if (theses[0]) out.tema = theses[0];
      if (args[0]) out.tese = args[0];
      if (counters[0]) out.antitese = counters[0];
      if (conclusions[0]) out.sintese = conclusions[0];
      break;
    default:
      if (theses[0]) out.tema = theses[0];
      if (conclusions[0]) out.obsFinal = conclusions[0];
      break;
  }

  return out;
}

export function buildDraftFromBrainstorm(
  rawTopic: string,
  cards: BrainstormCard[],
  targetStyleId?: WritingStyleId
): { title: string; html: string; schemeId: SchemeId } {
  const title = rawTopic.trim() || 'Reflexão sobre o tema proposto';
  const orderInfo = computeIdealCardOrder(cards, targetStyleId);
  const ordered = orderInfo.orderedCards;
  const schemeId = orderInfo.schemeId;

  const cleanSentence = (s: string) => {
    const trimmed = s.trim();
    if (!trimmed) return '';
    return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
  };
  const lcFirst = (s: string) => s.trim().replace(/^[A-ZÀ-Ú]/, (m) => m.toLowerCase());

  const theses = ordered.filter((c) => c.category === 'tese');
  const args = ordered.filter((c) => c.category === 'argumento');
  const causes = ordered.filter((c) => c.category === 'causa');
  const effects = ordered.filter((c) => c.category === 'consequencia');
  const evidences = ordered.filter((c) => c.category === 'evidencia');
  const counters = ordered.filter((c) => c.category === 'contraponto');
  const conclusions = ordered.filter((c) => c.category === 'conclusao');

  const leadThesis = theses[0]?.text
    ? cleanSentence(theses[0].text)
    : `Observamos que a questão de ${title.toLowerCase()} exige análise atenta e resposta estruturada.`;

  const summaryReasons = [...args, ...causes]
    .slice(0, 3)
    .map((c) => c.text.trim().replace(/[.!?]+$/, '').replace(/^[A-ZÀ-Ú]/, (m) => m.toLowerCase()));

  const introParagraph =
    schemeId === 'esquema-1' && summaryReasons.length >= 2
      ? `${leadThesis.replace(/\.$/, '')}, pois ${summaryReasons.slice(0, -1).join(', ')} e, além do mais, ${summaryReasons[summaryReasons.length - 1]}.`
      : schemeId === 'scqa' && causes[0]
      ? `${leadThesis} Entretanto, ${lcFirst(cleanSentence(causes[0].text))} Diante disso, impõe-se encontrar uma resposta eficaz.`
      : leadThesis;

  const blocks: string[] = [`<h1>${title}</h1>`, `<p>${introParagraph}</p>`];

  // Emit body paragraphs following exact ideal category order (excluding tese & conclusao handled as Intro/Conclusion)
  const seenCats = new Map<BrainstormCategory, number>();
  for (const card of ordered) {
    if (card.category === 'tese' || card.category === 'conclusao') continue;
    const countInCat = seenCats.get(card.category) || 0;
    seenCats.set(card.category, countInCat + 1);
    const body = cleanSentence(lcFirst(card.text));

    if (card.category === 'causa') {
      if (schemeId === 'scqa' && countInCat === 0) continue; // already woven into SCQA intro
      const opener = countInCat === 0 ? 'Ao examinarmos as origens desse quadro,' : 'Além disso,';
      blocks.push(`<p>${opener} ${body}</p>`);
    } else if (card.category === 'argumento') {
      let opener = 'Além disso,';
      if (countInCat === 0 && (seenCats.get('causa') || 0) === 0) {
        opener = schemeId === 'dialetica' ? 'Numa primeira leitura,' : 'Em primeiro lugar,';
      } else if (schemeId === 'toulmin' && countInCat === 0) {
        opener = 'Tal vínculo justifica-se porque';
      } else if (countInCat === args.length - 1 && args.length >= 2) {
        opener = 'Outra preocupação constante refere-se ao facto de que';
      }
      blocks.push(`<p>${opener} ${body}</p>`);
    } else if (card.category === 'evidencia') {
      const opener =
        schemeId === 'piramide-invertida' && countInCat === 0
          ? 'De acordo com dados de domínio público,'
          : 'Como se observa nos factos de domínio público,';
      blocks.push(`<p>${opener} ${body}</p>`);
    } else if (card.category === 'consequencia') {
      const opener = countInCat === 0 ? 'Em consequência disso,' : 'Ademais,';
      blocks.push(`<p>${opener} ${body}</p>`);
    } else if (card.category === 'contraponto') {
      const opener =
        schemeId === 'toulmin'
          ? 'Críticos podem alegar reservas; contudo,'
          : schemeId === 'dialetica'
          ? 'Por outro lado, numa leitura crítica,'
          : 'Por outro lado, importa ponderar que';
      blocks.push(`<p>${opener} ${body}</p>`);
    }
  }

  const conclStarter =
    schemeId === 'toulmin'
      ? 'Dado o exposto,'
      : schemeId === 'dialetica'
      ? 'Em síntese,'
      : schemeId === 'problema-solucao'
      ? 'Dessa forma,'
      : 'Em virtude dos fatos mencionados,';

  const finalText = conclusions[0]?.text
    ? `${conclStarter} ${cleanSentence(lcFirst(conclusions[0].text))}`
    : `${conclStarter} entendemos que medidas consistentes e diálogo responsável são essenciais diante de ${title.toLowerCase()}.`;

  blocks.push(`<p>${finalText}</p>`);

  return { title, html: blocks.join('\n'), schemeId };
}



