import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDefaultHeaderLines,
  resolveCoverAuthorDisplay,
  resolveCoverHeaderConfig,
  resolveInsigniaConfig,
} from './ondaBHelpers';
import { importProfileAdjustments } from './ondaAHelpers';
import type { InstitutionProfile } from '../types/editor';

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
      citation: 'Teste Unitário Onda B',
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

test('resolveInsigniaConfig falls back to base height and clamps independent overrides', () => {
  const baseProfile = makeProfile({
    cover: {
      ...makeProfile().cover,
      insigniaHeightCm: 2.2,
    },
  });
  assert.deepEqual(resolveInsigniaConfig(baseProfile.cover), {
    countryHeightCm: 2.2,
    institutionHeightCm: 2.2,
    gapCm: 0.35,
  });

  const customProfile = makeProfile({
    cover: {
      ...makeProfile().cover,
      insigniaHeightCm: 1.8,
      countryInsigniaHeightCm: 2.75,
      institutionInsigniaHeightCm: 0.1, // below 0.6 min
      insigniaGapCm: 9, // above 3 max
    },
  });
  assert.deepEqual(resolveInsigniaConfig(customProfile.cover), {
    countryHeightCm: 2.75,
    institutionHeightCm: 0.6,
    gapCm: 3,
  });
});

test('buildDefaultHeaderLines trims whitespace and drops empty lines', () => {
  assert.deepEqual(
    buildDefaultHeaderLines({
      institution: '  Universidade Agostinho Neto  ',
      faculty: '',
      department: '   ',
      course: 'Licenciatura em Direito',
    }),
    ['Universidade Agostinho Neto', 'Licenciatura em Direito']
  );
});

test('resolveCoverHeaderConfig uses layout defaults, custom lines, maxLines truncation, and clamping', () => {
  const meta = {
    institution: 'Universidade Católica de Angola',
    faculty: 'Faculdade de Direito',
    department: 'Departamento de Ciências Jurídicas',
    course: 'Mestrado em Direito',
  };

  const stacked = resolveCoverHeaderConfig(makeProfile(), meta);
  assert.equal(stacked.align, 'center');
  assert.equal(stacked.uppercase, true);
  assert.equal(stacked.maxLines, 4);
  assert.equal(stacked.showAuthorOnCover, true);
  assert.equal(stacked.fontSizePt, 12);
  assert.equal(stacked.authorFontSizePt, 12);
  assert.equal(stacked.lines.length, 4);

  const hybrid = resolveCoverHeaderConfig(
    makeProfile({
      cover: {
        ...makeProfile().cover,
        insigniaLayout: 'national-center-inst-left',
      },
    }),
    meta
  );
  assert.equal(hybrid.align, 'left');

  const custom = resolveCoverHeaderConfig(
    makeProfile({
      cover: {
        ...makeProfile().cover,
        insigniaLayout: 'national-center-inst-left',
        headerAlign: 'right',
        headerTopOffsetCm: 10,
        headerFontSizePt: 40,
        headerLineSpacing: 0.2,
        headerUppercase: false,
        headerMaxLines: 2,
        headerCustomLines: 'Linha 1\r\n\r\n  Linha 2  \nLinha 3',
        showAuthorOnCover: false,
        authorFontSizePt: 5,
      },
    }),
    meta
  );
  assert.equal(custom.align, 'right');
  assert.equal(custom.topOffsetCm, 6);
  assert.equal(custom.fontSizePt, 24);
  assert.equal(custom.lineSpacing, 0.9);
  assert.equal(custom.uppercase, false);
  assert.equal(custom.maxLines, 2);
  assert.deepEqual(custom.lines, ['Linha 1', 'Linha 2']);
  assert.equal(custom.showAuthorOnCover, false);
  assert.equal(custom.authorFontSizePt, 8);
});

test('resolveCoverAuthorDisplay trims author name and uses fallback when blank', () => {
  assert.equal(resolveCoverAuthorDisplay('  Ana Paula Silva  '), 'Ana Paula Silva');
  assert.equal(resolveCoverAuthorDisplay('   '), 'Autor(a)');
  assert.equal(resolveCoverAuthorDisplay(undefined, 'Sem autor'), 'Sem autor');
});

test('importProfileAdjustments cover scope copies all Onda B cover and insignia fields', () => {
  const target = makeProfile({ id: 'dst', name: 'Destino', shortName: 'DST', isBuiltIn: false });
  const source = makeProfile({
    id: 'src',
    name: 'Origem',
    shortName: 'ORG',
    isBuiltIn: true,
    cover: {
      ...makeProfile().cover,
      insigniaLayout: 'national-center-inst-left',
      countryInsigniaHeightCm: 2.3,
      institutionInsigniaHeightCm: 1.9,
      insigniaGapCm: 0.55,
      headerTopOffsetCm: 1.2,
      headerAlign: 'left',
      headerFontSizePt: 11,
      headerLineSpacing: 1.25,
      headerUppercase: false,
      headerCustomLines: 'República de Angola\nUniversidade X',
      headerMaxLines: 5,
      showAuthorOnCover: false,
      authorFontSizePt: 13.5,
    },
  });

  const merged = importProfileAdjustments(target, source, 'cover');
  assert.equal(merged.id, 'dst');
  assert.equal(merged.shortName, 'DST');
  assert.equal(merged.cover.insigniaLayout, 'national-center-inst-left');
  assert.equal(merged.cover.countryInsigniaHeightCm, 2.3);
  assert.equal(merged.cover.institutionInsigniaHeightCm, 1.9);
  assert.equal(merged.cover.insigniaGapCm, 0.55);
  assert.equal(merged.cover.headerTopOffsetCm, 1.2);
  assert.equal(merged.cover.headerAlign, 'left');
  assert.equal(merged.cover.headerFontSizePt, 11);
  assert.equal(merged.cover.headerLineSpacing, 1.25);
  assert.equal(merged.cover.headerUppercase, false);
  assert.equal(merged.cover.headerCustomLines, 'República de Angola\nUniversidade X');
  assert.equal(merged.cover.headerMaxLines, 5);
  assert.equal(merged.cover.showAuthorOnCover, false);
  assert.equal(merged.cover.authorFontSizePt, 13.5);
});
