import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { JSDOM } from 'jsdom';
import {
  BLOOM_TAXONOMY_LEVELS,
  BUILT_IN_PROFILES,
  CITATION_STYLES_META,
  CSL_ITEM_TYPES_META,
  DEFAULT_JURY_RUBRICS,
  DEFAULT_ACADEMIC_META,
  DEFAULT_TIMELINE_STAGES,
  verifyAllCatalogSourceRefs,
} from '../data/academicCatalog';
import {
  buildResearchTimelineHtml,
  prependBloomVerbToObjective,
  summarizeJuryRubrics,
} from './academicEngine';
import {
  ensureUniqueCiteKey,
  evaluateCrossrefDoiResponse,
  exportBibTeX,
  exportRIS,
  formatBibliographyEntryText,
  formatInlineCitation,
  mapOpenAlexWorkToCsl,
  mapPubMedSummaryToCsl,
  parseBibTeX,
  parseRIS,
} from './citations';
import { importDocxArrayBufferToHtml, parseDocxXmlToHtml } from './docxImport';
import { generateLatexDocument } from './latexExport';
import type { CslItemType, CslReference } from '../types/editor';

(globalThis as any).DOMParser ??= new JSDOM('').window.DOMParser;

const SAMPLE_ARTICLE: CslReference = {
  id: 'ref-sample-1',
  citeKey: 'silva2024',
  type: 'article-journal',
  title: 'Rigor Metodológico na Investigação Empírica',
  containerTitle: 'Revista Lusófona de Metodologia',
  authors: [
    { family: 'Silva', given: 'Ana Maria' },
    { family: 'Costa', given: 'Pedro' },
  ],
  issuedYear: '2024',
  volume: '12',
  issue: '3',
  pages: '45–62',
  doi: '10.1234/rlm.2024.03',
  addedAt: 1700000000000,
};

test('Harvard and MLA citation styles format inline and reference entries accurately', () => {
  assert.ok(CITATION_STYLES_META.some((s) => s.id === 'harvard'));
  assert.ok(CITATION_STYLES_META.some((s) => s.id === 'mla'));
  assert.equal(verifyAllCatalogSourceRefs().valid, true);

  const harvParen = formatInlineCitation(SAMPLE_ARTICLE, {
    style: 'harvard',
    mode: 'parenthetical',
    locator: '45',
  });
  assert.equal(harvParen, '(Silva and Costa, 2024, p. 45)');

  const harvBib = formatBibliographyEntryText(SAMPLE_ARTICLE, 'harvard', 1);
  assert.ok(harvBib.includes('(2024)'));
  assert.ok(harvBib.includes('Available at: https://doi.org/10.1234/rlm.2024.03'));

  const mlaParen = formatInlineCitation(SAMPLE_ARTICLE, {
    style: 'mla',
    mode: 'parenthetical',
    locator: 'p. 45',
  });
  assert.equal(mlaParen, '(Silva and Costa 45)');

  const mlaBib = formatBibliographyEntryText(SAMPLE_ARTICLE, 'mla', 1);
  assert.ok(mlaBib.startsWith('Silva, Ana Maria, and Pedro Costa.'));
  assert.ok(mlaBib.includes('vol. 12, no. 3, 2024, pp. 45–62'));
});

