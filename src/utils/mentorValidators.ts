import { BLOOM_TAXONOMY_LEVELS, DEFAULT_WORK_MODES } from '../data/academicCatalog';
import { VIABILITY_ALTERNATIVES, type ViabilityAlternative } from '../data/mentorGuideData';
import type {
  AssistantExperienceLevel,
  FeasibilityCheckKey,
  TopicSetup,
  UiLocale,
  WorkModeId,
} from '../types/editor';

export type ValidationLevel = 'ok' | 'warn' | 'tip';

export interface FieldValidationHint {
  level: ValidationLevel;
  message: string;
}

export interface FieldValidationReport {
  isReady: boolean;
  score: number;
  hints: FieldValidationHint[];
}

export function resolveDefaultExperienceLevel(params: {
  storedPreference: AssistantExperienceLevel | null;
}): AssistantExperienceLevel {
  if (params.storedPreference === 'iniciante' || params.storedPreference === 'avancado') {
    return params.storedPreference;
  }
  return 'iniciante';
}

export function composeDelimitedTopic(setup: TopicSetup | undefined, locale: UiLocale = 'pt'): string {
  if (!setup) return '';
  const en = locale === 'en';
  const what = (setup.scopeWhat || '').trim();
  const who = (setup.scopeWho || '').trim();
  const where = (setup.scopeWhere || '').trim();
  const when = (setup.scopeWhen || '').trim();

  if (!what && !who && !where && !when) {
    return (setup.delimitedTopic || setup.broadInterest || '').trim();
  }

  const parts: string[] = [];
  if (what) parts.push(what);
  if (who) parts.push(en ? `among ${who}` : `em ${who}`);
  if (where) parts.push(en ? `at ${where}` : `no contexto de ${where}`);

  let result = parts.join(' ').trim();
  if (when) {
    result = result ? `${result} (${when})` : when;
  }
  return result;
}

