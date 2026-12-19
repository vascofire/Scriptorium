import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import {
  BUILT_IN_PROFILES,
  DEFAULT_ACADEMIC_META,
  SOURCE_REFS,
  verifyAllCatalogSourceRefs,
} from '../data/academicCatalog';
import { auditNormCompliance, evaluateSubmissionLimits } from './academicEngine';
import { analyzeDissertation } from './writingAssistant';
import { generateLatexDocument } from './latexExport';
import { parseImportedProfileJson } from './projectStorage';
import type { CslReference, InstitutionProfile } from '../types/editor';

(globalThis as any).DOMParser ??= new JSDOM('').window.DOMParser;

const EMPTY_ANALYSIS = analyzeDissertation({
  metaTitle: 'Análise Empírica',
  headingTitle: 'Introdução',
  paragraphs: ['Texto de ensaio académico.'],
});

const SAMPLE_REFS: CslReference[] = [
  {
    id: 'r1',
    citeKey: 'silva2024',
    type: 'article-journal',
    title: 'Estudo Um',
    containerTitle: 'Revista A',
    authors: [{ family: 'Silva', given: 'Ana' }],
    issuedYear: '2024',
    addedAt: 1,
  },
  {
    id: 'r2',
    citeKey: 'costa2023',
    type: 'article-journal',
    title: 'Estudo Dois',
    containerTitle: 'Revista B',
    authors: [{ family: 'Costa', given: 'Pedro' }],
    issuedYear: '2023',
    addedAt: 2,
  },
  {
    id: 'r3',
    citeKey: 'dias2022',
    type: 'book',
    title: 'Estudo Três',
    publisher: 'Editora C',
    authors: [{ family: 'Dias', given: 'Maria' }],
    issuedYear: '2022',
    addedAt: 3,
  },
];

test('journal profiles exist, have cover disabled, valid SourceRefs, and ABNT NBR 6022 verified with license note', () => {
  assert.equal(verifyAllCatalogSourceRefs().valid, true);
  assert.equal(SOURCE_REFS.ABNT_6022.status, 'verificado');
  assert.match(SOURCE_REFS.ABNT_6022.locator || '', /licen[çc]a ABNT/i);

  const nbr6022 = BUILT_IN_PROFILES.find((p) => p.id === 'revista-nbr-6022');
  const vancouver = BUILT_IN_PROFILES.find((p) => p.id === 'revista-vancouver-imrad');

  assert.ok(nbr6022);
  assert.ok(vancouver);
  assert.equal(nbr6022.cover.enabled, false);
  assert.equal(vancouver.cover.enabled, false);
  assert.equal(nbr6022.sourceRef.status, 'verificado');
  assert.equal(nbr6022.limits?.bodyMaxWords, 6000);
  assert.equal(nbr6022.limits?.maxReferences, 35);
  assert.equal(nbr6022.limits?.structuredAbstractRequired, true);
  assert.equal(vancouver.defaultCitationStyle, 'vancouver');
});

