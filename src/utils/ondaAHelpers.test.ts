import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOoxmlCachedTocEntriesXml,
  buildTitlePageNoteText,
  estimateTocPageNumbers,
  importProfileAdjustments,
  injectCachedTocIntoDocumentXml,
  resolveIncludeTitlePage,
  resolveLongQuoteStyle,
  resolveTitlePageNoteLayout,
  resolveTocLabel,
} from './ondaAHelpers';
import { applyAcademicStyleToProfile } from './projectStorage';
import type { AcademicStylePreset, InstitutionProfile } from '../types/editor';

function makeProfile(overrides: Partial<InstitutionProfile> = {}): InstitutionProfile {
  return {
    id: overrides.id ?? 'p-target',
    name: overrides.name ?? 'Perfil Alvo',
    shortName: overrides.shortName ?? 'Alvo',
    standardFamily: overrides.standardFamily ?? 'abnt2024',
    defaultCitationStyle: overrides.defaultCitationStyle ?? 'abnt-2023',
    isBuiltIn: overrides.isBuiltIn ?? false,
    sourceRef: overrides.sourceRef ?? {
      id: 'src-test',
      type: 'norma',
      citation: 'Teste Unitário',
      status: 'verificado',
    },
    page: {
      size: 'A4',
      marginTopCm: 3,
      marginBottomCm: 2,
      marginLeftCm: 3,
      marginRightCm: 2,
      ...(overrides.page || {}),
    },
    typography: {
      fontFamily: 'Times New Roman',
      headingFontFamily: 'Times New Roman',
      fontSizePt: 12,
      lineSpacing: 1.5,
      firstLineIndentCm: 1.25,
      longQuoteIndentCm: 4,
      longQuoteSizePt: 10,
      longQuoteLineSpacing: 1.0,
      paragraphSpaceAfterPt: 0,
      ...(overrides.typography || {}),
    },
    headings: {
      numberedSections: true,
      primarySectionNewPage: true,
      h1Centered: false,
      h1Bold: true,
      h1Uppercase: true,
      levelLabel: 'secção',
      ...(overrides.headings || {}),
    },
    pagination: {
      coverNumbered: false,
      preTextualNumbering: 'none',
      bodyStartNumberAtOne: false,
      numberPosition: 'top-right',
      runningHeadMode: 'none',
      runningHeadText: '',
      keepHeadingsWithNext: true,
      widowOrphanControl: true,
      ...(overrides.pagination || {}),
    },
    cover: {
      enabled: true,
      includeApprovalSheet: false,
      includeCatalogCardSpace: false,
      includeAbstract: true,
      includeToc: true,
      includeListOfFigures: false,
      includeListOfTables: false,
      insigniaLayout: 'stacked-center',
      insigniaHeightCm: 1.8,
      upperGapCm: 0.4,
      titleGapCm: 1.6,
      ...(overrides.cover || {}),
    },
  };
}

test('resolveIncludeTitlePage respects explicit flag and falls back to legacy flags', () => {
  assert.equal(
    resolveIncludeTitlePage({
      includeApprovalSheet: false,
      includeCatalogCardSpace: false,
    }),
    false
  );
  assert.equal(
    resolveIncludeTitlePage({
      includeApprovalSheet: true,
      includeCatalogCardSpace: false,
    }),
    true
  );
  assert.equal(
    resolveIncludeTitlePage({
      includeTitlePage: true,
      includeApprovalSheet: false,
      includeCatalogCardSpace: false,
    }),
    true
  );
  assert.equal(
    resolveIncludeTitlePage({
      includeTitlePage: false,
      includeApprovalSheet: true,
      includeCatalogCardSpace: true,
    }),
    false
  );
});

test('resolveTocLabel supports Sumário, Índice, and Índice Geral with uppercase handling', () => {
  const baseUpper = makeProfile({ headings: { ...makeProfile().headings, h1Uppercase: true } });
  const baseNormal = makeProfile({ headings: { ...makeProfile().headings, h1Uppercase: false } });

  assert.equal(resolveTocLabel(baseUpper), 'SUMÁRIO');
  assert.equal(resolveTocLabel(baseNormal), 'Sumário');
  assert.equal(
    resolveTocLabel({ ...baseUpper, cover: { ...baseUpper.cover, tocLabel: 'Índice' } }),
    'ÍNDICE'
  );
  assert.equal(
    resolveTocLabel({ ...baseNormal, cover: { ...baseNormal.cover, tocLabel: 'Índice Geral' } }),
    'Índice Geral'
  );
  assert.equal(resolveTocLabel(baseNormal, { uiLocale: 'en' }), 'Table of Contents');
});

