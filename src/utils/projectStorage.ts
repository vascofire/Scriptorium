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
  ArticleChapterMeta,
  ArticlePublicationStatus,
  ChecklistSectionLinkMap,
  CslReference,
  InstitutionProfile,
  ProjectConfig,
  ProjectSectionFile,
  ProjectWorkspace,
  ReadingNoteCard,
  SessionGoalState,
  WorkspaceSectionRole,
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
      academicMeta: {
        ...base.academicMeta,
        ...(parsed.academicMeta || {}),
        acronyms: Array.isArray(parsed.academicMeta?.acronyms)
          ? parsed.academicMeta.acronyms
          : base.academicMeta.acronyms,
      },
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
    h1BorderBottom: style.h1BorderBottom ?? false,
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
      h1BorderBottom: style.h1BorderBottom ?? false,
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
      limits: parsed.limits ? { ...parsed.limits } : undefined,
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
          sectionRole: s.sectionRole,
          articleMeta: s.articleMeta,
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

export const ARTICLE_PUBLICATION_STATUS_LABELS: Record<
  ArticlePublicationStatus,
  { pt: string; en: string }
> = {
  'em-preparacao': { pt: 'Em preparação', en: 'In preparation' },
  submetido: { pt: 'Submetido', en: 'Submitted' },
  revisao: { pt: 'Em revisão por pares', en: 'Under peer review' },
  aceite: { pt: 'Aceite para publicação', en: 'Accepted' },
  publicado: { pt: 'Publicado', en: 'Published' },
};

export function buildArticleChapterScaffoldMarkdown(
  articleIndex: number,
  title: string,
  articleMeta?: ArticleChapterMeta
): string {
  const cleanTitle = title.trim() || `Artigo ${articleIndex}`;
  const heading = /^(?:artigo|estudo|cap[ií]tulo|paper|study)/i.test(cleanTitle)
    ? cleanTitle
    : `Artigo ${articleIndex} — ${cleanTitle}`;
  const statusLabel =
    ARTICLE_PUBLICATION_STATUS_LABELS[articleMeta?.publicationStatus || 'em-preparacao'].pt;
  const journalHint = articleMeta?.journalTarget?.trim()
    ? ` (${articleMeta.journalTarget.trim()})`
    : '';
  return [
    `# ${heading}`,
    '',
    `## Resumo`,
    '',
    `Apresente aqui o resumo estruturado deste manuscrito (${statusLabel}${journalHint}): objetivo, metodologia, resultados principais e conclusões.`,
    '',
    `## 1. Introdução`,
    '',
    `Contextualize o problema específico tratado neste artigo, a lacuna empírica/teórica e os objetivos do estudo.`,
    '',
    `## 2. Métodos`,
    '',
    `Descreva o desenho metodológico, participantes/amostra, instrumentos, variáveis e procedimentos de análise.`,
    '',
    `## 3. Resultados`,
    '',
    `Apresente os dados e resultados empíricos principais com apoio de tabelas, figuras e métricas estatísticas ou qualitativas.`,
    '',
    `## 4. Discussão`,
    '',
    `Interprete os achados à luz da literatura existente, identifique limitações e destaque contributos do estudo.`,
    '',
  ].join('\n');
}

