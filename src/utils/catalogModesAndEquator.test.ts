import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import {
  BUILT_IN_PROFILES,
  DEFAULT_METHODOLOGIES,
  DEFAULT_PROJECT_CONFIG,
  DEFAULT_WORK_MODES,
  REPORTING_CHECKLISTS,
  verifyAllCatalogSourceRefs,
} from '../data/academicCatalog';
import {
  auditNormCompliance,
  buildAcademicSkeletonHtml,
  resolveDefaultChecklistForMethodology,
} from './academicEngine';
import { getLocalizedWorkMode } from './i18n';
import { generateFrontMatter, parseFrontMatter } from './markdown';
import { analyzeDissertation } from './writingAssistant';
import type { DocumentMeta, MethodologyId, WorkModeId } from '../types/editor';

(globalThis as any).DOMParser ??= new JSDOM('').window.DOMParser;

test('catalog sourceRef validation covers all modes, methodologies, analysis techniques, and checklists', () => {
  const res = verifyAllCatalogSourceRefs();
  assert.equal(res.valid, true, `Missing sourceRef: ${res.missing.join(', ')}`);
});

test('all 4 new academic work modes exist, serialize through Markdown front-matter, and localize to English', () => {
  const newModes: WorkModeId[] = [
    'relatorio-tecnico',
    'protocolo-revisao',
    'relato-caso',
    'resumo-expandido',
  ];

  const fallbackMeta: DocumentMeta = {
    layout: 'post',
    title: 'Fallback',
    subtitle: '',
    date: '2026-12-16',
    image: '',
    caption: '',
    tags: [],
    category: 'Academia',
    comments: false,
    author: 'Investigador',
    author_bio: '',
    output: 'free',
    mode: 'monografia',
  };

  for (const modeId of newModes) {
    const modeDef = DEFAULT_WORK_MODES.find((m) => m.id === modeId);
    assert.ok(modeDef, `Expected work mode ${modeId} in DEFAULT_WORK_MODES`);
    assert.equal(modeDef.isAcademic, true);

    const enLoc = getLocalizedWorkMode('en', modeId, modeDef);
    assert.notEqual(enLoc.name, modeDef.name, `Expected English localization for ${modeId}`);

    const yaml = generateFrontMatter({
      ...fallbackMeta,
      title: `Test ${modeId}`,
      mode: modeId,
    });
    const parsed = parseFrontMatter(`${yaml}\n\n# Test\n\nBody paragraph.\n`, fallbackMeta);
    assert.equal(parsed.meta.mode, modeId);
  }

  // Rigor check: unconfirmed specs remain marked a_confirmar while ABNT 6028:2021 is verified
  assert.equal(DEFAULT_WORK_MODES.find((m) => m.id === 'relatorio-tecnico')?.sourceRef.status, 'a_confirmar');
  assert.equal(DEFAULT_WORK_MODES.find((m) => m.id === 'protocolo-revisao')?.sourceRef.status, 'a_confirmar');
  assert.equal(DEFAULT_WORK_MODES.find((m) => m.id === 'relato-caso')?.sourceRef.status, 'a_confirmar');
  assert.equal(DEFAULT_WORK_MODES.find((m) => m.id === 'resumo-expandido')?.sourceRef.status, 'verificado');
});

