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
  nameEn?: string;
  description: string;
  descriptionEn?: string;
  category: string;
  categoryEn?: string;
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
  | 'tese-artigos'
  | 'projeto-pesquisa'
  | 'relatorio-tecnico'
  | 'protocolo-revisao'
  | 'relato-caso'
  | 'resumo-expandido'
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

export type BuiltInCitationStyleId =
  | 'apa-7'
  | 'apa-6'
  | 'abnt-2023'
  | 'abnt-2002'
  | 'np-iso-690-2024'
  | 'np-405'
  | 'harvard'
  | 'mla'
  | 'vancouver'
  | 'ieee'
  | 'chicago';

export type CitationStyleId = BuiltInCitationStyleId | (string & {});

export type LanguageVariant = 'pt-PT' | 'pt-BR' | 'en';
export type OrthographyMode = 'ao90' | 'pre-ao90';
export type UiLocale = 'pt' | 'en';

export type InsigniaLayout = 'stacked-center' | 'split-top' | 'left-header' | 'national-center-inst-left';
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
    longQuoteRightIndentCm?: number;
    longQuoteSizePt: number;
    longQuoteLineSpacing: number;
    longQuoteAlign?: TextAlignMode;
    longQuoteSpaceBeforePt?: number;
    longQuoteSpaceAfterPt?: number;
    longQuoteCustomized?: boolean;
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
    doubleSided?: boolean;
  };
  cover: {
    enabled: boolean;
    includeTitlePage?: boolean;
    titlePageNoteAlign?: 'right' | 'center' | 'left';
    titlePageNoteIndentCm?: number;
    titlePageNoteWidthPct?: number;
    titlePageNoteFontSizePt?: number;
    titlePageNoteLineSpacing?: number;
    tocLabel?: 'Sumário' | 'Índice' | 'Índice Geral';
    includeApprovalSheet: boolean;
    includeCatalogCardSpace: boolean;
    includeAbstract: boolean;
    includeToc: boolean;
    includeListOfFigures: boolean;
    includeListOfTables: boolean;
    includeListOfAcronyms?: boolean;
    includeSpine?: boolean;
    includeListOfSymbols?: boolean;
    insigniaLayout: InsigniaLayout;
    insigniaHeightCm: number;
    countryInsigniaHeightCm?: number;
    institutionInsigniaHeightCm?: number;
    insigniaGapCm?: number;
    headerTopOffsetCm?: number;
    headerAlign?: 'center' | 'left' | 'right';
    headerFontSizePt?: number;
    headerLineSpacing?: number;
    headerUppercase?: boolean;
    headerCustomLines?: string;
    headerMaxLines?: number;
    showAuthorOnCover?: boolean;
    authorFontSizePt?: number;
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
    bodyMaxWords?: number;
    maxReferences?: number;
    structuredAbstractRequired?: boolean;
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
  longQuoteRightIndentCm?: number;
  longQuoteLineSpacing?: number;
  longQuoteAlign?: TextAlignMode;
  longQuoteSpaceBeforePt?: number;
  longQuoteSpaceAfterPt?: number;
  bodyLetterSpacingEm?: number;
  headingLetterSpacingEm?: number;
  hyphensAuto?: boolean;
  textWrapPretty?: boolean;
  numeralStyle?: NumeralStyleMode;
  dropCapFirstParagraph?: boolean;
  measureMaxCh?: number;
}

export interface AcronymEntry {
  acronym: string;
  expansion: string;
}

export interface SymbolEntry {
  symbol: string;
  description: string;
}

export interface GlossaryEntry {
  term: string;
  definition: string;
}

export interface PostTextualBlock {
  id: string;
  label?: string;
  title: string;
  content: string;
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
  errata?: string;
  dedication: string;
  acknowledgments: string;
  epigraph: string;
  acronyms?: AcronymEntry[];
  symbols?: SymbolEntry[];
  glossary?: GlossaryEntry[];
  appendices?: PostTextualBlock[];
  annexes?: PostTextualBlock[];
  indexTerms?: string[];
  runningHeadShort: string;
  orcid: string;
  authorNote: string;
  natureNote?: string;
  apaPaperVariant: 'student' | 'professional';
}

export interface ProjectObjective {
  id: string;
  text: string;
  bloomLevel?: string;
  linkedSectionTitle?: string;
  linkedConclusionSnippet?: string;
}

export interface TimelineStageItem {
  id: string;
  stage: string;
  period: string;
  status: 'planeado' | 'em-curso' | 'concluido';
  deliverable?: string;
}

