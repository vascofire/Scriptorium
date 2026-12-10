export type OutputFormat = 'free' | 'jekyll';
export type ViewMode = 'editor' | 'preview' | 'split';
export type PreviewKind = 'paged' | 'markdown';
export type ThemeMode = 'auto' | 'light' | 'soft-gray' | 'dark' | 'high-contrast';
export type TextAlignMode = 'left' | 'center' | 'right' | 'justify';

export type DocumentLaunchTarget = 'plan' | 'edit';

export interface DocumentMeta {
  layout: 'post' | 'page';
  title: string;
  subtitle: string;
  date: string;
  image: string;
  caption: string;
  tags: string[];
  comments: boolean;
  author: string;
  author_bio: string;
  category: string;
  output: OutputFormat;
  mode?: WorkModeId;
}

export interface OutlineNode {
  id: string;
  kind: 'heading' | 'body';
  level: number; // 1..6 for headings, or parent heading level for body
  tagName: string;
  text: string;
  excerpt: string;
  indexInParent: number;
  hasChildren?: boolean;
}

export interface StoredFileEntry {
  id: string;
  name: string;
  path: string;
  category: string;
  title: string;
  createdAt?: number;
  updatedAt: number;
  content: string;
  source: 'fs' | 'local';
}

export interface VersionSnapshot {
  id: string;
  timestamp: number;
  title: string;
  filename: string;
  markdown: string;
}

export interface ConnectorItem {
  term: string;
  meaning: string;
  examples: string[];
  synonyms: string[];
}

export interface ConnectorGroup {
  id: string;
  name: string;
  chapterHint?: string;
  items: ConnectorItem[];
}

export interface TemplateDefinition {
  id: string;
  name: string;
  description: string;
  category: string;
  workMode?: WorkModeId;
  html: string;
}

export type SchemeId =
  | 'esquema-1'
  | 'esquema-2'
  | 'esquema-3'
  | 'esquema-4'
  | 'esquema-5-v1'
  | 'esquema-5-v2'
  | 'esquema-6'
  | 'piramide-invertida'
  | 'scqa'
  | 'toulmin'
  | 'problema-solucao'
  | 'dialetica'
  | 'tutorial'
  | 'recensao';

export type WritingStyleId = SchemeId | 'informativo';

export type ParagraphRole = 'titulo' | 'introducao' | 'desenvolvimento' | 'conclusao';

export interface ContextualSuggestion {
  id: string;
  connector: string;
  pathLabel: string;
  why: string;
  exampleSnippet?: string;
}

export interface ParagraphStep {
  id: string;
  label: string;
  done: boolean;
  hint: string;
  insertSample?: string;
}

export interface ParagraphCoachReport {
  role: ParagraphRole;
  roleLabel: string;
  styleId: WritingStyleId;
  styleLabel: string;
  paragraphIndex: number;
  paragraphCount: number;
  wordCount: number;
  steps: ParagraphStep[];
  suggestions: ContextualSuggestion[];
  warnings: DiagnosticIssue[];
  nextMoveSummary: string;
}

export type TwentyQAnswer = 'sim' | 'nao' | 'parcial' | 'incerto';

export type TwentyQTargetId = SchemeId;

export interface TwentyQQuestion {
  id: string;
  text: string;
  hint: string;
  weights: Partial<Record<TwentyQTargetId, number>>;
}

export interface TwentyQCandidate {
  id: TwentyQTargetId;
  title: string;
  subtitle: string;
  probability: number;
  why: string;
}

export type BrainstormCategory =
  | 'tese'
  | 'argumento'
  | 'causa'
  | 'consequencia'
  | 'evidencia'
  | 'contraponto'
  | 'conclusao';

export interface BrainstormCard {
  id: string;
  category: BrainstormCategory;
  text: string;
  createdAt: number;
}

export interface BrainstormPrompt {
  id: string;
  category: BrainstormCategory;
  label: string;
  question: string;
  starter: string;
  orderIndex: number;
  orderRationale: string;
  covered?: boolean;
  fromDiagnostic?: boolean;
}

export interface IdealCardOrderResult {
  orderedCards: BrainstormCard[];
  schemeId: SchemeId;
  schemeTitle: string;
  sequenceSteps: { category: BrainstormCategory; label: string; count: number }[];
  rationale: string;
  changed: boolean;
}

export type OutlineTargetKind = 'root' | 'heading' | 'body';
export type InsertItemKind = 'title' | 'subtitle' | 'body';

export interface SchemeDefinition {
  id: SchemeId;
  number: string;
  chapter: string;
  title: string;
  whenToUse: string;
  structure: string[];
  fields: {
    key: string;
    label: string;
    placeholder: string;
    multiline?: boolean;
  }[];
}