test('evaluateSubmissionLimits and auditNormCompliance flag over-limit body words, cited refs, and incomplete structured abstracts', () => {
  const baseJournal = BUILT_IN_PROFILES.find((p) => p.id === 'revista-nbr-6022')!;
  const tightJournal: InstitutionProfile = {
    ...baseJournal,
    limits: {
      titleMaxWords: 4,
      abstractMaxWords: 15,
      bodyMaxWords: 8,
      maxReferences: 2,
      structuredAbstractRequired: true,
    },
  };

  const docHtml = [
    '<h1>Introdução</h1>',
    '<p>Este artigo apresenta uma análise empírica extensa <span data-type="citation" data-cite-key="silva2024">(Silva, 2024)</span> e <span data-type="citation" data-cite-key="costa2023">(Costa, 2023)</span> com <span data-type="citation" data-cite-key="dias2022">(Dias, 2022)</span> além de <span data-type="citation" data-cite-key="silva2024">(Silva, 2024)</span>.</p>',
  ].join('\n');

  const meta = {
    ...DEFAULT_ACADEMIC_META(),
    abstractPt: 'Este resumo descreve apenas o objetivo inicial sem apresentar metodologia nem números.',
  };

  const evalRes = evaluateSubmissionLimits({
    profile: tightJournal,
    meta,
    title: 'Um título académico muito longo para periódico',
    docHtml,
  });

  assert.equal(evalRes.hasAnyLimit, true);
  assert.equal(evalRes.referenceCount, 3); // unique cited keys: silva2024, costa2023, dias2022
  assert.ok(evalRes.bodyWords > 8);
  assert.ok(evalRes.structuredAbstractMissingMarkers.includes('Resultados'));
  assert.ok(evalRes.structuredAbstractMissingMarkers.includes('Conclusão'));

  const audit = auditNormCompliance({
    profile: tightJournal,
    meta,
    title: 'Um título académico muito longo para periódico',
    docHtml,
    analysis: EMPTY_ANALYSIS,
    library: SAMPLE_REFS,
    modeId: 'artigo-cientifico',
  });

  const ids = audit.map((a) => a.id);
  assert.ok(ids.includes('norm-title-len'));
  assert.ok(ids.includes('norm-body-len'));
  assert.ok(ids.includes('norm-refs-len'));
  assert.ok(ids.includes('norm-abstract-structured'));
  const bodyAlert = audit.find((a) => a.id === 'norm-body-len');
  assert.equal(bodyAlert?.ruleSourceRef?.id, SOURCE_REFS.ABNT_6022.id);

  // Compliant structured abstract & generous caps produce zero limit alerts
  const compliantAudit = auditNormCompliance({
    profile: baseJournal,
    meta: {
      ...DEFAULT_ACADEMIC_META(),
      abstractPt: 'Objetivo: avaliar a técnica. Método: estudo transversal. Resultados: melhoria de 30%. Conclusão: abordagem eficaz.',
    },
    title: 'Análise Empírica',
    docHtml: '<h1>Introdução</h1><p>Texto.</p><h1>Metodologia</h1><p>Texto.</p><h1>Resultados</h1><p>Texto.</p><h1>Discussão</h1><p>Texto.</p><h1>Conclusões</h1><p>Texto.</p><h1>Referências</h1>',
    analysis: EMPTY_ANALYSIS,
    library: [],
    modeId: 'artigo-cientifico',
  });
  assert.equal(
    compliantAudit.some((a) => ['norm-title-len', 'norm-body-len', 'norm-refs-len', 'norm-abstract-structured'].includes(a.id)),
    false
  );
});

test('parseImportedProfileJson preserves custom journal limits and LaTeX outputs article class when cover is disabled', () => {
  const nbr6022 = BUILT_IN_PROFILES.find((p) => p.id === 'revista-nbr-6022')!;
  const imported = parseImportedProfileJson(
    JSON.stringify({
      ...nbr6022,
      name: 'Revista Brasileira de Educação',
      shortName: 'RBE',
      limits: { bodyMaxWords: 7500, maxReferences: 40, structuredAbstractRequired: false },
    })
  );
  assert.ok(imported);
  assert.equal(imported.limits?.bodyMaxWords, 7500);
  assert.equal(imported.limits?.maxReferences, 40);
  assert.equal(imported.cover.enabled, false);

  const importedNoLimits = parseImportedProfileJson(
    JSON.stringify({
      name: 'Perfil Livre',
      shortName: 'Livre',
      page: nbr6022.page,
      typography: nbr6022.typography,
    })
  );
  assert.equal(importedNoLimits?.limits, undefined);

  const latex = generateLatexDocument({
    title: 'Artigo Científico NBR 6022',
    author: 'Autora Teste',
    docHtml: '<h1>Introdução</h1><p>Corpo do artigo.</p>',
    profile: nbr6022,
    meta: DEFAULT_ACADEMIC_META(),
    citationStyle: 'abnt-2023',
    citations: SAMPLE_REFS,
  });
  assert.ok(latex.tex.includes('{article}'));
  assert.ok(latex.tex.includes('\\section{Introdução}'));
  assert.equal(latex.tex.includes('\\maketitle'), false);
});
