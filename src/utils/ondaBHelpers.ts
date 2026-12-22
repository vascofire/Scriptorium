import type { AcademicMeta, InstitutionProfile } from '../types/editor';

export interface ResolvedInsigniaConfig {
  countryHeightCm: number;
  institutionHeightCm: number;
  gapCm: number;
}

export interface ResolvedCoverHeaderConfig {
  topOffsetCm: number;
  align: 'center' | 'left' | 'right';
  fontSizePt: number;
  lineSpacing: number;
  uppercase: boolean;
  maxLines: number;
  lines: string[];
  showAuthorOnCover: boolean;
  authorFontSizePt: number;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function resolveInsigniaConfig(cover: InstitutionProfile['cover']): ResolvedInsigniaConfig {
  const base = clamp(typeof cover.insigniaHeightCm === 'number' ? cover.insigniaHeightCm : 1.8, 0.6, 6);
  const countryHeightCm = clamp(
    typeof cover.countryInsigniaHeightCm === 'number' ? cover.countryInsigniaHeightCm : base,
    0.6,
    6
  );
  const institutionHeightCm = clamp(
    typeof cover.institutionInsigniaHeightCm === 'number' ? cover.institutionInsigniaHeightCm : base,
    0.6,
    6
  );
  const gapCm = clamp(typeof cover.insigniaGapCm === 'number' ? cover.insigniaGapCm : 0.35, 0, 3);
  return {
    countryHeightCm: Number(countryHeightCm.toFixed(2)),
    institutionHeightCm: Number(institutionHeightCm.toFixed(2)),
    gapCm: Number(gapCm.toFixed(2)),
  };
}

export function buildDefaultHeaderLines(meta: Pick<AcademicMeta, 'institution' | 'faculty' | 'department' | 'course'>): string[] {
  return [meta.institution, meta.faculty, meta.department, meta.course]
    .map((line) => (line || '').trim())
    .filter(Boolean);
}

export function resolveCoverHeaderConfig(
  profile: InstitutionProfile,
  meta: Pick<AcademicMeta, 'institution' | 'faculty' | 'department' | 'course'>
): ResolvedCoverHeaderConfig {
  const { cover, typography } = profile;
  const topOffsetCm = clamp(typeof cover.headerTopOffsetCm === 'number' ? cover.headerTopOffsetCm : 0, 0, 6);
  const align: 'center' | 'left' | 'right' =
    cover.headerAlign === 'left' || cover.headerAlign === 'right' || cover.headerAlign === 'center'
      ? cover.headerAlign
      : cover.insigniaLayout === 'left-header' || cover.insigniaLayout === 'national-center-inst-left'
      ? 'left'
      : 'center';
  const fontSizePt = clamp(
    typeof cover.headerFontSizePt === 'number' ? cover.headerFontSizePt : typography.fontSizePt,
    8,
    24
  );
  const lineSpacing = clamp(
    typeof cover.headerLineSpacing === 'number' ? cover.headerLineSpacing : 1.15,
    0.9,
    2.5
  );
  const uppercase = typeof cover.headerUppercase === 'boolean' ? cover.headerUppercase : true;
  const maxLines = Math.round(clamp(typeof cover.headerMaxLines === 'number' ? cover.headerMaxLines : 4, 1, 8));

  const customRaw = (cover.headerCustomLines || '').trim();
  const baseLines = customRaw
    ? customRaw
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
    : buildDefaultHeaderLines(meta);

  const lines = baseLines.slice(0, maxLines);
  const showAuthorOnCover = cover.showAuthorOnCover !== false;
  const authorFontSizePt = clamp(
    typeof cover.authorFontSizePt === 'number' ? cover.authorFontSizePt : typography.fontSizePt,
    8,
    24
  );

  return {
    topOffsetCm: Number(topOffsetCm.toFixed(2)),
    align,
    fontSizePt: Number(fontSizePt.toFixed(1)),
    lineSpacing: Number(lineSpacing.toFixed(2)),
    uppercase,
    maxLines,
    lines,
    showAuthorOnCover,
    authorFontSizePt: Number(authorFontSizePt.toFixed(1)),
  };
}

export function resolveCoverAuthorDisplay(
  author: string | undefined,
  fallback = 'Autor(a)'
): string {
  const cleaned = (author || '').trim();
  return cleaned || fallback;
}