export function validateTopicSetup(
  setup: TopicSetup | undefined,
  modeId: WorkModeId,
  locale: UiLocale = 'pt'
): FieldValidationReport {
  const en = locale === 'en';
  const modeDef = DEFAULT_WORK_MODES.find((m) => m.id === modeId);
  const isAcademic = Boolean(modeDef?.isAcademic);
  const hints: FieldValidationHint[] = [];

  if (!setup) {
    return {
      isReady: false,
      score: 0,
      hints: [
        {
          level: 'tip',
          message: en
            ? isAcademic
              ? 'Start with a broad interest and narrow it using What, Who, Where, and When.'
              : 'Define your target audience and main angle before drafting.'
            : isAcademic
            ? 'Comece pelo interesse amplo e delimite com O quê, Quem, Onde e Quando.'
            : 'Defina primeiro o público-alvo e o ângulo principal do texto.',
        },
      ],
    };
  }

  if (!isAcademic) {
    let score = 0;
    const hasTopic = Boolean((setup.delimitedTopic || setup.broadInterest || '').trim());
    const hasAudience = Boolean((setup.targetAudience || '').trim());
    const hasTone = Boolean((setup.tone || '').trim());

    if (hasTopic) score += 45;
    else {
      hints.push({
        level: 'warn',
        message: en ? 'Write the central topic or angle.' : 'Escreva o tema ou ângulo central.',
      });
    }
    if (hasAudience) score += 35;
    else {
      hints.push({
        level: 'tip',
        message: en ? 'Who will read this piece?' : 'Para quem vai escrever este texto?',
      });
    }
    if (hasTone) score += 20;
    if (hints.length === 0) {
      hints.push({
        level: 'ok',
        message: en
          ? 'Angle and audience are clear — ready to draft!'
          : 'Ângulo e público claros — pronto para escrever!',
      });
    }
    return { isReady: hasTopic, score, hints };
  }

  const finalTopic = (setup.delimitedTopic || composeDelimitedTopic(setup, locale)).trim();
  const what = (setup.scopeWhat || '').trim();
  const who = (setup.scopeWho || '').trim();
  const where = (setup.scopeWhere || '').trim();
  const when = (setup.scopeWhen || '').trim();
  const words = finalTopic.split(/\s+/).filter(Boolean).length;

  let score = 0;
  if (finalTopic.length >= 12) score += 25;
  if (what) score += 20;
  if (who) score += 20;
  if (where) score += 15;
  if (when) score += 10;

  if (finalTopic.length === 0) {
    hints.push({
      level: 'warn',
      message: en
        ? 'No delimited topic yet. Fill at least "What" and "Who/Context".'
        : 'Ainda sem tema delimitado. Preencha pelo menos «O quê» e «Quem/Contexto».',
    });
  } else if (words < 5) {
    hints.push({
      level: 'warn',
      message: en
        ? 'Topic looks very broad (fewer than 5 words). Narrow who, where, or when.'
        : 'O tema parece demasiado amplo (menos de 5 palavras). Acrescente quem, onde ou quando.',
    });
  } else if (words > 26) {
    hints.push({
      level: 'tip',
      message: en
        ? 'Consider shortening the title slightly (keep details in scope boundaries).'
        : 'Considere encurtar ligeiramente a frase (pode deixar pormenores na delimitação).',
    });
  }

  if (finalTopic && !who) {
    hints.push({
      level: 'tip',
      message: en
        ? 'Missing who or which population/object you will study.'
        : 'Falta indicar quem ou qual público/objeto será estudado.',
    });
  }
  if (finalTopic && !where && !when) {
    hints.push({
      level: 'tip',
      message: en
        ? 'Adding a place or time period makes your topic much more feasible.'
        : 'Indicar onde e/ou quando torna o tema muito mais exequível.',
    });
  }

  if (/\?$/.test(finalTopic)) {
    hints.push({
      level: 'warn',
      message: en
        ? 'Topics/titles are usually statements, not questions. Move the question to Step 1.'
        : 'O tema/título costuma ser afirmativo, não pergunta. Use a interrogação na Pergunta de Partida.',
    });
  }

  const feasibility = setup.feasibilityChecks || {};
  const failedKeys = (Object.keys(feasibility) as FeasibilityCheckKey[]).filter(
    (k) => feasibility[k] === false
  );
  if (failedKeys.length === 0 && Object.values(feasibility).some((v) => v === true)) {
    score += 10;
  }
  if (failedKeys.length > 0) {
    hints.push({
      level: 'warn',
      message: en
        ? `${failedKeys.length} feasibility risk(s) flagged — see suggested alternatives below.`
        : `${failedKeys.length} risco(s) de viabilidade assinalado(s) — veja as alternativas abaixo.`,
    });
  }

  const clampedScore = Math.min(100, score);
  if (hints.length === 0) {
    hints.push({
      level: 'ok',
      message: en
        ? 'Well-scoped and clear topic — ready to proceed to Step 1.'
        : 'Tema bem delimitado e claro — pronto para avançar para o Passo 1.',
    });
  }

  return {
    isReady: finalTopic.length >= 10 && words >= 4 && !/\?$/.test(finalTopic),
    score: clampedScore,
    hints,
  };
}

export function validateResearchQuestion(
  question: string,
  locale: UiLocale = 'pt'
): FieldValidationReport {
  const en = locale === 'en';
  const clean = (question || '').trim();
  if (!clean) {
    return {
      isReady: false,
      score: 0,
      hints: [
        {
          level: 'tip',
          message: en
            ? 'Turn your problem into one clear question ending with "?".'
            : 'Transforme o problema numa única pergunta clara terminada em «?».',
        },
      ],
    };
  }

  const hints: FieldValidationHint[] = [];
  let score = 35;

  if (clean.endsWith('?')) {
    score += 25;
  } else {
    hints.push({
      level: 'warn',
      message: en
        ? 'End the research question with a question mark (?).'
        : 'Termine a pergunta de partida com ponto de interrogação (?).',
    });
  }

  const words = clean.split(/\s+/).filter(Boolean).length;
  if (words >= 8 && words <= 35) {
    score += 20;
  } else if (words < 8) {
    hints.push({
      level: 'warn',
      message: en
        ? 'Too short — specify context, variables, or participants.'
        : 'Pergunta curta demais — especifique contexto, relação ou participantes.',
    });
  } else {
    hints.push({
      level: 'tip',
      message: en
        ? 'Consider splitting or tightening long questions for clarity.'
        : 'Considere simplificar perguntas muito longas para ganhar clareza.',
    });
  }

  const lower = clean
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const openStarters =
    /^(como|qual|quais|de que forma|de que maneira|em que medida|ate que ponto|que fatores|que praticas|por que|porque|how|what|which|to what extent|in what way|why)\b/;
  const binaryStarters = /^(e possivel|sera que|existe|existem|o |a |os |as |do |does |is |are |can |will )\b/;

  if (openStarters.test(lower)) {
    score += 20;
  } else if (binaryStarters.test(lower)) {
    hints.push({
      level: 'warn',
      message: en
        ? 'Avoid simple yes/no questions. Try "How…", "To what extent…", or "Which factors…".'
        : 'Evite perguntas de resposta "sim/não". Prefira «Como…», «Em que medida…» ou «Que fatores…».',
    });
  } else {
    hints.push({
      level: 'tip',
      message: en
        ? 'Openers like "How…", "Which…", or "To what extent…" make analysis stronger.'
        : 'Começos como «Como…», «Em que medida…» ou «Que fatores…» tornam o estudo mais analítico.',
    });
  }

  if (hints.length === 0) {
    hints.push({
      level: 'ok',
      message: en
        ? 'Clear, open-ended, and answerable research question.'
        : 'Pergunta clara, aberta e passível de resposta científica.',
    });
  }

  return {
    isReady: clean.endsWith('?') && words >= 6,
    score: Math.min(100, score),
    hints,
  };
}