export type DiagnosticSeverity = 'error' | 'warning' | 'info' | 'ok';
export type DiagnosticCategory = 'tema-titulo' | 'estrutura' | 'cap-xiv' | 'gramatica' | 'coesao';

export interface DiagnosticIssue {
  id: string;
  category: DiagnosticCategory;
  severity: DiagnosticSeverity;
  ruleRef: string;
  title: string;
  detail: string;
  excerpt?: string;
  paragraphIndex?: number;
  suggestion?: string;
  fixAction?: {
    label: string;
    find: string;
    replace: string;
  };
}

export interface RepetitionAlert {
  word: string;
  count: number;
  synonyms: string[];
}

export interface WritingAnalysisReport {
  detectedScheme: {
    id: SchemeId;
    label: string;
    confidence: 'alta' | 'média' | 'inicial';
    reason: string;
  };
  titleEval: {
    hasTitle: boolean;
    hasVerbWarning: boolean;
    hasForbiddenPrefix: boolean;
    hasQuotes: boolean;
    wordCount: number;
    message: string;
  };
  themeEval: {
    hasOpeningProposition: boolean;
    keywordCoveragePct: number;
    message: string;
  };
  structureEval: {
    paragraphCount: number;
    hasIntro: boolean;
    hasDevelopment: boolean;
    hasConclusion: boolean;
    hasConclusionConnector: boolean;
    transitionCount: number;
    summary: string;
  };
  issues: DiagnosticIssue[];
  repetitions: RepetitionAlert[];
  personVoice: {
    firstSingularCount: number;
    firstPluralCount: number;
    status: 'ok' | 'warning';
  };
}

// ============================================================================
// Scriptorium v3 — Academic Specialist, Profiles, Citations, Media & Orthography
// ============================================================================

export type SourceRefType = 'norma' | 'livro' | 'artigo' | 'guia' | 'consenso';
export type SourceRefStatus = 'verificado' | 'a_confirmar';

export interface SourceRef {
  id: string;
  type: SourceRefType;
  citation: string;
  edition?: string;
  locator?: string;
  status: SourceRefStatus;
  verifiedDate?: string;
}

export type WorkModeId =
  | 'web'
  | 'artigo-cientifico'
  | 'monografia'
  | 'dissertacao'
  | 'tese'
  | 'projeto-pesquisa'
  | 'livre';

export type MethodologyId =
  | 'experimental'
  | 'observacional'
  | 'survey'
  | 'qualitativa'
  | 'mista'
  | 'estudo-de-caso'
  | 'pesquisa-acao'
  | 'design-science'
  | 'revisao-sistematica'
  | 'revisao-escopo'
  | 'revisao-narrativa'
  | 'teorica-ensaio';

export type CitationStyleId =
  | 'apa-7'
  | 'apa-6'
  | 'abnt-2023'
  | 'np-iso-690-2024'
  | 'np-405'
  | 'vancouver'
  | 'ieee'
  | 'chicago';

export type LanguageVariant = 'pt-PT' | 'pt-BR' | 'en';
export type OrthographyMode = 'ao90' | 'pre-ao90';
export type UiLocale = 'pt' | 'en';

export type InsigniaLayout = 'stacked-center' | 'split-top' | 'left-header';
export type RunningHeadMode = 'none' | 'apa7-professional' | 'apa6-prefix' | 'section-title';
export type PageNumberPosition = 'top-right' | 'bottom-center' | 'bottom-right';
export type PreTextualNumbering = 'none' | 'roman-lower' | 'arabic-continuous';

export interface ParagraphPrecisionProps {
  textAlign?: TextAlignMode | null;
  lineHeight?: number | null;
  spaceBeforePt?: number | null;
  spaceAfterPt?: number | null;
  firstLineIndentCm?: number | null;
  leftIndentCm?: number | null;
  rightIndentCm?: number | null;
  letterSpacingEm?: number | null;
}

export type NumeralStyleMode = 'normal' | 'tabular' | 'oldstyle';