export type JuryRubricStatus = 'pendente' | 'parcial' | 'atendido';

export interface JuryRubricCriterion {
  id: string;
  criterion: string;
  weightLabel?: string;
  status: JuryRubricStatus;
  notes: string;
}

export type PicoFrameworkId = 'PICO' | 'PICOS' | 'PECO' | 'PCC';

export interface PicoPccSpec {
  framework: PicoFrameworkId;
  population: string;
  populationSynonyms?: string;
  intervention: string;
  interventionSynonyms?: string;
  comparator?: string;
  comparatorSynonyms?: string;
  outcome: string;
  outcomeSynonyms?: string;
  studyDesign?: string;
  concept?: string;
  conceptSynonyms?: string;
  context?: string;
  contextSynonyms?: string;
  timeframe?: string;
  databases?: string;
  inclusionCriteria?: string;
  exclusionCriteria?: string;
}

export type AssistantExperienceLevel = 'iniciante' | 'avancado';

export type KnowledgeAreaId =
  | 'geral'
  | 'saude'
  | 'educacao'
  | 'tecnologia'
  | 'gestao'
  | 'direito-sociais';

export type FeasibilityCheckKey =
  | 'accessData'
  | 'fitsDeadline'
  | 'enoughLiterature'
  | 'isEthical';

export interface TopicSetup {
  broadInterest?: string;
  areaId?: KnowledgeAreaId;
  scopeWhat?: string;
  scopeWho?: string;
  scopeWhere?: string;
  scopeWhen?: string;
  delimitedTopic?: string;
  feasibilityChecks?: Partial<Record<FeasibilityCheckKey, boolean | null>>;
  chosenApproach?: string;
  targetAudience?: string;
  tone?: string;
}

export interface ProjectCompass {
  problem: string;
  researchQuestion: string;
  hypothesis: string;
  generalObjective: string;
  specificObjectives: ProjectObjective[];
  methodSummary: string;
  scopeBoundary: string;
  timeline?: TimelineStageItem[];
  juryRubrics?: JuryRubricCriterion[];
  picoFramework?: PicoPccSpec;
  topicSetup?: TopicSetup;
}

export interface ProjectConfig {
  mode: WorkModeId;
  methodology: MethodologyId;
  selectedTechniqueId?: string;
  profileId: string;
  academicStyleId?: string;
  citationStyle: CitationStyleId;
  language: LanguageVariant;
  orthography: OrthographyMode;
  uiLocale: UiLocale;
  apaPaperSizeOverride?: 'A4' | 'Letter';
  primarySectionNewPageOverride?: boolean;
  doubleSidedOverride?: boolean;
  academicMeta: AcademicMeta;
  compass: ProjectCompass;
}

// CSL-JSON inspired canonical bibliographic entry
export type CslItemType =
  | 'article-journal'
  | 'article-newspaper'
  | 'article-magazine'
  | 'book'
  | 'chapter'
  | 'entry-encyclopedia'
  | 'paper-conference'
  | 'thesis'
  | 'report'
  | 'preprint'
  | 'webpage'
  | 'legislation'
  | 'patent'
  | 'software'
  | 'motion_picture'
  | 'interview';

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
  containerTitle?: string; // journal, newspaper, magazine, book title for chapter, site name
  editors?: string; // book organizers / editors for chapters
  section?: string; // newspaper section/caderno or genre subtype
  authors: CslAuthor[];
  issuedYear: string;
  publisher?: string;
  publisherPlace?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  edition?: string;
  doi?: string;
  pmid?: string;
  url?: string;
  accessedDate?: string;
  isbn?: string;
  abstractNote?: string;
  retractedWarning?: boolean;
  doiCheckStatus?: 'valid' | 'invalid' | 'retracted' | 'unchecked';
  doiCheckMessage?: string;
  doiCheckedAt?: number;
  addedAt: number;
}

export type ReadingNoteKind = 'citacao-direta' | 'parafrase' | 'comentario' | 'resumo';

export interface ReadingNoteCard {
  id: string;
  citeKey: string;
  kind: ReadingNoteKind;
  title?: string;
  zettelCode?: string;
  page?: string;
  quoteText: string;
  comment: string;
  tags: string[];
  linkedNoteIds?: string[];
  createdAt: number;
  updatedAt?: number;
}

export interface CitationUsageIssue {
  id: string;
  severity: 'error' | 'warning' | 'info';
  title: string;
  detail: string;
  citeKey?: string;
}

