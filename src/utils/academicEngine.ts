import {
  DEFAULT_METHODOLOGIES,
  DEFAULT_WORK_MODES,
  JURY_QUESTION_BANK,
  REPORTING_CHECKLISTS,
  SOURCE_REFS,
} from '../data/academicCatalog';
import type {
  AcademicMeta,
  AcademicPhaseId,
  AcronymEntry,
  ArgumentStrengthReport,
  ChecklistItemLinkEvaluation,
  ChecklistLinkStatus,
  ChecklistSectionLinkMap,
  CslReference,
  GlossaryEntry,
  InstitutionProfile,
  JuryQuestion,
  JuryRubricCriterion,
  MethodologyId,
  OutlineNode,
  PostTextualBlock,
  ProjectCompass,
  ProjectConfig,
  ReportingChecklistEvaluation,
  ReportingChecklistPreset,
  SourceRef,
  SymbolEntry,
  TimelineStageItem,
  WorkModeId,
  WritingAnalysisReport,
} from '../types/editor';
import { extractCitedKeysFromHtml, validateCitations } from './citations';
import {
  analyzeDocumentSectionStructure,
  getHeadingLevelFromTag,
  isUnnumberedAcademicHeading,
  resolveEffectiveHeadingLevel,
  stripLeadingSectionNumber,
} from './sectionBreakPolicy';

export interface CompassDriftReport {
  overallScore: number;
  alignedObjectivesCount: number;
  totalObjectivesCount: number;
  activeDriftWarning: string | null;
  objectiveCoverage: {
    id: string;
    text: string;
    coveredInBody: boolean;
    matchedTerms: string[];
  }[];
  missingCoreElements: string[];
}

export interface ReverseOutlineRow {
  sectionTitle: string;
  paragraphIndex: number;
  wordCount: number;
  roleGuess: 'introducao' | 'evidencia' | 'argumento' | 'metodologia' | 'conclusao';
  summarySentence: string;
  balanceNote?: string;
}

export interface AlignmentMatrixRow {
  objectiveId: string;
  objectiveText: string;
  linkedSection: string;
  detectedCoverage: 'completo' | 'parcial' | 'ausente';
  evidenceHint: string;
}

export interface NormAuditItem {
  id: string;
  severity: 'error' | 'warning' | 'info';
  title: string;
  detail: string;
  ruleCitation: string;
  ruleSourceRef?: SourceRef;
}

export interface SubmissionQuotaMetric {
  key: 'body' | 'abstract' | 'title' | 'references';
  current: number;
  max: number;
  exceeded: boolean;
  ratioPct: number;
}

export interface SubmissionLimitsEvaluation {
  hasAnyLimit: boolean;
  metrics: SubmissionQuotaMetric[];
  bodyWords: number;
  abstractWords: number;
  titleWords: number;
  referenceCount: number;
  structuredAbstractRequired: boolean;
  structuredAbstractMissingMarkers: string[];
}

export interface DocumentIndices {
  toc: { level: number; title: string; numberLabel: string }[];
  figures: { index: number; id: string; caption: string; source: string }[];
  tables: { index: number; id: string; caption: string }[];
  equations: { index: number; label: string; latex: string }[];
  footnotes: { index: number; text: string }[];
}

function extractSignificantTerms(text: string): string[] {
  const stop = new Set([
    'para',
    'como',
    'sobre',
    'entre',
    'através',
    'pelos',
    'pelas',
    'dados',
    'estudo',
    'análise',
    'analisar',
    'investigar',
    'avaliar',
    'identificar',
    'comparar',
    'compreender',
    'contexto',
    'forma',
    'deste',
    'desta',
    'nesse',
    'nessa',
    'outros',
    'outras',
  ]);
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 5 && !stop.has(w));
}

export function evaluateCompassDrift(
  compass: ProjectCompass,
  headings: string[],
  paragraphs: string[],
  activeParagraphText: string,
  modeId: WorkModeId
): CompassDriftReport {
  const modeDef = DEFAULT_WORK_MODES.find((m) => m.id === modeId);
  if (!modeDef?.isAcademic && !compass.generalObjective.trim()) {
    return {
      overallScore: 100,
      alignedObjectivesCount: 0,
      totalObjectivesCount: 0,
      activeDriftWarning: null,
      objectiveCoverage: [],
      missingCoreElements: [],
    };
  }

  const missingCoreElements: string[] = [];
  if (!compass.problem.trim()) missingCoreElements.push('Problema de investigação por definir.');
  if (!compass.researchQuestion.trim()) missingCoreElements.push('Pergunta de partida por definir.');
  if (!compass.generalObjective.trim()) missingCoreElements.push('Objetivo geral por definir.');

  const corpusNorm = [...headings, ...paragraphs]
    .join(' ')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const objectiveCoverage = compass.specificObjectives.map((obj) => {
    const terms = extractSignificantTerms(obj.text);
    const matched = terms.filter((t) => corpusNorm.includes(t));
    const ratio = terms.length > 0 ? matched.length / terms.length : 0;
    return {
      id: obj.id,
      text: obj.text,
      coveredInBody: ratio >= 0.35 || matched.length >= 2,
      matchedTerms: matched.slice(0, 4),
    };
  });

  const alignedCount = objectiveCoverage.filter((o) => o.coveredInBody).length;
  const totalCount = objectiveCoverage.length;

  // Drift check on currently edited paragraph if long enough (> 25 words)
  let activeDriftWarning: string | null = null;
  const activeWords = activeParagraphText.trim().split(/\s+/).filter(Boolean);
  if (activeWords.length >= 25 && (compass.generalObjective || compass.problem)) {
    const anchorTerms = extractSignificantTerms(
      `${compass.problem} ${compass.generalObjective} ${compass.specificObjectives.map((o) => o.text).join(' ')}`
    );
    const activeNorm = activeParagraphText
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    const overlap = anchorTerms.filter((t) => activeNorm.includes(t));
    if (anchorTerms.length >= 4 && overlap.length === 0) {
      activeDriftWarning =
        'Possível desvio de foco (Anti-Drift): o parágrafo atual não retoma termos-chave do Problema nem dos Objetivos da Bússola. Verifique se contribui diretamente para a pergunta central.';
    }
  }

  const corePenalty = missingCoreElements.length * 14;
  const objScore =
    totalCount > 0 ? Math.round((alignedCount / totalCount) * 70) + 30 : 100;
  const isCompletelyEmpty = missingCoreElements.length === 3 && totalCount === 0;
  const overallScore = isCompletelyEmpty
    ? 0
    : Math.max(0, Math.min(100, objScore - corePenalty));

  return {
    overallScore,
    alignedObjectivesCount: alignedCount,
    totalObjectivesCount: totalCount,
    activeDriftWarning,
    objectiveCoverage,
    missingCoreElements,
  };
}

export function evaluateAlignmentMatrix(
  compass: ProjectCompass,
  outlineNodes: OutlineNode[],
  docHtml: string
): AlignmentMatrixRow[] {
  const plainText = docHtml
    .replace(/<[^>]+>/g, ' ')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const headings = outlineNodes.filter((n) => n.kind === 'heading').map((n) => n.text);

  return compass.specificObjectives.map((obj) => {
    const terms = extractSignificantTerms(obj.text);
    const matched = terms.filter((t) => plainText.includes(t));
    const ratio = terms.length > 0 ? matched.length / terms.length : 0;

    const candidateHeading =
      obj.linkedSectionTitle ||
      headings.find((h) => {
        const hn = h.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        return terms.some((t) => hn.includes(t));
      }) ||
      '(Por associar a secção)';

    const detectedCoverage: AlignmentMatrixRow['detectedCoverage'] =
      ratio >= 0.5 ? 'completo' : matched.length >= 1 ? 'parcial' : 'ausente';

    return {
      objectiveId: obj.id,
      objectiveText: obj.text,
      linkedSection: candidateHeading,
      detectedCoverage,
      evidenceHint:
        matched.length > 0
          ? `Termos encontrados: ${matched.slice(0, 4).join(', ')}`
          : 'Sem evidência textual correspondente ainda.',
    };
  });
}