test('buildTitlePageNoteText prefers custom natureNote and otherwise builds institutional sentence', () => {
  const auto = buildTitlePageNoteText({
    degree: 'Mestrado',
    course: 'Educação',
    institution: 'Universidade Agostinho Neto',
    advisor: 'Prof. Dr. Silva',
    coAdvisor: 'Dra. Costa',
    natureNote: '',
  });
  assert.match(auto, /Mestrado em Educação/);
  assert.match(auto, /Universidade Agostinho Neto/);
  assert.match(auto, /Prof\. Dr\. Silva/);
  assert.match(auto, /Dra\. Costa/);

  const custom = buildTitlePageNoteText({
    degree: 'Licenciatura',
    course: 'Direito',
    institution: 'ISP',
    advisor: '',
    coAdvisor: '',
    natureNote: 'Monografia submetida para obtenção do grau de Licenciado.',
  });
  assert.equal(custom, 'Monografia submetida para obtenção do grau de Licenciado.');
});

test('resolveTitlePageNoteLayout clamps values and provides sensible defaults', () => {
  const def = resolveTitlePageNoteLayout(makeProfile());
  assert.equal(def.align, 'right');
  assert.equal(def.indentCm, 7.5);
  assert.equal(def.fontSizePt, 11);

  const centered = resolveTitlePageNoteLayout(
    makeProfile({
      cover: {
        ...makeProfile().cover,
        titlePageNoteAlign: 'center',
        titlePageNoteWidthPct: 120,
        titlePageNoteIndentCm: -5,
        titlePageNoteFontSizePt: 10.5,
        titlePageNoteLineSpacing: 1.25,
      },
    })
  );
  assert.equal(centered.align, 'center');
  assert.equal(centered.widthPct, 100);
  assert.equal(centered.indentCm, 0);
  assert.equal(centered.fontSizePt, 10.5);
  assert.equal(centered.lineSpacing, 1.25);
});

test('resolveLongQuoteStyle clamps and preserves custom properties', () => {
  const q = resolveLongQuoteStyle({
    ...makeProfile().typography,
    longQuoteSizePt: 10,
    longQuoteIndentCm: 4,
    longQuoteRightIndentCm: 1.2,
    longQuoteLineSpacing: 1.0,
    longQuoteAlign: 'justify',
    longQuoteSpaceBeforePt: 8,
    longQuoteSpaceAfterPt: 10,
  });
  assert.deepEqual(q, {
    sizePt: 10,
    indentCm: 4,
    rightIndentCm: 1.2,
    lineSpacing: 1,
    align: 'justify',
    spaceBeforePt: 8,
    spaceAfterPt: 10,
  });
});

test('importProfileAdjustments copies scoped sections while preserving target identity', () => {
  const target = makeProfile({ id: 'custom-1', name: 'Meu Perfil', shortName: 'Meu', isBuiltIn: false });
  const source = makeProfile({
    id: 'src-1',
    name: 'Fonte',
    shortName: 'FNT',
    isBuiltIn: true,
    cover: {
      ...makeProfile().cover,
      tocLabel: 'Índice',
      includeTitlePage: true,
      titlePageNoteAlign: 'center',
      titlePageNoteWidthPct: 72,
      insigniaLayout: 'split-top',
    },
    page: {
      size: 'Letter',
      marginTopCm: 2.54,
      marginBottomCm: 2.54,
      marginLeftCm: 2.54,
      marginRightCm: 2.54,
    },
    typography: {
      ...makeProfile().typography,
      longQuoteSizePt: 9.5,
      longQuoteIndentCm: 3.5,
      longQuoteRightIndentCm: 0.5,
    },
  });

  const onlyTitlePage = importProfileAdjustments(target, source, 'titlePage');
  assert.equal(onlyTitlePage.id, 'custom-1');
  assert.equal(onlyTitlePage.shortName, 'Meu');
  assert.equal(onlyTitlePage.isBuiltIn, false);
  assert.equal(onlyTitlePage.cover.titlePageNoteAlign, 'center');
  assert.equal(onlyTitlePage.cover.titlePageNoteWidthPct, 72);
  assert.equal(onlyTitlePage.cover.includeTitlePage, true);
  assert.equal(onlyTitlePage.page.size, 'A4');

  const onlyCover = importProfileAdjustments(target, source, 'cover');
  assert.equal(onlyCover.cover.tocLabel, 'Índice');
  assert.equal(onlyCover.cover.insigniaLayout, 'split-top');

  const onlyTypo = importProfileAdjustments(target, source, 'typography');
  assert.equal(onlyTypo.typography.longQuoteSizePt, 9.5);
  assert.equal(onlyTypo.typography.longQuoteRightIndentCm, 0.5);

  const onlyPag = importProfileAdjustments(target, source, 'pagination');
  assert.equal(onlyPag.page.size, 'Letter');
  assert.equal(onlyPag.page.marginLeftCm, 2.54);

  const all = importProfileAdjustments(target, source, 'all');
  assert.equal(all.id, 'custom-1');
  assert.equal(all.cover.tocLabel, 'Índice');
  assert.equal(all.page.size, 'Letter');
  assert.equal(all.typography.longQuoteSizePt, 9.5);
});