// Graphical Chart, Fraction, Set & Number Line Spec (stored in node + re-editable)
export type ChartKind =
  | 'cartesian'
  | 'number-line'
  | 'line'
  | 'bar'
  | 'scatter'
  | 'pie'
  | 'fractions'
  | 'sets';

export type IntervalNotationStandard = 'pt' | 'br';
export type FractionShapeKind = 'circle' | 'rectangle' | 'square';
export type FractionRectLayout = 'grid' | 'vertical' | 'horizontal';
export type SetOperationKind =
  | 'none'
  | 'union'
  | 'intersection'
  | 'diff-ab'
  | 'diff-ba'
  | 'sym-diff'
  | 'complement-a'
  | 'complement-union'
  | 'complement-inter'
  | 'disjoint'
  | 'subset'
  | 'custom';
export type SetRegionKey = 'A' | 'B' | 'C' | 'AB' | 'AC' | 'BC' | 'ABC' | 'U';

export type ChartColorPaletteId =
  | 'editorial'
  | 'okabe-ito'
  | 'ocean'
  | 'earth'
  | 'grayscale';

export type FractionMode = 'single' | 'compare' | 'add' | 'subtract' | 'multiply';
export type NumberLineSetOp = 'none' | 'intersection' | 'union' | 'diff-ab' | 'diff-ba' | 'sym-diff';

export interface VennFunctionPair {
  id?: string;
  from: string;
  to: string;
}

export interface PieSliceSpec {
  id: string;
  label: string;
  value: number;
  color: string;
  exploded?: boolean;
}

export interface ChartDataSeries {
  id: string;
  label: string;
  color: string;
  values: number[];
  xyPoints?: { x: number; y: number }[];
  dashed?: boolean;
  strokeWidth?: number;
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
  showCoords?: boolean;
  labelDx?: number;
  labelDy?: number;
  filled: boolean;
  color: string;
}

export interface NumberLineMarkerSpec {
  id: string;
  value: number;
  label: string;
  kind: 'closed-dot' | 'open-dot' | 'tick-label';
  color: string;
  displayMode?: 'text' | 'fraction' | 'decimal';
  fractionNum?: number;
  fractionDen?: number;
  position?: 'below' | 'above';
}

export interface NumberLineIntervalSpec {
  id: string;
  from: number;
  to: number;
  leftInclusive: boolean;
  rightInclusive: boolean;
  leftRay?: boolean;
  rightRay?: boolean;
  autoLabel?: boolean;
  color: string;
  label: string;
}

export interface ChartCustomTextItem {
  id: string;
  text: string;
  xPct: number;
  yPct: number;
  rotation: number;
  fontSize?: number;
  color?: string;
  bold?: boolean;
  italic?: boolean;
  bgColor?: string;
  showHalo?: boolean;
  hidePoint?: boolean;
}

export type DrawingArrowLineStyle = 'solid' | 'dashed' | 'dotted';
export type DrawingArrowHeadStyle =
  | 'triangle'
  | 'stealth'
  | 'open'
  | 'diamond'
  | 'dot'
  | 'bar'
  | 'none';
export type DrawingArrowTailStyle =
  | 'none'
  | 'triangle'
  | 'stealth'
  | 'open'
  | 'dot'
  | 'bar';

export interface CustomArrowItem {
  id: string;
  label?: string;
  xPct: number;
  yPct: number;
  lengthPx: number;
  rotation: number;
  curvature: number;
  lineStyle: DrawingArrowLineStyle;
  strokeWidth: number;
  color: string;
  headStyle: DrawingArrowHeadStyle;
  tailStyle: DrawingArrowTailStyle;
  headSize?: number;
  opacity?: number;
  hidePoint?: boolean;
  hideBox?: boolean;
  boxOpacity?: number;
}

