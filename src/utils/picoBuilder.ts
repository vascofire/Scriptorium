import type { MethodologyId, PicoFrameworkId, PicoPccSpec, UiLocale, WorkModeId } from '../types/editor';

export interface PicoFacetDefinition {
  code: string;
  key: 'population' | 'intervention' | 'comparator' | 'outcome' | 'studyDesign' | 'concept' | 'context';
  synonymKey?: 'populationSynonyms' | 'interventionSynonyms' | 'comparatorSynonyms' | 'outcomeSynonyms' | 'conceptSynonyms' | 'contextSynonyms';
  label: string;
  placeholder: string;
  synonymPlaceholder?: string;
  required: boolean;
}

export interface PicoCompleteness {
  filled: number;
  total: number;
  percent: number;
  isReady: boolean;
}

export function getDefaultPicoFramework(
  methodologyId: MethodologyId,
  _modeId?: WorkModeId
): PicoFrameworkId {
  if (methodologyId === 'revisao-escopo') return 'PCC';
  return 'PICO';
}

export function shouldAutoExpandPicoBuilder(
  methodologyId: MethodologyId,
  modeId: WorkModeId
): boolean {
  return (
    methodologyId === 'revisao-sistematica' ||
    methodologyId === 'revisao-escopo' ||
    modeId === 'protocolo-revisao'
  );
}

export function createEmptyPicoSpec(framework: PicoFrameworkId = 'PICO'): PicoPccSpec {
  return {
    framework,
    population: '',
    populationSynonyms: '',
    intervention: '',
    interventionSynonyms: '',
    comparator: '',
    comparatorSynonyms: '',
    outcome: '',
    outcomeSynonyms: '',
    studyDesign: '',
    concept: '',
    conceptSynonyms: '',
    context: '',
    contextSynonyms: '',
    timeframe: '',
    databases: '',
    inclusionCriteria: '',
    exclusionCriteria: '',
  };
}

export function getPicoFacetDefinitions(
  framework: PicoFrameworkId,
  locale: UiLocale = 'pt'
): PicoFacetDefinition[] {
  const isEn = locale === 'en';

  if (framework === 'PCC') {
    return [
      {
        code: 'P',
        key: 'population',
        synonymKey: 'populationSynonyms',
        label: isEn ? 'Population / Participants' : 'População / Participantes',
        placeholder: isEn ? 'e.g. university students' : 'ex.: estudantes universitários',
        synonymPlaceholder: isEn ? 'e.g. undergraduates, higher education' : 'ex.: graduandos, ensino superior',
        required: true,
      },
      {
        code: 'C',
        key: 'concept',
        synonymKey: 'conceptSynonyms',
        label: isEn ? 'Concept' : 'Conceito',
        placeholder: isEn ? 'e.g. academic integrity policies' : 'ex.: políticas de integridade académica',
        synonymPlaceholder: isEn ? 'e.g. plagiarism prevention, ethics' : 'ex.: prevenção do plágio, ética',
        required: true,
      },
      {
        code: 'C',
        key: 'context',
        synonymKey: 'contextSynonyms',
        label: isEn ? 'Context' : 'Contexto',
        placeholder: isEn ? 'e.g. Sub-Saharan Africa universities' : 'ex.: universidades da África Subsaariana',
        synonymPlaceholder: isEn ? 'e.g. Angola, Mozambique, Lusophone' : 'ex.: Angola, Moçambique, países lusófonos',
        required: true,
      },
    ];
  }

  const isPeco = framework === 'PECO';
  const base: PicoFacetDefinition[] = [
    {
      code: 'P',
      key: 'population',
      synonymKey: 'populationSynonyms',
      label: isEn ? 'Population / Problem' : 'População / Problema',
      placeholder: isEn ? 'e.g. adults with hypertension' : 'ex.: adultos com hipertensão',
      synonymPlaceholder: isEn ? 'e.g. hypertensive patients, high blood pressure' : 'ex.: pacientes hipertensos, pressão arterial elevada',
      required: true,
    },
    {
      code: isPeco ? 'E' : 'I',
      key: 'intervention',
      synonymKey: 'interventionSynonyms',
      label: isPeco
        ? isEn
          ? 'Exposure'
          : 'Exposição'
        : isEn
          ? 'Intervention'
          : 'Intervenção',
      placeholder: isPeco
        ? isEn
          ? 'e.g. ultra-processed food intake'
          : 'ex.: consumo de alimentos ultraprocessados'
        : isEn
          ? 'e.g. digital cognitive therapy'
          : 'ex.: terapia cognitiva digital',
      synonymPlaceholder: isPeco
        ? isEn
          ? 'e.g. UPF, processed diet'
          : 'ex.: dieta processada, alimentação industrializada'
        : isEn
          ? 'e.g. mobile CBT, telehealth'
          : 'ex.: TCC móvel, telessaúde',
      required: true,
    },
    {
      code: 'C',
      key: 'comparator',
      synonymKey: 'comparatorSynonyms',
      label: isEn ? 'Comparator (optional)' : 'Comparador (opcional)',
      placeholder: isEn ? 'e.g. standard care / no exposure' : 'ex.: cuidado habitual / sem exposição',
      synonymPlaceholder: isEn ? 'e.g. control group, placebo' : 'ex.: grupo controlo, placebo',
      required: false,
    },
    {
      code: 'O',
      key: 'outcome',
      synonymKey: 'outcomeSynonyms',
      label: isEn ? 'Outcome(s)' : 'Desfecho(s)',
      placeholder: isEn ? 'e.g. symptom reduction / adherence' : 'ex.: redução de sintomas / adesão',
      synonymPlaceholder: isEn ? 'e.g. treatment efficacy, quality of life' : 'ex.: eficácia terapêutica, qualidade de vida',
      required: true,
    },
  ];

  if (framework === 'PICOS') {
    base.push({
      code: 'S',
      key: 'studyDesign',
      label: isEn ? 'Study Design' : 'Desenho de Estudo',
      placeholder: isEn ? 'e.g. randomized controlled trials (RCTs)' : 'ex.: ensaios clínicos aleatorizados (ECA)',
      required: true,
    });
  }

  return base;
}

