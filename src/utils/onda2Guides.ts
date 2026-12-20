import type { ProjectCompass, UiLocale } from '../types/editor';

export type AbstractMoveId = 'contexto' | 'objetivo' | 'metodo' | 'resultados' | 'conclusao';

export interface AbstractMoveStatus {
  id: AbstractMoveId;
  labelPt: string;
  labelEn: string;
  present: boolean;
}

export interface AuditHint {
  tone: 'ok' | 'warn' | 'tip';
  message: string;
}

export interface TitleAbstractAuditResult {
  score: number;
  titleWordCount: number;
  abstractWordCount: number;
  maxAbstractWords: number;
  keywordsCount: number;
  moves: AbstractMoveStatus[];
  hints: AuditHint[];
}

export interface BooleanSearchQueries {
  googleScholar: string;
  scielo: string;
  pubmed: string;
  combinedTerms: string[];
}

function foldAccents(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function stripHtmlTags(html: string): string {
  return html
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6])\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

/**
 * Extracts text from a Resumo / Abstract section in raw document HTML.
 * Works purely with regex (no DOM required) so it can be unit tested directly in Node.
 */
export function extractAbstractFromDocHtml(docHtml: string): string {
  if (!docHtml || !docHtml.trim()) return '';

  const blockRegex = /<(h[1-6]|p|div)[^>]*>([\s\S]*?)<\/\1>/gi;
  const blocks: { tag: string; text: string }[] = [];
  let match: RegExpExecArray | null;
  while ((match = blockRegex.exec(docHtml)) !== null) {
    const tag = match[1].toLowerCase();
    const text = stripHtmlTags(match[2]).trim();
    if (text) blocks.push({ tag, text });
  }

  let collecting = false;
  const collected: string[] = [];
  let extractedKeywords = '';

  for (const block of blocks) {
    const folded = foldAccents(block.text).trim();
    const isHeading = /^h[1-6]$/.test(block.tag);

    if (!collecting) {
      if (isHeading && /^(resumo|abstract|sumario executivo|executive summary)\b/.test(folded)) {
        collecting = true;
        continue;
      }
      const inlineMatch = block.text.match(/^\s*(resumo|abstract)\s*[:—-]\s*([\s\S]+)$/i);
      if (inlineMatch && inlineMatch[2].trim().length > 15) {
        collected.push(inlineMatch[2].trim());
        collecting = true;
        continue;
      }
      continue;
    }

    // Stop when another heading begins or when a new major section label appears
    if (isHeading) break;
    if (/^(palavras[-\s]?chave|keywords?)\s*[:—-]/i.test(folded)) {
      extractedKeywords = block.text;
      break;
    }
    if (/^(sumario|indice|abstract|resumo|introducao|introduction|1[\.\s])\b/.test(folded) && collected.length > 0) {
      break;
    }

    collected.push(block.text);
  }

  // Keep keywords out of the body word count when extracted cleanly
  void extractedKeywords;
  return collected.join(' ').trim();
}

export function extractKeywordsFromDocHtml(docHtml: string): string {
  if (!docHtml || !docHtml.trim()) return '';
  const text = stripHtmlTags(docHtml);
  const match = text.match(/(?:palavras[-\s]?chave|keywords?)\s*[:—-]\s*([^\n.]+)/i);
  return match ? match[1].trim() : '';
}

export function parseKeywordsList(keywordsText: string): string[] {
  if (!keywordsText || !keywordsText.trim()) return [];
  const raw = keywordsText.replace(/^(palavras[-\s]?chave|keywords?)\s*[:—-]\s*/i, '').replace(/\.+$/, '');
  return raw
    .split(/[;,·•]+/)
    .map((k) => k.trim())
    .filter((k) => k.length >= 2);
}