export function generateReverseOutline(docHtml: string): ReverseOutlineRow[] {
  if (typeof DOMParser === 'undefined') return [];
  const doc = new DOMParser().parseFromString(`<div>${docHtml}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return [];

  const rows: ReverseOutlineRow[] = [];
  let currentSection = 'Abertura (Sem subtítulo)';
  let pCounter = 0;

  Array.from(root.children).forEach((el) => {
    const tag = el.tagName.toUpperCase();
    if (/^H[1-6]$/.test(tag)) {
      currentSection = (el.textContent || '').trim() || currentSection;
      return;
    }
    if (tag === 'P' || tag === 'BLOCKQUOTE') {
      const txt = (el.textContent || '').trim();
      if (!txt) return;
      pCounter++;
      const words = txt.split(/\s+/).filter(Boolean);
      const firstSentence = txt.split(/(?<=[.!?])\s+/)[0] || txt;
      const lower = txt.toLowerCase();

      let roleGuess: ReverseOutlineRow['roleGuess'] = 'argumento';
      if (/amostra|participantes|questionário|entrevista|protocolo|instrumento/.test(lower)) {
        roleGuess = 'metodologia';
      } else if (/conclui-se|em síntese|portanto|por fim|em virtude/.test(lower)) {
        roleGuess = 'conclusao';
      } else if (/%|tabela|figura|dados|segundo|conforme|evidência/.test(lower)) {
        roleGuess = 'evidencia';
      } else if (pCounter <= 2) {
        roleGuess = 'introducao';
      }

      let balanceNote: string | undefined;
      if (words.length > 170) balanceNote = 'Parágrafo muito extenso (>170 palavras): considere dividir.';
      else if (words.length < 22) balanceNote = 'Parágrafo muito curto (<22 palavras): desenvolva evidência.';

      rows.push({
        sectionTitle: currentSection,
        paragraphIndex: pCounter,
        wordCount: words.length,
        roleGuess,
        summarySentence:
          firstSentence.length > 110 ? `${firstSentence.slice(0, 107)}…` : firstSentence,
        balanceNote,
      });
    }
  });

  return rows;
}

export function extractDocumentIndices(docHtml: string): DocumentIndices {
  const toc: DocumentIndices['toc'] = [];
  const figures: DocumentIndices['figures'] = [];
  const tables: DocumentIndices['tables'] = [];
  const equations: DocumentIndices['equations'] = [];
  const footnotes: DocumentIndices['footnotes'] = [];

  if (typeof DOMParser === 'undefined') {
    return { toc, figures, tables, equations, footnotes };
  }

  const doc = new DOMParser().parseFromString(`<div>${docHtml}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return { toc, figures, tables, equations, footnotes };

  const counters = [0, 0, 0, 0, 0, 0];
  const topChildren = Array.from(root.children);
  const descriptors = topChildren.map((child) => {
    const tagName = child.tagName.toUpperCase();
    const isPageBreak =
      (tagName === 'DIV' || tagName === 'HR') &&
      (child.getAttribute('data-type') === 'page-break' ||
        child.getAttribute('data-page-break') === 'true' ||
        child.classList?.contains('page-break-marker'));
    return {
      tagName,
      text: (child.textContent || '').trim(),
      isPageBreak,
    };
  });
  const sectionPlan = analyzeDocumentSectionStructure(descriptors);

  topChildren.forEach((el, idx) => {
    const rawLvl = getHeadingLevelFromTag(el.tagName);
    if (rawLvl === null) return;
    if (idx === sectionPlan.documentTitleBlockIndex) return;

    const effLvl = resolveEffectiveHeadingLevel(rawLvl, sectionPlan.primaryHeadingLevel);
    if (effLvl > 3) return;

    const rawTitle = (el.textContent || '').trim();
    if (!rawTitle) return;

    const isUnnumbered =
      sectionPlan.referencesHeadingIndices.has(idx) || isUnnumberedAcademicHeading(rawTitle);
    const cleanTitle = stripLeadingSectionNumber(rawTitle);

    if (isUnnumbered) {
      toc.push({ level: effLvl, title: cleanTitle, numberLabel: '' });
      return;
    }

    counters[effLvl - 1]++;
    for (let i = effLvl; i < 6; i++) counters[i] = 0;
    const num = counters.slice(0, effLvl).join('.');
    toc.push({ level: effLvl, title: cleanTitle, numberLabel: num });
  });

  root.querySelectorAll('[data-type="chart-figure"], figure').forEach((el, idx) => {
    let id = el.getAttribute('data-figure-id') || '';
    if (!id) {
      const specRaw = el.getAttribute('data-spec') || '';
      if (specRaw) {
        try {
          const parsed = JSON.parse(specRaw) as { figureId?: string };
          if (parsed.figureId) id = parsed.figureId;
        } catch {
          // ignore
        }
      }
    }
    if (!id) id = `fig-${idx + 1}`;
    const rawFigCaption =
      el.getAttribute('data-caption') ||
      el.querySelector('figcaption')?.textContent?.trim() ||
      `Figura ${idx + 1}`;
    const caption =
      rawFigCaption.replace(/^figura\s+\d+\s*[—–:-]\s*/i, '').trim() || `Figura ${idx + 1}`;
    const source = el.getAttribute('data-source') || 'Elaboração própria';
    figures.push({ index: idx + 1, id, caption, source });
  });

  root.querySelectorAll('table').forEach((el, idx) => {
    const id = el.getAttribute('data-table-id') || `tbl-${idx + 1}`;
    const rawTblCaption =
      el.getAttribute('data-caption') ||
      el.querySelector('caption')?.textContent?.trim() ||
      `Tabela ${idx + 1}`;
    const caption =
      rawTblCaption.replace(/^tabela\s+\d+\s*[—–:-]\s*/i, '').trim() || `Tabela ${idx + 1}`;
    tables.push({ index: idx + 1, id, caption });
  });

  root.querySelectorAll('[data-type="equation"]').forEach((el, idx) => {
    equations.push({
      index: idx + 1,
      label: el.getAttribute('data-label') || `(${idx + 1})`,
      latex: el.getAttribute('data-latex') || '',
    });
  });

  root.querySelectorAll('[data-type="footnote"]').forEach((el, idx) => {
    footnotes.push({
      index: idx + 1,
      text: el.getAttribute('data-note') || el.textContent || '',
    });
  });

  return { toc, figures, tables, equations, footnotes };
}

export function resolveCrossRefLabel(
  docHtml: string,
  targetType: 'figure' | 'table',
  targetId: string
): string {
  const indices = extractDocumentIndices(docHtml);
  if (targetType === 'table') {
    const found = indices.tables.find((t) => t.id === targetId);
    return found ? `Tabela ${found.index}` : `Tabela (${targetId})`;
  }
  const found = indices.figures.find((f) => f.id === targetId);
  return found ? `Figura ${found.index}` : `Figura (${targetId})`;
}

export function syncCrossReferenceLabels(docHtml: string): string {
  if (typeof DOMParser === 'undefined') return docHtml;
  const indices = extractDocumentIndices(docHtml);
  const figMap = new Map(indices.figures.map((f) => [f.id, f.index]));
  const tblMap = new Map(indices.tables.map((t) => [t.id, t.index]));
  const doc = new DOMParser().parseFromString(`<div>${docHtml}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return docHtml;
  let changed = false;
  root.querySelectorAll('span[data-type="cross-ref"]').forEach((el) => {
    const tType = el.getAttribute('data-target-type') === 'table' ? 'table' : 'figure';
    const tId = el.getAttribute('data-target-id') || '';
    const idx = tType === 'table' ? tblMap.get(tId) : figMap.get(tId);
    const nextLabel = idx
      ? `${tType === 'table' ? 'Tabela' : 'Figura'} ${idx}`
      : `${tType === 'table' ? 'Tabela' : 'Figura'} (${tId || '?'})`;
    if (el.textContent !== nextLabel) {
      el.textContent = nextLabel;
      changed = true;
    }
  });
  return changed ? root.innerHTML : docHtml;
}

export function buildAcademicSkeletonHtml(params: {
  title?: string;
  modeId: WorkModeId;
  methodologyId: MethodologyId;
  compass: ProjectCompass;
  selectedTechniqueId?: string;
}): string {
  const { modeId, methodologyId, compass, selectedTechniqueId } = params;
  const modeDef = DEFAULT_WORK_MODES.find((m) => m.id === modeId) || DEFAULT_WORK_MODES[0];
  const methodDef =
    DEFAULT_METHODOLOGIES.find((m) => m.id === methodologyId) || DEFAULT_METHODOLOGIES[0];
  const selectedTechnique = selectedTechniqueId
    ? methodDef.analysisTechniques?.find((t) => t.id === selectedTechniqueId)
    : undefined;
  const buildTechniqueBlock = (): string[] => {
    if (!selectedTechnique) return [];
    const items = selectedTechnique.stages.map((st) => `<li>${st}</li>`).join('');
    return [
      `<h2>Técnica de Análise: ${selectedTechnique.name}</h2>`,
      `<p><em>${selectedTechnique.summary}</em></p>`,
      `<ul>${items}</ul>`,
    ];
  };

  // Document title lives exclusively in meta.title (used by Cover, Title Page,
  // Approval Sheet, headers, APA 7 p. 2 fallback, and Web title field).
  const parts: string[] = [];

  if (modeId === 'web' || modeId === 'livre') {
    parts.push(
      `<p>${compass.problem || '[Apresentação do tema e tese principal em frase clara e completa.]'}</p>`
    );
    modeDef.requiredSections.forEach((sec) => {
      parts.push(`<h1>${sec}</h1>`);
      parts.push(`<p>[Desenvolva a secção "${sec}" articulando evidências e exemplos concretos.]</p>`);
    });
    return parts.join('\n');
  }

  if (modeId === 'tese-artigos') {
    parts.push(`<h1>1. Introdução Geral e Fio Condutor</h1>`);
    parts.push(
      `<p><strong>[Movimento 1 CARS — Território]</strong> Enquadre o problema macro da tese: ${compass.problem || '[descreva o problema científico transversal aos artigos]'}</p>`
    );
    parts.push(
      `<p><strong>[Movimento 2 CARS — Lacuna e Pergunta Integradora]</strong> Permanece em aberto: ${compass.researchQuestion || '[formule a questão central que articula os estudos empíricos]'}</p>`
    );
    parts.push(
      `<p><strong>[Movimento 3 CARS — Arquitetura da Compilação]</strong> Esta tese por artigos visa ${compass.generalObjective || '[definir objetivo geral]'}, organizando-se em estudos complementares submetidos ou publicados em periódicos com revisão por pares.</p>`
    );

    [1, 2].forEach((n) => {
      parts.push(`<h1>${n + 1}. Artigo ${n} — Estudo Empírico ${n === 1 ? 'I' : 'II'}</h1>`);
      parts.push(`<p><em>[Nota editorial: estado de submissão, periódico alvo, coautoria e DOI]</em></p>`);
      parts.push(`<h2>Resumo</h2>`);
      parts.push(`<p>[Síntese estruturada de objetivos, método, resultados e conclusão do Artigo ${n}.]</p>`);
      parts.push(`<h2>Introdução</h2>`);
      parts.push(`<p>[Delimite o objetivo específico e a lacuna própria deste manuscrito.]</p>`);
      parts.push(`<h2>Métodos (${methodDef.name})</h2>`);
      parts.push(`<p>[Desenho, amostra, instrumentos e análise segundo ${methodDef.reportingGuidelineName}.]</p>`);
      parts.push(`<h2>Resultados</h2>`);
      parts.push(`<p>[Achados empíricos principais com tabelas, figuras e intervalos de confiança.]</p>`);
      parts.push(`<h2>Discussão</h2>`);
      parts.push(`<p>[Interpretação crítica, confronto com a literatura e limitações do Artigo ${n}.]</p>`);
    });

    parts.push(`<h1>4. Discussão Geral Integrada</h1>`);
    parts.push(
      `<p>[Articule os achados convergentes e divergentes entre o Artigo 1 e o Artigo 2, confrontando a hipótese integradora (${compass.hypothesis || 'se aplicável'}) e implicações teóricas/práticas.]</p>`
    );
    parts.push(`<h1>5. Conclusões Finais</h1>`);
    parts.push(
      `<p>[Responda de forma sintética à questão central da tese e apresente contributos originais e agenda de investigação futura.]</p>`
    );
    parts.push(`<h1>Referências</h1>`);
    parts.push(`<p>[Referências consolidadas de toda a compilação segundo a norma selecionada.]</p>`);
    return parts.join('\n');
  }

  if (modeId === 'relatorio-tecnico') {
    parts.push(`<h1>1. Introdução</h1>`);
    parts.push(
      `<p><strong>[Contexto e Demanda Técnica]</strong> Apresente o âmbito institucional do trabalho e o problema motivador: ${compass.problem || '[descreva o problema técnico ou científico abordado]'}</p>`
    );
    parts.push(
      `<p><strong>[Objetivos do Relatório]</strong> Este relatório visa ${compass.generalObjective || '[definir objetivo geral]'}. ${compass.researchQuestion ? `Questão orientadora: ${compass.researchQuestion}` : ''}</p>`
    );
    parts.push(`<h1>2. Metodologia e Procedimentos (${methodDef.name})</h1>`);
    parts.push(
      `<p>Os procedimentos seguem abordagem ${methodDef.approach} (${methodDef.reportingGuidelineName}). ${compass.methodSummary || methodDef.summary}</p>`
    );
    methodDef.recommendedSections.forEach((sub) => {
      parts.push(`<h2>${sub.title}</h2>`);
      parts.push(`<p>[Guia: ${sub.prompt}]</p>`);
    });
    parts.push(...buildTechniqueBlock());
    parts.push(`<h1>3. Desenvolvimento e Dados</h1>`);
    parts.push(
      `<p>[Registe execuções técnicas, especificações de ensaios, medições obtidas e documentação de processo.]</p>`
    );
    parts.push(`<h1>4. Resultados e Análise</h1>`);
    parts.push(
      `<p>[Interprete os indicadores recolhidos face aos requisitos e parâmetros de referência estabelecidos.]</p>`
    );
    parts.push(`<h1>5. Conclusões e Recomendações</h1>`);
    parts.push(
      `<p>[Sintetize o cumprimento dos objetivos e formule recomendações operacionais ou técnicas fundamentadas.]</p>`
    );
    parts.push(`<h1>Referências</h1>`);
    parts.push(`<p>[Lista de normas técnicas e referências bibliográficas citadas segundo ABNT NBR 6023 / perfil ativo.]</p>`);
    return parts.join('\n');
  }

  if (modeId === 'protocolo-revisao') {
    parts.push(`<h1>1. Introdução e Racional</h1>`);
    parts.push(
      `<p><strong>[Justificação da Síntese (PRISMA-P)]</strong> Explique a relevância e lacuna de síntese prévia: ${compass.problem || '[enquadre o racional clínico, educativo ou científico]'}</p>`
    );
    parts.push(
      `<p><strong>[Registo do Protocolo]</strong> Registo prospetivo previsto em PROSPERO / OSF: [indicar código ou estado de submissão]. Objetivo geral: ${compass.generalObjective || '[sintetizar a evidência disponível sobre...]'}</p>`
    );
    parts.push(`<h1>2. Questão e Elegibilidade (PICO/PCC)</h1>`);
    parts.push(
      `<p>Questão estruturada: ${compass.researchQuestion || '[Formule em PICO (População, Intervenção, Comparador, Desfecho) ou PCC]'}</p>`
    );
    parts.push(
      `<p>[Especifique critérios explícitos de inclusão e exclusão (tipos de estudo, idioma, janela temporal).]</p>`
    );
    parts.push(`<h1>3. Estratégia de Busca</h1>`);
    parts.push(
      `<p>[Liste todas as bases de dados (PubMed, Scopus, Web of Science, SciELO, literatura cinzenta) e apresente a string booleana completa para pelo menos uma base.]</p>`
    );
    parts.push(`<h1>4. Seleção e Extração de Dados (${methodDef.name})</h1>`);
    parts.push(
      `<p>[Descreva gestão de referências, triagem independente por dois revisores, resolução de divergências e formulário de extração.]</p>`
    );
    parts.push(...buildTechniqueBlock());
    parts.push(`<h1>5. Risco de Viés e Síntese Planeada</h1>`);
    parts.push(
      `<p>[Indique instrumentos de risco de viés (ex.: RoB 2, ROBINS-I, JBI), plano de meta-análise ou síntese narrativa (SWiM) e avaliação de certeza da evidência (GRADE). Nota: protocolo prospetivo sem resultados finais.]</p>`
    );
    parts.push(`<h1>Referências</h1>`);
    parts.push(`<p>[Referências citadas na fundamentação e nos instrumentos metodológicos do protocolo.]</p>`);
    return parts.join('\n');
  }

  if (modeId === 'relato-caso') {
    parts.push(`<h1>1. Introdução Clínica / Contextual</h1>`);
    parts.push(
      `<p><strong>[Singularidade do Caso (CARE)]</strong> Explique por que razão este caso merece relato: ${compass.problem || '[descreva o fenómeno raro, apresentação atípica ou lição prática]'}</p>`
    );
    parts.push(`<h1>2. Apresentação do Caso</h1>`);
    parts.push(
      `<p>[Apresente dados demográficos anonimizados, queixa/situação principal, antecedentes relevantes e achados iniciais de avaliação.]</p>`
    );
    parts.push(`<h1>3. Linha Temporal e Intervenção</h1>`);
    parts.push(
      `<p>[Construa a linha temporal cronológica desde a admissão/diagnóstico até às intervenções aplicadas e seguimento.]</p>`
    );
    parts.push(...buildTechniqueBlock());
    parts.push(`<h1>4. Discussão e Perspetiva</h1>`);
    parts.push(
      `<p>[Confronte os achados do caso com a literatura científica recente, declare pontos fortes, limitações e inclua, quando pertinente, a perspetiva do participante/paciente.]</p>`
    );
    parts.push(`<h1>5. Considerações Finais e Consentimento</h1>`);
    parts.push(
      `<p>[Sintetize a principal aprendizagem clínica/prática e declare explicitamente a obtenção de consentimento informado livre e esclarecido e anonimização.]</p>`
    );
    parts.push(`<h1>Referências</h1>`);
    parts.push(`<p>[Referências citadas no relato de caso segundo o estilo ativo.]</p>`);
    return parts.join('\n');
  }

  if (modeId === 'resumo-expandido') {
    parts.push(`<h1>1. Introdução e Objetivos</h1>`);
    parts.push(
      `<p><strong>[Contextualização e Lacuna]</strong> ${compass.problem || '[Enquadre o problema de forma concisa e direta.]'} <strong>[Objetivo]</strong> ${compass.generalObjective || '[Definir o objetivo principal desta comunicação]'}${compass.researchQuestion ? ` (${compass.researchQuestion})` : ''}.</p>`
    );
    parts.push(`<h1>2. Metodologia (${methodDef.name})</h1>`);
    parts.push(
      `<p>[Descreva de forma sintética o desenho (${methodDef.approach} · ${methodDef.reportingGuidelineName}), amostra/corpus, instrumentos e técnica de análise.]</p>`
    );
    parts.push(...buildTechniqueBlock());
    parts.push(`<h1>3. Resultados e Discussão</h1>`);
    parts.push(
      `<p>[Apresente os principais achados quantitativos/qualitativos já articulados com a literatura essencial.]</p>`
    );
    parts.push(`<h1>4. Conclusões</h1>`);
    parts.push(
      `<p>[Responda ao objetivo central e aponte o principal contributo prático ou teórico para o congresso.]</p>`
    );
    parts.push(`<h1>Referências</h1>`);
    parts.push(`<p>[Lista enxuta das obras efetivamente citadas no resumo expandido.]</p>`);
    return parts.join('\n');
  }

  // Academic modes: guided CARS introduction + methodology recommended sections + discussion + conclusion
  parts.push(`<h1>1. Introdução</h1>`);
  parts.push(
    `<p><strong>[Movimento 1 CARS — Território]</strong> Contextualize a relevância do tema. ${compass.problem || ''}</p>`
  );
  parts.push(
    `<p><strong>[Movimento 2 CARS — Nicho]</strong> Contudo, permanece por esclarecer: ${compass.researchQuestion || '[indique a lacuna ou controvérsia na literatura]'}</p>`
  );
  const hypothesisTrimmed = (compass.hypothesis || '').trim();
  const isFormalHypothesisMethod =
    methodologyId === 'experimental' ||
    methodologyId === 'observacional' ||
    methodologyId === 'survey' ||
    methodologyId === 'mista' ||
    methodologyId === 'design-science';
  const isPropositionMethod =
    methodologyId === 'estudo-de-caso' || methodologyId === 'pesquisa-acao';
  const hypSkeletonLabel = isPropositionMethod
    ? 'Proposição de Trabalho'
    : methodologyId === 'teorica-ensaio'
    ? 'Tese Central'
    : isFormalHypothesisMethod
    ? 'Hipótese(s)'
    : 'Pressuposto Orientador';

  parts.push(
    `<p><strong>[Movimento 3 CARS — Ocupação do Nicho]</strong> Face ao exposto, este estudo tem como objetivo geral ${compass.generalObjective || '[definir objetivo geral]'}. ${
      compass.specificObjectives.length > 0
        ? `Especificamente, procura-se: ${compass.specificObjectives.map((o) => o.text).join('; ')}.`
        : ''
    }${
      hypothesisTrimmed
        ? ` <strong>[${hypSkeletonLabel}]</strong> ${hypothesisTrimmed}`
        : isFormalHypothesisMethod
        ? ' [Explicite aqui a(s) hipótese(s) de investigação derivadas da pergunta de partida.]'
        : ''
    }</p>`
  );

  if (modeId !== 'artigo-cientifico') {
    parts.push(`<h1>2. Enquadramento Teórico e Estado da Arte</h1>`);
    parts.push(
      `<p>[Organize por eixos conceptuais e confronte autores em vez de resumir um artigo por parágrafo. Utilize o Laboratório de Síntese Comparativa no separador Ao Vivo.]</p>`
    );
  }

  parts.push(
    `<h1>${modeId === 'artigo-cientifico' ? '2' : '3'}. Metodologia (${methodDef.name})</h1>`
  );
  parts.push(
    `<p>Adota-se uma abordagem ${methodDef.approach} segundo as diretrizes de relato <strong>${methodDef.reportingGuidelineName}</strong>. ${compass.methodSummary || methodDef.summary}</p>`
  );
  if (hypothesisTrimmed && (isFormalHypothesisMethod || isPropositionMethod)) {
    parts.push(
      `<p><strong>[Operacionalização — ${hypSkeletonLabel}]</strong> ${hypothesisTrimmed} [Indique variáveis/indicadores, critérios de testagem ou evidências que permitem confirmar ou refutar.]</p>`
    );
  } else if (!hypothesisTrimmed && isFormalHypothesisMethod) {
    parts.push(
      `<p><strong>[Testagem de Hipóteses]</strong> Defina as variáveis e critérios estatísticos/empíricos usados para testar H1/H0 definidas na Bússola.</p>`
    );
  }
  methodDef.recommendedSections.forEach((sub) => {
    parts.push(`<h2>${sub.title}</h2>`);
    parts.push(`<p>[Guia: ${sub.prompt}]</p>`);
  });
  parts.push(...buildTechniqueBlock());

  if (modeId === 'projeto-pesquisa') {
    parts.push(`<h1>4. Cronograma e Viabilidade</h1>`);
    parts.push(
      `<p>[Detalhe as etapas trimestrais/mensais previstas, recursos necessários e considerações éticas.]</p>`
    );
  } else {
    parts.push(`<h1>${modeId === 'artigo-cientifico' ? '3' : '4'}. Resultados</h1>`);
    parts.push(
      `<p>[Apresente os achados de forma objetiva, articulando tabelas, gráficos e citações de evidências.]</p>`
    );
    parts.push(`<h1>${modeId === 'artigo-cientifico' ? '4' : '5'}. Discussão</h1>`);
    parts.push(
      `<p>[Confronte os resultados com o estado da arte, avalie hipóteses (${compass.hypothesis || 'se aplicável'}) e declare limitações metodológicas.]</p>`
    );
    parts.push(`<h1>${modeId === 'artigo-cientifico' ? '5' : '6'}. Conclusões</h1>`);
    parts.push(
      `<p>[Responda diretamente à pergunta de investigação (${compass.researchQuestion || 'questão central'}) e sintetize o cumprimento de cada objetivo específico.]</p>`
    );
  }

  parts.push(`<h1>Referências</h1>`);
  parts.push(`<p>[As referências citadas no texto serão compiladas e formatadas aqui segundo a norma escolhida.]</p>`);

  return parts.join('\n');
}

export interface MethodTwentyQAnswers {
  hasIntervention?: 'sim' | 'nao' | null;
  goalType?: 'medir' | 'compreender' | 'construir' | 'sintetizar' | null;
  usesNumbersAndTexts?: 'ambos' | 'numeros' | 'textos' | null;
  boundedCase?: 'sim' | 'nao' | null;
}

export function recommendMethodologyFromAnswers(answers: MethodTwentyQAnswers): {
  methodologyId: MethodologyId;
  rationale: string;
} {
  if (answers.goalType === 'sintetizar') {
    return {
      methodologyId: answers.hasIntervention === 'sim' ? 'revisao-sistematica' : 'revisao-escopo',
      rationale: 'Para sintetizar evidência existente de forma reprodutível, recomenda-se protocolo PRISMA 2020 ou PRISMA-ScR.',
    };
  }
  if (answers.goalType === 'construir') {
    return {
      methodologyId: 'design-science',
      rationale: 'Quando o foco é conceber e validar um artefacto (sistema, modelo, protocolo), Design Science Research (Peffers et al.) é o desenho padrão.',
    };
  }
  if (answers.usesNumbersAndTexts === 'ambos') {
    return {
      methodologyId: 'mista',
      rationale: 'A integração intencional de métricas e discursos requer Métodos Mistos segundo diretrizes GRAMMS.',
    };
  }
  if (answers.goalType === 'compreender' || answers.usesNumbersAndTexts === 'textos') {
    if (answers.boundedCase === 'sim') {
      return {
        methodologyId: 'estudo-de-caso',
        rationale: 'Fenómeno contemporâneo delimitado a uma organização/contexto sugere Estudo de Caso (Yin).',
      };
    }
    return {
      methodologyId: 'qualitativa',
      rationale: 'Exploração aprofundada de significados e experiências segue desenho Qualitativo (COREQ/SRQR).',
    };
  }
  if (answers.hasIntervention === 'sim') {
    return {
      methodologyId: 'experimental',
      rationale: 'Manipulação de intervenção com avaliação de efeito causal segue desenho Experimental (CONSORT 2010).',
    };
  }
  return {
    methodologyId: 'observacional',
    rationale: 'Análise quantitativa sem manipulação direta da variável independente segue protocolo Observacional (STROBE) ou Inquérito (Survey).',
  };
}

export interface PrismaCounts {
  identified: number;
  duplicatesRemoved: number;
  screened: number;
  excludedScreening: number;
  fullTextAssessed: number;
  excludedFullText: number;
  included: number;
}

export function buildPrismaSvg(counts: PrismaCounts): string {
  const esc = (n: number) => String(Math.max(0, Math.round(n)));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 420" width="680" height="420" style="font-family: Georgia, serif; background:#FFFFFF;">
  <defs>
    <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#1E293B"/>
    </marker>
  </defs>
  <rect x="2" y="2" width="676" height="416" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1"/>
  <text x="340" y="26" text-anchor="middle" font-size="13" font-weight="bold" fill="#0F172A">Diagrama de Fluxo PRISMA 2020</text>
  <!-- Identification -->
  <rect x="30" y="48" width="270" height="62" rx="4" fill="#F8FAFC" stroke="#1E293B" stroke-width="1.5"/>
  <text x="165" y="72" text-anchor="middle" font-size="11" font-weight="bold" fill="#0F172A">Identificação em bases de dados</text>
  <text x="165" y="92" text-anchor="middle" font-size="11" fill="#334155">Registos identificados (n = ${esc(counts.identified)})</text>

  <rect x="370" y="48" width="275" height="62" rx="4" fill="#FEF2F2" stroke="#991B1B" stroke-width="1.2"/>
  <text x="507" y="72" text-anchor="middle" font-size="11" font-weight="bold" fill="#7F1D1D">Removidos antes da triagem</text>
  <text x="507" y="92" text-anchor="middle" font-size="11" fill="#7F1D1D">Duplicados removidos (n = ${esc(counts.duplicatesRemoved)})</text>
  <line x1="300" y1="79" x2="368" y2="79" stroke="#1E293B" stroke-width="1.3" marker-end="url(#arrow)"/>

  <!-- Screening -->
  <line x1="165" y1="110" x2="165" y2="144" stroke="#1E293B" stroke-width="1.3" marker-end="url(#arrow)"/>
  <rect x="30" y="146" width="270" height="62" rx="4" fill="#F8FAFC" stroke="#1E293B" stroke-width="1.5"/>
  <text x="165" y="170" text-anchor="middle" font-size="11" font-weight="bold" fill="#0F172A">Triagem (Título e Resumo)</text>
  <text x="165" y="190" text-anchor="middle" font-size="11" fill="#334155">Registos triados (n = ${esc(counts.screened)})</text>

  <rect x="370" y="146" width="275" height="62" rx="4" fill="#FEF2F2" stroke="#991B1B" stroke-width="1.2"/>
  <text x="507" y="170" text-anchor="middle" font-size="11" font-weight="bold" fill="#7F1D1D">Excluídos na triagem</text>
  <text x="507" y="190" text-anchor="middle" font-size="11" fill="#7F1D1D">Fora do escopo/critérios (n = ${esc(counts.excludedScreening)})</text>
  <line x1="300" y1="177" x2="368" y2="177" stroke="#1E293B" stroke-width="1.3" marker-end="url(#arrow)"/>

  <!-- Eligibility -->
  <line x1="165" y1="208" x2="165" y2="242" stroke="#1E293B" stroke-width="1.3" marker-end="url(#arrow)"/>
  <rect x="30" y="244" width="270" height="62" rx="4" fill="#F8FAFC" stroke="#1E293B" stroke-width="1.5"/>
  <text x="165" y="268" text-anchor="middle" font-size="11" font-weight="bold" fill="#0F172A">Elegibilidade (Texto Completo)</text>
  <text x="165" y="288" text-anchor="middle" font-size="11" fill="#334155">Artigos avaliados (n = ${esc(counts.fullTextAssessed)})</text>

  <rect x="370" y="244" width="275" height="62" rx="4" fill="#FEF2F2" stroke="#991B1B" stroke-width="1.2"/>
  <text x="507" y="268" text-anchor="middle" font-size="11" font-weight="bold" fill="#7F1D1D">Excluídos após leitura integral</text>
  <text x="507" y="288" text-anchor="middle" font-size="11" fill="#7F1D1D">Sem dados/desenho elegível (n = ${esc(counts.excludedFullText)})</text>
  <line x1="300" y1="275" x2="368" y2="275" stroke="#1E293B" stroke-width="1.3" marker-end="url(#arrow)"/>

  <!-- Included -->
  <line x1="165" y1="306" x2="165" y2="340" stroke="#1E293B" stroke-width="1.3" marker-end="url(#arrow)"/>
  <rect x="30" y="342" width="270" height="58" rx="4" fill="#EFF6FF" stroke="#1D4ED8" stroke-width="1.6"/>
  <text x="165" y="366" text-anchor="middle" font-size="11" font-weight="bold" fill="#1E3A8A">Estudos Incluídos na Síntese</text>
  <text x="165" y="385" text-anchor="middle" font-size="11" fill="#1E3A8A">Corpus final incluído (n = ${esc(counts.included)})</text>
</svg>`;
}

function countWordsPlain(text: string): number {
  const cleaned = (text || '')
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned ? cleaned.split(/\s+/).filter(Boolean).length : 0;
}

const STRUCTURED_ABSTRACT_CHECKS: Array<{ label: string; pattern: RegExp }> = [
  { label: 'Objetivo', pattern: /\b(?:objetiv|purpose|aim|background|introdu[cç][aã]o|contexto)\w*/i },
  { label: 'Método', pattern: /\b(?:m[eé]tod|desenho|metodologi|design|materials?\s+and\s+methods?|participants?|procedimentos?)\w*/i },
  { label: 'Resultados', pattern: /\b(?:resultad|achados?|findings?|results?)\w*/i },
  { label: 'Conclusão', pattern: /\b(?:conclus|implica[cç][oõ]es|conclusions?|considera[cç][oõ]es)\w*/i },
];

export function evaluateSubmissionLimits(params: {
  profile: InstitutionProfile;
  meta: AcademicMeta;
  title: string;
  docHtml: string;
}): SubmissionLimitsEvaluation {
  const { profile, meta, title, docHtml } = params;
  const limits = profile.limits || {};

  const bodyWords = countWordsPlain(docHtml);
  const abstractWords = countWordsPlain(meta.abstractPt || '');
  const titleWords = countWordsPlain(title);
  const referenceCount = new Set(extractCitedKeysFromHtml(docHtml)).size;

  const metrics: SubmissionQuotaMetric[] = [];
  const pushMetric = (key: SubmissionQuotaMetric['key'], current: number, max?: number) => {
    if (!max || max <= 0) return;
    metrics.push({
      key,
      current,
      max,
      exceeded: current > max,
      ratioPct: Math.min(100, Math.round((current / max) * 100)),
    });
  };

  pushMetric('body', bodyWords, limits.bodyMaxWords);
  pushMetric('abstract', abstractWords, limits.abstractMaxWords);
  pushMetric('title', titleWords, limits.titleMaxWords);
  pushMetric('references', referenceCount, limits.maxReferences);

  const structuredAbstractRequired = Boolean(limits.structuredAbstractRequired);
  const structuredAbstractMissingMarkers =
    structuredAbstractRequired && abstractWords > 0
      ? STRUCTURED_ABSTRACT_CHECKS.filter((c) => !c.pattern.test(meta.abstractPt || '')).map(
          (c) => c.label
        )
      : [];

  return {
    hasAnyLimit: metrics.length > 0 || structuredAbstractRequired,
    metrics,
    bodyWords,
    abstractWords,
    titleWords,
    referenceCount,
    structuredAbstractRequired,
    structuredAbstractMissingMarkers,
  };
}

export function auditNormCompliance(params: {
  profile: InstitutionProfile;
  meta: AcademicMeta;
  title: string;
  docHtml: string;
  analysis: WritingAnalysisReport;
  library: CslReference[];
  modeId: WorkModeId;
}): NormAuditItem[] {
  const { profile, meta, title, docHtml, library, modeId } = params;
  const items: NormAuditItem[] = [];
  const modeDef = DEFAULT_WORK_MODES.find((m) => m.id === modeId);
  const limitsEval = evaluateSubmissionLimits({ profile, meta, title, docHtml });

  if (profile.limits?.titleMaxWords && limitsEval.titleWords > profile.limits.titleMaxWords) {
    items.push({
      id: 'norm-title-len',
      severity: 'warning',
      title: `Título com ${limitsEval.titleWords} palavras (recomendado até ${profile.limits.titleMaxWords})`,
      detail: `O perfil "${profile.shortName}" recomenda títulos concisos e informativos (máx. ${profile.limits.titleMaxWords} palavras).`,
      ruleCitation: profile.sourceRef.citation,
      ruleSourceRef: profile.sourceRef,
    });
  }

  if (profile.cover.includeAbstract && modeDef?.isAcademic) {
    if (limitsEval.abstractWords === 0) {
      items.push({
        id: 'norm-abstract-empty',
        severity: 'warning',
        title: 'Resumo / Abstract não preenchido',
        detail: 'Abra "Norma, Perfil & Capa" para redigir o Resumo e palavras-chave.',
        ruleCitation: profile.sourceRef.citation,
        ruleSourceRef: profile.sourceRef,
      });
    } else if (
      profile.limits?.abstractMaxWords &&
      limitsEval.abstractWords > profile.limits.abstractMaxWords
    ) {
      items.push({
        id: 'norm-abstract-len',
        severity: 'warning',
        title: `Resumo excede limite (${limitsEval.abstractWords}/${profile.limits.abstractMaxWords} palavras)`,
        detail: `O perfil "${profile.shortName}" estabelece teto de ${profile.limits.abstractMaxWords} palavras para o Resumo.`,
        ruleCitation: profile.sourceRef.citation,
        ruleSourceRef: profile.sourceRef,
      });
    }

    if (limitsEval.structuredAbstractMissingMarkers.length > 0) {
      items.push({
        id: 'norm-abstract-structured',
        severity: 'warning',
        title: 'Resumo estruturado (IMRaD) sem todos os blocos explícitos',
        detail: `O perfil "${profile.shortName}" requer resumo estruturado. Marcadores não detetados: ${limitsEval.structuredAbstractMissingMarkers.join(', ')}.`,
        ruleCitation: profile.sourceRef.citation,
        ruleSourceRef: profile.sourceRef,
      });
    }
  }

  if (profile.limits?.bodyMaxWords && limitsEval.bodyWords > profile.limits.bodyMaxWords) {
    items.push({
      id: 'norm-body-len',
      severity: 'warning',
      title: `Corpo do texto excede limite (${limitsEval.bodyWords}/${profile.limits.bodyMaxWords} palavras)`,
      detail: `O perfil "${profile.shortName}" define teto de ${profile.limits.bodyMaxWords} palavras para o manuscrito.`,
      ruleCitation: profile.sourceRef.citation,
      ruleSourceRef: profile.sourceRef,
    });
  }

  if (profile.limits?.maxReferences && limitsEval.referenceCount > profile.limits.maxReferences) {
    items.push({
      id: 'norm-refs-len',
      severity: 'warning',
      title: `Referências citadas excedem limite (${limitsEval.referenceCount}/${profile.limits.maxReferences})`,
      detail: `O perfil "${profile.shortName}" limita a submissão a ${profile.limits.maxReferences} referências únicas citadas.`,
      ruleCitation: profile.sourceRef.citation,
      ruleSourceRef: profile.sourceRef,
    });
  }

  if (
    (profile.pagination.runningHeadMode === 'apa7-professional' ||
      profile.pagination.runningHeadMode === 'apa6-prefix') &&
    (meta.runningHeadShort || profile.pagination.runningHeadText).length > 50
  ) {
    items.push({
      id: 'norm-running-head-len',
      severity: 'warning',
      title: 'Cabeçalho corrente (Running Head) ultrapassa 50 caracteres',
      detail: 'APA 6 e APA 7 Profissional limitam o running head abreviado a no máximo 50 caracteres (incluindo espaços).',
      ruleCitation: SOURCE_REFS.APA7.citation,
      ruleSourceRef: SOURCE_REFS.APA7,
    });
  }

  // Required sections check for academic modes
  if (modeDef?.isAcademic) {
    const plainHeadings = Array.from(docHtml.matchAll(/<h[1-6][^>]*>(.*?)<\/h[1-6]>/gi))
      .map((m) =>
        m[1]
          .replace(/<[^>]+>/g, '')
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
      );

    modeDef.requiredSections.forEach((sec) => {
      const normalizedSec = sec
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      const token = normalizedSec.split(/\s+/)[0];
      const hasSection =
        modeId === 'tese-artigos' && normalizedSec.startsWith('artigo')
          ? plainHeadings.filter((h) => /(?:artigo|estudo|manuscrito|paper)/.test(h)).length >=
            (normalizedSec.includes('2') ? 2 : 1)
          : Boolean(token && plainHeadings.some((h) => h.includes(token)));
      if (token && !hasSection) {
        items.push({
          id: `norm-sec-${normalizedSec.replace(/[^a-z0-9]+/g, '-')}`,
          severity: 'warning',
          title: `Secção esperada em ${modeDef.shortName} ausente: "${sec}"`,
          detail: `Considere inserir a secção "${sec}" para cumprir a estrutura típica deste género académico.`,
          ruleCitation: modeDef.sourceRef.citation,
          ruleSourceRef: modeDef.sourceRef,
        });
      }
    });
  }

  // Citation validation audit
  const citeIssues = validateCitations(docHtml, library);
  citeIssues.forEach((ci) => {
    items.push({
      id: ci.id,
      severity: ci.severity,
      title: ci.title,
      detail: ci.detail,
      ruleCitation: SOURCE_REFS.APA7.citation,
      ruleSourceRef: SOURCE_REFS.APA7,
    });
  });

  if (modeDef?.isAcademic && profile.cover.includeListOfAcronyms) {
    const defined = normalizeAcronymList(meta.acronyms);
    const { detected } = extractAcronymsFromHtml(docHtml, defined);
    const missingFromList = detected.filter(
      (d) => !defined.some((e) => e.acronym.toUpperCase() === d.acronym.toUpperCase())
    );
    const missingExpansions = defined.filter((e) => !e.expansion.trim());
    if (
      (detected.length >= 2 && defined.length === 0) ||
      missingFromList.length > 0 ||
      missingExpansions.length > 0
    ) {
      const sampleList = (missingFromList.length > 0
        ? missingFromList.map((m) => m.acronym)
        : missingExpansions.map((m) => m.acronym)
      )
        .slice(0, 5)
        .join(', ');
      items.push({
        id: 'norm-acronyms-incomplete',
        severity: 'info',
        title: `Lista de Abreviaturas e Siglas por atualizar (${sampleList})`,
        detail:
          'Foram detetadas siglas no manuscrito sem entrada ou sem forma extensa na Lista de Siglas. Use "Detetar siglas no texto" em Norma, Perfil & Capa.',
        ruleCitation: SOURCE_REFS.ABNT_14724_2024.citation,
        ruleSourceRef: SOURCE_REFS.ABNT_14724_2024,
      });
    }
  }

  return items;
}

export function buildContextualJuryQuestions(params: {
  config: ProjectConfig;
  docHtml: string;
  library: CslReference[];
  checkedIds: Record<string, boolean>;
}): JuryQuestion[] {
  const { config, docHtml, library, checkedIds } = params;
  const questions: JuryQuestion[] = [...JURY_QUESTION_BANK];
  const plain = docHtml.replace(/<[^>]+>/g, ' ').toLowerCase();
  const methodDef = DEFAULT_METHODOLOGIES.find((m) => m.id === config.methodology);

  if (
    (config.methodology === 'observacional' || config.methodology === 'qualitativa') &&
    /\b(causa|provou que|determina definitivamente|comprova causalidade)\b/i.test(plain)
  ) {
    questions.unshift({
      id: 'jury-dyn-causal',
      category: 'evidencia',
      question:
        'O texto usa expressões de causalidade forte apesar de o desenho metodológico selecionado não ser experimental. Como justifica essa inferência?',
      whyAsked:
        'Bancas censuram sistematicamente saltos causais em estudos observacionais ou qualitativos.',
      howToDefend:
        'Adote modalizadores epistémicos ("associa-se", "sugere", "na amostra observada") para manter coerência epistemológica.',
      sourceRef: SOURCE_REFS.STROBE_2007,
    });
  }

  if (library.length < 3 && config.mode !== 'web' && config.mode !== 'livre') {
    questions.unshift({
      id: 'jury-dyn-refs',
      category: 'normas',
      question:
        'A base bibliográfica atual contém menos de 3 referências estruturadas. Que autores seminais e estudos recentes dos últimos 5 anos sustentam o estado da arte?',
      whyAsked: 'Trabalhos académicos exigem diálogo atualizado com literatura primária indexada.',
      howToDefend:
        'Importe artigos via DOI ou BibTeX no separador Citações e integre sínteses comparativas no texto.',
      sourceRef: SOURCE_REFS.ECO_TESE,
    });
  }

  if (methodDef) {
    const unchecked = methodDef.checklistItems.filter((c) => !checkedIds[c.id]);
    if (unchecked.length > 0) {
      questions.push({
        id: 'jury-dyn-equator',
        category: 'metodo',
        question: `Falta confirmar o critério "${unchecked[0].label}" (${methodDef.reportingGuidelineName}). Onde está documentado no manuscrito?`,
        whyAsked: `Avaliadores utilizam diretrizes ${methodDef.reportingGuidelineName} para verificar reprodutibilidade e rigor metodológico.`,
        howToDefend: `Revise a secção "${unchecked[0].sectionHint}" e confirme a checklist ${methodDef.reportingGuidelineName} no separador Banca.`,
        sourceRef: methodDef.sourceRef,
      });
    }
  }

  return questions;
}


// ============================================================================
// «Estou preso»: cascata de caminhos para destravar a escrita, sem nunca fechar
// a saída e sempre ancorada na bússola (objetivos) do projeto.
// ============================================================================

export type UnstuckBlocker = 'dados' | 'leitura' | 'estrutura' | 'decisao';

export interface UnstuckStep {
  id: string;
  kind: 'question' | 'freewrite' | 'skeleton' | 'placeholder' | 'switch' | 'review';
  title: string;
  body: string;
  /** HTML que o utilizador pode inserir no texto (opcional). */
  insertHtml?: string;
  /** Duração em segundos, para passos cronometrados. */
  timerSeconds?: number;
  sourceRef: SourceRef;
}

export function buildUnstuckSteps(params: {
  compass: ProjectCompass;
  drift: CompassDriftReport;
  activeParagraphText: string;
  blocker?: UnstuckBlocker | null;
}): UnstuckStep[] {
  const { compass, drift, activeParagraphText, blocker } = params;
  const uncovered = drift.objectiveCoverage.filter((o) => !o.coveredInBody);
  const target = uncovered[0];
  const focusText =
    target?.text ||
    compass.researchQuestion.trim() ||
    compass.generalObjective.trim() ||
    compass.problem.trim();

  // 1) Pergunta de destrave (do que falta na bússola ou do objetivo ainda sem cobertura)
  let question: string;
  if (!compass.problem.trim()) {
    question = 'Numa frase: o que não se sabe, não funciona ou está mal compreendido no seu tema? Essa frase é o seu problema.';
  } else if (!compass.researchQuestion.trim()) {
    question = 'Que pergunta, se fosse respondida, resolveria esse problema? Escreva-a como pergunta, com ponto de interrogação.';
  } else if (!compass.generalObjective.trim()) {
    question = 'O que pretende conseguir fazer para responder à pergunta? Comece por um verbo no infinitivo (analisar, comparar, identificar…).';
  } else if (target) {
    question = `Que dados, argumentos ou fontes teria de mostrar para cumprir «${target.text}»? Escreva três tópicos, sem frases completas.`;
  } else if (activeParagraphText.trim().length > 0) {
    question = 'Qual é a afirmação mais importante deste parágrafo e que dado ou fonte a sustenta?';
  } else {
    question = 'O que quer que o leitor saiba no fim desta secção que não sabia no início? Responda numa frase.';
  }

  const steps: Record<UnstuckStep['kind'], UnstuckStep> = {
    question: {
      id: 'unstuck-question',
      kind: 'question',
      title: 'Responda a uma pergunta curta',
      body: question,
      sourceRef: SOURCE_REFS.BOOTH_CRAFT,
    },
    freewrite: {
      id: 'unstuck-freewrite',
      kind: 'freewrite',
      title: 'Escrita livre de 5 minutos',
      body: `Escreva sem parar nem corrigir sobre: «${focusText || 'o seu tema'}». Depois selecione o que serve e deixe o resto.`,
      timerSeconds: 300,
      sourceRef: SOURCE_REFS.ELBOW_FREEWRITING,
    },
    skeleton: {
      id: 'unstuck-skeleton',
      kind: 'skeleton',
      title: 'Monte o esqueleto da secção',
      body: 'Insira um esqueleto com a afirmação principal, a evidência e a ligação ao objetivo, e preencha por pontos.',
      insertHtml:
        `<h2>${target ? target.id.toUpperCase() + ' — ' : ''}Secção por escrever</h2>` +
        '<p>[Afirmação principal da secção]</p><p>[Evidência ou fonte que a sustenta]</p><p>[Como isto responde ao objetivo]</p>',
      sourceRef: SOURCE_REFS.BOOTH_CRAFT,
    },
    placeholder: {
      id: 'unstuck-placeholder',
      kind: 'placeholder',
      title: 'Escreva a frase mais fraca',
      body: 'Escreva a versão imperfeita, ou deixe uma marca […] onde falta algo e avance. Pode voltar depois; o rascunho vale mais do que a página em branco.',
      insertHtml: '<p>[…]</p>',
      sourceRef: SOURCE_REFS.BOICE_SESSIONS,
    },
    switch: {
      id: 'unstuck-switch',
      kind: 'switch',
      title: 'Mude para uma parte mais fácil',
      body:
        uncovered.length > 1
          ? `Avance para «${uncovered[1].text}» e volte a esta parte depois.`
          : 'Passe para uma secção que já saiba escrever (métodos, descrição dos dados, referências) e retome esta mais tarde.',
      sourceRef: SOURCE_REFS.BOICE_SESSIONS,
    },
    review: {
      id: 'unstuck-review',
      kind: 'review',
      title: 'Reveja as suas fichas e leituras',
      body: `Abra a aba Citações e releia as fichas ligadas a «${focusText || 'este tema'}». Se não houver fichas, o bloqueio é falta de leitura: escolha duas fontes e faça duas fichas.`,
      sourceRef: SOURCE_REFS.BOICE_SESSIONS,
    },
  };

  const defaultOrder: UnstuckStep['kind'][] = ['question', 'freewrite', 'skeleton', 'placeholder', 'switch', 'review'];
  const byBlocker: Record<UnstuckBlocker, UnstuckStep['kind'][]> = {
    dados: ['switch', 'placeholder', 'review'],
    leitura: ['review', 'switch', 'freewrite'],
    estrutura: ['skeleton', 'question', 'placeholder'],
    decisao: ['question', 'freewrite', 'placeholder'],
  };
  const first = blocker ? byBlocker[blocker] : [];
  const order = [...first, ...defaultOrder.filter((k) => !first.includes(k))];
  return order.map((k) => steps[k]);
}

// ============================================================================
// Fase 4: Fluxos guiados por fase (todas as 6 fases) & Motor Argumentar
// ============================================================================

function normalizeFoldedText(input: string): string {
  return (input || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function detectActiveAcademicPhase(
  precedingHeading: string,
  _allHeadings: string[] = []
): AcademicPhaseId {
  const h = normalizeFoldedText(precedingHeading);
  if (h) {
    if (/(conclus|considerac|fecho|sintese final|implicac)/.test(h)) return 'conclusao';
    if (/(discuss|limitac|implicacoes|confronto)/.test(h)) return 'discussao';
    if (/(resultad|achad|evidenc|analise dos dados|empiric)/.test(h)) return 'resultados';
    if (/(metodolog|metodo|materiais|desenho|amostra|procediment|participantes|protocolo)/.test(h)) {
      return 'metodologia';
    }
    if (/(referencial|enquadrament|revisao|estado da arte|fundamentac|literatura|quadro teorico)/.test(h)) {
      return 'referencial';
    }
    if (/(introduc|context|tema|apresentac|problema)/.test(h)) return 'introducao';
  }
  return 'introducao';
}

export interface PhaseReadinessSnapshot {
  phaseId: AcademicPhaseId;
  hasSectionInDoc: boolean;
  detectedHeading: string | null;
  compassAnchorText: string;
  readinessNotes: string[];
}

export function evaluatePhaseReadiness(
  phaseId: AcademicPhaseId,
  headings: string[],
  paragraphs: string[],
  compass: ProjectCompass
): PhaseReadinessSnapshot {
  const phaseMatchers: Record<AcademicPhaseId, RegExp> = {
    introducao: /(introduc|context|apresentac|problema)/,
    referencial: /(referencial|enquadrament|revisao|estado da arte|fundamentac|literatura|quadro teorico)/,
    metodologia: /(metodolog|metodo|materiais|desenho|amostra|procediment|protocolo)/,
    resultados: /(resultad|achad|evidenc|analise dos dados|empiric)/,
    discussao: /(discuss|limitac|confronto)/,
    conclusao: /(conclus|considerac|fecho|sintese final)/,
  };

  const matchedHeading =
    headings.find((raw) => phaseMatchers[phaseId].test(normalizeFoldedText(raw))) || null;

  const compassAnchorByPhase: Record<AcademicPhaseId, string> = {
    introducao:
      [compass.researchQuestion.trim(), compass.hypothesis.trim()]
        .filter(Boolean)
        .join(' · ') ||
      compass.problem.trim() ||
      'Defina o Problema e a Pergunta de Partida na Bússola.',
    referencial:
      compass.generalObjective.trim() ||
      'Conecte conceitos e autores ao Objetivo Geral declarado na Bússola.',
    metodologia:
      [compass.methodSummary.trim(), compass.hypothesis.trim()]
        .filter(Boolean)
        .join(' · ') ||
      'Explicite como os procedimentos respondem aos Objetivos Específicos e testam as hipóteses.',
    resultados:
      compass.specificObjectives.length > 0
        ? `Organize os achados segundo os ${compass.specificObjectives.length} objetivo(s) específico(s).`
        : 'Relacione tabelas e evidências diretamente aos objetivos.',
    discussao:
      compass.hypothesis.trim() ||
      compass.researchQuestion.trim() ||
      'Confronte os achados com a pergunta central e declare limitações.',
    conclusao:
      compass.specificObjectives.length > 0
        ? `Verifique resposta explícita aos ${compass.specificObjectives.length} objetivos específicos.`
        : compass.generalObjective.trim() || 'Feche respondendo ao objetivo geral.',
  };

  const notes: string[] = [];
  if (!matchedHeading) {
    notes.push('Secção ainda não identificada nos títulos do documento.');
  } else {
    notes.push(`Secção ativa no esboço: "${matchedHeading}".`);
  }
  if (paragraphs.length < 3 && phaseId === 'introducao') {
    notes.push('Garanta os 3 movimentos CARS: Território, Nicho (lacuna) e Ocupação.');
  }
  if (phaseId === 'resultados' && compass.specificObjectives.length === 0) {
    notes.push('Registe objetivos específicos na Bússola para guiar a ordem dos resultados.');
  }

  return {
    phaseId,
    hasSectionInDoc: Boolean(matchedHeading),
    detectedHeading: matchedHeading,
    compassAnchorText: compassAnchorByPhase[phaseId],
    readinessNotes: notes,
  };
}

const ABSOLUTE_CLAIM_PATTERNS: { pattern: RegExp; label: string }[] = [
  { pattern: /\bprova definitivamente\b/gi, label: 'prova definitivamente' },
  { pattern: /\bcomprova sem (?:margem|dúvida)\b/gi, label: 'comprova sem dúvida' },
  { pattern: /\bé sempre\b/gi, label: 'é sempre' },
  { pattern: /\bnunca falha\b/gi, label: 'nunca falha' },
  { pattern: /\binquestionavelmente\b/gi, label: 'inquestionavelmente' },
  { pattern: /\b100%\s+garantido\b/gi, label: '100% garantido' },
];

export function evaluateArgumentStrength(paragraphText: string): ArgumentStrengthReport {
  const clean = (paragraphText || '').trim();
  const wordCount = clean.split(/\s+/).filter(Boolean).length;
  const fold = normalizeFoldedText(clean);

  const hasClaim = wordCount >= 10;
  const hasEvidenceOrCitation =
    /\([A-Z][^)]*\d{4}[^)]*\)|\[\d+\]|\bsegundo\b|\bconforme\b|\btabela\b|\bfigura\b|%|\b(?:n\s*=|p\s*[<=>])\b/i.test(
      clean
    );
  const hasConnectorOrWarrant =
    /\b(porque|pois|uma vez que|visto que|portanto|logo|assim|contudo|todavia|entretanto|embora|apesar|isto ocorre)\b/.test(
      fold
    );
  const hasHedgingOrQualifier =
    /\b(sugere|indica|tende a|aponta|indicia|plausivel|em certa medida|na amostra|sob condicoes|embora|ressalva|limitac)\b/.test(
      fold
    );

  const absoluteClaimsFound: string[] = [];
  ABSOLUTE_CLAIM_PATTERNS.forEach(({ pattern, label }) => {
    pattern.lastIndex = 0;
    if (pattern.test(clean)) absoluteClaimsFound.push(label);
  });

  if (wordCount === 0) {
    return {
      hasClaim: false,
      hasEvidenceOrCitation: false,
      hasConnectorOrWarrant: false,
      hasHedgingOrQualifier: false,
      absoluteClaimsFound: [],
      score: 0,
      summary: 'Posicione o cursor num parágrafo ou monte um esquema abaixo.',
    };
  }

  let score = 15;
  if (hasClaim) score += 20;
  if (hasEvidenceOrCitation) score += 25;
  if (hasConnectorOrWarrant) score += 20;
  if (hasHedgingOrQualifier) score += 20;
  score = Math.max(0, Math.min(100, score - absoluteClaimsFound.length * 15));

  let summary = 'Parágrafo equilibrado entre afirmação, evidência, garantia e cautela.';
  if (absoluteClaimsFound.length > 0) {
    summary = `Atenção: linguagem absoluta detetada (${absoluteClaimsFound.join(', ')}). Substitua por modalizadores epistémicos.`;
  } else if (!hasEvidenceOrCitation) {
    summary = 'Falta lastro empírico ou citação (autor, ano, dado, Figura/Tabela) para sustentar a alegação.';
  } else if (!hasConnectorOrWarrant) {
    summary = 'Explique a garantia lógica ("isto ocorre porque...", "portanto...", "contudo...") ligando dado e tese.';
  } else if (!hasHedgingOrQualifier) {
    summary = 'Considere explicitar escopo ou ressalva ("tende a", "na amostra observada", "embora...").';
  }

  return {
    hasClaim,
    hasEvidenceOrCitation,
    hasConnectorOrWarrant,
    hasHedgingOrQualifier,
    absoluteClaimsFound,
    score,
    summary,
  };
}

export function assembleArgumentParagraph(pieces: string[], leadingExpression?: string): string {
  const cleaned = pieces.map((p) => p.trim()).filter(Boolean);
  if (cleaned.length === 0) return '';
  const body = cleaned
    .map((p, idx) => {
      if (idx === cleaned.length - 1 && !/[.!?…]$/.test(p)) return `${p}.`;
      return p;
    })
    .join(' ');
  const prefix = (leadingExpression || '').trim();
  if (!prefix) return body;
  const adjustedBody =
    body.length > 0 ? body[0].toLowerCase() + body.slice(1) : body;
  return `${prefix} ${adjustedBody}`;
}

// ============================================================================
// Fase 5: Checklists JARS / CONSORT / STROBE / COREQ / PRISMA ligados ao texto
// ============================================================================

export function resolveDefaultChecklistForMethodology(
  methodologyId: MethodologyId,
  modeId?: WorkModeId
): ReportingChecklistPreset {
  if (modeId === 'protocolo-revisao') {
    const prismaP = REPORTING_CHECKLISTS.find((p) => p.id === 'prisma-p');
    if (prismaP) return prismaP;
  }
  if (modeId === 'relato-caso') {
    const care = REPORTING_CHECKLISTS.find((p) => p.id === 'care');
    if (care) return care;
  }
  const direct = REPORTING_CHECKLISTS.find((p) => p.methodologyIds.includes(methodologyId));
  return direct || REPORTING_CHECKLISTS[0]; // fallback: JARS
}

interface ParsedSectionBlock {
  headingText: string;
  normalizedHeading: string;
  indexInParent: number | null;
  paragraphs: string[];
  normalizedBody: string;
}

function extractDocumentSectionBlocks(
  docHtml: string,
  outline: OutlineNode[]
): ParsedSectionBlock[] {
  const headingNodes = outline.filter((n) => n.kind === 'heading');
  const headingIndexByNorm = new Map<string, { text: string; indexInParent: number }>();
  headingNodes.forEach((h) => {
    const norm = normalizeFoldedText(h.text);
    if (norm && !headingIndexByNorm.has(norm)) {
      headingIndexByNorm.set(norm, { text: h.text, indexInParent: h.indexInParent });
    }
  });

  if (typeof DOMParser === 'undefined') {
    return headingNodes.map((h) => ({
      headingText: h.text,
      normalizedHeading: normalizeFoldedText(h.text),
      indexInParent: h.indexInParent,
      paragraphs: [],
      normalizedBody: '',
    }));
  }

  const dom = new DOMParser().parseFromString(`<div>${docHtml || ''}</div>`, 'text/html');
  const root = dom.body.firstElementChild;
  if (!root) return [];

  const blocks: ParsedSectionBlock[] = [];
  let currentBlock: ParsedSectionBlock | null = null;

  Array.from(root.children).forEach((el, domIdx) => {
    const tag = el.tagName.toUpperCase();
    const rawText = (el.textContent || '').trim();
    if (!rawText) return;

    if (/^H[1-6]$/.test(tag)) {
      const norm = normalizeFoldedText(rawText);
      const fromOutline = headingIndexByNorm.get(norm);
      currentBlock = {
        headingText: fromOutline?.text || rawText,
        normalizedHeading: norm,
        indexInParent: fromOutline?.indexInParent ?? domIdx,
        paragraphs: [],
        normalizedBody: '',
      };
      blocks.push(currentBlock);
    } else if (tag === 'P' || tag === 'BLOCKQUOTE' || tag === 'UL' || tag === 'OL') {
      if (!currentBlock) {
        currentBlock = {
          headingText: headingNodes[0]?.text || 'Abertura do Manuscrito',
          normalizedHeading: normalizeFoldedText(headingNodes[0]?.text || 'Abertura'),
          indexInParent: headingNodes[0]?.indexInParent ?? null,
          paragraphs: [],
          normalizedBody: '',
        };
        blocks.push(currentBlock);
      }
      currentBlock.paragraphs.push(rawText);
      currentBlock.normalizedBody = normalizeFoldedText(currentBlock.paragraphs.join(' '));
    }
  });

  return blocks;
}

function headingHintMatches(hint: string, normalizedHeading: string): boolean {
  const h = normalizeFoldedText(hint);
  if (!h || !normalizedHeading) return false;
  if (h.includes('introduc')) return /(introduc|context|problema|apresentac)/.test(normalizedHeading);
  if (h.includes('metodolog') || h.includes('metodo')) {
    return /(metodolog|metodo|materiais|desenho|amostra|procediment|participantes|protocolo)/.test(
      normalizedHeading
    );
  }
  if (h.includes('resultad')) return /(resultad|achad|evidenc|analise dos dados)/.test(normalizedHeading);
  if (h.includes('discuss')) return /(discuss|limitac|implicac|confronto)/.test(normalizedHeading);
  if (h.includes('conclus')) return /(conclus|considerac|fecho)/.test(normalizedHeading);
  return normalizedHeading.includes(h);
}

function findMatchingKeywordSnippet(
  paragraphs: string[],
  keywords: string[]
): { snippet: string | null; keywordHits: number } {
  const foldedKeywords = keywords.map((k) => normalizeFoldedText(k)).filter(Boolean);
  let bestParagraph: string | null = null;
  let bestHits = 0;

  for (const para of paragraphs) {
    const foldedPara = normalizeFoldedText(para);
    const hits = foldedKeywords.filter((kw) => {
      const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`(?:^|[^a-z0-9])${escaped}`).test(foldedPara);
    }).length;
    if (hits > bestHits) {
      bestHits = hits;
      bestParagraph = para;
    }
  }

  if (!bestParagraph || bestHits === 0) {
    return { snippet: null, keywordHits: 0 };
  }

  const trimmed = bestParagraph.trim();
  const snippet = trimmed.length > 135 ? `${trimmed.slice(0, 132).trim()}…` : trimmed;
  return { snippet, keywordHits: bestHits };
}

export function evaluateReportingChecklist(params: {
  preset: ReportingChecklistPreset;
  outline: OutlineNode[];
  docHtml: string;
  checkedIds: Record<string, boolean>;
  sectionLinks: ChecklistSectionLinkMap;
}): ReportingChecklistEvaluation {
  const { preset, outline, docHtml, checkedIds, sectionLinks } = params;
  const headingNodes = outline.filter((n) => n.kind === 'heading');
  const blocks = extractDocumentSectionBlocks(docHtml, outline);

  const items: ChecklistItemLinkEvaluation[] = preset.items.map((item) => {
    const checked = Boolean(checkedIds[item.id]);
    const manualHeadingRaw = (sectionLinks[item.id] || '').trim();

    if (manualHeadingRaw) {
      const manualNorm = normalizeFoldedText(manualHeadingRaw);
      const matchedOutline =
        headingNodes.find((h) => h.text === manualHeadingRaw) ||
        headingNodes.find((h) => normalizeFoldedText(h.text) === manualNorm) ||
        null;
      const matchedBlock =
        blocks.find((b) => normalizeFoldedText(b.headingText) === manualNorm) || null;
      const snippetInfo = matchedBlock
        ? findMatchingKeywordSnippet(matchedBlock.paragraphs, item.autoKeywords)
        : { snippet: null, keywordHits: 0 };

      return {
        itemId: item.id,
        code: item.code,
        sectionHint: item.sectionHint,
        label: item.label,
        checked,
        linkedHeadingText: matchedOutline?.text || manualHeadingRaw,
        isManualLink: true,
        linkedOutlineIndexInParent: matchedOutline ? matchedOutline.indexInParent : null,
        evidenceSnippet:
          snippetInfo.snippet ||
          (matchedBlock?.paragraphs[0]
            ? matchedBlock.paragraphs[0].slice(0, 132) +
              (matchedBlock.paragraphs[0].length > 132 ? '…' : '')
            : null),
        status: checked ? 'reportado' : 'auto_sugerido',
      };
    }

    // Automatic section detection combining sectionHint + autoKeywords in heading & body
    let bestBlock: ParsedSectionBlock | null = null;
    let bestScore = 0;
    let bestSnippet: string | null = null;

    for (const block of blocks) {
      const snippetInfo = findMatchingKeywordSnippet(block.paragraphs, item.autoKeywords);
      const hintHit = headingHintMatches(item.sectionHint, block.normalizedHeading) ? 2 : 0;
      const headKeywordHit = item.autoKeywords.some((kw) =>
        block.normalizedHeading.includes(normalizeFoldedText(kw))
      )
        ? 1.5
        : 0;
      const score = hintHit + headKeywordHit + snippetInfo.keywordHits * 1.25;
      if (score > bestScore && (snippetInfo.keywordHits > 0 || hintHit > 0)) {
        bestScore = score;
        bestBlock = block;
        bestSnippet = snippetInfo.snippet;
      }
    }

    // If no block body hit, still suggest matching outline heading if sectionHint matches cleanly
    let autoHeadingText: string | null = bestBlock ? bestBlock.headingText : null;
    let autoIndex: number | null = bestBlock ? bestBlock.indexInParent : null;

    if (!autoHeadingText) {
      const hintHeading = headingNodes.find((h) =>
        headingHintMatches(item.sectionHint, normalizeFoldedText(h.text))
      );
      if (hintHeading) {
        autoHeadingText = hintHeading.text;
        autoIndex = hintHeading.indexInParent;
      }
    }

    const status: ChecklistLinkStatus = checked
      ? autoHeadingText
        ? 'reportado'
        : 'marcado_sem_vinculo'
      : autoHeadingText
      ? 'auto_sugerido'
      : 'pendente';

    return {
      itemId: item.id,
      code: item.code,
      sectionHint: item.sectionHint,
      label: item.label,
      checked,
      linkedHeadingText: autoHeadingText,
      isManualLink: false,
      linkedOutlineIndexInParent: autoIndex,
      evidenceSnippet: bestSnippet,
      status,
    };
  });

  const checkedCount = items.filter((i) => i.checked).length;
  const linkedCount = items.filter((i) => Boolean(i.linkedHeadingText)).length;
  const reportedCount = items.filter((i) => i.status === 'reportado').length;
  const totalCount = items.length;
  const completionPct =
    totalCount > 0 ? Math.round((checkedCount / totalCount) * 100) : 0;

  return {
    preset,
    items,
    checkedCount,
    linkedCount,
    reportedCount,
    totalCount,
    completionPct,
  };
}

export function buildAutoSectionLinksForChecklist(params: {
  preset: ReportingChecklistPreset;
  outline: OutlineNode[];
  docHtml: string;
  existingLinks: ChecklistSectionLinkMap;
}): ChecklistSectionLinkMap {
  const evaluation = evaluateReportingChecklist({
    preset: params.preset,
    outline: params.outline,
    docHtml: params.docHtml,
    checkedIds: {},
    sectionLinks: params.existingLinks,
  });

  const next: ChecklistSectionLinkMap = { ...params.existingLinks };
  evaluation.items.forEach((item) => {
    if (!next[item.itemId] && item.linkedHeadingText) {
      next[item.itemId] = item.linkedHeadingText;
    }
  });
  return next;
}

const CHECKLIST_STATUS_LABEL: Record<ChecklistLinkStatus, string> = {
  reportado: 'Reportado e verificado',
  auto_sugerido: 'Secção detetada (por confirmar)',
  marcado_sem_vinculo: 'Confirmado sem secção associada',
  pendente: 'Pendente',
};

export function formatChecklistSubmissionMarkdown(
  evaluation: ReportingChecklistEvaluation,
  manuscriptTitle: string
): string {
  const titleLine = manuscriptTitle.trim() || 'Manuscrito sem título';
  const lines: string[] = [
    `# Checklist de Relato — ${evaluation.preset.name}`,
    ``,
    `- **Manuscrito:** ${titleLine}`,
    `- **Progresso:** ${evaluation.checkedCount}/${evaluation.totalCount} itens confirmados (${evaluation.completionPct}%) · ${evaluation.reportedCount} com secção reportada`,
    `- **Referência:** ${evaluation.preset.sourceRef.citation}`,
    ``,
    `| Código | Secção Esperada | Critério | Onde é reportado | Estado |`,
    `| :--- | :--- | :--- | :--- | :--- |`,
  ];

  const escMd = (s: string) => s.replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();
  evaluation.items.forEach((item) => {
    const where = item.linkedHeadingText ? item.linkedHeadingText : '— (Não associado)';
    lines.push(
      `| ${escMd(item.code)} | ${escMd(item.sectionHint)} | ${escMd(item.label)} | ${escMd(where)} | ${CHECKLIST_STATUS_LABEL[item.status]} |`
    );
  });

  return lines.join('\n');
}

export function formatChecklistSubmissionCsv(
  evaluation: ReportingChecklistEvaluation,
  manuscriptTitle: string
): string {
  const escCsv = (value: string) => `"${(value || '').replace(/"/g, '""')}"`;
  const rows: string[] = [
    [
      'Manuscrito',
      'Diretriz',
      'Código',
      'Secção Esperada',
      'Critério',
      'Onde é reportado',
      'Confirmado',
      'Estado',
    ]
      .map(escCsv)
      .join(','),
  ];

  const safeTitle = manuscriptTitle.trim() || 'Manuscrito sem título';
  evaluation.items.forEach((item) => {
    rows.push(
      [
        safeTitle,
        evaluation.preset.shortName,
        item.code,
        item.sectionHint,
        item.label,
        item.linkedHeadingText || 'Não associado',
        item.checked ? 'Sim' : 'Não',
        CHECKLIST_STATUS_LABEL[item.status],
      ]
        .map(escCsv)
        .join(',')
    );
  });

  // UTF-8 BOM helps Excel open Portuguese accents cleanly
  return `\uFEFF${rows.join('\n')}`;
}

export function prependBloomVerbToObjective(verb: string, currentText: string): string {
  const cleanVerb = verb.trim();
  const cleanCurrent = currentText.trim();
  if (!cleanVerb) return cleanCurrent;
  if (!cleanCurrent) return `${cleanVerb} `;
  const words = cleanCurrent.split(/\s+/);
  const firstLower = words[0].toLowerCase();
  if (firstLower === cleanVerb.toLowerCase()) return cleanCurrent;
  // Replace leading infinitive verb if it ends in -ar/-er/-ir/-or, else prepend
  if (/^(?:[a-záéíóúâêôãõç]+(?:ar|er|ir|or))$/i.test(words[0]) && words.length > 1) {
    return `${cleanVerb} ${words.slice(1).join(' ')}`;
  }
  return `${cleanVerb} ${cleanCurrent.charAt(0).toLowerCase()}${cleanCurrent.slice(1)}`;
}

const TIMELINE_STATUS_LABEL: Record<TimelineStageItem['status'], string> = {
  planeado: 'Planeado',
  'em-curso': 'Em curso',
  concluido: 'Concluído',
};

export function buildResearchTimelineHtml(stages: TimelineStageItem[]): string {
  const escHtml = (s: string) =>
    (s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  const rows = stages
    .map(
      (st, idx) =>
        `<tr><td><p>${idx + 1}. ${escHtml(st.stage || 'Etapa')}</p></td><td><p>${escHtml(st.period || '—')}</p></td><td><p>${TIMELINE_STATUS_LABEL[st.status] || 'Planeado'}</p></td><td><p>${escHtml(st.deliverable || '—')}</p></td></tr>`
    )
    .join('');
  return `<table data-table-id="tbl-timeline-${Date.now().toString(36)}" data-caption="Cronograma de execução da investigação"><thead><tr><th><p>Etapa</p></th><th><p>Período</p></th><th><p>Estado</p></th><th><p>Entregável</p></th></tr></thead><tbody>${rows}</tbody></table><p><br></p>`;
}

export function summarizeJuryRubrics(rubrics: JuryRubricCriterion[]): {
  total: number;
  atendido: number;
  parcial: number;
  pendente: number;
  readinessPct: number;
} {
  const total = rubrics.length;
  if (total === 0) {
    return { total: 0, atendido: 0, parcial: 0, pendente: 0, readinessPct: 0 };
  }
  let atendido = 0;
  let parcial = 0;
  let pendente = 0;
  rubrics.forEach((r) => {
    if (r.status === 'atendido') atendido += 1;
    else if (r.status === 'parcial') parcial += 1;
    else pendente += 1;
  });
  const readinessPct = Math.round(((atendido + parcial * 0.5) / total) * 100);
  return { total, atendido, parcial, pendente, readinessPct };
}

export interface DetectedAcronymMatch {
  acronym: string;
  count: number;
  inferredExpansion: string;
}

const IGNORED_ACRONYM_TOKENS = new Set([
  // Roman numerals
  'II',
  'III',
  'IV',
  'VI',
  'VII',
  'VIII',
  'IX',
  'XI',
  'XII',
  'XIII',
  'XIV',
  'XV',
  'XVI',
  'XVII',
  'XVIII',
  'XIX',
  'XX',
  // Common 2-letter uppercase Portuguese/English noise
  'DE',
  'DA',
  'DO',
  'EM',
  'NA',
  'NO',
  'OS',
  'AS',
  'AO',
  'UM',
  'OU',
  'SE',
  'EU',
  'OK',
  'VS',
  'ET',
  'AL',
  'PP',
  'ED',
  'VOL',
  'FIG',
  'TAB',
]);

const LEADING_PREP_OR_ARTICLE_RE =
  /^(?:pel[oa]s?|n[oa]s?|d[oa]s?|ao?s?|umas?|uns|[oa]s?|em|de|para|por|com|entre|sobre|segundo|conforme|após|desde|como|assim|também|além|nesse|neste|naquel[ea]|the|of|in|for|by|and|according\s+to)\s+/i;

function cleanInferredExpansion(rawPhrase: string): string {
  let cleaned = (rawPhrase || '').replace(/\s+/g, ' ').trim();
  // Keep only the trailing clause after punctuation/dashes
  const clauseParts = cleaned.split(/[.;:!?—–\n]/);
  cleaned = (clauseParts[clauseParts.length - 1] || '').trim();
  // Strip leading Portuguese/English lowercase words before the capitalized institution/term
  const capSequenceMatch = cleaned.match(
    /([A-ZÀ-ÖØ-Þ][A-Za-zÀ-ÖØ-öø-ÿ0-9-]+(?:\s+(?:(?:de|da|do|das|dos|e|em|para|por|a|o|na|no|of|and|for|the|in|on)\s+)?[A-ZÀ-ÖØ-Þ][A-Za-zÀ-ÖØ-öø-ÿ0-9-]+){1,9})$/
  );
  if (capSequenceMatch?.[1]) {
    cleaned = capSequenceMatch[1].trim();
  }
  while (LEADING_PREP_OR_ARTICLE_RE.test(cleaned)) {
    const next = cleaned.replace(LEADING_PREP_OR_ARTICLE_RE, '').trim();
    if (next === cleaned) break;
    cleaned = next;
  }
  return cleaned;
}

export function normalizeAcronymList(entries: AcronymEntry[] | undefined): AcronymEntry[] {
  if (!Array.isArray(entries)) return [];
  const byKey = new Map<string, AcronymEntry>();
  entries.forEach((item) => {
    const acronym = (item?.acronym || '').trim();
    if (!acronym) return;
    const expansion = (item?.expansion || '').trim();
    const key = acronym.toUpperCase();
    const existing = byKey.get(key);
    if (!existing || expansion) {
      byKey.set(key, { acronym, expansion });
    }
  });
  return Array.from(byKey.values()).sort((a, b) =>
    a.acronym.localeCompare(b.acronym, 'pt', { sensitivity: 'base' })
  );
}

function isIgnoredAcronymToken(token: string): boolean {
  const upper = (token || '').toUpperCase();
  if (!upper) return true;
  if (IGNORED_ACRONYM_TOKENS.has(upper)) return true;
  // Roman numerals II..XXXIX (e.g. XXI, XIV, XII) without blocking CD/CV/MD
  if (/^(?:X{1,3}(?:IX|IV|V?I{0,3})|IX|IV|V?I{1,3})$/.test(upper)) return true;
  return false;
}

export function extractAcronymsFromHtml(
  docHtml: string,
  existingAcronyms: AcronymEntry[] = []
): {
  detected: DetectedAcronymMatch[];
  merged: AcronymEntry[];
} {
  const sanitized = (docHtml || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<pre[\s\S]*?<\/pre>/gi, ' ')
    .replace(/<code[\s\S]*?<\/code>/gi, ' ')
    // Ignore inline citation chips and math chips
    .replace(/<span[^>]*data-type="(?:citation|equation|math|cross-ref)"[^>]*>[\s\S]*?<\/span>/gi, ' ')
    // Ignore fully-uppercase headings (e.g. "INTRODUÇÃO", "MÉTODOS") so chapter titles aren't misread as acronyms
    .replace(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi, (full, inner: string) => {
      const textOnly = inner.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (!textOnly) return '\n';
      const hasLower = /[a-záéíóúâêôãõàç]/.test(textOnly);
      return hasLower ? `\n${textOnly}\n` : '\n';
    })
    .replace(/<\/(?:p|div|li|blockquote|td|th|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t\r\f\v]+/g, ' ')
    .replace(/\n+/g, '\n')
    .trim();

  const expansionMap = new Map<string, string>();

  // Pattern A: "Organização Mundial da Saúde (OMS)"
  const beforeParenRe =
    /([A-ZÀ-ÖØ-Þ][^\n.;:!?()]{3,110}?)\s*\(\s*([A-ZÀ-ÖØ-Þ][A-ZÀ-ÖØ-Þ0-9-]{1,11})\s*\)/g;
  let m: RegExpExecArray | null;
  while ((m = beforeParenRe.exec(sanitized)) !== null) {
    const rawExpansion = m[1];
    const acr = m[2].trim();
    if (isIgnoredAcronymToken(acr)) continue;
    const cleaned = cleanInferredExpansion(rawExpansion);
    if (cleaned.split(/\s+/).length >= 2 && !expansionMap.has(acr.toUpperCase())) {
      expansionMap.set(acr.toUpperCase(), cleaned);
    }
  }

  // Pattern B: "OMS (Organização Mundial da Saúde)"
  const afterParenRe =
    /\b([A-ZÀ-ÖØ-Þ][A-ZÀ-ÖØ-Þ0-9-]{1,11})\s*\(\s*([A-ZÀ-ÖØ-Þa-zà-öø-ÿ][^\n.;:!?()]{4,100}?)\s*\)/g;
  while ((m = afterParenRe.exec(sanitized)) !== null) {
    const acr = m[1].trim();
    const rawExpansion = m[2].trim();
    if (isIgnoredAcronymToken(acr)) continue;
    // Ignore year-only or author-year-like parentheticals
    if (/^\d{4}/.test(rawExpansion) || rawExpansion.split(/\s+/).length < 2) continue;
    if (!expansionMap.has(acr.toUpperCase())) {
      expansionMap.set(acr.toUpperCase(), rawExpansion);
    }
  }

  const counts = new Map<string, { acronym: string; count: number }>();
  const tokenRe = /(?:^|[\s(«"'[—–])([A-ZÀ-ÖØ-Þ][A-ZÀ-ÖØ-Þ0-9-]{1,11})(?=$|[\s.,;:!?)\]»"'—–])/g;
  while ((m = tokenRe.exec(sanitized)) !== null) {
    const rawToken = m[1].replace(/^-+|-+$/g, '');
    if (rawToken.length < 2 || rawToken.length > 12) continue;
    const lettersOnly = rawToken.replace(/[^A-ZÀ-ÖØ-Þ]/g, '');
    if (lettersOnly.length < 2) continue;
    if (isIgnoredAcronymToken(rawToken)) continue;
    const key = rawToken.toUpperCase();
    const prev = counts.get(key);
    if (prev) {
      prev.count += 1;
    } else {
      counts.set(key, { acronym: rawToken, count: 1 });
    }
  }

  const detected: DetectedAcronymMatch[] = Array.from(counts.entries())
    .map(([key, info]) => ({
      acronym: info.acronym,
      count: info.count,
      inferredExpansion: expansionMap.get(key) || '',
    }))
    .sort((a, b) => a.acronym.localeCompare(b.acronym, 'pt', { sensitivity: 'base' }));

  const existingMap = new Map<string, AcronymEntry>();
  normalizeAcronymList(existingAcronyms).forEach((e) => {
    existingMap.set(e.acronym.toUpperCase(), e);
  });

  detected.forEach((d) => {
    const key = d.acronym.toUpperCase();
    const existing = existingMap.get(key);
    if (!existing) {
      existingMap.set(key, {
        acronym: d.acronym,
        expansion: d.inferredExpansion,
      });
    } else if (!existing.expansion.trim() && d.inferredExpansion) {
      existingMap.set(key, {
        acronym: existing.acronym,
        expansion: d.inferredExpansion,
      });
    }
  });

  const merged = normalizeAcronymList(Array.from(existingMap.values()));
  return { detected, merged };
}

const LATEX_SYMBOL_MAP: Record<string, { glyph: string; defaultDesc: string }> = {
  alpha: { glyph: 'α', defaultDesc: 'Letra grega alfa' },
  beta: { glyph: 'β', defaultDesc: 'Letra grega beta' },
  gamma: { glyph: 'γ', defaultDesc: 'Letra grega gama' },
  Gamma: { glyph: 'Γ', defaultDesc: 'Letra grega gama maiúscula' },
  delta: { glyph: 'δ', defaultDesc: 'Letra grega delta' },
  Delta: { glyph: 'Δ', defaultDesc: 'Variação / diferença' },
  epsilon: { glyph: 'ε', defaultDesc: 'Letra grega épsilon / erro' },
  varepsilon: { glyph: 'ε', defaultDesc: 'Letra grega épsilon / erro' },
  zeta: { glyph: 'ζ', defaultDesc: 'Letra grega zeta' },
  eta: { glyph: 'η', defaultDesc: 'Letra grega eta / eficiência' },
  theta: { glyph: 'θ', defaultDesc: 'Parâmetro / ângulo teta' },
  Theta: { glyph: 'Θ', defaultDesc: 'Letra grega teta maiúscula' },
  kappa: { glyph: 'κ', defaultDesc: 'Letra grega capa' },
  lambda: { glyph: 'λ', defaultDesc: 'Comprimento de onda / parâmetro lambda' },
  Lambda: { glyph: 'Λ', defaultDesc: 'Letra grega lambda maiúscula' },
  mu: { glyph: 'μ', defaultDesc: 'Média populacional / micro' },
  nu: { glyph: 'ν', defaultDesc: 'Graus de liberdade / frequência' },
  xi: { glyph: 'ξ', defaultDesc: 'Letra grega csi' },
  pi: { glyph: 'π', defaultDesc: 'Constante pi' },
  Pi: { glyph: 'Π', defaultDesc: 'Produtório' },
  rho: { glyph: 'ρ', defaultDesc: 'Densidade / coeficiente de correlação' },
  sigma: { glyph: 'σ', defaultDesc: 'Desvio-padrão populacional' },
  Sigma: { glyph: 'Σ', defaultDesc: 'Somatório' },
  tau: { glyph: 'τ', defaultDesc: 'Constante de tempo / tau' },
  phi: { glyph: 'φ', defaultDesc: 'Ângulo / função fi' },
  varphi: { glyph: 'φ', defaultDesc: 'Ângulo / função fi' },
  Phi: { glyph: 'Φ', defaultDesc: 'Fluxo / função de distribuição normal' },
  chi: { glyph: 'χ', defaultDesc: 'Estatística qui-quadrado' },
  psi: { glyph: 'ψ', defaultDesc: 'Função psi' },
  Psi: { glyph: 'Ψ', defaultDesc: 'Função psi maiúscula' },
  omega: { glyph: 'ω', defaultDesc: 'Frequência angular / ômega' },
  Omega: { glyph: 'Ω', defaultDesc: 'Ohm / espaço amostral' },
  nabla: { glyph: '∇', defaultDesc: 'Operador gradiente / nabla' },
  partial: { glyph: '∂', defaultDesc: 'Derivada parcial' },
  infty: { glyph: '∞', defaultDesc: 'Infinito' },
  sum: { glyph: '∑', defaultDesc: 'Somatório' },
  prod: { glyph: '∏', defaultDesc: 'Produtório' },
  int: { glyph: '∫', defaultDesc: 'Integral' },
  pm: { glyph: '±', defaultDesc: 'Mais ou menos' },
  approx: { glyph: '≈', defaultDesc: 'Aproximadamente igual' },
  leq: { glyph: '≤', defaultDesc: 'Menor ou igual' },
  geq: { glyph: '≥', defaultDesc: 'Maior ou igual' },
  neq: { glyph: '≠', defaultDesc: 'Diferente de' },
  times: { glyph: '×', defaultDesc: 'Produto / multiplicação' },
  in: { glyph: '∈', defaultDesc: 'Pertence a' },
};

const UNICODE_MATH_SYMBOLS = new Set(
  Object.values(LATEX_SYMBOL_MAP).map((item) => item.glyph)
);

export function normalizeSymbolList(entries: SymbolEntry[] | undefined): SymbolEntry[] {
  if (!Array.isArray(entries)) return [];
  const byKey = new Map<string, SymbolEntry>();
  entries.forEach((item) => {
    const symbol = (item?.symbol || '').trim();
    if (!symbol) return;
    const description = (item?.description || '').trim();
    const existing = byKey.get(symbol);
    if (!existing || description) {
      byKey.set(symbol, { symbol, description });
    }
  });
  return Array.from(byKey.values()).sort((a, b) =>
    a.symbol.localeCompare(b.symbol, 'pt', { sensitivity: 'base' })
  );
}

export function extractSymbolsFromHtml(
  docHtml: string,
  existingSymbols: SymbolEntry[] = []
): {
  detected: Array<{ symbol: string; inferredDescription: string }>;
  merged: SymbolEntry[];
} {
  const detectedMap = new Map<string, string>();
  const rawHtml = docHtml || '';

  // 1) Scan LaTeX attributes on equation/math nodes
  const latexAttrRe = /data-latex="([^"]+)"/gi;
  let match: RegExpExecArray | null;
  while ((match = latexAttrRe.exec(rawHtml)) !== null) {
    const latex = match[1]
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"');
    const cmdRe = /\\([A-Za-z]+)/g;
    let cmdMatch: RegExpExecArray | null;
    while ((cmdMatch = cmdRe.exec(latex)) !== null) {
      const info = LATEX_SYMBOL_MAP[cmdMatch[1]];
      if (info && !detectedMap.has(info.glyph)) {
        detectedMap.set(info.glyph, info.defaultDesc);
      }
    }
    for (const ch of latex) {
      if (UNICODE_MATH_SYMBOLS.has(ch) && !detectedMap.has(ch)) {
        const mapped = Object.values(LATEX_SYMBOL_MAP).find((v) => v.glyph === ch);
        detectedMap.set(ch, mapped?.defaultDesc || '');
      }
    }
  }

  // 2) Scan plain text for Greek/math Unicode symbols
  const plain = rawHtml
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
  for (const ch of plain) {
    if (UNICODE_MATH_SYMBOLS.has(ch) && !detectedMap.has(ch)) {
      const mapped = Object.values(LATEX_SYMBOL_MAP).find((v) => v.glyph === ch);
      detectedMap.set(ch, mapped?.defaultDesc || '');
    }
  }

  const detected = Array.from(detectedMap.entries())
    .map(([symbol, inferredDescription]) => ({ symbol, inferredDescription }))
    .sort((a, b) => a.symbol.localeCompare(b.symbol, 'pt', { sensitivity: 'base' }));

  const existingMap = new Map<string, SymbolEntry>();
  normalizeSymbolList(existingSymbols).forEach((entry) => {
    existingMap.set(entry.symbol, entry);
  });
  detected.forEach((d) => {
    const existing = existingMap.get(d.symbol);
    if (!existing) {
      existingMap.set(d.symbol, { symbol: d.symbol, description: d.inferredDescription });
    } else if (!existing.description.trim() && d.inferredDescription) {
      existingMap.set(d.symbol, { symbol: existing.symbol, description: d.inferredDescription });
    }
  });

  return {
    detected,
    merged: normalizeSymbolList(Array.from(existingMap.values())),
  };
}

export function normalizeGlossaryList(entries: GlossaryEntry[] | undefined): GlossaryEntry[] {
  if (!Array.isArray(entries)) return [];
  const byKey = new Map<string, GlossaryEntry>();
  entries.forEach((item) => {
    const term = (item?.term || '').trim();
    if (!term) return;
    const definition = (item?.definition || '').trim();
    const key = term.toLocaleLowerCase('pt');
    const existing = byKey.get(key);
    if (!existing || definition) {
      byKey.set(key, { term, definition });
    }
  });
  return Array.from(byKey.values()).sort((a, b) =>
    a.term.localeCompare(b.term, 'pt', { sensitivity: 'base' })
  );
}

export function formatPostTextualLetterLabel(index: number): string {
  if (!Number.isFinite(index) || index < 0) return 'A';
  let n = Math.floor(index);
  let label = '';
  while (n >= 0) {
    label = String.fromCharCode(65 + (n % 26)) + label;
    n = Math.floor(n / 26) - 1;
  }
  return label;
}

export function normalizePostTextualBlocks(
  blocks: PostTextualBlock[] | undefined
): Array<PostTextualBlock & { label: string }> {
  if (!Array.isArray(blocks)) return [];
  return blocks
    .filter((b) => Boolean((b?.title || '').trim() || (b?.content || '').trim()))
    .map((b, idx) => ({
      id: (b.id || `post-${idx + 1}`).trim(),
      label: (b.label || '').trim() || formatPostTextualLetterLabel(idx),
      title: (b.title || '').trim(),
      content: (b.content || '').trim(),
    }));
}

export function normalizeIndexTerms(terms: string[] | undefined): string[] {
  if (!Array.isArray(terms)) return [];
  const seen = new Map<string, string>();
  terms.forEach((raw) => {
    const term = (raw || '').trim();
    if (!term) return;
    const key = term.toLocaleLowerCase('pt');
    if (!seen.has(key)) seen.set(key, term);
  });
  return Array.from(seen.values()).sort((a, b) =>
    a.localeCompare(b, 'pt', { sensitivity: 'base' })
  );
}

export interface SubjectIndexEntry {
  term: string;
  count: number;
  sections: string[];
}

function escapeRegExpForIndex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function buildSubjectIndexEntries(
  docHtml: string,
  terms: string[] | undefined
): SubjectIndexEntry[] {
  const cleanTerms = normalizeIndexTerms(terms);
  if (cleanTerms.length === 0) return [];

  const blocks: Array<{ isHeading: boolean; text: string }> = [];
  const html = (docHtml || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ');
  const blockRe = /<(h[1-6]|p|li|blockquote|td|th)[^>]*>([\s\S]*?)<\/\1>/gi;
  let match: RegExpExecArray | null;
  while ((match = blockRe.exec(html)) !== null) {
    const tag = match[1].toLowerCase();
    const text = match[2]
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/\s+/g, ' ')
      .trim();
    if (!text) continue;
    blocks.push({ isHeading: tag.startsWith('h'), text });
  }

  return cleanTerms.map((term) => {
    const escaped = escapeRegExpForIndex(term);
    const rx = new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'giu');
    let count = 0;
    const sectionSet = new Set<string>();
    let currentSection = '';
    blocks.forEach((blk) => {
      if (blk.isHeading) {
        currentSection = blk.text;
      }
      const hits = blk.text.match(rx);
      if (hits && hits.length > 0) {
        count += hits.length;
        if (currentSection) {
          sectionSet.add(currentSection);
        }
      }
    });
    return {
      term,
      count,
      sections: Array.from(sectionSet),
    };
  });
}