export interface ChartBuilderSpec {
  kind: ChartKind;
  figureId?: string;
  title: string;
  caption: string;
  sourceNote: string;
  widthPx: number;
  heightPx: number;
  chartZoom?: number;
  chartPanX?: number;
  chartPanY?: number;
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
  // Universal visual customization
  fontFamily?: 'serif' | 'sans' | 'mono';
  fontScale?: number;
  backgroundColor?: string;
  plotBackgroundColor?: string;
  titleAlign?: 'center' | 'left';
  gridStyle?: 'solid' | 'dashed' | 'dotted';
  gridOpacity?: number;
  legendPosition?: 'top' | 'bottom' | 'right' | 'none';
  legendScale?: number;
  legendOffsetX?: number;
  legendOffsetY?: number;
  textColorMode?: 'default' | 'custom';
  textColor?: string;
  colorPaletteId?: ChartColorPaletteId;
  valueSuffix?: string;
  decimalPlaces?: number;
  customTexts?: ChartCustomTextItem[];
  customArrows?: CustomArrowItem[];
  // Pie / Donut customization
  pieSlices?: PieSliceSpec[];
  pieDeclaredTotal?: number | null;
  donutInnerRatio?: number;
  pieStartAngleDeg?: number;
  piePadAngleDeg?: number;
  pieSortMode?: 'none' | 'desc' | 'asc';
  pieLabelMode?: 'percent' | 'value' | 'label-percent' | 'label-value' | 'all' | 'none';
  pieLabelPosition?: 'outside' | 'inside';
  pieStrokeColor?: string;
  pieStrokeWidth?: number;
  pieExplodeDistance?: number;
  donutCenterTitle?: string;
  donutCenterSubtitle?: string;
  // Line customization
  lineSmooth?: boolean;
  lineAreaFill?: boolean;
  linePointShape?: 'circle' | 'square' | 'diamond' | 'none';
  lineStrokeWidth?: number;
  // Bar customization
  barOrientation?: 'vertical' | 'horizontal';
  barStacked?: boolean;
  barRadius?: number;
  barWidthRatio?: number;
  // Scatter customization
  scatterPointRadius?: number;
  scatterPointShape?: 'circle' | 'square' | 'diamond' | 'triangle';
  scatterShowRegressionEq?: boolean;
  // Cartesian & shared ruler graduation customization
  cartesianShowFrame?: boolean;
  cartesianShowOriginZero?: boolean;
  cartesianShowPointCoords?: boolean;
  cartesianPointSize?: 'small' | 'medium' | 'large';
  cartesianFunctionNotation?: 'fx' | 'y';
  cartesianXTickPosition?: 'below' | 'above' | 'none';
  cartesianYTickPosition?: 'left' | 'right' | 'none';
  cartesianTickOffset?: number;
  cartesianAspectMode?: 'auto' | '1:1' | '2:1' | '1:2' | 'custom';
  cartesianAspectRatio?: number;
  axisThickness?: number;
  tickThickness?: number;
  rulerShowUnits?: boolean;
  rulerShowHalves?: boolean;
  rulerShowTenths?: boolean;
  // Number line customization
  intervalNotation?: IntervalNotationStandard;
  numberLineThickness?: number;
  numberLineShowSubticks?: boolean;
  numberLineSubdivisions?: number;
  numberLineIntervalElevation?: number;
  numberLineIntervalStrokeWidth?: number;
  numberLineDropStrokeWidth?: number;
  numberLineDropStyle?: 'dashed' | 'solid';
  numberLineSetOp?: NumberLineSetOp;
  numberLineHatchHeightMode?: 'low' | 'highest-bar';
  // Fractions representation customization
  fractionNumerator?: number;
  fractionDenominator?: number;
  fractionShape?: FractionShapeKind;
  fractionRectLayout?: FractionRectLayout;
  fractionShowMixed?: boolean;
  fractionShowKindBadge?: boolean;
  fractionFillColor?: string;
  fractionEmptyColor?: string;
  fractionCompareEnabled?: boolean;
  fractionMode?: FractionMode;
  fractionNumerator2?: number;
  fractionDenominator2?: number;
  fractionFillColor2?: string;
  fractionResultColor?: string;
  // Sets & Venn diagrams + Function relations customization
  setsDiagramMode?: 'venn' | 'function';
  setsCount?: 2 | 3;
  setsOperation?: SetOperationKind;
  setsUniverseLabel?: string;
  setsLabelA?: string;
  setsLabelB?: string;
  setsLabelC?: string;
  setsElementsA?: string;
  setsElementsB?: string;
  setsElementsC?: string;
  setsElementsU?: string;
  setsContentMode?: 'elements' | 'abstract' | 'cardinality';
  setsShowElementDots?: boolean;
  setsShadingStyle?: 'hatch' | 'fill' | 'both';
  setsColorA?: string;
  setsColorB?: string;
  setsColorC?: string;
  setsHighlightColor?: string;
  setsCustomRegions?: SetRegionKey[];
  setsShowFormulaBar?: boolean;
  setsCircleSpread?: number;
  setsOffsetX?: number;
  setsElementSpacing?: number;
  setsFunctionLabel?: string;
  setsFunctionPairs?: VennFunctionPair[];
  setsFunctionShowCodomain?: boolean;
}

export type EquationFractionSize = 'reduced' | 'normal';