const MOVE_PATTERNS: Record<AbstractMoveId, RegExp> = {
  contexto: /\b(contexto|cenario|atual|atualmente|relevanc|problema|lacuna|desafio|crescen|persist|context|background|challenge|gap|increasing|remains|despite|although|nos ultimos anos|in recent years)\b/,
  objetivo: /\b(objetivo|objectivo|propos|propoe|busca|visa|analis|avaliar|investigar|identificar|examinar|compreender|descrever|aims?|objective|purpose|seeks?|examine|evaluate|investigate|assess|explore)\b/,
  metodo: /\b(metod|abordagem|qualitativ|quantitativ|mista|entrevista|questionario|estudo de caso|revisao|amostra|corpus|analise documental|prisma|inquerito|dados|method|approach|qualitative|quantitative|mixed|interview|survey|case study|sample|review|systematic|data collection|participants?)\b/,
  resultados: /\b(resultad|achad|evidenci|indicam?|revelam?|observou|verificou|mostram?|espera-se|percent|encontr|findings?|results?|indicate|reveal|showed|observed|expected|suggest|demonstrat)\b/,
  conclusao: /\b(conclui|conclus|implica|contribut|contribui|recomenda|limita|permite|consequen|conclud|conclusion|implication|contribut|recommend|limitation|highlight)\b/,
};

