import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import type { CslReference, ReadingNoteCard } from '../types/editor';
import { DEFAULT_ACADEMIC_META, DEFAULT_PROJECT_CONFIG } from '../data/academicCatalog';
import { exportCslJson, exportRIS, parseCslJson, parseRIS } from './citations';
import {
  buildProjectBundleZipBytes,
  createAcademicProjectWorkspace,
  parseProjectBundleZipBytes,
} from './projectStorage';

const SAMPLE_REFS: CslReference[] = [
  {
    id: 'ref-1',
    citeKey: 'swales1990',
    type: 'book',
    title: 'Genre analysis: English in academic and research settings',
    authors: [{ family: 'Swales', given: 'John M.' }],
    issuedYear: '1990',
    publisher: 'Cambridge University Press',
    publisherPlace: 'Cambridge',
    isbn: '978-0521338134',
    addedAt: 1000,
  },
  {
    id: 'ref-2',
    citeKey: 'braun2006',
    type: 'article-journal',
    title: 'Using thematic analysis in psychology',
    authors: [
      { family: 'Braun', given: 'Virginia' },
      { family: 'Clarke', given: 'Victoria' },
    ],
    containerTitle: 'Qualitative Research in Psychology',
    issuedYear: '2006',
    volume: '3',
    issue: '2',
    pages: '77-101',
    doi: '10.1191/1478088706qp063oa',
    url: 'https://doi.org/10.1191/1478088706qp063oa',
    addedAt: 2000,
  },
  {
    id: 'ref-3',
    citeKey: 'abnt2024',
    type: 'report',
    title: 'NBR 14724: Trabalhos acadêmicos',
    authors: [{ family: '', given: '', literal: 'Associação Brasileira de Normas Técnicas' }],
    issuedYear: '2024',
    edition: '4',
    publisher: 'ABNT',
    accessedDate: '2026-12-19',
    addedAt: 3000,
  },
];

test('exportCslJson produces valid CSL-JSON that round-trips cleanly through parseCslJson', () => {
  const json = exportCslJson(SAMPLE_REFS);
  const parsedRaw = JSON.parse(json) as Array<Record<string, unknown>>;
  assert.equal(parsedRaw.length, 3);
  assert.equal(parsedRaw[0]['citation-key'], 'swales1990');
  assert.deepEqual(parsedRaw[0].issued, { 'date-parts': [[1990]] });
  assert.equal(parsedRaw[1].DOI, '10.1191/1478088706qp063oa');
  assert.equal(parsedRaw[2].type, 'report');

  const roundTripped = parseCslJson(json);
  assert.equal(roundTripped.length, 3);
  assert.equal(roundTripped[0].citeKey, 'swales1990');
  assert.equal(roundTripped[0].publisher, 'Cambridge University Press');
  assert.equal(roundTripped[0].isbn, '978-0521338134');
  assert.equal(roundTripped[1].containerTitle, 'Qualitative Research in Psychology');
  assert.equal(roundTripped[1].volume, '3');
  assert.equal(roundTripped[1].issue, '2');
  assert.equal(roundTripped[1].pages, '77-101');
  assert.equal(roundTripped[2].authors[0]?.literal, 'Associação Brasileira de Normas Técnicas');
  assert.equal(roundTripped[2].accessedDate, '2026-12-19');
});

test('exportRIS round-trips bibliographic metadata through parseRIS', () => {
  const ris = exportRIS(SAMPLE_REFS);
  assert.ok(ris.includes('TY  - BOOK'));
  assert.ok(ris.includes('TY  - JOUR'));
  assert.ok(ris.includes('DO  - 10.1191/1478088706qp063oa'));

  const roundTripped = parseRIS(ris);
  assert.equal(roundTripped.length, 3);
  assert.equal(roundTripped[0].type, 'book');
  assert.equal(roundTripped[0].issuedYear, '1990');
  assert.equal(roundTripped[1].containerTitle, 'Qualitative Research in Psychology');
  assert.equal(roundTripped[1].doi, '10.1191/1478088706qp063oa');
});

