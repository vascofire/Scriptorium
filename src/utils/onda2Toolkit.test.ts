import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeParagraphTsac,
  buildJustificationDraft,
  buildManziniTranscriptionTableHtml,
  calculateSampleSize,
  checkSectionVerbTense,
  compareParaphraseSimilarity,
  extractHypothesisVariables,
} from './onda2Toolkit';

test('analyzeParagraphTsac detects complete 4-block paragraph', () => {
  const paragraph =
    'O planeamento urbano integrado reduz significativamente as desigualdades de mobilidade nas metrópoles. ' +
    'Segundo Gehl (2013, p. 21), a cidade viva depende de prioridade efetiva para o transporte coletivo e espaços públicos. ' +
    'Nesse sentido, essa evidência indica que obras viárias isoladas não resolvem a exclusão territorial dos bairros periféricos. ' +
    'Portanto, reforça-se a necessidade de políticas contínuas que articulem habitação e deslocamento.';

  const res = analyzeParagraphTsac(paragraph);
  assert.equal(res.presentCount, 4);
  assert.equal(res.summaryStatus, 'strong');
  assert.equal(res.mosaicWarning, null);
  assert.equal(res.topicClicheWarning, null);
});

test('analyzeParagraphTsac flags mosaic citation collage and cliché opener', () => {
  const mosaic =
    'Nos dias atuais, conforme Bauman (1999, p. 155), "a identidade deixou de ser projeto rígido e passou a ser tarefa líquida". ' +
    'Segundo Lipovetsky (2004, p. 23), "os freios institucionais desapareceram dando lugar ao consumo imediato".';
  const res = analyzeParagraphTsac(mosaic);
  assert.ok(res.topicClicheWarning, 'should flag Nos dias atuais');
  assert.ok(res.mosaicWarning, 'should flag mosaic warning');
  assert.equal(res.summaryStatus, 'mosaic');
});

test('checkSectionVerbTense flags future tense in completed methodology and passes past tense', () => {
  const bad = checkSectionVerbTense(
    'metodologia',
    'Os questionários serão aplicados em três escolas e os dados serão analisados no software.'
  );
  assert.equal(bad.status, 'check');
  assert.ok(bad.flaggedExamples.length >= 1);

  const good = checkSectionVerbTense(
    'metodologia',
    'Os questionários foram aplicados em três escolas e os dados analisaram-se por regressão.'
  );
  assert.equal(good.status, 'ok');

  const concl = checkSectionVerbTense('conclusao', 'Conclui-se que a intervenção melhora a adesão.');
  assert.equal(concl.status, 'ok');
});

test('calculateSampleSize computes exact Cochran finite and infinite samples', () => {
  const inf = calculateSampleSize({
    populationSize: null,
    confidenceLevel: 95,
    marginOfErrorPct: 5,
    proportionPct: 50,
  });
  assert.equal(inf.valid, true);
  assert.equal(inf.isFinite, false);
  assert.equal(inf.sampleSize, 385);

  const fin = calculateSampleSize({
    populationSize: 1000,
    confidenceLevel: 95,
    marginOfErrorPct: 5,
    proportionPct: 50,
  });
  assert.equal(fin.valid, true);
  assert.equal(fin.isFinite, true);
  assert.equal(fin.sampleSize, 278);

  const bad = calculateSampleSize({
    populationSize: 1000,
    confidenceLevel: 95,
    marginOfErrorPct: 0,
  });
  assert.equal(bad.valid, false);
});

test('buildManziniTranscriptionTableHtml includes anonymization and symbols', () => {
  const html = buildManziniTranscriptionTableHtml();
  assert.ok(html.includes('Quadro de Convenções de Transcrição'));
  assert.ok(html.includes('P1, P2, P3'));
  assert.ok(html.includes('(inaudível)'));
  assert.ok(html.includes('(( ))'));
});

test('buildJustificationDraft combines 4 parts and handles optional base', () => {
  const incomplete = buildJustificationDraft({
    whyProblem: 'retenção escolar',
    whatProposal: '',
    whoBenefits: 'escolas públicas',
  });
  assert.equal(incomplete.ready, false);

  const full = buildJustificationDraft({
    whyProblem: 'evasão no primeiro ano',
    whatProposal: 'análise dos fatores de apoio tutorial',
    whoBenefits: 'gestores universitários e estudantes',
    theoreticalBase: 'teoria de integração académica',
  });
  assert.equal(full.ready, true);
  assert.ok(full.text.includes('evasão no primeiro ano'));
  assert.ok(full.text.includes('teoria de integração académica'));
});

test('extractHypothesisVariables identifies VI/VD and relaxes for qualitative studies', () => {
  const quantOk = extractHypothesisVariables(
    'A exposição excessiva às telas aumenta a fadiga visual em estudantes universitários.',
    'survey'
  );
  assert.equal(quantOk.status, 'ok');
  assert.equal(quantOk.hasRelationPattern, true);
  assert.ok(quantOk.independentCandidate?.includes('exposição'));
  assert.ok(quantOk.dependentCandidate?.includes('fadiga visual'));

  const quantWeak = extractHypothesisVariables(
    'Os estudantes gostam muito de tecnologia nas aulas.',
    'experimental'
  );
  assert.equal(quantWeak.status, 'check');

  const qual = extractHypothesisVariables(
    'As práticas locais moldam sentidos comunitários distintos.',
    'qualitativa'
  );
  assert.equal(qual.status, 'optional');
});

test('compareParaphraseSimilarity distinguishes copy vs genuine paraphrase', () => {
  const src =
    'A urbanização acelerada nas grandes metrópoles contemporâneas amplia o contraste socioespacial entre o centro equipado e as periferias vulneráveis.';

  const copied =
    'Observamos que a urbanização acelerada nas grandes metrópoles contemporâneas amplia o contraste socioespacial entre o centro.';
  const highRes = compareParaphraseSimilarity(src, copied);
  assert.equal(highRes.riskLevel, 'high');
  assert.ok(highRes.longestSharedWords >= 7);

  const rewritten =
    'Cidades que crescem rapidamente tendem a concentrar infraestrutura nas zonas centrais, deixando áreas afastadas com menos serviços públicos.';
  const lowRes = compareParaphraseSimilarity(src, rewritten);
  assert.equal(lowRes.riskLevel, 'low');
  assert.ok(lowRes.trigramOverlapPct < 25);
});