function buildDefaultArticleThesisSeedSections(): {
  title: string;
  content: string;
  sectionRole: WorkspaceSectionRole;
  articleMeta?: ArticleChapterMeta;
}[] {
  return [
    {
      title: 'Introdução Geral e Problemática',
      sectionRole: 'front-chapter',
      content: [
        '# Introdução Geral e Problemática',
        '',
        '## 1. Enquadramento e Problema de Investigação',
        '',
        'Apresente o problema científico transversal que articula todos os capítulos-artigos desta tese.',
        '',
        '## 2. Pergunta Integradora e Objetivos da Compilação',
        '',
        'Explicite a questão central de investigação e de que modo cada estudo empírico responde a um objetivo específico.',
        '',
        '## 3. Arquitetura da Tese por Artigos',
        '',
        'Sumarize a sequência lógica entre o Artigo 1, o Artigo 2 e o Artigo 3.',
        '',
      ].join('\n'),
    },
    {
      title: 'Artigo 1 — Estudo Empírico I',
      sectionRole: 'article',
      articleMeta: {
        publicationStatus: 'publicado',
        journalTarget: 'Revista Científica de Referência',
        doi: '',
        coAuthorsNote: 'Autor Principal (75%), Orientador/Coautor (25%)',
        includeArticleNotice: true,
      },
      content: buildArticleChapterScaffoldMarkdown(1, 'Estudo Empírico I', {
        publicationStatus: 'publicado',
        journalTarget: 'Revista Científica de Referência',
      }),
    },
    {
      title: 'Artigo 2 — Estudo Empírico II',
      sectionRole: 'article',
      articleMeta: {
        publicationStatus: 'submetido',
        journalTarget: 'International Journal of Research',
        doi: '',
        coAuthorsNote: 'Autor Principal (80%), Orientador/Coautor (20%)',
        includeArticleNotice: true,
      },
      content: buildArticleChapterScaffoldMarkdown(2, 'Estudo Empírico II', {
        publicationStatus: 'submetido',
        journalTarget: 'International Journal of Research',
      }),
    },
    {
      title: 'Artigo 3 — Estudo Complementar',
      sectionRole: 'article',
      articleMeta: {
        publicationStatus: 'em-preparacao',
        journalTarget: '',
        doi: '',
        coAuthorsNote: '',
        includeArticleNotice: true,
      },
      content: buildArticleChapterScaffoldMarkdown(3, 'Estudo Complementar', {
        publicationStatus: 'em-preparacao',
      }),
    },
    {
      title: 'Discussão Geral Integrada',
      sectionRole: 'synthesis-chapter',
      content: [
        '# Discussão Geral Integrada',
        '',
        '## 1. Síntese Cruzada entre os Estudos',
        '',
        'Compare convergências, divergências e avanços incrementais produzidos pelo conjunto dos artigos incluídos.',
        '',
        '## 2. Implicações Teóricas, Metodológicas e Práticas',
        '',
        'Discuta o impacto global para a área e as limitações transversais da tese.',
        '',
      ].join('\n'),
    },
    {
      title: 'Conclusões Finais',
      sectionRole: 'synthesis-chapter',
      content: [
        '# Conclusões Finais',
        '',
        'Responda diretamente à pergunta integradora da tese, sintetize os contributos originais de cada artigo e aponte recomendações para investigação futura.',
        '',
      ].join('\n'),
    },
  ];
}