test('PubMed, OpenAlex, and Crossref DOI retraction mappers work deterministically', () => {
  const pubmedRef = mapPubMedSummaryToCsl('34400810', {
    title: 'Systematic reviews in clinical settings.',
    authors: [{ name: 'Page MJ' }, { name: 'Moher D' }],
    pubdate: '2021 Mar',
    fulljournalname: 'BMJ',
    volume: '372',
    pages: 'n71',
    articleids: [{ idtype: 'doi', value: '10.1136/bmj.n71' }],
  });
  assert.ok(pubmedRef);
  assert.equal(pubmedRef.pmid, '34400810');
  assert.equal(pubmedRef.authors[0].family, 'Page');
  assert.equal(pubmedRef.issuedYear, '2021');
  assert.equal(pubmedRef.doi, '10.1136/bmj.n71');

  const oaRef = mapOpenAlexWorkToCsl({
    id: 'https://openalex.org/W2741809807',
    title: 'Open Research Discovery',
    publication_year: 2023,
    doi: 'https://doi.org/10.5555/open.2023',
    is_retracted: true,
    authorships: [{ author: { display_name: 'Helena Martins' } }],
    primary_location: { source: { display_name: 'Science Open' } },
    biblio: { volume: '5', first_page: '10', last_page: '22' },
  });
  assert.ok(oaRef);
  assert.equal(oaRef.retractedWarning, true);
  assert.equal(oaRef.doi, '10.5555/open.2023');
  assert.equal(oaRef.pages, '10–22');

  const validAudit = evaluateCrossrefDoiResponse(true, { DOI: '10.1234/ok' });
  assert.equal(validAudit.status, 'valid');
  assert.equal(validAudit.retracted, false);

  const retractedAudit = evaluateCrossrefDoiResponse(true, {
    'update-to': [{ type: 'retraction', label: 'Retraction Notice' }],
  });
  assert.equal(retractedAudit.status, 'retracted');
  assert.equal(retractedAudit.retracted, true);

  const missingAudit = evaluateCrossrefDoiResponse(false, null);
  assert.equal(missingAudit.status, 'invalid');
});

test('LaTeX exporter generates abnTeX2 and article documents with BibTeX', () => {
  const abntProfile =
    BUILT_IN_PROFILES.find((p) => p.standardFamily === 'abnt2024') || BUILT_IN_PROFILES[0];
  const apaProfile =
    BUILT_IN_PROFILES.find((p) => p.standardFamily === 'apa7') || BUILT_IN_PROFILES[0];

  const html =
    '<h1>Introdução</h1><p>Texto com <strong>ênfase</strong> e <span data-type="citation" data-cite-key="silva2024">(Silva, 2024)</span>.</p>';

  const abntOut = generateLatexDocument({
    title: 'Estudo Académico',
    author: 'Joana Almeida',
    docHtml: html,
    profile: abntProfile,
    meta: { ...DEFAULT_ACADEMIC_META(), abstractPt: 'Resumo teste.', keywords: ['método', 'rigor'] },
    citationStyle: 'abnt-2023',
    citations: [SAMPLE_ARTICLE],
  });
  assert.ok(abntOut.tex.includes('{abntex2}'));
  assert.ok(abntOut.tex.includes('\\chapter{Introdução}'));
  assert.ok(abntOut.tex.includes('\\cite{silva2024}'));
  assert.ok(abntOut.bibtex.includes('@article{silva2024,'));

  const apaOut = generateLatexDocument({
    title: 'Empirical Paper',
    author: 'Joana Almeida',
    docHtml: html,
    profile: apaProfile,
    meta: DEFAULT_ACADEMIC_META(),
    citationStyle: 'apa-7',
    citations: [SAMPLE_ARTICLE],
  });
  assert.ok(apaOut.tex.includes('{article}'));
  assert.ok(apaOut.tex.includes('\\section{Introdução}'));
});

