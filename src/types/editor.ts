export type OutputFormat = 'free' | 'jekyll';
export type ViewMode = 'editor' | 'preview' | 'split';
export type ThemeMode = 'auto' | 'light' | 'dark';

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