export interface InstitutionProfile {
  id: string;
  name: string;
  shortName: string;
  standardFamily: 'apa7' | 'apa6' | 'abnt2024' | 'abnt2011' | 'np690' | 'custom';
  defaultCitationStyle: CitationStyleId;
  isBuiltIn: boolean;
  sourceRef: SourceRef;
  page: {
    size: 'A4' | 'Letter';
    marginTopCm: number;
    marginBottomCm: number;
    marginLeftCm: number;
    marginRightCm: number;
  };
  typography: {
    fontFamily: string;
    headingFontFamily: string;
    fontSizePt: number;
    h1SizePt?: number;
    h2SizePt?: number;
    h3SizePt?: number;
    h4SizePt?: number;
    coverTitleSizePt?: number;
    footnoteSizePt?: number;
    lineSpacing: number;
    firstLineIndentCm: number;
    firstParaNoIndentAfterHeading?: boolean;
    defaultTextAlign?: TextAlignMode;
    longQuoteIndentCm: number;
    longQuoteSizePt: number;
    longQuoteLineSpacing: number;
    paragraphSpaceBeforePt?: number;
    paragraphSpaceAfterPt: number;
    bodyLetterSpacingEm?: number;
    headingLetterSpacingEm?: number;
    hyphensAuto?: boolean;
    textWrapPretty?: boolean;
    numeralStyle?: NumeralStyleMode;
    dropCapFirstParagraph?: boolean;
    measureMaxCh?: number;
  };
  headings: {
    numberedSections: boolean;
    primarySectionNewPage: boolean;
    h1Centered: boolean;
    h1Bold: boolean;
    h1Uppercase?: boolean;
    h1BorderBottom?: boolean;
    h1SpaceBeforePt?: number;
    h1SpaceAfterPt?: number;
    h2SpaceBeforePt?: number;
    h2SpaceAfterPt?: number;
    levelLabel: 'secção' | 'seção' | 'capítulo';
  };
  pagination: {
    coverNumbered: boolean;
    preTextualNumbering: PreTextualNumbering;
    bodyStartNumberAtOne: boolean;
    numberPosition: PageNumberPosition;
    runningHeadMode: RunningHeadMode;
    runningHeadText: string;
    keepHeadingsWithNext: boolean;
    widowOrphanControl: boolean;
  };
  cover: {
    enabled: boolean;
    includeApprovalSheet: boolean;
    includeCatalogCardSpace: boolean;
    includeAbstract: boolean;
    includeToc: boolean;
    includeListOfFigures: boolean;
    includeListOfTables: boolean;
    insigniaLayout: InsigniaLayout;
    insigniaHeightCm: number;
    countryInsigniaDataUrl?: string;
    countryInsigniaLabel?: string;
    institutionInsigniaDataUrl?: string;
    institutionInsigniaLabel?: string;
    upperGapCm: number;
    titleGapCm: number;
  };
  limits?: {
    abstractMaxWords?: number;
    titleMaxWords?: number;
  };
  templateDocxBase64?: string;
  templateDocxName?: string;
}

export interface AcademicStylePreset {
  id: string;
  name: string;
  description?: string;
  isBuiltIn: boolean;
  fontFamily: string;
  lineSpacing: number;
  bodyPt: number;
  h1Pt: number;
  h2Pt: number;
  h3Pt: number;
  h4Pt: number;
  coverTitlePt: number;
  longQuotePt: number;
  footnotePt: number;
  h1Bold: boolean;
  h1Uppercase?: boolean;
  h1Centered?: boolean;
  h1BorderBottom?: boolean;
  h1SpaceBeforePt?: number;
  h1SpaceAfterPt?: number;
  h2SpaceBeforePt?: number;
  h2SpaceAfterPt?: number;
  defaultTextAlign?: TextAlignMode;
  firstLineIndentCm?: number;
  firstParaNoIndentAfterHeading?: boolean;
  paragraphSpaceBeforePt?: number;
  paragraphSpaceAfterPt?: number;
  longQuoteIndentCm?: number;
  longQuoteLineSpacing?: number;
  bodyLetterSpacingEm?: number;
  headingLetterSpacingEm?: number;
  hyphensAuto?: boolean;
  textWrapPretty?: boolean;
  numeralStyle?: NumeralStyleMode;
  dropCapFirstParagraph?: boolean;
  measureMaxCh?: number;
}

export interface AcademicMeta {
  institution: string;
  faculty: string;
  department: string;
  course: string;
  degree: string;
  advisor: string;
  coAdvisor: string;
  city: string;
  country: string;
  year: string;
  dueDate: string;
  courseCode: string;
  keywords: string[];
  abstractPt: string;
  abstractEn: string;
  dedication: string;
  acknowledgments: string;
  epigraph: string;
  runningHeadShort: string;
  orcid: string;
  authorNote: string;
  apaPaperVariant: 'student' | 'professional';
}

export interface ProjectObjective {
  id: string;
  text: string;
  linkedSectionTitle?: string;
  linkedConclusionSnippet?: string;
}

