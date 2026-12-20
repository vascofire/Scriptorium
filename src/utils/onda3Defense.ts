import { SPECIAL_MODE_GUIDES, type ModePedagogyGuide } from '../data/onda3GuideData';
import type { ProjectCompass, UiLocale, WorkModeId } from '../types/editor';

export interface DefenseSlideItem {
  id: string;
  order: number;
  title: string;
  minutes: number;
  slideCount: number;
  speakingGoal: string;
  bulletPrompts: string[];
  anchorNote?: string;
}

export interface DefenseSlidePlan {
  modeId: WorkModeId;
  durationMinutes: number;
  totalSlides: number;
  estimatedMinutesPerSlide: number;
  slides: DefenseSlideItem[];
}

export function getSpecialModeGuide(modeId: WorkModeId): ModePedagogyGuide {
  return SPECIAL_MODE_GUIDES[modeId] || SPECIAL_MODE_GUIDES.monografia;
}

/**
 * Allocates integer/half-minute budgets whose exact sum matches durationMinutes.
 */
function allocateMinutes(weights: number[], totalMinutes: number): number[] {
  const safeTotal = Math.max(5, Math.round(totalMinutes));
  const weightSum = weights.reduce((acc, w) => acc + w, 0) || 1;
  // Allocate in 0.5-minute steps so short talks (10 min) stay crisp and exact
  const totalHalfSteps = safeTotal * 2;
  const rawSteps = weights.map((w) => (w / weightSum) * totalHalfSteps);
  const floored = rawSteps.map((r) => Math.max(1, Math.floor(r)));
  let diff = totalHalfSteps - floored.reduce((acc, v) => acc + v, 0);

  const remainders = rawSteps
    .map((r, idx) => ({ idx, frac: r - Math.floor(r) }))
    .sort((a, b) => b.frac - a.frac);

  let cursor = 0;
  while (diff > 0 && cursor < 200) {
    floored[remainders[cursor % remainders.length].idx] += 1;
    diff -= 1;
    cursor += 1;
  }
  while (diff < 0 && cursor < 200) {
    const pick = remainders[remainders.length - 1 - (cursor % remainders.length)].idx;
    if (floored[pick] > 1) {
      floored[pick] -= 1;
      diff += 1;
    }
    cursor += 1;
  }

  return floored.map((steps) => steps / 2);
}

