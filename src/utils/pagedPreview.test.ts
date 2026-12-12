import assert from 'node:assert/strict';
import test from 'node:test';
import { BUILT_IN_PROFILES } from '../data/academicCatalog';
import {
  buildPagedBlocks,
  buildSheetNumbering,
  extractTopLevelHtmlBlocks,
  getPaperDimensionsPx,
  paginateBlocksToPages,
  toRomanLower,
} from './pagedPreview';

const apaProfile = BUILT_IN_PROFILES.find((p) => p.id === 'apa-7-student') || BUILT_IN_PROFILES[0];
const abntProfile = BUILT_IN_PROFILES.find((p) => p.id === 'abnt-2023') || BUILT_IN_PROFILES[0];

test('extractTopLevelHtmlBlocks splits paragraphs, headings, tables and page breaks intact', () => {
  const html = [
    '<h1>Introdução</h1>',
    '<p>Primeiro parágrafo com <strong>negrito</strong>.</p>',
    '<hr data-type="page-break" class="page-break-marker">',
    '<table><thead><tr><th>A</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table>',
  ].join('\n');

  const blocks = extractTopLevelHtmlBlocks(html);
  assert.equal(blocks.length, 4);
  assert.equal(blocks[0].tagName, 'H1');
  assert.equal(blocks[1].tagName, 'P');
  assert.equal(blocks[2].tagName, 'HR');
  assert.equal(blocks[3].tagName, 'TABLE');
});

test('paginateBlocksToPages splits explicit page breaks and height overflow across pages', () => {
  const blocks = buildPagedBlocks({
    bodyHtml: [
      '<p>Parágrafo um</p>',
      '<hr data-type="page-break">',
      '<p>Parágrafo dois</p>',
      '<p>Parágrafo três</p>',
      '<p>Parágrafo quatro</p>',
    ].join(''),
    contentWidthPx: 560,
    profile: apaProfile,
  });

  const measured: Record<string, number> = {
    'blk-0': 120,
    'blk-2': 250,
    'blk-3': 250,
    'blk-4': 250,
  };

  const pages = paginateBlocksToPages(blocks, 550, measured);
  assert.equal(pages.length, 3);
  assert.deepEqual(
    pages[0].blocks.map((b) => b.id),
    ['blk-0']
  );
  assert.deepEqual(
    pages[1].blocks.map((b) => b.id),
    ['blk-2', 'blk-3']
  );
  assert.deepEqual(
    pages[2].blocks.map((b) => b.id),
    ['blk-4']
  );
});

test('keepHeadingsWithNext pushes orphan heading at bottom of page to next page with its paragraph', () => {
  const blocks = buildPagedBlocks({
    bodyHtml: '<p>Bloco inicial longo</p><h2>Secção Seguinte</h2><p>Corpo da secção</p>',
    contentWidthPx: 560,
    profile: {
      ...apaProfile,
      pagination: { ...apaProfile.pagination, keepHeadingsWithNext: true },
    },
  });

  const measured: Record<string, number> = {
    'blk-0': 470,
    'blk-1': 40,
    'blk-2': 140,
  };

  // Max height 540: blk-0 + blk-1 (510) would fit alone, but blk-1 needs >=72px preview of blk-2 (582 > 540)
  const pages = paginateBlocksToPages(blocks, 540, measured);
  assert.equal(pages.length, 2);
  assert.deepEqual(
    pages[0].blocks.map((b) => b.id),
    ['blk-0']
  );
  assert.deepEqual(
    pages[1].blocks.map((b) => b.id),
    ['blk-1', 'blk-2']
  );
});

test('primarySectionNewPage forces non-first H1 onto a new page', () => {
  const blocks = buildPagedBlocks({
    bodyHtml: '<h1>Capítulo 1</h1><p>Texto 1</p><h1>Capítulo 2</h1><p>Texto 2</p>',
    contentWidthPx: 560,
    profile: {
      ...abntProfile,
      headings: { ...abntProfile.headings, primarySectionNewPage: true },
    },
  });

  const pages = paginateBlocksToPages(blocks, 900, {
    'blk-0': 40,
    'blk-1': 80,
    'blk-2': 40,
    'blk-3': 80,
  });

  assert.equal(pages.length, 2);
  assert.equal(pages[0].blocks[0].tagName, 'H1');
  assert.equal(pages[1].blocks[0].tagName, 'H1');
});

test('buildSheetNumbering formats cover, roman-lower pre-textual, and continuous or reset body numbers', () => {
  assert.equal(toRomanLower(2), 'ii');
  assert.equal(toRomanLower(4), 'iv');

  const abntSheets = buildSheetNumbering({
    hasCover: true,
    hasPreTextual: true,
    bodyPageCount: 2,
    profile: {
      ...abntProfile,
      pagination: {
        ...abntProfile.pagination,
        coverNumbered: false,
        preTextualNumbering: 'roman-lower',
        bodyStartNumberAtOne: false,
      },
    },
    shortTitle: 'TESE',
    docTitle: 'Título',
  });

  assert.deepEqual(
    abntSheets.map((s) => s.pageNumberLabel),
    ['', 'ii', '3', '4']
  );

  const apaSheets = buildSheetNumbering({
    hasCover: true,
    hasPreTextual: false,
    bodyPageCount: 2,
    profile: {
      ...apaProfile,
      pagination: {
        ...apaProfile.pagination,
        coverNumbered: true,
        bodyStartNumberAtOne: true,
        runningHeadMode: 'apa6-prefix',
      },
    },
    shortTitle: 'ARTIGO',
    docTitle: 'Artigo',
  });

  assert.deepEqual(
    apaSheets.map((s) => s.pageNumberLabel),
    ['1', '1', '2']
  );
  assert.equal(apaSheets[0].runningHeadLabel, 'Running head: ARTIGO');
  assert.equal(apaSheets[1].runningHeadLabel, 'ARTIGO');
});

test('getPaperDimensionsPx returns valid A4 vs Letter dimensions', () => {
  const a4 = getPaperDimensionsPx({ ...apaProfile, page: { ...apaProfile.page, size: 'A4' } });
  const letter = getPaperDimensionsPx({ ...apaProfile, page: { ...apaProfile.page, size: 'Letter' } });
  assert.ok(a4.paperHeightPx > letter.paperHeightPx);
  assert.ok(letter.paperWidthPx > a4.paperWidthPx);
  assert.ok(a4.contentWidthPx > 320 && a4.contentHeightPx > 360);
});
