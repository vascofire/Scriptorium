import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ANTI_PLAGIARISM_COMPARISON,
  DATA_COLLECTION_METHODS_GUIDE,
  MINI_GUIDE_CHECKLISTS,
  PHASE_BEGINNER_TIPS,
  PHASE_WEAK_STRONG_EXAMPLES,
  getPhaseWeakStrongExample,
} from '../data/onda2GuideData.ts';
import {
  auditTitleAndAbstract,
  buildBooleanSearchQueries,
  deriveKeywordsFromCompass,
  extractAbstractFromDocHtml,
  extractKeywordsFromDocHtml,
  parseKeywordsList,
} from './onda2Guides.ts';
import type { AcademicPhaseId, ProjectCompass } from '../types/editor.ts';

const ALL_PHASES: AcademicPhaseId[] = [
  'introducao',
  'referencial',
  'metodologia',
  'resultados',
  'discussao',
  'conclusao',
];

const ALL_AREAS = ['saude', 'educacao', 'tecnologia', 'gestao', 'direito-sociais'] as const;

describe('onda2GuideData catalog integrity', () => {
  it('provides bilingual weak/strong examples with editable [...] scaffolds for all 6 phases × 5 areas', () => {
    assert.equal(PHASE_WEAK_STRONG_EXAMPLES.length, 30);

    for (const phaseId of ALL_PHASES) {
      for (const areaId of ALL_AREAS) {
        const pt = getPhaseWeakStrongExample(phaseId, areaId, 'pt');
        const en = getPhaseWeakStrongExample(phaseId, areaId, 'en');
        assert.equal(pt.areaId, areaId);
        assert.equal(en.areaId, areaId);
        assert.ok(pt.weak.length > 15);
        assert.ok(pt.strong.length > 30);
        assert.ok(pt.why.length > 15);
        assert.ok(pt.template.includes('[') && pt.template.includes(']'), `Missing [...] in ${phaseId}/${areaId} PT`);
        assert.ok(en.template.includes('[') && en.template.includes(']'), `Missing [...] in ${phaseId}/${areaId} EN`);
      }
    }
  });

  it('falls back safely when areaId is geral or omitted', () => {
    const ex = getPhaseWeakStrongExample('metodologia', 'geral', 'pt');
    assert.equal(ex.areaId, 'educacao');
    assert.ok(ex.strong.length > 20);
  });

  it('defines beginner tips for all 6 academic phases', () => {
    for (const phaseId of ALL_PHASES) {
      const tip = PHASE_BEGINNER_TIPS[phaseId];
      assert.ok(tip, `Missing beginner tip for ${phaseId}`);
      assert.ok(tip.titlePt.length > 5 && tip.titleEn.length > 5);
      assert.ok(tip.bodyPt.length > 20 && tip.bodyEn.length > 20);
    }
  });

  it('has unique IDs across all mini-guide checklists and complete bilingual labels', () => {
    const ids = new Set<string>();
    for (const guideId of ['titulo-resumo', 'fontes-antiplagio', 'recolha-etica'] as const) {
      const items = MINI_GUIDE_CHECKLISTS[guideId];
      assert.ok(items.length >= 5);
      for (const item of items) {
        assert.ok(!ids.has(item.id), `Duplicate checklist ID: ${item.id}`);
        ids.add(item.id);
        assert.ok(item.labelPt.trim().length > 8);
        assert.ok(item.labelEn.trim().length > 8);
      }
    }
  });

  it('provides non-empty anti-plagiarism and data collection guides', () => {
    assert.equal(ANTI_PLAGIARISM_COMPARISON.length, 3);
    assert.equal(DATA_COLLECTION_METHODS_GUIDE.length, 4);
    for (const item of DATA_COLLECTION_METHODS_GUIDE) {
      assert.ok(item.stepsPt.length >= 3);
      assert.ok(item.stepsEn.length >= 3);
    }
  });
});

describe('extractAbstractFromDocHtml & keywords parsing', () => {
  it('extracts text under a Resumo heading and stops at Palavras-chave or next heading', () => {
    const html = `
      <h1>Introdução</h1>
      <p>Texto inicial.</p>
      <h2>Resumo</h2>
      <p>Este estudo analisa a adesão terapêutica em contexto urbano.</p>
      <p>Os resultados sugerem ganhos com comunicação visual.</p>
      <p><strong>Palavras-chave:</strong> saúde pública; adesão; triagem.</p>
      <h2>1. Introdução</h2>
      <p>Outro texto.</p>
    `;
    const abs = extractAbstractFromDocHtml(html);
    assert.ok(abs.includes('adesão terapêutica'));
    assert.ok(abs.includes('comunicação visual'));
    assert.ok(!abs.includes('Palavras-chave'));
    assert.ok(!abs.includes('Outro texto'));

    const kw = extractKeywordsFromDocHtml(html);
    assert.deepEqual(parseKeywordsList(kw), ['saúde pública', 'adesão', 'triagem']);
  });

  it('extracts inline Abstract paragraph and returns empty when missing', () => {
    const html = '<p><strong>Abstract:</strong> This study investigates mobile reading habits among secondary students.</p>';
    assert.ok(extractAbstractFromDocHtml(html).includes('mobile reading habits'));
    assert.equal(extractAbstractFromDocHtml('<h2>Capítulo 1</h2><p>Sem resumo.</p>'), '');
  });
});

