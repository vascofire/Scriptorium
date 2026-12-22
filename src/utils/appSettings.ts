import type {
  EditorFontFamilyId,
  EditorSettings,
  EquationFractionSize,
  UiLocale,
  WritingStyleId,
} from '../types/editor';

export const EDITOR_SETTINGS_STORAGE_KEY = 'scriptorium-editor-settings-v1';

export type SettingsCategoryId =
  | 'geral'
  | 'visualizacao'
  | 'revisao'
  | 'guardar'
  | 'academico'
  | 'ia'
  | 'avancado';

export interface SettingsCategoryMeta {
  id: SettingsCategoryId;
  label: string;
  subtitle: string;
  keywords: string[];
}

export const SETTINGS_CATEGORIES: SettingsCategoryMeta[] = [
  {
    id: 'geral',
    label: 'Geral',
    subtitle: 'Idioma, aparência, identidade do documento e modo de trabalho',
    keywords: [
      'idioma',
      'português',
      'inglês',
      'tema',
      'claro',
      'escuro',
      'cinza',
      'contraste',
      'autor',
      'instituição',
      'acordo',
      'ortográfico',
      'ao90',
      'modo',
    ],
  },
  {
    id: 'visualizacao',
    label: 'Visualização',
    subtitle: 'Folha de edição, zoom, tipografia e painéis laterais',
    keywords: [
      'vista',
      'paginada',
      'dividida',
      'markdown',
      'zoom',
      'fonte',
      'letra',
      'tamanho',
      'entrelinha',
      'largura',
      'numeração',
      'secções',
      'painel',
      'foco',
      'zen',
      'barra de estado',
      'métricas',
      'fração',
      'frações',
      'numerador',
      'denominador',
      'equação',
      'equações',
    ],
  },
  {
    id: 'revisao',
    label: 'Revisão',
    subtitle: 'Verificação ortográfica, acordo pt-PT e análise ao vivo',
    keywords: [
      'ortografia',
      'spellcheck',
      'revisão',
      'acordo',
      'análise',
      'ao vivo',
      'sublinhado',
      'alertas',
      'estilo',
      'esquema',
      'coesão',
    ],
  },
  {
    id: 'guardar',
    label: 'Guardar',
    subtitle: 'Gravação automática, histórico de versões e pasta local',
    keywords: [
      'guardar',
      'autosave',
      'rascunho',
      'intervalo',
      'histórico',
      'versões',
      'jekyll',
      'markdown',
      'pasta',
    ],
  },
  {
    id: 'academico',
    label: 'Académico & Normas',
    subtitle: 'Perfil institucional, citações, variante APA e metodologia',
    keywords: [
      'apa',
      'abnt',
      'np',
      'iso',
      'vancouver',
      'ieee',
      'citação',
      'citações',
      'perfil',
      'norma',
      'capa',
      'metodologia',
      'estudante',
      'profissional',
      'papel',
      'a4',
      'letter',
    ],
  },
  {
    id: 'ia',
    label: 'IA & Provedores',
    subtitle: 'Presets OpenAI, Gemini, DeepSeek, provedores personalizados e modelos',
    keywords: [
      'ia',
      'ai',
      'openai',
      'gemini',
      'deepseek',
      'openrouter',
      'groq',
      'ollama',
      'lm studio',
      'modelo',
      'modelos',
      'provedor',
      'provedores',
      'url',
      'endpoint',
    ],
  },
  {
    id: 'avancado',
    label: 'Avançado',
    subtitle: 'Largura de painéis, rascunhos locais e reposição de fábrica',
    keywords: [
      'avançado',
      'repor',
      'fábrica',
      'painéis',
      'rascunho',
      'limpar',
      'predefinições',
    ],
  },
];

