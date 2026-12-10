import JSZip from 'jszip';
import {
  BUILT_IN_PROFILES,
  DEFAULT_ACADEMIC_STYLE_PRESETS,
  DEFAULT_PROJECT_CONFIG,
  DEFAULT_WORK_MODES,
  INITIAL_SAMPLE_CITATIONS,
} from '../data/academicCatalog';
import type {
  AcademicStylePreset,
  ChecklistSectionLinkMap,
  CslReference,
  InstitutionProfile,
  ProjectConfig,
  ProjectSectionFile,
  ProjectWorkspace,
  ReadingNoteCard,
  SessionGoalState,
} from '../types/editor';
import { generateBibtexFromLibrary } from './latexExport';
import { markdownToHtml } from './markdown';

const KEY_CONFIG = 'scriptorium_v3_project_config';
const KEY_PROFILES = 'scriptorium_v3_custom_profiles';
const KEY_ACADEMIC_STYLES = 'scriptorium_v3_academic_styles';
const KEY_CITATIONS = 'scriptorium_v3_citations';
const KEY_NOTES = 'scriptorium_v3_reading_notes';
const KEY_CHECKLIST = 'scriptorium_v3_checklist';
const KEY_CHECKLIST_LINKS = 'scriptorium_v4_checklist_links';
const KEY_WORKSPACES = 'scriptorium_v4_workspaces';
const KEY_ACTIVE_WORKSPACE = 'scriptorium_v4_active_workspace';
const KEY_SESSION_STATE = 'scriptorium_v4_session_state';

export function loadProjectConfig(): ProjectConfig {
  try {
    const raw = localStorage.getItem(KEY_CONFIG);
    if (!raw) return DEFAULT_PROJECT_CONFIG();
    const parsed = JSON.parse(raw) as Partial<ProjectConfig>;
    const base = DEFAULT_PROJECT_CONFIG();
    return {
      ...base,
      ...parsed,
      academicMeta: { ...base.academicMeta, ...(parsed.academicMeta || {}) },
      compass: { ...base.compass, ...(parsed.compass || {}) },
    };
  } catch {
    return DEFAULT_PROJECT_CONFIG();
  }
}

export function saveProjectConfig(config: ProjectConfig): void {
  try {
    localStorage.setItem(KEY_CONFIG, JSON.stringify(config));
  } catch {
    // ignore storage quota errors
  }
}

