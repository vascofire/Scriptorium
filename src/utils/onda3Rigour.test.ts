import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeConcision,
  auditDocumentRigour,
  buildTheoreticalChapterDraft,
  CREATIVE_COMMONS_LICENSES,
  formatApudCitation,
  PLAGIARISM_TYPES_GUIDE,
} from './onda3Rigour';

describe('formatApudCitation', () => {
  it('formats ABNT 2023 parenthetical apud with title case (no ALL CAPS)', () => {
    const res = formatApudCitation({
      originalAuthor: 'Cunha',
      originalYear: '2019',
      originalPage: '96',
      sourceAuthor: 'Oliveira',
      sourceYear: '2020',
      sourcePage: '15',
      styleId: 'abnt-2023',
      mode: 'parenthetical',
      kind: 'direct',
    });
    assert.equal(res.ready, true);
    assert.equal(res.formatted, '(Cunha, 2019, p. 96 apud Oliveira, 2020, p. 15)');
    assert.equal(res.missingPageWarning, null);
  });

  it('formats ABNT 2002 legacy parenthetical apud in ALL CAPS', () => {
    const res = formatApudCitation({
      originalAuthor: 'cunha',
      originalYear: '2019',
      sourceAuthor: 'oliveira',
      sourceYear: '2020',
      styleId: 'abnt-2002',
      mode: 'parenthetical',
      kind: 'indirect',
    });
    assert.equal(res.formatted, '(CUNHA, 2019 apud OLIVEIRA, 2020)');
  });

  it('formats APA 7 narrative secondary citation with "como citado em"', () => {
    const res = formatApudCitation({
      originalAuthor: 'Cunha',
      originalYear: '2019',
      sourceAuthor: 'Oliveira',
      sourceYear: '2020',
      styleId: 'apa-7',
      mode: 'narrative',
      kind: 'indirect',
    });
    assert.equal(res.formatted, 'Cunha (2019, como citado em Oliveira, 2020)');
  });

  it('warns when direct quote with apud is missing page numbers', () => {
    const res = formatApudCitation({
      originalAuthor: 'Silva',
      originalYear: '2018',
      sourceAuthor: 'Costa',
      sourceYear: '2021',
      styleId: 'abnt-2023',
      mode: 'parenthetical',
      kind: 'direct',
    });
    assert.ok(res.missingPageWarning && res.missingPageWarning.length > 10);
  });
});

describe('auditDocumentRigour', () => {
  it('flags orphan citations and excludes bibliography section from body count', () => {
    const html = `
      <h1>Introdução</h1>
      <p>As cidades enfrentam desafios complexos de mobilidade urbana e coesão social em múltiplos territórios metropolitanos contemporâneos (Ascher, 2010).</p>
      <p>A mobilidade é vital para a cidade viva. Em contrapartida, o atraso estrutural em infraestruturas de transporte coletivo e equipamentos básicos gera isolamento e desigualdade persistente nas periferias urbanas, exigindo respostas integradas (Harvey et al., 2022).</p>
      <h1>Referências</h1>
      <p>Ascher, F. (2010). Os novos princípios do urbanismo.</p>
    `;
    const report = auditDocumentRigour(html, 2);
    assert.equal(report.orphanCitations.length, 1);
    assert.equal(report.orphanCitations[0].paragraphIndex, 0);
    assert.equal(report.readingRatioStatus, 'draft-short');
  });

  it('warns when reading density is below 5 sources per 1,000 words', () => {
    const fillerSentence = 'Este parágrafo analisa evidências empíricas sobre planeamento urbano sustentável e coesão territorial nas regiões metropolitanas. ';
    const longPara = `<p>${fillerSentence.repeat(30)}</p>`; // ~420 words
    const report = auditDocumentRigour(longPara, 1);
    assert.equal(report.readingRatioStatus, 'low');
    assert.ok(report.recommendedRefsMin >= 2);
  });

  it('warns when 3 or more apud occurrences appear in prose', () => {
    const html = `<p>Ideia um (A, 2010 apud B, 2020). Ideia dois (C, 2011 apud D, 2021). Ideia três (E, 2012 apud F, 2022).</p>`;
    const report = auditDocumentRigour(html, 3);
    assert.equal(report.apudCount, 3);
    assert.ok(report.apudWarning !== null);
  });
});

describe('analyzeConcision', () => {
  it('detects Portuguese academic fillers and computes -15% to -25% target', () => {
    const res = analyzeConcision(
      'É importante destacar que, a fim de que o estudo avance, com o objetivo de reduzir custos por meio de novas práticas, vale ressaltar que houve melhora.'
    );
    assert.equal(res.status, 'trimmable');
    assert.ok(res.fillers.length >= 4);
    assert.ok(res.savedWords >= 8);
    assert.ok(res.targetMinWords < res.targetMaxWords);
    assert.ok(res.tightenedWordCount < res.wordCount);
  });
});

describe('buildTheoreticalChapterDraft & reference guides', () => {
  it('generates 4 dialectical blocks and validates CC & plagiarism catalog sizes', () => {
    const draft = buildTheoreticalChapterDraft({
      concept: 'Mobilidade Ativa',
      authorA: 'Gehl (2013)',
      authorB: 'Ascher (2010)',
    });
    assert.equal(draft.ready, true);
    assert.equal(draft.previewBlocks.length, 4);
    assert.ok(draft.html.includes('<h2>Mobilidade Ativa</h2>'));
    assert.ok(draft.html.includes('Gehl (2013)'));
    assert.ok(draft.html.includes('Ascher (2010)'));
    assert.equal(PLAGIARISM_TYPES_GUIDE.length, 3);
    assert.equal(CREATIVE_COMMONS_LICENSES.length, 6);
  });
});