export function createAcademicProjectWorkspace(params: {
  name: string;
  projectConfig: ProjectConfig;
  initialSections?: {
    title: string;
    content?: string;
    sectionRole?: WorkspaceSectionRole;
    articleMeta?: ArticleChapterMeta;
  }[];
  citations: CslReference[];
  readingNotes: ReadingNoteCard[];
  checkedChecklistIds?: Record<string, boolean>;
  checklistSectionLinks?: ChecklistSectionLinkMap;
}): ProjectWorkspace {
  const now = Date.now();
  const modeDef =
    DEFAULT_WORK_MODES.find((m) => m.id === params.projectConfig.mode) || DEFAULT_WORK_MODES[0];

  const isThesisByArticles = params.projectConfig.mode === 'tese-artigos';
  const rawList: {
    title: string;
    content?: string;
    sectionRole?: WorkspaceSectionRole;
    articleMeta?: ArticleChapterMeta;
  }[] =
    params.initialSections && params.initialSections.length > 0
      ? params.initialSections
      : isThesisByArticles
      ? buildDefaultArticleThesisSeedSections()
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
        ...(item.sectionRole ? { sectionRole: item.sectionRole } : {}),
        ...(item.articleMeta ? { articleMeta: { ...item.articleMeta } } : {}),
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
  content?: string,
  options?: {
    sectionRole?: WorkspaceSectionRole;
    articleMeta?: ArticleChapterMeta;
  }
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
    ...(options?.sectionRole ? { sectionRole: options.sectionRole } : {}),
    ...(options?.articleMeta ? { articleMeta: { ...options.articleMeta } } : {}),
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

export function addArticleChapterToWorkspace(
  workspace: ProjectWorkspace,
  title: string,
  articleMeta?: ArticleChapterMeta,
  customMarkdownContent?: string
): { workspace: ProjectWorkspace; newSection: ProjectSectionFile } {
  const existingArticlesCount = workspace.sections.filter(
    (s) => s.sectionRole === 'article' || /^(?:artigo|estudo|paper)\b/i.test(s.title)
  ).length;
  const nextOrdinal = existingArticlesCount + 1;
  const cleanTitle = title.trim() || `Artigo ${nextOrdinal} — Novo Estudo`;
  const normalizedTitle = /^(?:artigo|estudo|cap[ií]tulo|paper)/i.test(cleanTitle)
    ? cleanTitle
    : `Artigo ${nextOrdinal} — ${cleanTitle}`;
  const mergedMeta: ArticleChapterMeta = {
    publicationStatus: 'em-preparacao',
    includeArticleNotice: true,
    ...articleMeta,
  };
  const body =
    customMarkdownContent !== undefined && customMarkdownContent.trim().length > 0
      ? customMarkdownContent
      : buildArticleChapterScaffoldMarkdown(nextOrdinal, normalizedTitle, mergedMeta);

  // Insert before synthesis chapters (Discussão Geral / Conclusões) when present so thesis order stays logical
  const ordered = [...workspace.sections].sort((a, b) => a.order - b.order);
  const firstSynthesisIdx = ordered.findIndex(
    (s) =>
      s.sectionRole === 'synthesis-chapter' ||
      /^(?:discuss[aã]o\s+geral|conclus[oõ]es)/i.test(s.title.trim())
  );

  const now = Date.now();
  const rawNew: ProjectSectionFile = {
    id: `sec-${now}-${Math.random().toString(36).slice(2, 6)}`,
    order: ordered.length + 1,
    title: normalizedTitle,
    filename: '',
    content: body,
    updatedAt: now,
    sectionRole: 'article',
    articleMeta: mergedMeta,
  };

  if (firstSynthesisIdx >= 0) {
    ordered.splice(firstSynthesisIdx, 0, rawNew);
  } else {
    ordered.push(rawNew);
  }

  const nextSections = normalizeSectionOrder(ordered);
  const created = nextSections.find((s) => s.id === rawNew.id) || nextSections[nextSections.length - 1];
  return {
    workspace: {
      ...workspace,
      updatedAt: now,
      activeSectionId: created.id,
      sections: nextSections,
    },
    newSection: created,
  };
}

export function updateSectionArticleMetadata(
  workspace: ProjectWorkspace,
  sectionId: string,
  patch: {
    sectionRole?: WorkspaceSectionRole;
    articleMeta?: ArticleChapterMeta;
  }
): ProjectWorkspace {
  const now = Date.now();
  const nextSections = workspace.sections.map((s) => {
    if (s.id !== sectionId) return s;
    const nextRole = patch.sectionRole ?? s.sectionRole;
    const nextMeta =
      patch.articleMeta !== undefined
        ? { ...(s.articleMeta || {}), ...patch.articleMeta }
        : s.articleMeta;
    return {
      ...s,
      updatedAt: now,
      ...(nextRole ? { sectionRole: nextRole } : {}),
      ...(nextMeta ? { articleMeta: nextMeta } : {}),
    };
  });
  return {
    ...workspace,
    updatedAt: now,
    sections: nextSections,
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

export function formatArticleThesisStatusBannerMd(
  section: ProjectSectionFile,
  articleOrdinal: number
): string {
  const meta = section.articleMeta;
  if (!meta || meta.includeArticleNotice === false) return '';
  const statusLabel =
    ARTICLE_PUBLICATION_STATUS_LABELS[meta.publicationStatus || 'em-preparacao'].pt;
  const parts: string[] = [
    `**Capítulo-Artigo ${articleOrdinal} integrado na Tese**`,
    `**Estado:** ${statusLabel}`,
  ];
  if (meta.journalTarget?.trim()) parts.push(`**Periódico:** ${meta.journalTarget.trim()}`);
  if (meta.doi?.trim()) parts.push(`**DOI:** ${meta.doi.trim()}`);
  if (meta.coAuthorsNote?.trim()) parts.push(`**Coautoria:** ${meta.coAuthorsNote.trim()}`);
  return `> ${parts.join(' · ')}`;
}

export function compileWorkspaceSections(params: {
  workspace: ProjectWorkspace;
  includeSectionIds?: string[];
  insertPageBreaks?: boolean;
  includeArticleNotices?: boolean;
}): { markdown: string; html: string; includedCount: number } {
  const { workspace, includeSectionIds, insertPageBreaks = false, includeArticleNotices = true } = params;
  const allowedIds = includeSectionIds ? new Set(includeSectionIds) : null;
  const ordered = [...workspace.sections]
    .sort((a, b) => a.order - b.order)
    .filter((s) => (!allowedIds || allowedIds.has(s.id)) && (s.content || '').trim().length > 0);

  let articleCounter = 0;
  const chunks = ordered.map((sec) => {
    const rawContent = sec.content.trim();
    const isArticle = sec.sectionRole === 'article' || Boolean(sec.articleMeta);
    if (!isArticle) return rawContent;
    articleCounter += 1;
    if (!includeArticleNotices) return rawContent;
    const banner = formatArticleThesisStatusBannerMd(sec, articleCounter);
    if (!banner) return rawContent;
    const lines = rawContent.split('\n');
    const firstHeadingIdx = lines.findIndex((l) => /^#\s+/.test(l.trim()));
    if (firstHeadingIdx >= 0) {
      return [
        ...lines.slice(0, firstHeadingIdx + 1),
        '',
        banner,
        '',
        ...lines.slice(firstHeadingIdx + 1),
      ]
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    }
    return `${banner}\n\n${rawContent}`;
  });

  const separator = insertPageBreaks ? '\n\n<!-- pagebreak -->\n\n' : '\n\n';
  const markdown = chunks.join(separator);
  const html = markdownToHtml(markdown || '<p><br></p>');
  return {
    markdown,
    html,
    includedCount: ordered.length,
  };
}

export function compileWorkspaceMarkdown(workspace: ProjectWorkspace): string {
  return compileWorkspaceSections({
    workspace,
    insertPageBreaks: false,
    includeArticleNotices: workspace.projectConfig.mode === 'tese-artigos',
  }).markdown;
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

export interface ArticleThesisCompilationSummary {
  totalSections: number;
  totalWords: number;
  frontCount: number;
  articleCount: number;
  synthesisCount: number;
  statusCounts: Record<ArticlePublicationStatus, number>;
  warnings: string[];
}

export function summarizeArticleThesisCompilation(
  workspace: ProjectWorkspace
): ArticleThesisCompilationSummary {
  const statusCounts: Record<ArticlePublicationStatus, number> = {
    'em-preparacao': 0,
    submetido: 0,
    revisao: 0,
    aceite: 0,
    publicado: 0,
  };
  let frontCount = 0;
  let articleCount = 0;
  let synthesisCount = 0;
  const warnings: string[] = [];

  const ordered = [...workspace.sections].sort((a, b) => a.order - b.order);
  ordered.forEach((sec) => {
    const role =
      sec.sectionRole ||
      (/^(?:artigo|estudo|paper)/i.test(sec.title.trim())
        ? 'article'
        : /^(?:discuss[aã]o\s+geral|conclus)/i.test(sec.title.trim())
        ? 'synthesis-chapter'
        : 'front-chapter');

    const words = (sec.content || '')
      .replace(/[#*_`>\[\]()!|-]/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;

    if (words < 15) {
      warnings.push(`"${sec.title}" tem pouco conteúdo desenvolvido (${words} palavras).`);
    }

    if (role === 'article') {
      articleCount += 1;
      const st = sec.articleMeta?.publicationStatus || 'em-preparacao';
      statusCounts[st] += 1;
      const lower = (sec.content || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      if (!/metod/.test(lower) || !/resultad/.test(lower)) {
        warnings.push(
          `"${sec.title}" ainda não contém subsecções IMRaD completas (Métodos e Resultados).`
        );
      }
    } else if (role === 'synthesis-chapter') {
      synthesisCount += 1;
    } else {
      frontCount += 1;
    }
  });

  if (articleCount < 2) {
    warnings.push('Uma tese por artigos requer habitualmente pelo menos 2 capítulos-artigos.');
  }
  if (frontCount === 0) {
    warnings.push('Falta capítulo de Introdução Geral articulando o fio condutor dos artigos.');
  }
  if (synthesisCount === 0) {
    warnings.push('Falta Discussão Geral / Conclusões Finais integrando os estudos.');
  }

  return {
    totalSections: ordered.length,
    totalWords: getWorkspaceWordCount(workspace),
    frontCount,
    articleCount,
    synthesisCount,
    statusCounts,
    warnings,
  };
}