export const SETTINGS_CATEGORIES_EN: SettingsCategoryMeta[] = [
  {
    id: 'geral',
    label: 'General',
    subtitle: 'Language, theme appearance, document identity, and work mode',
    keywords: [
      'language',
      'english',
      'portuguese',
      'locale',
      'theme',
      'light',
      'dark',
      'gray',
      'contrast',
      'author',
      'institution',
      'orthography',
      'ao90',
      'mode',
    ],
  },
  {
    id: 'visualizacao',
    label: 'Display',
    subtitle: 'Editing sheet, zoom, typography, fractions, and side panels',
    keywords: [
      'view',
      'paged',
      'split',
      'markdown',
      'zoom',
      'font',
      'size',
      'line spacing',
      'width',
      'numbering',
      'sections',
      'panel',
      'focus',
      'zen',
      'status bar',
      'metrics',
      'fraction',
      'fractions',
      'numerator',
      'denominator',
      'equation',
      'equations',
    ],
  },
  {
    id: 'revisao',
    label: 'Proofing',
    subtitle: 'Spellchecking, Portuguese orthography check, and live analysis',
    keywords: [
      'spelling',
      'spellcheck',
      'proofing',
      'orthography',
      'analysis',
      'live',
      'underline',
      'highlights',
      'style',
      'scheme',
      'cohesion',
    ],
  },
  {
    id: 'guardar',
    label: 'Save',
    subtitle: 'Auto-recovery, version history limit, and local folder',
    keywords: [
      'save',
      'autosave',
      'draft',
      'interval',
      'history',
      'versions',
      'jekyll',
      'markdown',
      'folder',
    ],
  },
  {
    id: 'academico',
    label: 'Academic & Standards',
    subtitle: 'Institutional profile, citations, APA variant, and methodology',
    keywords: [
      'apa',
      'abnt',
      'np',
      'iso',
      'vancouver',
      'ieee',
      'citation',
      'citations',
      'profile',
      'standard',
      'cover',
      'methodology',
      'student',
      'professional',
      'paper',
      'a4',
      'letter',
    ],
  },
  {
    id: 'ia',
    label: 'AI & Providers',
    subtitle: 'OpenAI, Gemini, DeepSeek presets, custom providers, and model picker',
    keywords: [
      'ai',
      'ia',
      'openai',
      'gemini',
      'deepseek',
      'openrouter',
      'groq',
      'ollama',
      'lm studio',
      'model',
      'models',
      'provider',
      'providers',
      'url',
      'endpoint',
    ],
  },
  {
    id: 'avancado',
    label: 'Advanced',
    subtitle: 'Panel widths, local recovery drafts, and factory reset',
    keywords: [
      'advanced',
      'reset',
      'factory',
      'panels',
      'draft',
      'clear',
      'defaults',
    ],
  },
];

export function getSettingsCategories(uiLocale: UiLocale = 'pt'): SettingsCategoryMeta[] {
  return uiLocale === 'en' ? SETTINGS_CATEGORIES_EN : SETTINGS_CATEGORIES;
}

export const VALID_EDITOR_FONTS: EditorFontFamilyId[] = [
  'Source Serif 4',
  'Plus Jakarta Sans',
  'Fraunces',
  'Georgia',
  'Times New Roman',
  'Arial',
  'Calibri',
  'Garamond',
  'Cambria',
  'Palatino Linotype',
  'Verdana',
  'JetBrains Mono',
];

const VALID_STYLES: WritingStyleId[] = [
  'esquema-1',
  'esquema-2',
  'esquema-3',
  'esquema-4',
  'esquema-5-v1',
  'esquema-5-v2',
  'esquema-6',
  'piramide-invertida',
  'scqa',
  'toulmin',
  'problema-solucao',
  'dialetica',
  'tutorial',
  'recensao',
  'informativo',
];

export function DEFAULT_EDITOR_SETTINGS(): EditorSettings {
  return {
    editorFontFamily: 'Source Serif 4',
    editorFontSizePx: 16.5,
    editorLineHeight: 1.75,
    editorMaxWidthPx: 794,
    equationFractionSize: 'reduced',
    spellcheckEnabled: true,
    orthographyCheckEnabled: true,
    liveAnalysisEnabled: true,
    inlineIssueHighlights: true,
    autosaveEnabled: true,
    autosaveIntervalSec: 2,
    maxVersionHistory: 20,
    defaultOutputFormat: 'free',
    showStatusMetrics: true,
    defaultStyleId: 'esquema-1',
  };
}

function clampNum(value: unknown, min: number, max: number, fallback: number, step = 1): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  const clamped = Math.min(max, Math.max(min, n));
  return Math.round(clamped / step) * step;
}