test('buildProjectBundleZipBytes and parseProjectBundleZipBytes preserve workspace state completely', async () => {
  const cfg = DEFAULT_PROJECT_CONFIG();
  cfg.mode = 'tese-artigos';
  cfg.academicMeta = {
    ...DEFAULT_ACADEMIC_META(),
    advisor: 'Prof.ª Ana Investigadora',
    acronyms: [{ acronym: 'OMS', expansion: 'Organização Mundial da Saúde' }],
  };

  const notes: ReadingNoteCard[] = [
    {
      id: 'n1',
      citeKey: 'swales1990',
      kind: 'parafrase',
      zettelCode: 'Z1',
      title: 'Modelo CARS',
      quoteText: 'A introdução estabelece território, nicho e ocupação.',
      comment: 'Base da secção introdutória.',
      tags: ['introducao', 'cars'],
      linkedNoteIds: ['n2'],
      createdAt: 1000,
    },
    {
      id: 'n2',
      citeKey: 'braun2006',
      kind: 'comentario',
      zettelCode: 'Z1a',
      title: 'Codificação temática',
      quoteText: 'As seis fases apoiam a transparência analítica.',
      comment: 'Usar na metodologia.',
      tags: ['qualitativa'],
      linkedNoteIds: ['n1'],
      createdAt: 2000,
    },
  ];

  const ws = createAcademicProjectWorkspace({
    name: 'Tese Saúde Digital',
    projectConfig: cfg,
    initialSections: [
      {
        title: 'Introdução Geral',
        content: '# Introdução Geral\n\nTexto da introdução.',
        sectionRole: 'front-chapter',
      },
      {
        title: 'Artigo 1 — Revisão',
        content: '# Artigo 1 — Revisão\n\n## Métodos\n\nTexto do artigo.',
        sectionRole: 'article',
        articleMeta: {
          journalTarget: 'Revista Portuguesa de Saúde Pública',
          publicationStatus: 'submetido',
          includeArticleNotice: true,
        },
      },
    ],
    citations: SAMPLE_REFS,
    readingNotes: notes,
    checkedChecklistIds: { 'prisma-1': true },
    checklistSectionLinks: { 'prisma-1': 'Métodos' },
  });

  const { bytes, filename } = await buildProjectBundleZipBytes(ws);
  assert.equal(filename, 'tese-saude-digital.zip');

  const { workspace: imported, warnings } = await parseProjectBundleZipBytes(bytes, filename);
  assert.equal(warnings.length, 0);
  assert.equal(imported.name, 'Tese Saúde Digital');
  assert.equal(imported.projectConfig.mode, 'tese-artigos');
  assert.equal(imported.projectConfig.academicMeta.advisor, 'Prof.ª Ana Investigadora');
  assert.equal(imported.projectConfig.academicMeta.acronyms?.[0]?.acronym, 'OMS');
  assert.equal(imported.sections.length, 2);
  assert.equal(imported.sections[1].sectionRole, 'article');
  assert.equal(
    imported.sections[1].articleMeta?.journalTarget,
    'Revista Portuguesa de Saúde Pública'
  );
  assert.match(imported.sections[1].content, /Texto do artigo/);
  assert.equal(imported.citations.length, 3);
  assert.equal(imported.readingNotes.length, 2);
  assert.deepEqual(imported.readingNotes[0].tags, ['introducao', 'cars']);
  assert.equal(imported.checkedChecklistIds['prisma-1'], true);
  assert.equal(imported.checklistSectionLinks['prisma-1'], 'Métodos');
});

test('parseProjectBundleZipBytes reconstructs sections from raw .md ZIP without manifest and rejects invalid inputs', async () => {
  const plainZip = new JSZip();
  plainZip.file('secoes/01-abertura.md', '# Abertura\n\nParágrafo inicial.');
  plainZip.file('secoes/02-conclusao.md', '# Conclusão\n\nFecho.');
  const plainBytes = await plainZip.generateAsync({ type: 'uint8array' });

  const { workspace, warnings } = await parseProjectBundleZipBytes(plainBytes, 'meu-rascunho.zip');
  assert.ok(warnings.length >= 1);
  assert.equal(workspace.name, 'meu-rascunho');
  assert.equal(workspace.sections.length, 2);
  assert.equal(workspace.sections[0].title, 'Abertura');
  assert.equal(workspace.sections[1].title, 'Conclusão');

  const emptyZip = new JSZip();
  emptyZip.file('notas.txt', 'sem markdown');
  const emptyBytes = await emptyZip.generateAsync({ type: 'uint8array' });
  await assert.rejects(() => parseProjectBundleZipBytes(emptyBytes), /Markdown/i);
  await assert.rejects(() => parseProjectBundleZipBytes(new Uint8Array([1, 2, 3, 4])), /ZIP/i);
});