export function splitSearchTerms(raw?: string): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const terms: string[] = [];
  for (const part of raw.split(/[,;\n]+/)) {
    const cleaned = part.trim().replace(/\s+/g, ' ');
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    terms.push(cleaned);
  }
  return terms;
}

function formatBooleanTerm(term: string): string {
  const safe = term.replace(/"/g, '').trim();
  if (!safe) return '';
  if (safe.includes(' ') || safe.includes('-')) {
    return `"${safe}"`;
  }
  return safe;
}

export function buildBooleanSearchString(spec: PicoPccSpec): string {
  const facets = getPicoFacetDefinitions(spec.framework);
  const groups: string[] = [];

  for (const facet of facets) {
    if (facet.key === 'studyDesign') {
      const designTerms = splitSearchTerms(spec.studyDesign).map(formatBooleanTerm).filter(Boolean);
      if (designTerms.length > 0) {
        groups.push(designTerms.length === 1 ? designTerms[0] : `(${designTerms.join(' OR ')})`);
      }
      continue;
    }

    const primaryRaw = spec[facet.key] || '';
    const synonymRaw = facet.synonymKey ? spec[facet.synonymKey] || '' : '';
    const mergedTerms = splitSearchTerms(`${primaryRaw}; ${synonymRaw}`)
      .map(formatBooleanTerm)
      .filter(Boolean);

    if (mergedTerms.length > 0) {
      groups.push(`(${mergedTerms.join(' OR ')})`);
    }
  }

  return groups.join(' AND ');
}

function cleanPhrase(value?: string): string {
  return (value || '').trim().replace(/\s+/g, ' ').replace(/[?.!;]+$/, '');
}

export function formatPicoQuestion(spec: PicoPccSpec, locale: UiLocale = 'pt'): string {
  const isEn = locale === 'en';
  const timeframe = cleanPhrase(spec.timeframe);

  if (spec.framework === 'PCC') {
    const p = cleanPhrase(spec.population);
    const concept = cleanPhrase(spec.concept);
    const context = cleanPhrase(spec.context);
    if (!p && !concept && !context) return '';

    const timeSuffix = timeframe ? (isEn ? ` (${timeframe})` : ` (${timeframe})`) : '';
    if (isEn) {
      const parts = [
        concept ? `What evidence exists regarding ${concept}` : 'What evidence exists',
        p ? `for ${p}` : '',
        context ? `in ${context}` : '',
      ].filter(Boolean);
      return `${parts.join(' ')}${timeSuffix}?`;
    }

    const parts = [
      concept ? `Que evidências existem na literatura sobre ${concept}` : 'Que evidências existem na literatura',
      p ? `em ${p}` : '',
      context ? `no contexto de ${context}` : '',
    ].filter(Boolean);
    return `${parts.join(' ')}${timeSuffix}?`;
  }

  const p = cleanPhrase(spec.population);
  const i = cleanPhrase(spec.intervention);
  const c = cleanPhrase(spec.comparator);
  const o = cleanPhrase(spec.outcome);
  const s = cleanPhrase(spec.studyDesign);
  if (!p && !i && !o) return '';

  const timeSuffix = timeframe ? ` (${timeframe})` : '';
  const designSuffix =
    spec.framework === 'PICOS' && s
      ? isEn
        ? `, based on ${s}`
        : `, segundo ${s}`
      : '';

  if (isEn) {
    const subj = spec.framework === 'PECO' ? 'exposure to' : '';
    const lead = p ? `In ${p},` : 'Across the target population,';
    const act = i
      ? `${subj ? `what is the effect of ${subj} ${i}` : `what is the effect of ${i}`}`
      : 'what is the effect of the examined factor';
    const cmp = c ? ` compared to ${c}` : '';
    const out = o ? ` on ${o}` : '';
    return `${lead} ${act}${cmp}${out}${designSuffix}${timeSuffix}?`;
  }

  const lead = p ? `Em ${p},` : 'Na população-alvo,';
  const act = i
    ? spec.framework === 'PECO'
      ? `qual é o efeito da exposição a ${i}`
      : `qual é o efeito de ${i}`
    : 'qual é o efeito do fator avaliado';
  const cmp = c ? `, em comparação com ${c},` : '';
  const out = o ? ` sobre ${o}` : '';
  return `${lead} ${act}${cmp}${out}${designSuffix}${timeSuffix}?`;
}

export function computePicoCompleteness(spec: PicoPccSpec): PicoCompleteness {
  const requiredFacets = getPicoFacetDefinitions(spec.framework).filter((f) => f.required);
  const filled = requiredFacets.filter((f) => (spec[f.key] || '').trim().length > 0).length;
  const total = requiredFacets.length;
  const percent = total > 0 ? Math.round((filled / total) * 100) : 0;
  return { filled, total, percent, isReady: filled === total && total > 0 };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildPicoSummaryTableHtml(spec: PicoPccSpec, locale: UiLocale = 'pt'): string {
  const isEn = locale === 'en';
  const facets = getPicoFacetDefinitions(spec.framework, locale);
  const question = formatPicoQuestion(spec, locale);
  const booleanQuery = buildBooleanSearchString(spec);

  const heading = isEn
    ? `${spec.framework} Structured Framework`
    : `Enquadramento Estruturado (${spec.framework})`;

  const rowsHtml = facets
    .map((facet) => {
      const value = (spec[facet.key] || '').trim() || '—';
      const synonyms = facet.synonymKey ? (spec[facet.synonymKey] || '').trim() : '';
      return `<tr><td><strong>${escapeHtml(facet.code)} — ${escapeHtml(facet.label)}</strong></td><td>${escapeHtml(value)}</td><td>${escapeHtml(synonyms || '—')}</td></tr>`;
    })
    .join('');

  const extras: string[] = [];
  if (spec.timeframe?.trim()) {
    extras.push(
      `<li><strong>${isEn ? 'Timeframe' : 'Janela temporal'}:</strong> ${escapeHtml(spec.timeframe.trim())}</li>`
    );
  }
  if (spec.databases?.trim()) {
    extras.push(
      `<li><strong>${isEn ? 'Databases' : 'Bases de dados'}:</strong> ${escapeHtml(spec.databases.trim())}</li>`
    );
  }
  if (spec.inclusionCriteria?.trim()) {
    extras.push(
      `<li><strong>${isEn ? 'Inclusion criteria' : 'Critérios de inclusão'}:</strong> ${escapeHtml(spec.inclusionCriteria.trim())}</li>`
    );
  }
  if (spec.exclusionCriteria?.trim()) {
    extras.push(
      `<li><strong>${isEn ? 'Exclusion criteria' : 'Critérios de exclusão'}:</strong> ${escapeHtml(spec.exclusionCriteria.trim())}</li>`
    );
  }

  const questionHtml = question
    ? `<p><strong>${isEn ? 'Research question' : 'Pergunta de partida'}:</strong> ${escapeHtml(question)}</p>`
    : '';
  const booleanHtml = booleanQuery
    ? `<p><strong>${isEn ? 'Boolean search string' : 'String de busca booleana'}:</strong> <code>${escapeHtml(booleanQuery)}</code></p>`
    : '';
  const extrasHtml = extras.length > 0 ? `<ul>${extras.join('')}</ul>` : '';

  const sourceLine =
    spec.framework === 'PCC'
      ? isEn
        ? 'Framework adapted from Peters et al. (2020), JBI Manual for Evidence Synthesis, Ch. 11.'
        : 'Enquadramento adaptado de Peters et al. (2020), JBI Manual for Evidence Synthesis, Cap. 11.'
      : isEn
        ? 'Framework adapted from Higgins et al. (Eds.), Cochrane Handbook for Systematic Reviews of Interventions.'
        : 'Enquadramento adaptado de Higgins et al. (Eds.), Cochrane Handbook for Systematic Reviews of Interventions.';

  return `<h3>${escapeHtml(heading)}</h3>${questionHtml}<table><thead><tr><th>${isEn ? 'Element' : 'Elemento'}</th><th>${isEn ? 'Definition' : 'Definição'}</th><th>${isEn ? 'Synonyms / Descriptors' : 'Sinónimos / Descritores'}</th></tr></thead><tbody>${rowsHtml}</tbody></table>${booleanHtml}${extrasHtml}<p><em>${escapeHtml(sourceLine)}</em></p>`;
}