export interface EquationSpec {
  latex: string;
  displayMode: boolean;
  label: string;
  fractionSize?: EquationFractionSize;
  customTexts?: ChartCustomTextItem[];
  customArrows?: CustomArrowItem[];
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

export interface MethodologyAnalysisTechnique {
  id: string;
  name: string;
  summary: string;
  stages: string[];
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
  analysisTechniques?: MethodologyAnalysisTechnique[];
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
  equationFractionSize: EquationFractionSize;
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

export type WorkspaceSectionRole = 'front-chapter' | 'article' | 'synthesis-chapter';

export type ArticlePublicationStatus =
  | 'em-preparacao'
  | 'submetido'
  | 'revisao'
  | 'aceite'
  | 'publicado';

export interface ArticleChapterMeta {
  journalTarget?: string;
  publicationStatus?: ArticlePublicationStatus;
  doi?: string;
  coAuthorsNote?: string;
  includeArticleNotice?: boolean;
}

export interface ProjectSectionFile {
  id: string;
  order: number;
  title: string;
  filename: string;
  content: string;
  updatedAt: number;
  sectionRole?: WorkspaceSectionRole;
  articleMeta?: ArticleChapterMeta;
}

export type WorkspaceAssetFolder = 'figuras' | 'anexos';

export interface WorkspaceAssetFile {
  id: string;
  folder: WorkspaceAssetFolder;
  filename: string;
  mimeType: string;
  dataUrl: string;
  sizeBytes: number;
  addedAt: number;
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
  assets?: WorkspaceAssetFile[];
}

export interface SessionGoalState {
  presetMinutes: 15 | 25 | 45;
  wordGoal: number;
  sessionStartWords: number;
  nextStepNote: string;
  lastUpdatedAt: number;
}

export type CitationSystemKind = 'author-date' | 'author-page' | 'numeric';
export type CitationLocatorMode = 'keep-prefix' | 'strip-prefix';
export type BibliographyAuthorNameFormat =
  | 'LAST_INITIALS_DOT'
  | 'LAST_UPPER_FIRST'
  | 'LAST_FIRST'
  | 'LAST_INITIALS_NODOT'
  | 'INITIALS_DOT_LAST'
  | 'MLA_FIRST_INVERTED';
export type BibliographyTemplateGroupKey =
  | 'periodical'
  | 'chapter'
  | 'book'
  | 'thesis'
  | 'webpage'
  | 'default';

export interface InlineCitationRuleConfig {
  citationKind: CitationSystemKind;
  parentheticalWrap: '()' | '[]';
  numericNarrativeFormat: 'author-bracket' | 'in-bracket';
  numericNarrativePrefix: string;
  parentheticalAuthorCase: 'normal' | 'upper';
  narrativeAuthorCase: 'normal' | 'upper';
  twoAuthorsConnectorParenthetical: string;
  twoAuthorsConnectorNarrative: string;
  threePlusJoinDelimiterParenthetical: string;
  threePlusConnectorParenthetical: string;
  threePlusOxfordCommaParenthetical: boolean;
  threePlusJoinDelimiterNarrative: string;
  threePlusConnectorNarrative: string;
  etAlThreshold: number;
  etAlThresholdFirstMention?: number;
  etAlText: string;
  authorYearSeparator: string;
  locatorMode: CitationLocatorMode;
  locatorSeparatorParenthetical: string;
  locatorSeparatorNarrative: string;
  apudLabel: string;
}

export interface BibliographyAuthorRuleConfig {
  sortOrder: 'alphabetical' | 'cited-order';
  nameFormat: BibliographyAuthorNameFormat;
  maxAuthorsBeforeEtAl: number;
  etAlDisplayCount: number;
  etAlUseEllipsisLastAuthor: boolean;
  etAlText: string;
  etAlCommaBefore: boolean;
  authorSeparator: string;
  twoAuthorsConnector: string;
  lastAuthorConnector: string;
  endAuthorsWithDot: boolean;
}

export interface BibliographyTemplateSet {
  periodical: string;
  chapter: string;
  book: string;
  thesis: string;
  webpage: string;
  default: string;
  typeOverrides?: Partial<Record<CslItemType, string>>;
}

export interface CitationStylePreset {
  id: string;
  name: string;
  shortName: string;
  system: 'autor-data' | 'numerico';
  description: string;
  isBuiltIn: boolean;
  basedOnId?: BuiltInCitationStyleId;
  parentheticalExample?: string;
  narrativeExample?: string;
  inline: InlineCitationRuleConfig;
  bibliography: BibliographyAuthorRuleConfig;
  templates: BibliographyTemplateSet;
  updatedAt?: number;
}