test('guided skeletons for all 4 new modes satisfy auditNormCompliance required section checks', () => {
  const cases: {
    modeId: WorkModeId;
    methodologyId: MethodologyId;
    expectInclude: string;
    expectOmit?: string;
  }[] = [
    {
      modeId: 'relatorio-tecnico',
      methodologyId: 'experimental',
      expectInclude: 'Conclusões e Recomendações',
    },
    {
      modeId: 'protocolo-revisao',
      methodologyId: 'revisao-sistematica',
      expectInclude: 'Risco de Viés e Síntese Planeada',
      expectOmit: '<h2>4. Resultados</h2>',
    },
    {
      modeId: 'relato-caso',
      methodologyId: 'estudo-de-caso',
      expectInclude: 'Linha Temporal e Intervenção',
    },
    {
      modeId: 'resumo-expandido',
      methodologyId: 'survey',
      expectInclude: 'Resultados e Discussão',
    },
  ];

  const profile = BUILT_IN_PROFILES[0];
  const baseConfig = DEFAULT_PROJECT_CONFIG();

  for (const c of cases) {
    const html = buildAcademicSkeletonHtml({
      title: `Estudo ${c.modeId}`,
      modeId: c.modeId,
      methodologyId: c.methodologyId,
      compass: {
        ...baseConfig.compass,
        problem: 'Problema de teste estruturado.',
        researchQuestion: 'Como validar o protocolo?',
        generalObjective: 'Avaliar a conformidade do protocolo',
      },
    });

    assert.ok(html.includes(c.expectInclude), `${c.modeId} skeleton missing ${c.expectInclude}`);
    if (c.expectOmit) {
      assert.equal(html.includes(c.expectOmit), false, `${c.modeId} should not contain ${c.expectOmit}`);
    }

    const analysis = analyzeDissertation({
      metaTitle: `Estudo ${c.modeId}`,
      headingTitle: `Estudo ${c.modeId}`,
      paragraphs: ['Parágrafo inicial de desenvolvimento para auditoria normativa.'],
    });

    const audit = auditNormCompliance({
      profile,
      meta: baseConfig.academicMeta,
      title: `Estudo ${c.modeId}`,
      docHtml: html,
      analysis,
      library: [],
      modeId: c.modeId,
    });

    const missingSections = audit.filter((item) => item.id.startsWith('norm-sec-'));
    assert.deepEqual(
      missingSections,
      [],
      `${c.modeId} triggered unexpected missing-section warnings: ${missingSections.map((i) => i.title).join('; ')}`
    );
  }
});

test('expanded analysis techniques attach to methodologies and inject guided stages into skeletons', () => {
  const expected: Array<[string, string[]]> = [
    ['qualitativa', ['bardin', 'braun-clarke', 'grounded-theory']],
    ['pesquisa-acao', ['thiollent']],
    ['design-science', ['peffers', 'hevner']],
    ['revisao-sistematica', ['cochrane', 'kitchenham']],
    ['revisao-escopo', ['arksey-omalley']],
  ];

  for (const [methodId, techIds] of expected) {
    const def = DEFAULT_METHODOLOGIES.find((m) => m.id === methodId);
    assert.ok(def, `Missing methodology ${methodId}`);
    assert.ok(def.analysisTechniques && def.analysisTechniques.length >= techIds.length);
    for (const techId of techIds) {
      const foundTech = (def.analysisTechniques || []).find((t) => t.id === techId) as
        | import('../types/editor').MethodologyAnalysisTechnique
        | undefined;
      assert.ok(foundTech, `Missing analysis technique ${techId} in ${methodId}`);
      assert.ok(foundTech.stages.length >= 3);
      assert.equal(
        foundTech.sourceRef.status,
        techId === 'peffers' ? 'verificado' : 'a_confirmar',
        `Expected accurate verification status on ${techId}`
      );
    }
  }

  const baseConfig = DEFAULT_PROJECT_CONFIG();
  const qualSkel = buildAcademicSkeletonHtml({
    title: 'Análise Temática em Saúde',
    modeId: 'artigo-cientifico',
    methodologyId: 'qualitativa',
    compass: baseConfig.compass,
    selectedTechniqueId: 'braun-clarke',
  });
  assert.ok(qualSkel.includes('Braun &amp; Clarke') || qualSkel.includes('Braun & Clarke'));
  assert.ok(qualSkel.includes('Fase 1 — Familiarização'));
});

test('all 17 EQUATOR and discipline reporting checklists exist with unique IDs and mode-aware routing', () => {
  const requiredIds = [
    'jars',
    'consort',
    'strobe',
    'coreq',
    'prisma',
    'gramms',
    'sanra',
    'cherries',
    'trend',
    'arrive',
    'spirit',
    'stard',
    'tripod',
    'srqr',
    'prisma-p',
    'care',
    'squire',
  ];

  const ids = REPORTING_CHECKLISTS.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length, 'Checklist IDs must be unique');
  for (const req of requiredIds) {
    assert.ok(ids.includes(req), `Missing reporting checklist: ${req}`);
  }

  // Legacy 1-argument behavior stays intact while 2-argument mode routing handles protocolos & casos
  assert.equal(resolveDefaultChecklistForMethodology('revisao-sistematica').id, 'prisma');
  assert.equal(
    resolveDefaultChecklistForMethodology('revisao-sistematica', 'protocolo-revisao').id,
    'prisma-p'
  );
  assert.equal(resolveDefaultChecklistForMethodology('estudo-de-caso', 'relato-caso').id, 'care');
});