export function auditTitleAndAbstract(params: {
  title: string;
  abstractText: string;
  keywordsText: string;
  maxAbstractWords?: number;
  locale: UiLocale;
}): TitleAbstractAuditResult {
  const { title, abstractText, keywordsText, locale } = params;
  const maxAbstractWords = params.maxAbstractWords && params.maxAbstractWords > 0 ? params.maxAbstractWords : 250;
  const pt = locale !== 'en';

  const titleWordCount = countWords(title);
  const abstractWordCount = countWords(abstractText);
  const keywords = parseKeywordsList(keywordsText);
  const keywordsCount = keywords.length;
  const foldedAbstract = foldAccents(abstractText);

  const moves: AbstractMoveStatus[] = [
    {
      id: 'contexto',
      labelPt: 'Contexto / Lacuna',
      labelEn: 'Context / Gap',
      present: MOVE_PATTERNS.contexto.test(foldedAbstract),
    },
    {
      id: 'objetivo',
      labelPt: 'Objetivo',
      labelEn: 'Objective',
      present: MOVE_PATTERNS.objetivo.test(foldedAbstract),
    },
    {
      id: 'metodo',
      labelPt: 'Método',
      labelEn: 'Method',
      present: MOVE_PATTERNS.metodo.test(foldedAbstract),
    },
    {
      id: 'resultados',
      labelPt: 'Resultados / Expectativa',
      labelEn: 'Results / Expected',
      present: MOVE_PATTERNS.resultados.test(foldedAbstract),
    },
    {
      id: 'conclusao',
      labelPt: 'Conclusão',
      labelEn: 'Conclusion',
      present: MOVE_PATTERNS.conclusao.test(foldedAbstract),
    },
  ];

  const hints: AuditHint[] = [];
  let score = 0;

  // Title checks (20 pts)
  const trimmedTitle = title.trim();
  if (!trimmedTitle) {
    hints.push({
      tone: 'warn',
      message: pt ? 'Ainda não definiu um título.' : 'You have not set a title yet.',
    });
  } else {
    if (trimmedTitle.includes('?')) {
      hints.push({
        tone: 'warn',
        message: pt
          ? 'Evite título em forma de pergunta; use uma afirmação clara.'
          : 'Avoid phrasing the title as a question; use a clear statement.',
      });
      score += 5;
    } else if (titleWordCount >= 5 && titleWordCount <= 15) {
      hints.push({
        tone: 'ok',
        message: pt
          ? `Título com boa extensão (${titleWordCount} palavras).`
          : `Title length is well balanced (${titleWordCount} words).`,
      });
      score += 20;
    } else if (titleWordCount < 5) {
      hints.push({
        tone: 'tip',
        message: pt
          ? `Título curto (${titleWordCount} palavras); tente delimitar objeto e contexto (5–15 palavras).`
          : `Title is short (${titleWordCount} words); try naming scope and context (5–15 words).`,
      });
      score += 12;
    } else {
      hints.push({
        tone: 'tip',
        message: pt
          ? `Título longo (${titleWordCount} palavras); idealmente mantenha até 15 palavras.`
          : `Title is long (${titleWordCount} words); aim for 15 words or fewer.`,
      });
      score += 12;
    }
  }

  // Abstract length checks (20 pts)
  if (abstractWordCount === 0) {
    hints.push({
      tone: 'tip',
      message: pt
        ? 'Cole o Resumo ou clique em “Detetar do documento” para auditar.'
        : 'Paste your Abstract or click “Detect from document” to audit.',
    });
  } else if (abstractWordCount > maxAbstractWords) {
    hints.push({
      tone: 'warn',
      message: pt
        ? `O Resumo tem ${abstractWordCount} palavras e ultrapassa o limite do perfil (${maxAbstractWords}).`
        : `Abstract has ${abstractWordCount} words, exceeding the profile limit (${maxAbstractWords}).`,
    });
    score += 8;
  } else if (abstractWordCount < 80) {
    hints.push({
      tone: 'tip',
      message: pt
        ? `Resumo ainda breve (${abstractWordCount}/${maxAbstractWords} palavras).`
        : `Abstract is still brief (${abstractWordCount}/${maxAbstractWords} words).`,
    });
    score += 12;
  } else {
    hints.push({
      tone: 'ok',
      message: pt
        ? `Extensão adequada (${abstractWordCount}/${maxAbstractWords} palavras).`
        : `Good length (${abstractWordCount}/${maxAbstractWords} words).`,
    });
    score += 20;
  }

  // Rhetorical moves (45 pts -> 9 each)
  const presentCount = moves.filter((m) => m.present).length;
  score += presentCount * 9;
  if (abstractWordCount > 0 && presentCount < 5) {
    const missing = moves
      .filter((m) => !m.present)
      .map((m) => (pt ? m.labelPt : m.labelEn))
      .join(', ');
    hints.push({
      tone: 'tip',
      message: pt
        ? `Elementos a reforçar no Resumo: ${missing}.`
        : `Elements to strengthen in Abstract: ${missing}.`,
    });
  }

  // Keywords check (15 pts)
  if (keywordsCount === 0) {
    hints.push({
      tone: 'tip',
      message: pt
        ? 'Adicione de 3 a 5 palavras-chave separadas por ponto e vírgula (;).'
        : 'Add 3 to 5 keywords separated by semicolons (;).',
    });
  } else if (keywordsCount >= 3 && keywordsCount <= 5) {
    hints.push({
      tone: 'ok',
      message: pt
        ? `Palavras-chave dentro da faixa ideal (${keywordsCount}).`
        : `Keyword count is ideal (${keywordsCount}).`,
    });
    score += 15;
  } else if (keywordsCount < 3) {
    hints.push({
      tone: 'warn',
      message: pt
        ? `Apenas ${keywordsCount} palavra(s)-chave; recomenda-se de 3 a 5.`
        : `Only ${keywordsCount} keyword(s); 3 to 5 are recommended.`,
    });
    score += 8;
  } else {
    hints.push({
      tone: 'tip',
      message: pt
        ? `${keywordsCount} palavras-chave; muitos manuais recomendam no máximo 5.`
        : `${keywordsCount} keywords; most guides recommend up to 5.`,
    });
    score += 10;
  }

  return {
    score: Math.min(100, Math.round(score)),
    titleWordCount,
    abstractWordCount,
    maxAbstractWords,
    keywordsCount,
    moves,
    hints,
  };
}