export function loadCustomProfiles(): InstitutionProfile[] {
  try {
    const raw = localStorage.getItem(KEY_PROFILES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomProfiles(profiles: InstitutionProfile[]): void {
  try {
    localStorage.setItem(KEY_PROFILES, JSON.stringify(profiles));
  } catch {
    // ignore
  }
}

export function getAllProfiles(customProfiles: InstitutionProfile[]): InstitutionProfile[] {
  return [...BUILT_IN_PROFILES, ...customProfiles];
}

export function resolveActiveProfile(
  profileId: string,
  customProfiles: InstitutionProfile[]
): InstitutionProfile {
  return (
    getAllProfiles(customProfiles).find((p) => p.id === profileId) || BUILT_IN_PROFILES[0]
  );
}

export function loadCustomAcademicStyles(): AcademicStylePreset[] {
  try {
    const raw = localStorage.getItem(KEY_ACADEMIC_STYLES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomAcademicStyles(styles: AcademicStylePreset[]): void {
  try {
    localStorage.setItem(KEY_ACADEMIC_STYLES, JSON.stringify(styles));
  } catch {
    // ignore
  }
}

export function getAllAcademicStyles(
  customStyles: AcademicStylePreset[]
): AcademicStylePreset[] {
  return [...DEFAULT_ACADEMIC_STYLE_PRESETS, ...customStyles];
}

export function resolveDefaultStyleIdForProfile(profileId: string): string {
  if (profileId === 'abnt-2024') return 'acad-style-abnt-arial';
  if (profileId === 'abnt-2011') return 'acad-style-abnt-times';
  if (profileId === 'apa-7-professional') return 'acad-style-apa7-calibri';
  if (profileId === 'apa-7-student' || profileId === 'apa-6') return 'acad-style-apa7-times';
  if (profileId === 'np-iso-690-2024') return 'acad-style-tese-europeia';
  return 'acad-style-classic-12';
}

export function resolveActiveAcademicStyle(
  styleId: string | undefined,
  customStyles: AcademicStylePreset[],
  fallbackProfileId?: string
): AcademicStylePreset {
  const all = getAllAcademicStyles(customStyles);
  if (styleId) {
    const found = all.find((s) => s.id === styleId);
    if (found) return found;
  }
  const fallbackId = resolveDefaultStyleIdForProfile(fallbackProfileId || '');
  return all.find((s) => s.id === fallbackId) || DEFAULT_ACADEMIC_STYLE_PRESETS[0];
}

export function normalizeAcademicStylePreset(
  style: AcademicStylePreset
): AcademicStylePreset {
  const base = DEFAULT_ACADEMIC_STYLE_PRESETS[0];
  return {
    ...base,
    ...style,
    lineSpacing: Number(style.lineSpacing) || base.lineSpacing,
    firstLineIndentCm: style.firstLineIndentCm ?? base.firstLineIndentCm ?? 1.25,
    firstParaNoIndentAfterHeading: style.firstParaNoIndentAfterHeading ?? false,
    defaultTextAlign: style.defaultTextAlign ?? 'justify',
    paragraphSpaceBeforePt: style.paragraphSpaceBeforePt ?? 0,
    paragraphSpaceAfterPt: style.paragraphSpaceAfterPt ?? 6,
    longQuoteIndentCm: style.longQuoteIndentCm ?? 4.0,
    longQuoteLineSpacing: style.longQuoteLineSpacing ?? 1.0,
    h1Centered: style.h1Centered ?? false,
    h1BorderBottom: style.h1BorderBottom ?? true,
    h1SpaceBeforePt: style.h1SpaceBeforePt ?? 18,
    h1SpaceAfterPt: style.h1SpaceAfterPt ?? 8,
    h2SpaceBeforePt: style.h2SpaceBeforePt ?? 14,
    h2SpaceAfterPt: style.h2SpaceAfterPt ?? 6,
    bodyLetterSpacingEm: style.bodyLetterSpacingEm ?? 0,
    headingLetterSpacingEm: style.headingLetterSpacingEm ?? 0,
    hyphensAuto: style.hyphensAuto ?? true,
    textWrapPretty: style.textWrapPretty ?? true,
    numeralStyle: style.numeralStyle ?? 'tabular',
    dropCapFirstParagraph: style.dropCapFirstParagraph ?? false,
    measureMaxCh: style.measureMaxCh ?? 0,
  };
}

export function applyAcademicStyleToProfile(
  profile: InstitutionProfile,
  styleInput: AcademicStylePreset
): InstitutionProfile {
  const style = normalizeAcademicStylePreset(styleInput);
  return {
    ...profile,
    typography: {
      ...profile.typography,
      fontFamily: style.fontFamily,
      headingFontFamily: style.fontFamily,
      fontSizePt: style.bodyPt,
      h1SizePt: style.h1Pt,
      h2SizePt: style.h2Pt,
      h3SizePt: style.h3Pt,
      h4SizePt: style.h4Pt,
      coverTitleSizePt: style.coverTitlePt,
      longQuoteSizePt: style.longQuotePt,
      footnoteSizePt: style.footnotePt,
      lineSpacing: style.lineSpacing,
      firstLineIndentCm: style.firstLineIndentCm ?? profile.typography.firstLineIndentCm,
      firstParaNoIndentAfterHeading: !!style.firstParaNoIndentAfterHeading,
      defaultTextAlign: style.defaultTextAlign ?? 'justify',
      longQuoteIndentCm: style.longQuoteIndentCm ?? profile.typography.longQuoteIndentCm,
      longQuoteLineSpacing: style.longQuoteLineSpacing ?? profile.typography.longQuoteLineSpacing,
      paragraphSpaceBeforePt: style.paragraphSpaceBeforePt ?? 0,
      paragraphSpaceAfterPt: style.paragraphSpaceAfterPt ?? profile.typography.paragraphSpaceAfterPt,
      bodyLetterSpacingEm: style.bodyLetterSpacingEm ?? 0,
      headingLetterSpacingEm: style.headingLetterSpacingEm ?? 0,
      hyphensAuto: !!style.hyphensAuto,
      textWrapPretty: !!style.textWrapPretty,
      numeralStyle: style.numeralStyle ?? 'tabular',
      dropCapFirstParagraph: !!style.dropCapFirstParagraph,
      measureMaxCh: style.measureMaxCh ?? 0,
    },
    headings: {
      ...profile.headings,
      h1Bold: style.h1Bold,
      h1Uppercase: !!style.h1Uppercase,
      h1Centered: style.h1Centered ?? profile.headings.h1Centered,
      h1BorderBottom: style.h1BorderBottom ?? true,
      h1SpaceBeforePt: style.h1SpaceBeforePt ?? 18,
      h1SpaceAfterPt: style.h1SpaceAfterPt ?? 8,
      h2SpaceBeforePt: style.h2SpaceBeforePt ?? 14,
      h2SpaceAfterPt: style.h2SpaceAfterPt ?? 6,
    },
  };
}

export function loadCitationsLibrary(): CslReference[] {
  try {
    const raw = localStorage.getItem(KEY_CITATIONS);
    if (!raw) return INITIAL_SAMPLE_CITATIONS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_SAMPLE_CITATIONS;
  } catch {
    return INITIAL_SAMPLE_CITATIONS;
  }
}

export function saveCitationsLibrary(refs: CslReference[]): void {
  try {
    localStorage.setItem(KEY_CITATIONS, JSON.stringify(refs));
  } catch {
    // ignore
  }
}

export function loadReadingNotes(): ReadingNoteCard[] {
  try {
    const raw = localStorage.getItem(KEY_NOTES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveReadingNotes(notes: ReadingNoteCard[]): void {
  try {
    localStorage.setItem(KEY_NOTES, JSON.stringify(notes));
  } catch {
    // ignore
  }
}

export function loadChecklistState(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(KEY_CHECKLIST);
    if (!raw) return {};
    return JSON.parse(raw) || {};
  } catch {
    return {};
  }
}

export function saveChecklistState(state: Record<string, boolean>): void {
  try {
    localStorage.setItem(KEY_CHECKLIST, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function parseImportedProfileJson(raw: string): InstitutionProfile | null {
  try {
    const parsed = JSON.parse(raw) as Partial<InstitutionProfile>;
    if (!parsed || !parsed.name || !parsed.page || !parsed.typography) return null;
    const base = BUILT_IN_PROFILES[0];
    return {
      ...base,
      ...parsed,
      id: `custom-${Date.now()}`,
      isBuiltIn: false,
      page: { ...base.page, ...parsed.page },
      typography: { ...base.typography, ...parsed.typography },
      headings: { ...base.headings, ...(parsed.headings || {}) },
      pagination: { ...base.pagination, ...(parsed.pagination || {}) },
      cover: { ...base.cover, ...(parsed.cover || {}) },
    };
  } catch {
    return null;
  }
}

export function applyApaPaperSizeOverride(
  profile: InstitutionProfile,
  override?: 'A4' | 'Letter'
): InstitutionProfile {
  if (!override) return profile;
  if (profile.standardFamily !== 'apa7' && profile.standardFamily !== 'apa6') {
    return profile;
  }
  return {
    ...profile,
    page: {
      ...profile.page,
      size: override,
    },
  };
}

export function loadChecklistSectionLinks(): ChecklistSectionLinkMap {
  try {
    const raw = localStorage.getItem(KEY_CHECKLIST_LINKS);
    return raw ? (JSON.parse(raw) as ChecklistSectionLinkMap) : {};
  } catch {
    return {};
  }
}

export function saveChecklistSectionLinks(links: ChecklistSectionLinkMap): void {
  try {
    localStorage.setItem(KEY_CHECKLIST_LINKS, JSON.stringify(links));
  } catch {
    // ignore
  }
}

export function loadSessionState(): SessionGoalState {
  const fallback: SessionGoalState = {
    presetMinutes: 25,
    wordGoal: 300,
    sessionStartWords: 0,
    nextStepNote: '',
    lastUpdatedAt: Date.now(),
  };
  try {
    const raw = localStorage.getItem(KEY_SESSION_STATE);
    if (!raw) return fallback;
    return { ...fallback, ...(JSON.parse(raw) as Partial<SessionGoalState>) };
  } catch {
    return fallback;
  }
}

export function saveSessionState(state: SessionGoalState): void {
  try {
    localStorage.setItem(KEY_SESSION_STATE, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function loadProjectWorkspaces(): ProjectWorkspace[] {
  try {
    const raw = localStorage.getItem(KEY_WORKSPACES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveProjectWorkspaces(workspaces: ProjectWorkspace[]): void {
  try {
    localStorage.setItem(KEY_WORKSPACES, JSON.stringify(workspaces));
  } catch {
    // ignore
  }
}

export function loadActiveProjectId(): string | null {
  try {
    return localStorage.getItem(KEY_ACTIVE_WORKSPACE);
  } catch {
    return null;
  }
}

export function saveActiveProjectId(id: string | null): void {
  try {
    if (!id) localStorage.removeItem(KEY_ACTIVE_WORKSPACE);
    else localStorage.setItem(KEY_ACTIVE_WORKSPACE, id);
  } catch {
    // ignore
  }
}

export function createProjectWorkspace(params: {
  name: string;
  projectConfig: ProjectConfig;
  initialSectionTitle: string;
  initialMarkdown: string;
  citations: CslReference[];
  readingNotes: ReadingNoteCard[];
}): ProjectWorkspace {
  const now = Date.now();
  const secId = `sec-${now}`;
  const slug = (params.initialSectionTitle || 'capitulo-1')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'capitulo-1';

  return {
    id: `proj-${now}`,
    name: params.name.trim() || 'Projeto Académico',
    createdAt: now,
    updatedAt: now,
    projectConfig: params.projectConfig,
    activeSectionId: secId,
    sections: [
      {
        id: secId,
        order: 1,
        title: params.initialSectionTitle || '1. Introdução',
        filename: `01-${slug}.md`,
        content: params.initialMarkdown,
        updatedAt: now,
      },
    ],
    citations: params.citations,
    readingNotes: params.readingNotes,
    checkedChecklistIds: {},
    checklistSectionLinks: {},
  };
}

export async function buildProjectBundleZipBytes(
  workspace: ProjectWorkspace
): Promise<{ bytes: Uint8Array; filename: string }> {
  const zip = new JSZip();
  const safeName = workspace.name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'projeto-scriptorium';

  zip.file(
    'scriptorium.project.json',
    JSON.stringify(
      {
        id: workspace.id,
        name: workspace.name,
        updatedAt: workspace.updatedAt,
        projectConfig: workspace.projectConfig,
        sections: workspace.sections.map((s) => ({
          id: s.id,
          order: s.order,
          title: s.title,
          filename: s.filename,
        })),
        checkedChecklistIds: workspace.checkedChecklistIds,
        checklistSectionLinks: workspace.checklistSectionLinks,
      },
      null,
      2
    )
  );

  const secFolder = zip.folder('secoes');
  [...workspace.sections]
    .sort((a, b) => a.order - b.order)
    .forEach((sec, idx) => {
      const fname = sec.filename || `${String(idx + 1).padStart(2, '0')}-secao.md`;
      secFolder?.file(fname, sec.content || '');
    });

  zip.file('referencias.json', JSON.stringify(workspace.citations, null, 2));
  zip.file('referencias.bib', generateBibtexFromLibrary(workspace.citations));
  zip.file('fichamento-notas.json', JSON.stringify(workspace.readingNotes, null, 2));

  const bytes = await zip.generateAsync({ type: 'uint8array' });
  return { bytes, filename: `${safeName}.zip` };
}

function slugifySectionTitle(name: string, fallback = 'secao'): string {
  return (
    (name || fallback)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || fallback
  );
}

function normalizeSectionOrder(sections: ProjectSectionFile[]): ProjectSectionFile[] {
  return sections.map((sec, idx) => {
    const order = idx + 1;
    const prefix = String(order).padStart(2, '0');
    const slug = slugifySectionTitle(sec.title, `secao-${order}`);
    return {
      ...sec,
      order,
      filename: `${prefix}-${slug}.md`,
    };
  });
}

export function createAcademicProjectWorkspace(params: {
  name: string;
  projectConfig: ProjectConfig;
  initialSections?: { title: string; content?: string }[];
  citations: CslReference[];
  readingNotes: ReadingNoteCard[];
  checkedChecklistIds?: Record<string, boolean>;
  checklistSectionLinks?: ChecklistSectionLinkMap;
}): ProjectWorkspace {
  const now = Date.now();
  const modeDef =
    DEFAULT_WORK_MODES.find((m) => m.id === params.projectConfig.mode) || DEFAULT_WORK_MODES[0];
  const rawList: { title: string; content?: string }[] =
    params.initialSections && params.initialSections.length > 0
      ? params.initialSections
      : (modeDef.requiredSections.length > 0
          ? modeDef.requiredSections
          : ['Introdução', 'Desenvolvimento', 'Conclusão']
        ).map((title) => ({ title }));

  const sections: ProjectSectionFile[] = normalizeSectionOrder(
    rawList.map((item, idx) => {
      const cleanTitle = item.title.trim() || `Secção ${idx + 1}`;
      return {
        id: `sec-${now}-${idx + 1}`,
        order: idx + 1,
        title: cleanTitle,
        filename: `${String(idx + 1).padStart(2, '0')}-${slugifySectionTitle(cleanTitle)}.md`,
        content:
          item.content !== undefined
            ? item.content
            : `# ${cleanTitle}\n\nEscreva aqui o conteúdo de "${cleanTitle}"…\n`,
        updatedAt: now,
      };
    })
  );

  return {
    id: `proj-${now}`,
    name: params.name.trim() || modeDef.name || 'Projeto Académico',
    createdAt: now,
    updatedAt: now,
    projectConfig: params.projectConfig,
    activeSectionId: sections[0].id,
    sections,
    citations: params.citations,
    readingNotes: params.readingNotes,
    checkedChecklistIds: params.checkedChecklistIds || {},
    checklistSectionLinks: params.checklistSectionLinks || {},
  };
}

export function addSectionToWorkspace(
  workspace: ProjectWorkspace,
  title: string,
  content?: string
): { workspace: ProjectWorkspace; newSection: ProjectSectionFile } {
  const now = Date.now();
  const cleanTitle = title.trim() || `Nova secção ${workspace.sections.length + 1}`;
  const rawNew: ProjectSectionFile = {
    id: `sec-${now}-${Math.random().toString(36).slice(2, 6)}`,
    order: workspace.sections.length + 1,
    title: cleanTitle,
    filename: '',
    content: content !== undefined ? content : `# ${cleanTitle}\n\n`,
    updatedAt: now,
  };
  const nextSections = normalizeSectionOrder([...workspace.sections, rawNew]);
  const created = nextSections[nextSections.length - 1];
  return {
    workspace: {
      ...workspace,
      updatedAt: now,
      sections: nextSections,
    },
    newSection: created,
  };
}

export function renameSectionInWorkspace(
  workspace: ProjectWorkspace,
  sectionId: string,
  newTitle: string
): ProjectWorkspace {
  const clean = newTitle.trim();
  if (!clean) return workspace;
  const now = Date.now();
  const nextSections = normalizeSectionOrder(
    workspace.sections.map((s) =>
      s.id === sectionId ? { ...s, title: clean, updatedAt: now } : s
    )
  );
  return {
    ...workspace,
    updatedAt: now,
    sections: nextSections,
  };
}

export function moveSectionInWorkspace(
  workspace: ProjectWorkspace,
  sectionId: string,
  dir: 'up' | 'down'
): ProjectWorkspace {
  const ordered = [...workspace.sections].sort((a, b) => a.order - b.order);
  const idx = ordered.findIndex((s) => s.id === sectionId);
  if (idx === -1) return workspace;
  const targetIdx = dir === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= ordered.length) return workspace;
  const copy = [...ordered];
  const [moved] = copy.splice(idx, 1);
  copy.splice(targetIdx, 0, moved);
  return {
    ...workspace,
    updatedAt: Date.now(),
    sections: normalizeSectionOrder(copy),
  };
}

export function deleteSectionFromWorkspace(
  workspace: ProjectWorkspace,
  sectionId: string
): ProjectWorkspace {
  if (workspace.sections.length <= 1) return workspace;
  const ordered = [...workspace.sections]
    .sort((a, b) => a.order - b.order)
    .filter((s) => s.id !== sectionId);
  const nextSections = normalizeSectionOrder(ordered);
  const activeStillExists = nextSections.some((s) => s.id === workspace.activeSectionId);
  return {
    ...workspace,
    updatedAt: Date.now(),
    activeSectionId: activeStillExists ? workspace.activeSectionId : nextSections[0].id,
    sections: nextSections,
  };
}

export function compileWorkspaceMarkdown(workspace: ProjectWorkspace): string {
  return [...workspace.sections]
    .sort((a, b) => a.order - b.order)
    .map((s) => s.content.trim())
    .filter(Boolean)
    .join('\n\n');
}

export function compileWorkspaceHtml(workspace: ProjectWorkspace): string {
  const md = compileWorkspaceMarkdown(workspace);
  return markdownToHtml(md || '<p><br></p>');
}

export function getWorkspaceWordCount(workspace: ProjectWorkspace): number {
  return workspace.sections.reduce((acc, s) => {
    const clean = (s.content || '').replace(/[#*_`>\[\]()!|-]/g, ' ').trim();
    if (!clean) return acc;
    return acc + clean.split(/\s+/).filter(Boolean).length;
  }, 0);
}