const KNOWN_INFINITIVE_VERBS = new Set(
  BLOOM_TAXONOMY_LEVELS.flatMap((lvl) =>
    lvl.verbs.map((v) =>
      v
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
    )
  ).concat([
    'analyze',
    'evaluate',
    'identify',
    'describe',
    'compare',
    'design',
    'develop',
    'implement',
    'measure',
    'map',
    'assess',
    'investigate',
    'examine',
    'verify',
    'characterize',
    'propose',
    'build',
    'test',
    'understand',
  ])
);

export function validateObjective(
  objective: string,
  isGeneral = true,
  locale: UiLocale = 'pt'
): FieldValidationReport {
  const en = locale === 'en';
  const clean = (objective || '').trim();
  if (!clean) {
    return {
      isReady: false,
      score: 0,
      hints: [
        {
          level: 'tip',
          message: en
            ? 'Start with an action verb (e.g., Analyze, Evaluate, Identify).'
            : 'Comece com verbo no infinitivo (ex.: Analisar, Avaliar, Identificar).',
        },
      ],
    };
  }

  const hints: FieldValidationHint[] = [];
  let score = 30;
  const firstWordRaw = clean.split(/\s+/)[0] || '';
  const firstWord = firstWordRaw
    .replace(/[^a-zA-ZÀ-ÿ]/g, '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const isInfinitivePt = /(ar|er|ir)$/.test(firstWord) && firstWord.length >= 4;
  const isKnownBloom = KNOWN_INFINITIVE_VERBS.has(firstWord);

  if (isKnownBloom || isInfinitivePt) {
    score += 40;
  } else {
    hints.push({
      level: 'warn',
      message: en
        ? 'Start with an observable action verb (e.g., Evaluate, Identify, Compare).'
        : 'Inicie com verbo no infinitivo mensurável (ex.: Avaliar, Identificar, Comparar).',
    });
  }

  const vagueTerms = /\b(falar sobre|estudar tudo|ver se|saber mais|talk about|study everything)\b/i;
  if (vagueTerms.test(clean)) {
    hints.push({
      level: 'warn',
      message: en
        ? 'Replace vague wording with a concrete action and target.'
        : 'Substitua expressões vagas por uma ação e alvo concretos.',
    });
  } else {
    score += 15;
  }

  const words = clean.split(/\s+/).filter(Boolean).length;
  if (words >= 5) {
    score += 15;
  } else if (isGeneral) {
    hints.push({
      level: 'tip',
      message: en
        ? 'Add who, what, or in which context this goal applies.'
        : 'Acrescente o quê, quem ou em que contexto se aplica o objetivo.',
    });
  }

  if (hints.length === 0) {
    hints.push({
      level: 'ok',
      message: en
        ? 'Action verb and clarity look good.'
        : 'Verbo de ação e clareza adequados.',
    });
  }

  return {
    isReady: (isKnownBloom || isInfinitivePt) && words >= 4 && !vagueTerms.test(clean),
    score: Math.min(100, score),
    hints,
  };
}

export function getViabilityAlternatives(
  checks: Partial<Record<FeasibilityCheckKey, boolean | null>> | undefined
): ViabilityAlternative[] {
  if (!checks) return [];
  const failed = (Object.keys(checks) as FeasibilityCheckKey[]).filter(
    (k) => checks[k] === false
  );
  if (failed.length === 0) return [];
  return VIABILITY_ALTERNATIVES.filter((alt) => failed.includes(alt.key));
}