const STOPWORDS = new Set([
  'para', 'como', 'sobre', 'entre', 'pelo', 'pela', 'pelos', 'pelas', 'este', 'esta',
  'esse', 'essa', 'isso', 'aquele', 'mais', 'menos', 'muito', 'muita', 'tambem', 'qual',
  'quais', 'onde', 'quando', 'porque', 'numa', 'numas', 'nuns', 'como', 'estudo', 'trabalho',
  'analise', 'impacto', 'relacao', 'contexto', 'efeito', 'uso', 'aplicacao', 'pesquisa',
  'with', 'from', 'that', 'this', 'into', 'over', 'about', 'study', 'analysis', 'impact',
  'effect', 'between', 'using', 'their', 'these', 'those', 'research', 'role', 'during',
]);

export function deriveKeywordsFromCompass(
  compass: ProjectCompass | undefined,
  currentTitle = ''
): string[] {
  const candidates: string[] = [];

  if (compass?.topicSetup?.scopeWhat?.trim()) candidates.push(compass.topicSetup.scopeWhat.trim());
  if (compass?.topicSetup?.scopeWho?.trim()) candidates.push(compass.topicSetup.scopeWho.trim());
  if (compass?.topicSetup?.scopeWhere?.trim()) candidates.push(compass.topicSetup.scopeWhere.trim());

  const seen = new Set<string>();
  const results: string[] = [];
  const pushUnique = (term: string) => {
    const clean = term.replace(/[.,;:?!()[\]"]/g, '').trim();
    const key = foldAccents(clean);
    if (!clean || clean.length < 3 || seen.has(key)) return;
    seen.add(key);
    results.push(clean);
  };

  for (const c of candidates) {
    if (results.length >= 4) break;
    pushUnique(c);
  }

  if (results.length < 3) {
    const fallbackText = [
      compass?.topicSetup?.delimitedTopic || '',
      compass?.researchQuestion || '',
      compass?.generalObjective || '',
      compass?.problem || '',
      currentTitle || '',
    ]
      .join(' ')
      .trim();

    const tokens = fallbackText
      .replace(/[.,;:?!()[\]"«»“”]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 5 && !STOPWORDS.has(foldAccents(t)));

    for (const token of tokens) {
      if (results.length >= 4) break;
      pushUnique(token);
    }
  }

  return results;
}

function formatQueryTerm(raw: string): string {
  const clean = raw.replace(/"/g, '').trim();
  if (!clean) return '';
  return /\s/.test(clean) ? `"${clean}"` : clean;
}

export function buildBooleanSearchQueries(params: {
  baseTerms: string;
  synonymTerms?: string;
  extraContext?: string;
  yearFrom?: string;
}): BooleanSearchQueries {
  const coreList = params.baseTerms
    .split(/[;,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const synList = (params.synonymTerms || '')
    .split(/[;,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const contextClean = (params.extraContext || '').trim();
  const yearMatch = (params.yearFrom || '').trim().match(/^(19|20)\d{2}$/);
  const year = yearMatch ? yearMatch[0] : '';

  if (coreList.length === 0) {
    return { googleScholar: '', scielo: '', pubmed: '', combinedTerms: [] };
  }

  const firstTerm = formatQueryTerm(coreList[0]);
  const firstGroup =
    synList.length > 0
      ? `(${[firstTerm, ...synList.map(formatQueryTerm)].filter(Boolean).join(' OR ')})`
      : firstTerm;

  const remainingCore = coreList.slice(1).map(formatQueryTerm).filter(Boolean);
  const allGroups = [firstGroup, ...remainingCore];
  if (contextClean) {
    allGroups.push(formatQueryTerm(contextClean));
  }

  const baseBoolean = allGroups.join(' AND ');

  const googleScholar = baseBoolean;
  const scielo = year ? `${baseBoolean} AND (year_cluster:${year})` : baseBoolean;
  const pubmedBase = allGroups
    .map((g) => (g.startsWith('(') ? g : `${g}[Title/Abstract]`))
    .join(' AND ');
  const pubmed = year ? `${pubmedBase} AND ("${year}/01/01"[Date - Publication] : "3000"[Date - Publication])` : pubmedBase;

  return {
    googleScholar,
    scielo,
    pubmed,
    combinedTerms: [...coreList, ...synList, ...(contextClean ? [contextClean] : [])],
  };
}