test('applyAcademicStyleToProfile preserves longQuote overrides when longQuoteCustomized is true', () => {
  const style: AcademicStylePreset = {
    id: 'style-1',
    name: 'Estilo Base',
    isBuiltIn: true,
    fontFamily: 'Arial',
    lineSpacing: 1.5,
    bodyPt: 12,
    h1Pt: 14,
    h2Pt: 12,
    h3Pt: 12,
    h4Pt: 12,
    coverTitlePt: 16,
    longQuotePt: 11,
    longQuoteIndentCm: 1.27,
    longQuoteLineSpacing: 2.0,
    footnotePt: 10,
    h1Bold: true,
  };

  const lockedProfile = makeProfile({
    typography: {
      ...makeProfile().typography,
      longQuoteCustomized: true,
      longQuoteSizePt: 10,
      longQuoteIndentCm: 4,
      longQuoteRightIndentCm: 0.8,
      longQuoteLineSpacing: 1.0,
      longQuoteAlign: 'justify',
      longQuoteSpaceBeforePt: 6,
      longQuoteSpaceAfterPt: 6,
    },
  });

  const mergedLocked = applyAcademicStyleToProfile(lockedProfile, style);
  assert.equal(mergedLocked.typography.longQuoteSizePt, 10);
  assert.equal(mergedLocked.typography.longQuoteIndentCm, 4);
  assert.equal(mergedLocked.typography.longQuoteRightIndentCm, 0.8);
  assert.equal(mergedLocked.typography.longQuoteLineSpacing, 1.0);
  assert.equal(mergedLocked.typography.fontFamily, 'Arial');

  const unlockedProfile = makeProfile({
    typography: { ...makeProfile().typography, longQuoteCustomized: false },
  });
  const mergedUnlocked = applyAcademicStyleToProfile(unlockedProfile, style);
  assert.equal(mergedUnlocked.typography.longQuoteSizePt, 11);
  assert.equal(mergedUnlocked.typography.longQuoteIndentCm, 1.27);
  assert.equal(mergedUnlocked.typography.longQuoteLineSpacing, 2.0);
});

test('estimateTocPageNumbers and injectCachedTocIntoDocumentXml populate TOC field with dot leaders and page numbers', () => {
  const entries = [
    { index: 0, level: 1, title: 'INTRODUÇÃO', numberLabel: '1', approxCharsBefore: 0 },
    { index: 1, level: 2, title: 'Objetivos', numberLabel: '1.1', approxCharsBefore: 1200 },
    { index: 2, level: 1, title: 'METODOLOGIA', numberLabel: '2', approxCharsBefore: 3600 },
  ];
  const map = estimateTocPageNumbers(entries, {
    bodyStartPage: 5,
    charsPerPage: 2000,
    primarySectionNewPage: true,
  });
  assert.equal(map[0], '5');
  assert.equal(map[1], '5');
  assert.ok(Number(map[2]) >= 6);

  const cached = entries.map((e) => ({ ...e, pageLabel: map[e.index], bookmarkName: `_Toc_S_${e.index}` }));
  const rowXml = buildOoxmlCachedTocEntriesXml(cached, {
    fontFamily: 'Times New Roman',
    fontSizePt: 12,
    contentWidthTwips: 9072,
  });
  assert.match(rowXml, /w:leader="dot"/);
  assert.match(rowXml, /PAGEREF _Toc_S_0/);
  assert.match(rowXml, /1 INTRODUÇÃO/);
  assert.match(rowXml, />5<\/w:t>/);

  const docXml =
    '<w:document><w:body><w:p><w:r><w:t>__SCRIPTORIUM_TOC_FIELD__</w:t></w:r></w:p></w:body></w:document>';
  const patched = injectCachedTocIntoDocumentXml(docXml, cached, {
    fontFamily: 'Times New Roman',
    fontSizePt: 12,
    contentWidthTwips: 9072,
    placeholderMarker: '__SCRIPTORIUM_TOC_FIELD__',
  });
  assert.ok(!patched.includes('__SCRIPTORIUM_TOC_FIELD__'));
  assert.match(patched, /w:fldCharType="begin" w:dirty="true"/);
  assert.match(patched, /TOC \\o "1-3" \\h \\z \\u/);
  assert.match(patched, /w:fldCharType="separate"/);
  assert.match(patched, /w:fldCharType="end"/);
  assert.match(patched, /PAGEREF _Toc_S_2/);

  // Regression: preserve <w:sectPr> when placeholder is the last paragraph of a section
  const docWithSectPr =
    '<w:document><w:body><w:p><w:pPr><w:sectPr><w:pgNumType w:start="2"/></w:sectPr></w:pPr><w:r><w:t>__SCRIPTORIUM_TOC_FIELD__</w:t></w:r></w:p><w:p><w:r><w:t>Body</w:t></w:r></w:p></w:body></w:document>';
  const patchedSect = injectCachedTocIntoDocumentXml(docWithSectPr, cached, {
    fontFamily: 'Times New Roman',
    fontSizePt: 12,
    contentWidthTwips: 9072,
    placeholderMarker: '__SCRIPTORIUM_TOC_FIELD__',
  });
  assert.match(patchedSect, /<w:p><w:pPr><w:sectPr><w:pgNumType w:start="2"\/><\/w:sectPr><\/w:pPr><w:r>[\s\S]*?fldCharType="end"/);
  assert.ok(patchedSect.indexOf('</w:sectPr>') < patchedSect.indexOf('>Body</w:t>'));
});