export function normalizeEditorSettings(raw: Partial<EditorSettings> | null | undefined): EditorSettings {
  const def = DEFAULT_EDITOR_SETTINGS();
  if (!raw || typeof raw !== 'object') return def;

  const font = VALID_EDITOR_FONTS.includes(raw.editorFontFamily as EditorFontFamilyId)
    ? (raw.editorFontFamily as EditorFontFamilyId)
    : def.editorFontFamily;

  const styleId = VALID_STYLES.includes(raw.defaultStyleId as WritingStyleId)
    ? (raw.defaultStyleId as WritingStyleId)
    : def.defaultStyleId;

  const equationFractionSize: EquationFractionSize =
    raw.equationFractionSize === 'normal' ? 'normal' : 'reduced';

  return {
    editorFontFamily: font,
    editorFontSizePx: clampNum(raw.editorFontSizePx, 13, 22, def.editorFontSizePx, 0.5),
    editorLineHeight: Number(
      clampNum(raw.editorLineHeight, 1.3, 2.2, def.editorLineHeight, 0.05).toFixed(2)
    ),
    editorMaxWidthPx: clampNum(raw.editorMaxWidthPx, 620, 960, def.editorMaxWidthPx, 10),
    equationFractionSize,
    spellcheckEnabled:
      typeof raw.spellcheckEnabled === 'boolean' ? raw.spellcheckEnabled : def.spellcheckEnabled,
    orthographyCheckEnabled:
      typeof raw.orthographyCheckEnabled === 'boolean'
        ? raw.orthographyCheckEnabled
        : def.orthographyCheckEnabled,
    liveAnalysisEnabled:
      typeof raw.liveAnalysisEnabled === 'boolean'
        ? raw.liveAnalysisEnabled
        : def.liveAnalysisEnabled,
    inlineIssueHighlights:
      typeof raw.inlineIssueHighlights === 'boolean'
        ? raw.inlineIssueHighlights
        : def.inlineIssueHighlights,
    autosaveEnabled:
      typeof raw.autosaveEnabled === 'boolean' ? raw.autosaveEnabled : def.autosaveEnabled,
    autosaveIntervalSec: clampNum(raw.autosaveIntervalSec, 1, 30, def.autosaveIntervalSec, 1),
    maxVersionHistory: clampNum(raw.maxVersionHistory, 5, 50, def.maxVersionHistory, 5),
    defaultOutputFormat:
      raw.defaultOutputFormat === 'jekyll' || raw.defaultOutputFormat === 'free'
        ? raw.defaultOutputFormat
        : def.defaultOutputFormat,
    showStatusMetrics:
      typeof raw.showStatusMetrics === 'boolean' ? raw.showStatusMetrics : def.showStatusMetrics,
    defaultStyleId: styleId,
  };
}

export function loadEditorSettings(): EditorSettings {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_EDITOR_SETTINGS();
    const raw = localStorage.getItem(EDITOR_SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_EDITOR_SETTINGS();
    return normalizeEditorSettings(JSON.parse(raw) as Partial<EditorSettings>);
  } catch {
    return DEFAULT_EDITOR_SETTINGS();
  }
}

export function saveEditorSettings(settings: EditorSettings): EditorSettings {
  const normalized = normalizeEditorSettings(settings);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(EDITOR_SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
    }
  } catch {
    // ignore storage quota errors
  }
  return normalized;
}

export function filterSettingsCategories(
  query: string,
  uiLocale: UiLocale = 'pt'
): SettingsCategoryMeta[] {
  const activeList = getSettingsCategories(uiLocale);
  const q = query.trim().toLowerCase();
  if (!q) return activeList;
  const ptById = new Map(SETTINGS_CATEGORIES.map((c) => [c.id, c]));
  const enById = new Map(SETTINGS_CATEGORIES_EN.map((c) => [c.id, c]));
  return activeList.filter((c) => {
    const pt = ptById.get(c.id);
    const en = enById.get(c.id);
    const pool = [c, ...(pt ? [pt] : []), ...(en ? [en] : [])];
    return pool.some(
      (entry) =>
        entry.label.toLowerCase().includes(q) ||
        entry.subtitle.toLowerCase().includes(q) ||
        entry.keywords.some((k) => k.toLowerCase().includes(q))
    );
  });
}

export function resolveFontFamilyCss(font: EditorFontFamilyId): string {
  switch (font) {
    case 'Plus Jakarta Sans':
      return "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif";
    case 'Fraunces':
      return "'Fraunces', Georgia, serif";
    case 'Georgia':
      return "Georgia, 'Source Serif 4', serif";
    case 'Times New Roman':
      return "'Times New Roman', 'Tinos', 'Liberation Serif', Times, serif";
    case 'Arial':
      return "Arial, 'Arimo', 'Liberation Sans', Helvetica, sans-serif";
    case 'Calibri':
      return "Calibri, 'Carlito', 'Plus Jakarta Sans', sans-serif";
    case 'Garamond':
      return "Garamond, 'EB Garamond', Georgia, serif";
    case 'Cambria':
      return "Cambria, 'Caladea', Georgia, serif";
    case 'Palatino Linotype':
      return "'Palatino Linotype', 'Book Antiqua', Palatino, 'EB Garamond', Georgia, serif";
    case 'Verdana':
      return "Verdana, Geneva, 'Plus Jakarta Sans', sans-serif";
    case 'JetBrains Mono':
      return "'JetBrains Mono', monospace";
    case 'Source Serif 4':
    default:
      return "'Source Serif 4', Georgia, serif";
  }
}