export interface ProjectCompass {
  problem: string;
  researchQuestion: string;
  hypothesis: string;
  generalObjective: string;
  specificObjectives: ProjectObjective[];
  methodSummary: string;
  scopeBoundary: string;
}

export interface ProjectConfig {
  mode: WorkModeId;
  methodology: MethodologyId;
  profileId: string;
  academicStyleId?: string;
  citationStyle: CitationStyleId;
  language: LanguageVariant;
  orthography: OrthographyMode;
  uiLocale: UiLocale;
  apaPaperSizeOverride?: 'A4' | 'Letter';
  academicMeta: AcademicMeta;
  compass: ProjectCompass;
}

// CSL-JSON inspired canonical bibliographic entry
export type CslItemType =
  | 'book'
  | 'chapter'
  | 'article-journal'
  | 'paper-conference'
  | 'thesis'
  | 'webpage'
  | 'report'
  | 'legislation';

export interface CslAuthor {
  family: string;
  given: string;
  literal?: string;
}

export interface CslReference {
  id: string;
  citeKey: string;
  type: CslItemType;
  title: string;
  containerTitle?: string; // journal, book title for chapter, site name
  authors: CslAuthor[];
  issuedYear: string;
  publisher?: string;
  publisherPlace?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  edition?: string;
  doi?: string;
  url?: string;
  accessedDate?: string;
  isbn?: string;
  abstractNote?: string;
  retractedWarning?: boolean;
  addedAt: number;
}

export type ReadingNoteKind = 'citacao-direta' | 'parafrase' | 'comentario' | 'resumo';

export interface ReadingNoteCard {
  id: string;
  citeKey: string;
  kind: ReadingNoteKind;
  page?: string;
  quoteText: string;
  comment: string;
  tags: string[];
  createdAt: number;
}

export interface CitationUsageIssue {
  id: string;
  severity: 'error' | 'warning' | 'info';
  title: string;
  detail: string;
  citeKey?: string;
}

// Graphical Chart & Number Line Spec (stored in node + re-editable)
export type ChartKind = 'cartesian' | 'number-line' | 'line' | 'bar' | 'scatter';

export interface ChartDataSeries {
  id: string;
  label: string;
  color: string;
  values: number[];
  xyPoints?: { x: number; y: number }[];
  dashed?: boolean;
}

export interface CartesianFunctionSpec {
  id: string;
  expression: string;
  label: string;
  color: string;
  strokeWidth: number;
  dashed?: boolean;
}

export interface CartesianPointSpec {
  id: string;
  x: number;
  y: number;
  label: string;
  filled: boolean;
  color: string;
}

export interface NumberLineMarkerSpec {
  id: string;
  value: number;
  label: string;
  kind: 'closed-dot' | 'open-dot' | 'tick-label';
  color: string;
}

export interface NumberLineIntervalSpec {
  id: string;
  from: number;
  to: number;
  leftInclusive: boolean;
  rightInclusive: boolean;
  leftRay?: boolean;
  rightRay?: boolean;
  color: string;
  label: string;
}

export interface ChartBuilderSpec {
  kind: ChartKind;
  figureId?: string;
  title: string;
  caption: string;
  sourceNote: string;
  widthPx: number;
  heightPx: number;
  themeStyle: 'editorial-color' | 'grayscale-print';
  showGrid: boolean;
  showAxisArrows: boolean;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  xStep: number;
  yStep: number;
  xLabel: string;
  yLabel: string;
  functions: CartesianFunctionSpec[];
  points: CartesianPointSpec[];
  categories?: string[];
  dataSeries?: ChartDataSeries[];
  autoBounds?: boolean;
  showTrendline?: boolean;
  showDataValues?: boolean;
  numberLineMin: number;
  numberLineMax: number;
  numberLineStep: number;
  numberLineUnitLabel: string;
  numberLineMarkers: NumberLineMarkerSpec[];
  numberLineIntervals: NumberLineIntervalSpec[];
}

export interface EquationSpec {
  latex: string;
  displayMode: boolean;
  label: string;
}

export interface WorkModeDefinition {
  id: WorkModeId;
  name: string;
  shortName: string;
  description: string;
  isAcademic: boolean;
  defaultProfileId: string;
  defaultStyleId: WritingStyleId;
  requiredSections: string[];
  optionalSections: string[];
  sourceRef: SourceRef;
}

export interface MethodologyDefinition {
  id: MethodologyId;
  name: string;
  nature: 'básica' | 'aplicada' | 'teórica';
  approach: 'quantitativa' | 'qualitativa' | 'mista' | 'teórica';
  summary: string;
  reportingGuidelineName: string;
  checklistItems: {
    id: string;
    sectionHint: string;
    label: string;
  }[];
  recommendedSections: {
    title: string;
    prompt: string;
  }[];
  sourceRef: SourceRef;
}