export function buildDefenseSlidePlan(params: {
  mode: WorkModeId;
  durationMinutes: number;
  locale: UiLocale;
  title?: string;
  compass?: Partial<ProjectCompass>;
}): DefenseSlidePlan {
  const { mode, locale, compass } = params;
  const durationMinutes = Math.max(5, Math.round(params.durationMinutes || 15));
  const pt = locale !== 'en';
  const guide = getSpecialModeGuide(mode);

  const question = compass?.researchQuestion?.trim() || '';
  const objective = compass?.generalObjective?.trim() || '';
  const method = compass?.methodSummary?.trim() || '';

  type RawSlideSpec = {
    id: string;
    titlePt: string;
    titleEn: string;
    weight: number;
    baseSlides: number;
    goalPt: string;
    goalEn: string;
    promptsPt: string[];
    promptsEn: string[];
    anchorNote?: string;
  };

  let specs: RawSlideSpec[];

  if (guide.family === 'proposta') {
    specs = [
      {
        id: 'capa',
        titlePt: 'Capa & Identificação',
        titleEn: 'Title & Identification',
        weight: 0.7,
        baseSlides: 1,
        goalPt: 'Apresentar título, autor, orientação e instituição com calma.',
        goalEn: 'State title, author, advisor, and institution calmly.',
        promptsPt: ['Título delimitado do projeto', 'Área/linha de pesquisa e instituição'],
        promptsEn: ['Focused project title', 'Research line and institution'],
      },
      {
        id: 'problema',
        titlePt: 'Problema & Justificativa',
        titleEn: 'Problem & Rationale',
        weight: 1.6,
        baseSlides: 2,
        goalPt: 'Explicar por que este tema precisa de resposta agora.',
        goalEn: 'Explain why this topic deserves investigation now.',
        promptsPt: ['Lacuna ou dor concreta observada', 'Relevância científica/social'],
        promptsEn: ['Concrete gap or problem', 'Scholarly or practical relevance'],
        anchorNote: question || undefined,
      },
      {
        id: 'objetivos',
        titlePt: 'Objetivos & Pergunta / PICO',
        titleEn: 'Objectives & Question / PICO',
        weight: 1.2,
        baseSlides: 1,
        goalPt: 'Deixar nítido o que o estudo pretende alcançar.',
        goalEn: 'Make clear what the study intends to accomplish.',
        promptsPt: ['Objetivo geral mensurável', '2–4 objetivos específicos'],
        promptsEn: ['Measurable general objective', '2–4 specific objectives'],
        anchorNote: objective || undefined,
      },
      {
        id: 'referencial',
        titlePt: 'Base Teórica Essencial',
        titleEn: 'Core Background',
        weight: 1.4,
        baseSlides: 2,
        goalPt: 'Mostrar os 3 conceitos-chave que sustentam a proposta.',
        goalEn: 'Highlight the 3 core concepts grounding the proposal.',
        promptsPt: ['Principais autores/conceitos já mapeados', 'O que ainda não está resolvido'],
        promptsEn: ['Key concepts already mapped', 'What remains unresolved'],
      },
      {
        id: 'metodo',
        titlePt: 'Metodologia, Busca & Ética',
        titleEn: 'Methods, Search & Ethics',
        weight: 2.0,
        baseSlides: 2,
        goalPt: 'Demonstrar que o plano é executável, ético e transparente.',
        goalEn: 'Demonstrate the plan is feasible, ethical, and transparent.',
        promptsPt: ['Desenho, critérios e fontes/amostra', 'Consentimento, anonimato e plano de análise'],
        promptsEn: ['Design, criteria, and sources/sample', 'Consent, anonymity, and analysis plan'],
        anchorNote: method || undefined,
      },
      {
        id: 'cronograma',
        titlePt: 'Cronograma & Resultados Esperados',
        titleEn: 'Timeline & Expected Outcomes',
        weight: 1.3,
        baseSlides: 1,
        goalPt: 'Comprovar viabilidade no prazo e o impacto previsto.',
        goalEn: 'Prove timeline feasibility and anticipated impact.',
        promptsPt: ['Marcos por mês/etapa', 'Contributo esperado e plano B'],
        promptsEn: ['Monthly milestones', 'Expected contribution and fallback plan'],
      },
    ];
  } else if (guide.family === 'tecnico') {
    specs = [
      {
        id: 'capa',
        titlePt: 'Capa & Sumário Executivo',
        titleEn: 'Cover & Executive Summary',
        weight: 0.9,
        baseSlides: 1,
        goalPt: 'Contextualizar o documento e resumir a conclusão principal logo no início.',
        goalEn: 'Set the scope and preview the main takeaway upfront.',
        promptsPt: ['Título técnico, unidade e data', 'Resultado principal em 1 frase'],
        promptsEn: ['Report title, unit, and date', 'Headline finding in 1 sentence'],
      },
      {
        id: 'escopo',
        titlePt: 'Objetivo Técnico & Escopo',
        titleEn: 'Technical Scope & Goal',
        weight: 1.3,
        baseSlides: 1,
        goalPt: 'Clarificar que problema operacional foi avaliado e os seus limites.',
        goalEn: 'Clarify which operational issue was assessed and its boundaries.',
        promptsPt: ['Problema técnico abordado', 'Critérios/normas usados (ex.: NBR 10719)'],
        promptsEn: ['Technical problem addressed', 'Standards/criteria applied'],
        anchorNote: objective || undefined,
      },
      {
        id: 'procedimentos',
        titlePt: 'Procedimentos & Diagnóstico',
        titleEn: 'Procedures & Diagnostics',
        weight: 1.7,
        baseSlides: 2,
        goalPt: 'Explicar como os dados ou testes foram executados.',
        goalEn: 'Explain how data collection or testing was executed.',
        promptsPt: ['Etapas, ferramentas e parâmetros', 'Amostra/ambiente analisado'],
        promptsEn: ['Steps, tools, and parameters', 'Sample/environment tested'],
        anchorNote: method || undefined,
      },
      {
        id: 'resultados',
        titlePt: 'Dados & Principais Achados',
        titleEn: 'Data & Key Findings',
        weight: 2.2,
        baseSlides: 2,
        goalPt: 'Apresentar métricas, desvios e evidências visuais (gráficos/tabelas).',
        goalEn: 'Present metrics, gaps, and visual evidence (charts/tables).',
        promptsPt: ['Indicadores antes/depois ou comparativos', 'Pontos críticos identificados'],
        promptsEn: ['Baseline/comparative metrics', 'Critical bottlenecks identified'],
      },
      {
        id: 'recomendacoes',
        titlePt: 'Recomendações & Plano de Ação',
        titleEn: 'Recommendations & Action Plan',
        weight: 1.9,
        baseSlides: 2,
        goalPt: 'Fechar com ações priorizadas, esforço e próximos passos claros.',
        goalEn: 'Close with prioritized actions, effort estimates, and next steps.',
        promptsPt: ['Ações imediatas vs. médio prazo', 'Riscos, responsáveis e métricas de sucesso'],
        promptsEn: ['Immediate vs. mid-term actions', 'Risks, owners, and success metrics'],
      },
    ];
  } else if (guide.family === 'nao-academico') {
    specs = [
      {
        id: 'gancho',
        titlePt: 'Abertura & Gancho',
        titleEn: 'Opening & Hook',
        weight: 1.0,
        baseSlides: 1,
        goalPt: 'Captar atenção nos primeiros 30 segundos com uma dor ou pergunta real.',
        goalEn: 'Capture attention in the first 30 seconds with a real question.',
        promptsPt: ['Título direto ao valor', 'Situação que o público reconhece'],
        promptsEn: ['Value-first headline', 'Scenario your audience recognizes'],
      },
      {
        id: 'ideia',
        titlePt: 'Ideia Central & Promessa',
        titleEn: 'Core Idea & Promise',
        weight: 1.4,
        baseSlides: 1,
        goalPt: 'Resumir o que o leitor/ouvinte vai aprender.',
        goalEn: 'Summarize what the audience will walk away with.',
        promptsPt: ['Tese em 1 frase simples', 'Por que isto importa agora'],
        promptsEn: ['One-sentence takeaway', 'Why it matters now'],
      },
      {
        id: 'pontos',
        titlePt: 'Pontos-Chave & Exemplos',
        titleEn: 'Key Points & Examples',
        weight: 2.6,
        baseSlides: 3,
        goalPt: 'Desenvolver 3 ideias curtas com exemplos concretos.',
        goalEn: 'Walk through 3 crisp ideas backed by concrete examples.',
        promptsPt: ['1 ideia por slide', 'Mini-exemplo ou comparação visual'],
        promptsEn: ['1 idea per slide', 'Short example or visual contrast'],
      },
      {
        id: 'fecho',
        titlePt: 'Síntese & Próximo Passo',
        titleEn: 'Wrap-Up & Call to Action',
        weight: 1.0,
        baseSlides: 1,
        goalPt: 'Terminar com uma ação clara que o público pode aplicar hoje.',
        goalEn: 'End with one practical step the audience can apply today.',
        promptsPt: ['Recapitulação em 3 palavras-chave', 'Convite ou próxima ação'],
        promptsEn: ['3-word recap', 'Clear next step'],
      },
    ];
  } else {
    // Clássico & Artigo/Evento
    const isShort = guide.family === 'artigo';
    specs = [
      {
        id: 'capa',
        titlePt: 'Capa & Abertura',
        titleEn: 'Title & Opening',
        weight: 0.7,
        baseSlides: 1,
        goalPt: 'Apresentar-se com segurança, título do trabalho e orientação.',
        goalEn: 'Introduce yourself calmly with title and affiliation.',
        promptsPt: ['Título exato do manuscrito', 'Autor, orientador e data'],
        promptsEn: ['Exact manuscript title', 'Author, advisor, and date'],
      },
      {
        id: 'contexto',
        titlePt: 'Contextualização & Problema',
        titleEn: 'Context & Problem',
        weight: 1.3,
        baseSlides: isShort ? 1 : 2,
        goalPt: 'Mostrar em 1 minuto por que o tema é relevante e qual é a lacuna.',
        goalEn: 'Clarify why the topic matters and name the exact gap.',
        promptsPt: ['Cenário real + lacuna', 'Pergunta de partida'],
        promptsEn: ['Real context + gap', 'Research question'],
        anchorNote: question || undefined,
      },
      {
        id: 'objetivos',
        titlePt: 'Objetivos (Geral & Específicos)',
        titleEn: 'Objectives (General & Specific)',
        weight: 0.9,
        baseSlides: 1,
        goalPt: 'Alinhar a expectativa do júri sobre o que foi prometido.',
        goalEn: 'Align the panel on exactly what you set out to do.',
        promptsPt: ['Objetivo geral em destaque', 'Objetivos específicos curtos'],
        promptsEn: ['General objective', 'Concise specific objectives'],
        anchorNote: objective || undefined,
      },
      {
        id: 'referencial',
        titlePt: isShort ? 'Base Teórica (síntese)' : 'Referencial Teórico',
        titleEn: isShort ? 'Brief Background' : 'Literature Review',
        weight: isShort ? 0.8 : 1.3,
        baseSlides: isShort ? 1 : 2,
        goalPt: 'Destacar apenas os conceitos indispensáveis para entender os dados.',
        goalEn: 'Present only the key concepts needed to interpret your results.',
        promptsPt: ['2–4 pilares conceptuais', 'Relação direta com o problema'],
        promptsEn: ['2–4 conceptual pillars', 'Direct link to the problem'],
      },
      {
        id: 'metodologia',
        titlePt: 'Metodologia & Amostra',
        titleEn: 'Methodology & Sample',
        weight: 1.4,
        baseSlides: 1,
        goalPt: 'Esquematizar o percurso (preferencialmente num fluxograma simples).',
        goalEn: 'Show your workflow (ideally as a simple visual diagram).',
        promptsPt: ['Tipo de estudo, amostra/corpus e instrumentos', 'Análise de dados e cuidados éticos'],
        promptsEn: ['Design, sample/corpus, and instruments', 'Data analysis and ethics'],
        anchorNote: method || undefined,
      },
      {
        id: 'resultados',
        titlePt: 'Resultados Principais',
        titleEn: 'Key Findings',
        weight: 2.3,
        baseSlides: isShort ? 2 : 3,
        goalPt: 'Dedicar o maior peso aqui: 1 gráfico/tabela limpa por ideia central.',
        goalEn: 'Give the largest time block here: 1 clean visual per key finding.',
        promptsPt: ['Os 2–3 achados mais fortes', 'Números exatos que batem com o documento'],
        promptsEn: ['Top 2–3 strongest findings', 'Exact figures matching the draft'],
      },
      {
        id: 'discussao',
        titlePt: 'Discussão & Limitações',
        titleEn: 'Discussion & Limitations',
        weight: 1.3,
        baseSlides: 1,
        goalPt: 'Interpretar os achados face à literatura e antecipar críticas do júri.',
        goalEn: 'Interpret findings against literature and preempt panel critiques.',
        promptsPt: ['Convergências / divergências com autores', 'Limitação principal assumida com rigor'],
        promptsEn: ['Convergence / divergence with prior work', 'Main limitation stated openly'],
      },
      {
        id: 'conclusao',
        titlePt: 'Conclusão & Próximos Passos',
        titleEn: 'Conclusion & Next Steps',
        weight: 1.1,
        baseSlides: 1,
        goalPt: 'Responder diretamente à pergunta inicial e agradecer com segurança.',
        goalEn: 'Directly answer your initial question and close cleanly.',
        promptsPt: ['Resposta direta aos objetivos', 'Contributo prático e agenda futura'],
        promptsEn: ['Direct answer to objectives', 'Practical value and future work'],
      },
    ];
  }

  const minutesAlloc = allocateMinutes(
    specs.map((s) => s.weight),
    durationMinutes
  );

  // Slightly scale slide count up for longer talks (20–30 min)
  const slideScale = durationMinutes >= 25 ? 1.35 : durationMinutes >= 20 ? 1.15 : durationMinutes <= 10 ? 0.85 : 1;

  const slides: DefenseSlideItem[] = specs.map((spec, idx) => {
    const scaledSlides =
      spec.id === 'capa' || spec.id === 'conclusao' || spec.id === 'fecho'
        ? 1
        : Math.max(1, Math.round(spec.baseSlides * slideScale));
    return {
      id: spec.id,
      order: idx + 1,
      title: pt ? spec.titlePt : spec.titleEn,
      minutes: minutesAlloc[idx],
      slideCount: scaledSlides,
      speakingGoal: pt ? spec.goalPt : spec.goalEn,
      bulletPrompts: pt ? spec.promptsPt : spec.promptsEn,
      anchorNote: spec.anchorNote,
    };
  });

  const totalSlides = slides.reduce((sum, s) => sum + s.slideCount, 0);
  const estimatedMinutesPerSlide = totalSlides > 0 ? Math.round((durationMinutes / totalSlides) * 10) / 10 : 0;

  return {
    modeId: mode,
    durationMinutes,
    totalSlides,
    estimatedMinutesPerSlide,
    slides,
  };
}