describe('auditTitleAndAbstract', () => {
  it('handles empty inputs gracefully with low score and actionable hints', () => {
    const res = auditTitleAndAbstract({
      title: '',
      abstractText: '',
      keywordsText: '',
      maxAbstractWords: 250,
      locale: 'pt',
    });
    assert.equal(res.score, 0);
    assert.equal(res.abstractWordCount, 0);
    assert.equal(res.keywordsCount, 0);
    assert.ok(res.hints.length >= 3);
  });

  it('scores high for a balanced title, 5-move abstract within limit, and 3–5 keywords', () => {
    const abstractText =
      'No contexto atual de atenção primária, persistem lacunas na adesão terapêutica de adultos com diabetes. ' +
      'Este estudo tem como objetivo analisar barreiras de comunicação clínica no acompanhamento municipal. ' +
      'Adotou-se uma abordagem qualitativa com entrevistas semiestruturadas junto de uma amostra de 18 participantes, ' +
      'organizadas por análise temática de conteúdo e critérios éticos de consentimento informado. ' +
      'Os resultados indicam que folhetos visuais e linguagem acessível reforçam a compreensão da prescrição médica, ' +
      'embora barreiras socioeconómicas e de deslocação continuem relevantes no seguimento trimestral. ' +
      'Conclui-se que intervenções educativas simples contribuem para qualificar a triagem, recomendando-se estudos ' +
      'longitudinais com amostras mais amplas em diferentes unidades de saúde urbanas.';

    const res = auditTitleAndAbstract({
      title: 'Barreiras de comunicação clínica na adesão ao tratamento da diabetes tipo 2',
      abstractText,
      keywordsText: 'diabetes tipo 2; atenção primária; adesão; comunicação clínica',
      maxAbstractWords: 250,
      locale: 'pt',
    });

    assert.equal(res.moves.every((m) => m.present), true);
    assert.equal(res.keywordsCount, 4);
    assert.equal(res.score, 100);
  });

  it('warns on question titles and abstracts exceeding the profile limit', () => {
    const longAbstract = Array(270).fill('palavra').join(' ');
    const res = auditTitleAndAbstract({
      title: 'Será que a tecnologia ajuda os alunos?',
      abstractText: longAbstract,
      keywordsText: 'tecnologia',
      maxAbstractWords: 250,
      locale: 'pt',
    });
    assert.ok(res.hints.some((h) => h.tone === 'warn' && h.message.includes('pergunta')));
    assert.ok(res.hints.some((h) => h.tone === 'warn' && h.message.includes('ultrapassa')));
    assert.ok(res.hints.some((h) => h.tone === 'warn' && h.message.includes('Apenas 1')));
  });
});

describe('deriveKeywordsFromCompass & buildBooleanSearchQueries', () => {
  it('derives clean keywords prioritizing topicSetup fields', () => {
    const compass: ProjectCompass = {
      problem: 'Baixa retenção escolar',
      researchQuestion: 'Como a leitura guiada melhora o desempenho?',
      generalObjective: 'Avaliar leitura guiada',
      specificObjectives: [],
      hypothesis: '',
      methodSummary: '',
      scopeBoundary: '',
      topicSetup: {
        scopeWhat: 'leitura guiada',
        scopeWho: 'alunos secundários',
        scopeWhere: 'escolas urbanas',
        scopeWhen: '2025',
        delimitedTopic: 'Leitura guiada em escolas urbanas',
        areaId: 'educacao',
        feasibilityChecks: {
          accessData: true,
          fitsDeadline: true,
          enoughLiterature: true,
          isEthical: true,
        },
      },
    };
    const kws = deriveKeywordsFromCompass(compass, 'Outro título');
    assert.deepEqual(kws, ['leitura guiada', 'alunos secundários', 'escolas urbanas']);
  });

  it('builds valid AND/OR boolean strings for Google Scholar, SciELO, and PubMed', () => {
    const empty = buildBooleanSearchQueries({ baseTerms: '' });
    assert.equal(empty.googleScholar, '');
    assert.equal(empty.scielo, '');
    assert.equal(empty.pubmed, '');

    const q = buildBooleanSearchQueries({
      baseTerms: 'diabetes tipo 2; adesão',
      synonymTerms: 'DM2; glicemia',
      extraContext: 'Angola',
      yearFrom: '2021',
    });

    assert.equal(q.googleScholar, '("diabetes tipo 2" OR DM2 OR glicemia) AND adesão AND Angola');
    assert.ok(q.scielo.includes('year_cluster:2021'));
    assert.ok(q.pubmed.includes('[Title/Abstract]'));
    assert.ok(q.pubmed.includes('2021/01/01'));
  });
});