export interface JuryQuestion {
  id: string;
  category: 'problema' | 'metodo' | 'evidencia' | 'amarracao' | 'normas';
  question: string;
  whyAsked: string;
  howToDefend: string;
  sourceRef: SourceRef;
}

export type EditorFontFamilyId =
  | 'Times New Roman'
  | 'Arial'
  | 'Calibri'
  | 'Source Serif 4'
  | 'Plus Jakarta Sans'
  | 'Fraunces'
  | 'Georgia'
  | 'Times New Roman'
  | 'Arial'
  | 'Calibri'
  | 'Garamond'
  | 'Cambria'
  | 'Palatino Linotype'
  | 'Verdana'
  | 'JetBrains Mono';

export interface EditorSettings {
  editorFontFamily: EditorFontFamilyId;
  editorFontSizePx: number;
  editorLineHeight: number;
  editorMaxWidthPx: number;
  spellcheckEnabled: boolean;
  orthographyCheckEnabled: boolean;
  liveAnalysisEnabled: boolean;
  inlineIssueHighlights: boolean;
  autosaveEnabled: boolean;
  autosaveIntervalSec: number;
  maxVersionHistory: number;
  defaultOutputFormat: OutputFormat;
  showStatusMetrics: boolean;
  defaultStyleId: WritingStyleId;
}

export type AcademicPhaseId =
  | 'introducao'
  | 'referencial'
  | 'metodologia'
  | 'resultados'
  | 'discussao'
  | 'conclusao';

export interface PhaseWritingGuide {
  id: AcademicPhaseId;
  order: number;
  title: string;
  shortTitle: string;
  goalSummary: string;
  recommendedVerbs: string[];
  essentialMoves: string[];
  starters: { label: string; text: string }[];
  avoidPitfalls: string[];
  diagnosticQuestion: string;
  sourceRef: SourceRef;
}

export interface WaltonSchemeGuide {
  id: string;
  name: string;
  category: 'autoridade' | 'evidencia' | 'causal' | 'analogia' | 'pratico';
  bestUsedIn: AcademicPhaseId[];
  summary: string;
  premisePattern: string[];
  conclusionPattern: string;
  slots: { label: string; hint: string; placeholder: string }[];
  criticalQuestions: string[];
  sourceRef: SourceRef;
}

export interface ArgumentStrengthReport {
  hasClaim: boolean;
  hasEvidenceOrCitation: boolean;
  hasConnectorOrWarrant: boolean;
  hasHedgingOrQualifier: boolean;
  absoluteClaimsFound: string[];
  score: number;
  summary: string;
}

export type ChecklistSectionLinkMap = Record<string, string>;

export interface ReportingChecklistItem {
  id: string;
  code: string;
  sectionHint: string;
  label: string;
  autoKeywords: string[];
}

export interface ReportingChecklistPreset {
  id: string;
  name: string;
  shortName: string;
  methodologyIds: MethodologyId[];
  description: string;
  items: ReportingChecklistItem[];
  sourceRef: SourceRef;
}

export type ChecklistLinkStatus =
  | 'reportado'
  | 'auto_sugerido'
  | 'marcado_sem_vinculo'
  | 'pendente';

export interface ChecklistItemLinkEvaluation {
  itemId: string;
  code: string;
  sectionHint: string;
  label: string;
  checked: boolean;
  linkedHeadingText: string | null;
  isManualLink: boolean;
  linkedOutlineIndexInParent: number | null;
  evidenceSnippet: string | null;
  status: ChecklistLinkStatus;
}

export interface ReportingChecklistEvaluation {
  preset: ReportingChecklistPreset;
  items: ChecklistItemLinkEvaluation[];
  checkedCount: number;
  linkedCount: number;
  reportedCount: number;
  totalCount: number;
  completionPct: number;
}

export interface ProjectSectionFile {
  id: string;
  order: number;
  title: string;
  filename: string;
  content: string;
  updatedAt: number;
}

export interface ProjectWorkspace {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  projectConfig: ProjectConfig;
  activeSectionId: string;
  sections: ProjectSectionFile[];
  citations: CslReference[];
  readingNotes: ReadingNoteCard[];
  checkedChecklistIds: Record<string, boolean>;
  checklistSectionLinks: ChecklistSectionLinkMap;
}

export interface SessionGoalState {
  presetMinutes: 15 | 25 | 45;
  wordGoal: number;
  sessionStartWords: number;
  nextStepNote: string;
  lastUpdatedAt: number;
}