export function formatTimerClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatDefenseScriptHtml(plan: DefenseSlidePlan, locale: UiLocale): string {
  const pt = locale !== 'en';
  const heading = pt
    ? `Roteiro de Slides & Defesa Oral (${plan.durationMinutes} min · ~${plan.totalSlides} slides)`
    : `Slide & Oral Defense Script (${plan.durationMinutes} min · ~${plan.totalSlides} slides)`;

  const rows = plan.slides
    .map((s) => {
      const bullets = s.bulletPrompts.map((b) => `<li>[ ${b} ]</li>`).join('');
      const anchor = s.anchorNote ? `<p><em>${pt ? 'Âncora da Bússola' : 'Compass anchor'}:</em> ${s.anchorNote}</p>` : '';
      return `<h3>${s.order}. ${s.title} (${s.minutes} min · ${s.slideCount} slide${s.slideCount > 1 ? 's' : ''})</h3><p>${s.speakingGoal}</p>${anchor}<ul>${bullets}</ul>`;
    })
    .join('');

  return `<h2>${heading}</h2><p>${
    pt
      ? 'Preencha cada campo entre [ ] com os dados reais do seu trabalho antes do ensaio cronometrado.'
      : 'Fill each [ ] prompt with real details from your manuscript before your timed rehearsal.'
  }</p>${rows}`;
}