test('DOCX XML and ZIP importer converts headings, styles, lists, and tables to clean HTML', async () => {
  const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
  <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
    <w:body>
      <w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Título Principal</w:t></w:r></w:p>
      <w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Negrito</w:t></w:r><w:r><w:t> e </w:t></w:r><w:r><w:rPr><w:i/></w:rPr><w:t>itálico</w:t></w:r></w:p>
      <w:p><w:pPr><w:numPr><w:numId w:val="1"/></w:numPr></w:pPr><w:r><w:t>Item 1</w:t></w:r></w:p>
      <w:tbl>
        <w:tr><w:tc><w:p><w:r><w:t>Coluna</w:t></w:r></w:p></w:tc></w:tr>
        <w:tr><w:tc><w:p><w:r><w:t>Valor</w:t></w:r></w:p></w:tc></w:tr>
      </w:tbl>
    </w:body>
  </w:document>`;

  const parsed = parseDocxXmlToHtml(xml);
  assert.equal(parsed.title, 'Título Principal');
  assert.ok(parsed.html.includes('<h1>Título Principal</h1>'));
  assert.ok(parsed.html.includes('<strong>Negrito</strong>'));
  assert.ok(parsed.html.includes('<em>itálico</em>'));
  assert.ok(parsed.html.includes('<ul><li><p>Item 1</p></li></ul>'));
  assert.ok(parsed.html.includes('<table><thead><tr><th><p>Coluna</p></th></tr></thead><tbody><tr><td><p>Valor</p></td></tr></tbody></table>'));

  const zip = new JSZip();
  zip.file('word/document.xml', xml);
  const buf = await zip.generateAsync({ type: 'arraybuffer' });
  const zipRes = await importDocxArrayBufferToHtml(buf);
  assert.equal(zipRes.title, 'Título Principal');
});

test('Bloom verb helper, Research Timeline HTML builder, and Jury Rubrics summary work cleanly', () => {
  assert.ok(BLOOM_TAXONOMY_LEVELS.length >= 6);
  assert.equal(prependBloomVerbToObjective('Analisar', ''), 'Analisar ');
  assert.equal(
    prependBloomVerbToObjective('Avaliar', 'Identificar os fatores críticos'),
    'Avaliar os fatores críticos'
  );
  assert.equal(
    prependBloomVerbToObjective('Comparar', 'os resultados experimentais'),
    'Comparar os resultados experimentais'
  );

  const timelineHtml = buildResearchTimelineHtml(DEFAULT_TIMELINE_STAGES);
  assert.ok(timelineHtml.includes('data-caption="Cronograma de execução da investigação"'));
  assert.ok(timelineHtml.includes('Revisão de literatura'));

  const summary = summarizeJuryRubrics([
    { ...DEFAULT_JURY_RUBRICS[0], status: 'atendido' },
    { ...DEFAULT_JURY_RUBRICS[1], status: 'parcial' },
    { ...DEFAULT_JURY_RUBRICS[2], status: 'pendente' },
    { ...DEFAULT_JURY_RUBRICS[3], status: 'pendente' },
  ]);
  assert.equal(summary.total, 4);
  assert.equal(summary.atendido, 1);
  assert.equal(summary.parcial, 1);
  assert.equal(summary.pendente, 2);
  assert.equal(summary.readinessPct, 38);
});

test('expanded bibliographic work types (newspaper, magazine, chapter, patent, software, etc.) format cleanly and round-trip via BibTeX/RIS', () => {
  const expectedTypes: CslItemType[] = [
    'article-journal',
    'article-newspaper',
    'article-magazine',
    'book',
    'chapter',
    'entry-encyclopedia',
    'paper-conference',
    'thesis',
    'report',
    'preprint',
    'webpage',
    'motion_picture',
    'interview',
    'legislation',
    'patent',
    'software',
  ];
  assert.deepEqual(
    CSL_ITEM_TYPES_META.map((m) => m.id),
    expectedTypes
  );

  const newspaperRef: CslReference = {
    id: 'ref-news-1',
    citeKey: 'tavares2026',
    type: 'article-newspaper',
    title: 'As novas prioridades da ciência aberta em Portugal',
    containerTitle: 'Público',
    section: 'Ciência',
    authors: [{ family: 'Tavares', given: 'Ana' }],
    issuedYear: '2026',
    edition: '14 mar. 2026',
    publisherPlace: 'Lisboa',
    pages: '12–13',
    url: 'https://www.publico.pt/ciencia-aberta',
    accessedDate: '20 mar. 2026',
    addedAt: 1700000001000,
  };

  const chapterRef: CslReference = {
    id: 'ref-chap-1',
    citeKey: 'ferreira2025',
    type: 'chapter',
    title: 'Escrita académica assistida',
    containerTitle: 'Manual de Metodologia Digital',
    editors: 'Oliveira, Maria (Org.)',
    authors: [{ family: 'Ferreira', given: 'Rui' }],
    issuedYear: '2025',
    publisher: 'Almedina',
    publisherPlace: 'Coimbra',
    pages: '45–72',
    addedAt: 1700000002000,
  };

  const softwareRef: CslReference = {
    id: 'ref-sw-1',
    citeKey: 'rcore2025',
    type: 'software',
    title: 'R: A Language and Environment for Statistical Computing',
    authors: [{ family: 'R Core Team', given: '', literal: 'R Core Team' }],
    issuedYear: '2025',
    edition: 'Versão 4.4.0 [Software]',
    publisher: 'R Foundation for Statistical Computing',
    url: 'https://www.r-project.org/',
    addedAt: 1700000003000,
  };

  const patentRef: CslReference = {
    id: 'ref-pat-1',
    citeKey: 'lopes2024',
    type: 'patent',
    title: 'Sistema ótico de calibração portátil',
    authors: [{ family: 'Lopes', given: 'André' }],
    issuedYear: '2024',
    publisher: 'INPI',
    issue: 'PT118420B',
    addedAt: 1700000004000,
  };

  for (const style of [
    'apa-7',
    'abnt-2023',
    'np-iso-690-2024',
    'harvard',
    'mla',
    'vancouver',
    'ieee',
    'chicago',
  ] as const) {
    for (const ref of [newspaperRef, chapterRef, softwareRef, patentRef]) {
      const txt = formatBibliographyEntryText(ref, style, 1);
      assert.ok(txt.length > 15, `Formatted entry should be non-empty for ${ref.type} in ${style}`);
      assert.equal(txt.includes('..'), false, `Double dot found for ${ref.type} in ${style}: ${txt}`);
    }
  }

  const abntNews = formatBibliographyEntryText(newspaperRef, 'abnt-2023', 1);
  assert.ok(abntNews.includes('Público'), abntNews);
  assert.ok(abntNews.includes('Acesso em: 20 mar. 2026'), abntNews);

  const apaChapter = formatBibliographyEntryText(chapterRef, 'apa-7', 1);
  assert.ok(apaChapter.includes('Em Oliveira, Maria (Org.), Manual de Metodologia Digital'), apaChapter);

  // RIS round-trip for newspaper, patent, software
  const risOut = exportRIS([newspaperRef, softwareRef, patentRef]);
  assert.ok(risOut.includes('TY  - NEWS'));
  assert.ok(risOut.includes('TY  - COMP'));
  assert.ok(risOut.includes('TY  - PAT'));
  const risParsed = parseRIS(risOut);
  assert.equal(risParsed.length, 3);
  assert.equal(risParsed[0].type, 'article-newspaper');
  assert.equal(risParsed[1].type, 'software');
  assert.equal(risParsed[2].type, 'patent');

  // BibTeX round-trip for software, patent, encyclopedia
  const encycRef: CslReference = {
    id: 'ref-enc-1',
    citeKey: 'blackburn2024',
    type: 'entry-encyclopedia',
    title: 'Epistemology',
    containerTitle: 'Stanford Encyclopedia of Philosophy',
    authors: [{ family: 'Blackburn', given: 'Simon' }],
    issuedYear: '2024',
    addedAt: 1700000005000,
  };
  const bibOut = exportBibTeX([softwareRef, patentRef, encycRef]);
  const bibParsed = parseBibTeX(bibOut);
  assert.equal(bibParsed.length, 3);
  assert.equal(bibParsed[0].type, 'software');
  assert.equal(bibParsed[1].type, 'patent');
  assert.equal(bibParsed[2].type, 'entry-encyclopedia');

  // Unique citeKey enforcement (editing self keeps own key, adding duplicate gets suffix)
  const lib = [newspaperRef, chapterRef];
  assert.equal(ensureUniqueCiteKey('tavares2026', lib), 'tavares2026a');
  assert.equal(ensureUniqueCiteKey('tavares2026', lib, newspaperRef.id), 'tavares2026');
});

