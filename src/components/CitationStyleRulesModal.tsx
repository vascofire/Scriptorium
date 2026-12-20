import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Download,
  FileCode2,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import type {
  BibliographyAuthorNameFormat,
  BibliographyTemplateGroupKey,
  BuiltInCitationStyleId,
  CitationStyleId,
  CitationStylePreset,
  CslItemType,
  CslReference,
} from '../types/editor';
import { CSL_ITEM_TYPES_META } from '../data/academicCatalog';
import {
  BIBLIOGRAPHY_TEMPLATE_TOKENS,
  BUILT_IN_CITATION_STYLE_PRESETS,
  cloneCitationStylePreset,
  computePresetExamples,
  createBlankCitationStylePreset,
  formatBibliographyEntryHtmlFromPreset,
  formatInlineCitationFromPreset,
  normalizeCitationStylePreset,
  parseImportedCitationStyleJson,
} from '../utils/citationRulesEngine';
import { useUiLocale } from '../contexts/UiLocaleContext';

type StudioTab = 'texto' | 'autores' | 'modelos';

interface CitationStyleRulesModalProps {
  open: boolean;
  activeStyleId: CitationStyleId;
  allStyles: CitationStylePreset[];
  citations: CslReference[];
  onClose: () => void;
  onSelectStyle: (styleId: CitationStyleId) => void;
  onSaveStyle: (style: CitationStylePreset) => void;
  onDeleteStyle: (styleId: string) => void;
}

const BUILTIN_SAMPLE_REFS: Array<{ id: string; labelPt: string; labelEn: string; ref: CslReference }> = [
  {
    id: '__sample_article2',
    labelPt: 'Exemplo: Artigo (2 autores, DOI)',
    labelEn: 'Sample: Journal Article (2 authors, DOI)',
    ref: {
      id: '__sample_article2',
      citeKey: 'gregor2013',
      type: 'article-journal',
      title: 'Positioning and presenting design science research for maximum impact',
      containerTitle: 'MIS Quarterly',
      authors: [
        { family: 'Gregor', given: 'Shirley' },
        { family: 'Hevner', given: 'Alan R.' },
      ],
      issuedYear: '2013',
      volume: '37',
      issue: '2',
      pages: '337–355',
      doi: '10.25300/MISQ/2013/37.2.01',
      addedAt: 0,
    },
  },
  {
    id: '__sample_article4',
    labelPt: 'Exemplo: Artigo (4 autores)',
    labelEn: 'Sample: Journal Article (4 authors)',
    ref: {
      id: '__sample_article4',
      citeKey: 'silva2024',
      type: 'article-journal',
      title: 'Gestão pública e inovação municipal',
      containerTitle: 'Revista de Administração Pública',
      authors: [
        { family: 'Silva', given: 'Ana' },
        { family: 'Costa', given: 'Pedro' },
        { family: 'Mendes', given: 'João' },
        { family: 'Dias', given: 'Maria' },
      ],
      issuedYear: '2024',
      volume: '12',
      issue: '1',
      pages: '45–68',
      addedAt: 0,
    },
  },
  {
    id: '__sample_book1',
    labelPt: 'Exemplo: Livro (1 autor)',
    labelEn: 'Sample: Book (1 author)',
    ref: {
      id: '__sample_book1',
      citeKey: 'eco1983',
      type: 'book',
      title: 'Como se faz uma tese',
      authors: [{ family: 'Eco', given: 'Umberto' }],
      issuedYear: '1983',
      edition: '24.ª ed.',
      publisherPlace: 'São Paulo',
      publisher: 'Perspectiva',
      addedAt: 0,
    },
  },
  {
    id: '__sample_chapter',
    labelPt: 'Exemplo: Capítulo de livro',
    labelEn: 'Sample: Book chapter',
    ref: {
      id: '__sample_chapter',
      citeKey: 'carvalho2010',
      type: 'chapter',
      title: 'Estratégia empresarial e legitimidade',
      containerTitle: 'Manual de Estratégia',
      editors: 'Carvalho, J.; Filipe, J.',
      authors: [
        { family: 'Carvalho', given: 'José' },
        { family: 'Filipe', given: 'João' },
      ],
      issuedYear: '2010',
      publisherPlace: 'Lisboa',
      publisher: 'Edições Sílabo',
      pages: '62–82',
      addedAt: 0,
    },
  },
  {
    id: '__sample_thesis',
    labelPt: 'Exemplo: Tese / Dissertação',
    labelEn: 'Sample: Thesis / Dissertation',
    ref: {
      id: '__sample_thesis',
      citeKey: 'ferreira2023',
      type: 'thesis',
      title: 'Políticas de transição energética em países lusófonos',
      authors: [{ family: 'Ferreira', given: 'Beatriz' }],
      issuedYear: '2023',
      edition: 'Dissertação de Mestrado em Economia',
      publisher: 'Universidade de Coimbra',
      publisherPlace: 'Coimbra',
      url: 'https://estudogeral.uc.pt/handle/10316/99999',
      accessedDate: '12 maio 2024',
      addedAt: 0,
    },
  },
];

export const CitationStyleRulesModal: React.FC<CitationStyleRulesModalProps> = ({
  open,
  activeStyleId,
  allStyles,
  citations,
  onClose,
  onSelectStyle,
  onSaveStyle,
  onDeleteStyle,
}) => {
  const { pick } = useUiLocale();
  const [studioTab, setStudioTab] = useState<StudioTab>('texto');
  const [draft, setDraft] = useState<CitationStylePreset>(
    () => allStyles.find((s) => s.id === activeStyleId) || BUILT_IN_CITATION_STYLE_PRESETS[0]
  );
  const [selectedTemplateTarget, setSelectedTemplateTarget] = useState<string>('periodical');
  const [previewRefId, setPreviewRefId] = useState<string>(
    () => citations[0]?.id || BUILTIN_SAMPLE_REFS[0].id
  );
  const [previewLocator, setPreviewLocator] = useState('45');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const templateAreaRef = useRef<HTMLTextAreaElement | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const prevOpenRef = useRef(false);

  useEffect(() => {
    const wasOpen = prevOpenRef.current;
    prevOpenRef.current = open;
    if (!open || wasOpen) return;
    const active =
      allStyles.find((s) => s.id === activeStyleId) || BUILT_IN_CITATION_STYLE_PRESETS[0];
    setDraft(JSON.parse(JSON.stringify(active)) as CitationStylePreset);
    setFeedback(null);
    setErrorMsg(null);
  }, [open, activeStyleId, allStyles]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const previewRefOptions = useMemo(() => {
    const libraryOpts = citations.slice(0, 12).map((ref) => ({
      id: ref.id,
      label: `${ref.citeKey} — ${ref.title.slice(0, 46)}${ref.title.length > 46 ? '…' : ''}`,
      ref,
    }));
    const sampleOpts = BUILTIN_SAMPLE_REFS.map((s) => ({
      id: s.id,
      label: pick(s.labelPt, s.labelEn),
      ref: s.ref,
    }));
    return [...libraryOpts, ...sampleOpts];
  }, [citations, pick]);

  const activePreviewRef = useMemo(() => {
    return (
      previewRefOptions.find((o) => o.id === previewRefId)?.ref ||
      previewRefOptions[0]?.ref ||
      BUILTIN_SAMPLE_REFS[0].ref
    );
  }, [previewRefOptions, previewRefId]);

  const liveParenthetical = useMemo(
    () =>
      formatInlineCitationFromPreset(activePreviewRef, draft, {
        mode: 'parenthetical',
        locator: previewLocator.trim() || undefined,
        numericIndex: 1,
        firstMention: true,
      }),
    [activePreviewRef, draft, previewLocator]
  );

  const liveNarrative = useMemo(
    () =>
      formatInlineCitationFromPreset(activePreviewRef, draft, {
        mode: 'narrative',
        locator: previewLocator.trim() || undefined,
        numericIndex: 1,
        firstMention: true,
      }),
    [activePreviewRef, draft, previewLocator]
  );

  const liveBibliographyHtml = useMemo(
    () => formatBibliographyEntryHtmlFromPreset(activePreviewRef, draft, 1),
    [activePreviewRef, draft]
  );

  if (!open) return null;

  const isGroupKey = (k: string): k is BibliographyTemplateGroupKey =>
    k === 'periodical' ||
    k === 'chapter' ||
    k === 'book' ||
    k === 'thesis' ||
    k === 'webpage' ||
    k === 'default';

  const currentTemplateValue = isGroupKey(selectedTemplateTarget)
    ? draft.templates[selectedTemplateTarget]
    : draft.templates.typeOverrides?.[selectedTemplateTarget as CslItemType] ?? '';

  const updateCurrentTemplateValue = (nextVal: string) => {
    setDraft((prev) => {
      if (isGroupKey(selectedTemplateTarget)) {
        return {
          ...prev,
          templates: {
            ...prev.templates,
            [selectedTemplateTarget]: nextVal,
          },
        };
      }
      const nextOverrides = { ...(prev.templates.typeOverrides || {}) };
      if (!nextVal.trim()) {
        delete nextOverrides[selectedTemplateTarget as CslItemType];
      } else {
        nextOverrides[selectedTemplateTarget as CslItemType] = nextVal;
      }
      return {
        ...prev,
        templates: {
          ...prev.templates,
          typeOverrides: Object.keys(nextOverrides).length > 0 ? nextOverrides : undefined,
        },
      };
    });
  };

  const insertSnippetIntoTemplate = (snippet: string, wrapSelection = false) => {
    const el = templateAreaRef.current;
    const baseVal = currentTemplateValue;
    if (!el) {
      updateCurrentTemplateValue(`${baseVal}${snippet}`);
      return;
    }
    const start = el.selectionStart ?? baseVal.length;
    const end = el.selectionEnd ?? baseVal.length;
    const selected = baseVal.slice(start, end);
    let inserted = snippet;
    if (wrapSelection && selected) {
      if (snippet === '*texto*') inserted = `*${selected}*`;
      else if (snippet === '**texto**') inserted = `**${selected}**`;
      else if (snippet === '{{...}}') inserted = `{{${selected}}}`;
    }
    const nextVal = baseVal.slice(0, start) + inserted + baseVal.slice(end);
    updateCurrentTemplateValue(nextVal);
    window.requestAnimationFrame(() => {
      el.focus();
      const cursor = start + inserted.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const handleResetTemplateToBase = () => {
    const basePreset =
      BUILT_IN_CITATION_STYLE_PRESETS.find((p) => p.id === (draft.basedOnId || draft.id)) ||
      BUILT_IN_CITATION_STYLE_PRESETS[0];
    if (isGroupKey(selectedTemplateTarget)) {
      updateCurrentTemplateValue(basePreset.templates[selectedTemplateTarget]);
      setFeedback(
        pick('Modelo reposto a partir da norma base.', 'Template restored from base standard.')
      );
    } else {
      updateCurrentTemplateValue('');
      setFeedback(
        pick('Substituição específica removida (volta ao grupo padrão).', 'Specific type override cleared.')
      );
    }
  };

  const handleDuplicateOrNew = (fromZero: boolean) => {
    const created = fromZero
      ? createBlankCitationStylePreset(
          pick('Nova Norma Personalizada', 'New Custom Citation Style')
        )
      : cloneCitationStylePreset(draft, {
          name: draft.isBuiltIn
            ? `${draft.shortName} (${pick('Personalizado', 'Custom')})`
            : `${draft.name} (${pick('Cópia', 'Copy')})`,
          shortName: `${draft.shortName} Custom`,
        });
    onSaveStyle(created);
    setDraft(created);
    setErrorMsg(null);
    setFeedback(
      fromZero
        ? pick('Nova norma personalizada criada e pronta para edição.', 'New custom style created for editing.')
        : pick('Cópia editável criada com todas as regras da norma base.', 'Editable clone created with all base rules.')
    );
  };

  const persistDraft = (applyAfter: boolean) => {
    setErrorMsg(null);
    const trimmedName = draft.name.trim();
    if (!trimmedName) {
      setErrorMsg(pick('Indique um nome para a norma de citação.', 'Please provide a name for the citation style.'));
      return;
    }

    let toSave: CitationStylePreset;
    if (draft.isBuiltIn) {
      const baseline = BUILT_IN_CITATION_STYLE_PRESETS.find((b) => b.id === draft.id);
      const modified = baseline && JSON.stringify(draft) !== JSON.stringify(baseline);
      if (!modified && applyAfter) {
        onSelectStyle(draft.id);
        onClose();
        return;
      }
      toSave = cloneCitationStylePreset(draft, {
        name: modified ? `${draft.shortName} — ${pick('Personalizado', 'Custom')}` : `${draft.shortName} (${pick('Cópia', 'Copy')})`,
        shortName: `${draft.shortName} Custom`,
      });
    } else {
      toSave = normalizeCitationStylePreset({
        ...draft,
        name: trimmedName,
        shortName: draft.shortName.trim() || trimmedName.slice(0, 18),
        system: draft.inline.citationKind === 'numeric' ? 'numerico' : 'autor-data',
        isBuiltIn: false,
        updatedAt: Date.now(),
      });
    }

    const examples = computePresetExamples(toSave);
    toSave = {
      ...toSave,
      parentheticalExample: examples.parentheticalExample,
      narrativeExample: examples.narrativeExample,
    };

    onSaveStyle(toSave);
    setDraft(toSave);
    if (applyAfter) {
      onSelectStyle(toSave.id);
      onClose();
    } else {
      setFeedback(pick(`Regras guardadas em "${toSave.name}".`, `Rules saved in "${toSave.name}".`));
    }
  };

  const handleExportJson = () => {
    const slug = (draft.shortName || draft.name || 'norma-citacao')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}.citation-style.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback(pick('Ficheiro de regras (.citation-style.json) exportado.', 'Rules file (.citation-style.json) exported.'));
  };

  const handleImportJson = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseImportedCitationStyleJson(String(reader.result || ''));
      if (!parsed) {
        setErrorMsg(
          pick(
            'Ficheiro JSON inválido para regras de citação.',
            'Invalid JSON file for citation style rules.'
          )
        );
        return;
      }
      onSaveStyle(parsed);
      setDraft(parsed);
      setErrorMsg(null);
      setFeedback(
        pick(`Norma "${parsed.name}" importada com sucesso.`, `Style "${parsed.name}" imported successfully.`)
      );
    };
    reader.readAsText(file);
  };

  const fieldCls = 'w-full px-2.5 py-1.5 rounded border text-xs focus:outline-none';
  const fieldStyle: React.CSSProperties = {
    backgroundColor: 'var(--bg-surface)',
    borderColor: 'var(--border-hairline)',
    color: 'var(--text-ink)',
  };

  const updateInline = <K extends keyof CitationStylePreset['inline']>(
    key: K,
    val: CitationStylePreset['inline'][K]
  ) => {
    setDraft((prev) => ({
      ...prev,
      system:
        key === 'citationKind'
          ? val === 'numeric'
            ? 'numerico'
            : 'autor-data'
          : prev.system,
      inline: {
        ...prev.inline,
        [key]: val,
      },
    }));
  };

  const updateBib = <K extends keyof CitationStylePreset['bibliography']>(
    key: K,
    val: CitationStylePreset['bibliography'][K]
  ) => {
    setDraft((prev) => ({
      ...prev,
      bibliography: {
        ...prev.bibliography,
        [key]: val,
      },
    }));
  };

  const templateGroupOptions: Array<{ id: BibliographyTemplateGroupKey; label: string }> = [
    { id: 'periodical', label: pick('Artigo de Periódico / Jornal / Revista', 'Journal / Newspaper / Magazine') },
    { id: 'book', label: pick('Livro / Monografia', 'Book / Monograph') },
    { id: 'chapter', label: pick('Capítulo / Congresso / Enciclopédia', 'Chapter / Conference / Encyclopedia') },
    { id: 'thesis', label: pick('Tese / Dissertação Académica', 'Thesis / Dissertation') },
    { id: 'webpage', label: pick('Web / Legislação / Relatório / Software', 'Web / Legislation / Report / Software') },
    { id: 'default', label: pick('Modelo Padrão (Fallback geral)', 'Default Template (Fallback)') },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={pick('Oficina de Regras de Citação', 'Citation Rules Studio')}
      data-testid="citation-rules-modal"
    >
      <div
        className="w-full max-w-6xl rounded-xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text-ink)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-3.5 border-b shrink-0"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <BookOpen className="w-4 h-4 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2 className="font-editorial-display text-base font-semibold truncate">
                {pick('Oficina de Regras de Citação', 'Citation Rules Studio')}
              </h2>
              <p className="text-[11px] text-[var(--text-muted)] truncate">
                {pick(
                  'Crie ou personalize manualmente normas de citação no texto, ordenação e modelos de bibliografia por tipo de obra.',
                  'Create or manually customize in-text citation rules, sorting, author formatting, and per-work-type bibliography templates.'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={pick('Fechar Oficina de Regras de Citação', 'Close Citation Rules Studio')}
            className="p-1.5 rounded hover:bg-[var(--bg-surface)] text-[var(--text-muted)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Main 2-column Workspace */}
        <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden p-4 sm:p-5 text-xs grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left column: Styles List */}
          <div className="lg:col-span-4 flex flex-col gap-2.5 min-h-0">
            <div className="flex items-center justify-between gap-2 shrink-0">
              <h3 className="font-semibold text-[11px] uppercase tracking-wider text-[var(--text-subtle)]">
                {pick('Normas & Modelos', 'Styles & Models')}
              </h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="duplicate-citation-style-btn"
                  onClick={() => handleDuplicateOrNew(false)}
                  title={pick('Duplicar norma selecionada para editar', 'Duplicate selected style to edit')}
                  className="px-2 py-1 rounded border text-[11px] font-medium inline-flex items-center gap-1 hover:bg-[var(--bg-elevated)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <Copy className="w-3 h-3" /> {pick('Duplicar', 'Duplicate')}
                </button>
                <button
                  type="button"
                  data-testid="new-citation-style-btn"
                  onClick={() => handleDuplicateOrNew(true)}
                  title={pick('Criar nova norma do zero', 'Create new style from scratch')}
                  className="px-2 py-1 rounded border text-[11px] font-medium inline-flex items-center gap-1 hover:bg-[var(--bg-elevated)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <Plus className="w-3 h-3" /> {pick('Nova', 'New')}
                </button>
              </div>
            </div>

            <div
              className="space-y-1.5 overflow-y-auto pr-1 flex-1 min-h-0 max-h-[300px] lg:max-h-none"
              role="listbox"
              aria-label={pick('Lista de normas de citação', 'Citation styles list')}
            >
              {allStyles.map((st) => {
                const selected = draft.id === st.id;
                const isDocActive = activeStyleId === st.id;
                return (
                  <div
                    key={st.id}
                    role="option"
                    aria-selected={selected}
                    tabIndex={0}
                    onClick={() => {
                      setDraft(JSON.parse(JSON.stringify(st)) as CitationStylePreset);
                      setFeedback(null);
                      setErrorMsg(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setDraft(JSON.parse(JSON.stringify(st)) as CitationStylePreset);
                        setFeedback(null);
                        setErrorMsg(null);
                      }
                    }}
                    className="p-2.5 rounded-lg border cursor-pointer transition-colors"
                    style={{
                      backgroundColor: selected ? 'var(--bg-elevated)' : 'var(--bg-surface)',
                      borderColor: selected ? 'var(--accent-ink)' : 'var(--border-hairline)',
                      boxShadow: selected ? '0 0 0 1px var(--accent-ink)' : undefined,
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-semibold text-xs leading-snug">
                        {st.name}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {isDocActive && (
                          <span className="text-[10px] font-semibold text-[var(--accent-ink)]">
                            {pick('Ativa', 'Active')}
                          </span>
                        )}
                        {!st.isBuiltIn && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteStyle(st.id);
                              if (draft.id === st.id) {
                                setDraft(
                                  JSON.parse(
                                    JSON.stringify(BUILT_IN_CITATION_STYLE_PRESETS[0])
                                  ) as CitationStylePreset
                                );
                              }
                              setFeedback(pick('Norma personalizada eliminada.', 'Custom style deleted.'));
                            }}
                            aria-label={pick(`Eliminar ${st.name}`, `Delete ${st.name}`)}
                            title={pick('Eliminar norma personalizada', 'Delete custom style')}
                            className="p-0.5 text-[var(--danger-ink)] hover:opacity-80 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[10.5px] text-[var(--text-muted)]">
                      <span>
                        {st.inline.citationKind === 'numeric'
                          ? pick('Sistema Numérico', 'Numeric')
                          : st.inline.citationKind === 'author-page'
                          ? pick('Autor-Página', 'Author-Page')
                          : pick('Autor-Data', 'Author-Date')}
                      </span>
                      <span className="text-[var(--text-subtle)]">
                        {st.isBuiltIn ? pick('Predefinida', 'Built-in') : pick('Personalizada', 'Custom')}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right column: Rule Editor + Pinned Live Preview */}
          <div className="lg:col-span-8 flex flex-col gap-2.5 min-w-0 min-h-0">
            {feedback && (
              <div
                role="status"
                className="px-3 py-1.5 rounded border text-xs flex items-center justify-between gap-2 bg-emerald-50 border-emerald-200 text-emerald-900 shrink-0"
              >
                <span className="flex items-center gap-2">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{feedback}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setFeedback(null)}
                  aria-label={pick('Fechar aviso', 'Dismiss message')}
                  className="cursor-pointer opacity-75 hover:opacity-100"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            {errorMsg && (
              <div
                role="alert"
                className="px-3 py-1.5 rounded border text-xs flex items-center justify-between gap-2 bg-red-50 border-red-200 text-red-900 shrink-0"
              >
                <span>{errorMsg}</span>
                <button
                  type="button"
                  onClick={() => setErrorMsg(null)}
                  aria-label={pick('Fechar erro', 'Dismiss error')}
                  className="cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {draft.isBuiltIn && (
              <div
                className="px-3 py-1.5 rounded border text-[11px] flex items-center justify-between gap-3 shrink-0"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-muted)',
                }}
              >
                <span className="truncate">
                  {pick(
                    'Modelo oficial predefinido — ao guardar será criada uma cópia personalizada.',
                    'Built-in baseline — saving automatically creates a custom copy.'
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => handleDuplicateOrNew(false)}
                  className="px-2.5 py-1 rounded border text-[11px] font-semibold text-[var(--accent-ink)] hover:bg-[var(--bg-surface)] cursor-pointer shrink-0 whitespace-nowrap"
                  style={{ borderColor: 'var(--accent-ink)' }}
                >
                  {pick('Criar Cópia Editável', 'Create Editable Clone')}
                </button>
              </div>
            )}

            {/* Metadata Strip */}
            <div
              className="p-2.5 rounded-lg border grid grid-cols-1 sm:grid-cols-12 gap-2.5 shrink-0"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="sm:col-span-5">
                <label htmlFor="cite-rule-name" className="block text-[11px] font-semibold mb-1">
                  {pick('Nome da Norma', 'Style Name')}
                </label>
                <input
                  id="cite-rule-name"
                  type="text"
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  className={fieldCls}
                  style={fieldStyle}
                />
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="cite-rule-short" className="block text-[11px] font-semibold mb-1">
                  {pick('Rótulo Curto', 'Short Label')}
                </label>
                <input
                  id="cite-rule-short"
                  type="text"
                  value={draft.shortName}
                  onChange={(e) => setDraft({ ...draft, shortName: e.target.value })}
                  className={fieldCls}
                  style={fieldStyle}
                />
              </div>
              <div className="sm:col-span-4">
                <label htmlFor="cite-rule-desc" className="block text-[11px] font-semibold mb-1">
                  {pick('Notas / Descrição', 'Description')}
                </label>
                <input
                  id="cite-rule-desc"
                  type="text"
                  value={draft.description}
                  onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                  className={fieldCls}
                  style={fieldStyle}
                />
              </div>
            </div>

            {/* Sub-Tabs */}
            <div
              className="flex flex-wrap items-center gap-1.5 border-b pb-2 shrink-0"
              style={{ borderColor: 'var(--border-hairline)' }}
              role="tablist"
              aria-label={pick('Secções de regras de citação', 'Citation rule sections')}
            >
              {[
                {
                  id: 'texto' as StudioTab,
                  label: pick('1. Citação no Texto', '1. In-Text Citations'),
                  icon: <BookOpen className="w-3.5 h-3.5" />,
                },
                {
                  id: 'autores' as StudioTab,
                  label: pick('2. Autores & Ordenação', '2. Authors & Sorting'),
                  icon: <Users className="w-3.5 h-3.5" />,
                },
                {
                  id: 'modelos' as StudioTab,
                  label: pick('3. Modelos por Obra', '3. Work Type Templates'),
                  icon: <FileCode2 className="w-3.5 h-3.5" />,
                },
              ].map((t) => {
                const selected = studioTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    data-testid={`studio-tab-${t.id}`}
                    aria-selected={selected}
                    onClick={() => setStudioTab(t.id)}
                    className="px-3 py-1.5 rounded border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    style={{
                      backgroundColor: selected ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                      borderColor: selected ? 'var(--accent-ink)' : 'var(--border-hairline)',
                      color: selected ? 'var(--accent-ink)' : 'var(--text-ink)',
                    }}
                  >
                    {t.icon}
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Scrollable Tab Content */}
            <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 space-y-2.5">
            {/* Tab 1: Inline Citations */}
            {studioTab === 'texto' && (
              <div
                className="p-3 rounded-lg border grid grid-cols-1 sm:grid-cols-12 items-end gap-2.5"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="sm:col-span-4">
                  <label htmlFor="inline-kind" className="block font-medium mb-1">
                    {pick('Sistema de Citação', 'Citation System')}
                  </label>
                  <select
                    id="inline-kind"
                    value={draft.inline.citationKind}
                    onChange={(e) =>
                      updateInline('citationKind', e.target.value as CitationStylePreset['inline']['citationKind'])
                    }
                    className={fieldCls}
                    style={fieldStyle}
                  >
                    <option value="author-date">{pick('Autor-Data (APA / ABNT / Chicago)', 'Author-Date')}</option>
                    <option value="author-page">{pick('Autor-Página (MLA)', 'Author-Page')}</option>
                    <option value="numeric">{pick('Numérico Sequencial (Vancouver / IEEE)', 'Numeric')}</option>
                  </select>
                </div>

                <div className="sm:col-span-4">
                  <label htmlFor="inline-wrap" className="block font-medium mb-1">
                    {pick('Delimitadores', 'Brackets / Delimiters')}
                  </label>
                  <select
                    id="inline-wrap"
                    value={draft.inline.parentheticalWrap}
                    onChange={(e) =>
                      updateInline('parentheticalWrap', e.target.value as '()' | '[]')
                    }
                    className={fieldCls}
                    style={fieldStyle}
                  >
                    <option value="()">{pick('Parênteses curvos ( ... )', 'Parentheses ( ... )')}</option>
                    <option value="[]">{pick('Parênteses retos [ ... ]', 'Square brackets [ ... ]')}</option>
                  </select>
                </div>

                <div className="sm:col-span-4">
                  <label htmlFor="inline-locator-mode" className="block font-medium mb-1">
                    {pick('Formato de Página (Localizador)', 'Page Locator Format')}
                  </label>
                  <select
                    id="inline-locator-mode"
                    value={draft.inline.locatorMode}
                    onChange={(e) =>
                      updateInline(
                        'locatorMode',
                        e.target.value as CitationStylePreset['inline']['locatorMode']
                      )
                    }
                    className={fieldCls}
                    style={fieldStyle}
                  >
                    <option value="keep-prefix">{pick('Com prefixo (p. 45 / pp. 10–12)', 'With prefix (p. 45 / pp. 10–12)')}</option>
                    <option value="strip-prefix">{pick('Apenas número (45)', 'Number only (45)')}</option>
                  </select>
                </div>

                {draft.inline.citationKind === 'numeric' ? (
                  <>
                    <div className="sm:col-span-6">
                      <label htmlFor="inline-num-narrative" className="block font-medium mb-1">
                        {pick('Estilo Narrativo Numérico', 'Numeric Narrative Style')}
                      </label>
                      <select
                        id="inline-num-narrative"
                        value={draft.inline.numericNarrativeFormat}
                        onChange={(e) =>
                          updateInline(
                            'numericNarrativeFormat',
                            e.target.value as 'author-bracket' | 'in-bracket'
                          )
                        }
                        className={fieldCls}
                        style={fieldStyle}
                      >
                        <option value="author-bracket">
                          {pick('Autor + número — ex.: Silva (1)', 'Author + number — e.g., Silva (1)')}
                        </option>
                        <option value="in-bracket">
                          {pick('Prefixo + número — ex.: em [1]', 'Prefix + number — e.g., in [1]')}
                        </option>
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <label htmlFor="inline-num-prefix" className="block font-medium mb-1">
                        {pick('Prefixo Narrativo', 'Narrative Prefix')}
                      </label>
                      <input
                        id="inline-num-prefix"
                        type="text"
                        value={draft.inline.numericNarrativePrefix}
                        onChange={(e) => updateInline('numericNarrativePrefix', e.target.value)}
                        placeholder="em "
                        className={fieldCls}
                        style={fieldStyle}
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label htmlFor="inline-loc-sep-p" className="block font-medium mb-1">
                        {pick('Separador de Página', 'Locator Separator')}
                      </label>
                      <input
                        id="inline-loc-sep-p"
                        type="text"
                        value={draft.inline.locatorSeparatorParenthetical}
                        onChange={(e) =>
                          updateInline('locatorSeparatorParenthetical', e.target.value)
                        }
                        className={fieldCls}
                        style={fieldStyle}
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="sm:col-span-3">
                      <label htmlFor="inline-case-p" className="block font-medium mb-1">
                        {pick('Apelido (Parentética)', 'Surname Case (Paren.)')}
                      </label>
                      <select
                        id="inline-case-p"
                        value={draft.inline.parentheticalAuthorCase}
                        onChange={(e) =>
                          updateInline('parentheticalAuthorCase', e.target.value as 'normal' | 'upper')
                        }
                        className={fieldCls}
                        style={fieldStyle}
                      >
                        <option value="normal">{pick('Caixa Normal (Silva)', 'Title Case (Silva)')}</option>
                        <option value="upper">{pick('MAIÚSCULAS (SILVA)', 'UPPERCASE (SILVA)')}</option>
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <label htmlFor="inline-case-n" className="block font-medium mb-1">
                        {pick('Apelido (Narrativa)', 'Surname Case (Narr.)')}
                      </label>
                      <select
                        id="inline-case-n"
                        value={draft.inline.narrativeAuthorCase}
                        onChange={(e) =>
                          updateInline('narrativeAuthorCase', e.target.value as 'normal' | 'upper')
                        }
                        className={fieldCls}
                        style={fieldStyle}
                      >
                        <option value="normal">{pick('Caixa Normal (Silva)', 'Title Case (Silva)')}</option>
                        <option value="upper">{pick('MAIÚSCULAS (SILVA)', 'UPPERCASE (SILVA)')}</option>
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <label htmlFor="inline-ay-sep" className="block font-medium mb-1">
                        {pick('Separador Autor–Ano', 'Author–Year Sep.')}
                      </label>
                      <input
                        id="inline-ay-sep"
                        type="text"
                        value={draft.inline.authorYearSeparator}
                        onChange={(e) => updateInline('authorYearSeparator', e.target.value)}
                        placeholder=", "
                        className={fieldCls}
                        style={fieldStyle}
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label htmlFor="inline-loc-sep" className="block font-medium mb-1">
                        {pick('Separador Ano–Página', 'Year–Locator Sep.')}
                      </label>
                      <input
                        id="inline-loc-sep"
                        type="text"
                        value={draft.inline.locatorSeparatorParenthetical}
                        onChange={(e) => {
                          const v = e.target.value;
                          setDraft((prev) => ({
                            ...prev,
                            inline: {
                              ...prev.inline,
                              locatorSeparatorParenthetical: v,
                              locatorSeparatorNarrative: v,
                            },
                          }));
                        }}
                        placeholder=", "
                        className={fieldCls}
                        style={fieldStyle}
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label htmlFor="inline-conn2-p" className="block font-medium mb-1">
                        {pick('Conector 2 Autores (Paren.)', '2-Author Conn. (Paren.)')}
                      </label>
                      <input
                        id="inline-conn2-p"
                        type="text"
                        value={draft.inline.twoAuthorsConnectorParenthetical}
                        onChange={(e) =>
                          updateInline('twoAuthorsConnectorParenthetical', e.target.value)
                        }
                        placeholder="& / ; / e / and"
                        className={fieldCls}
                        style={fieldStyle}
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label htmlFor="inline-conn2-n" className="block font-medium mb-1">
                        {pick('Conector 2 Autores (Narr.)', '2-Author Conn. (Narr.)')}
                      </label>
                      <input
                        id="inline-conn2-n"
                        type="text"
                        value={draft.inline.twoAuthorsConnectorNarrative}
                        onChange={(e) =>
                          updateInline('twoAuthorsConnectorNarrative', e.target.value)
                        }
                        placeholder="e / and"
                        className={fieldCls}
                        style={fieldStyle}
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label htmlFor="inline-etal-limit" className="block font-medium mb-1">
                        {pick('"et al." ≥ N autores', '"et al." at N+ authors')}
                      </label>
                      <input
                        id="inline-etal-limit"
                        type="number"
                        min={2}
                        max={20}
                        value={draft.inline.etAlThreshold}
                        onChange={(e) => {
                          const n = Number(e.target.value);
                          if (Number.isFinite(n) && n >= 2) {
                            updateInline('etAlThreshold', Math.min(20, Math.max(2, n)));
                          }
                        }}
                        className={`${fieldCls} font-code`}
                        style={fieldStyle}
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label htmlFor="inline-etal-text" className="block font-medium mb-1">
                        {pick('Texto de Abreviatura', 'Abbreviation Text')}
                      </label>
                      <input
                        id="inline-etal-text"
                        type="text"
                        value={draft.inline.etAlText}
                        onChange={(e) => updateInline('etAlText', e.target.value)}
                        placeholder="et al."
                        className={fieldCls}
                        style={fieldStyle}
                      />
                    </div>

                    <div className="sm:col-span-4">
                      <label htmlFor="inline-conn3-p" className="block font-medium mb-1">
                        {pick('Conector 3+ Autores (Paren.)', '3+ Authors Conn. (Paren.)')}
                      </label>
                      <input
                        id="inline-conn3-p"
                        type="text"
                        value={draft.inline.threePlusConnectorParenthetical}
                        onChange={(e) =>
                          updateInline('threePlusConnectorParenthetical', e.target.value)
                        }
                        className={fieldCls}
                        style={fieldStyle}
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <label htmlFor="inline-apud" className="block font-medium mb-1">
                        {pick('Rótulo de Citação Indireta', 'Indirect Quote Label')}
                      </label>
                      <input
                        id="inline-apud"
                        type="text"
                        value={draft.inline.apudLabel}
                        onChange={(e) => updateInline('apudLabel', e.target.value)}
                        placeholder="apud"
                        className={fieldCls}
                        style={fieldStyle}
                      />
                    </div>
                    <div className="sm:col-span-4 flex items-end pb-1.5">
                      <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={draft.inline.threePlusOxfordCommaParenthetical}
                          onChange={(e) =>
                            updateInline('threePlusOxfordCommaParenthetical', e.target.checked)
                          }
                          className="accent-[var(--accent-ink)]"
                        />
                        <span>{pick('Vírgula antes do conector (a, b, & c)', 'Oxford comma before connector')}</span>
                      </label>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Tab 2: Bibliography Authors & Ordering */}
            {studioTab === 'autores' && (
              <div
                className="p-3 rounded-lg border grid grid-cols-1 sm:grid-cols-12 items-end gap-2.5"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="sm:col-span-4">
                  <label htmlFor="bib-sort" className="block font-medium mb-1">
                    {pick('Ordenação das Referências', 'Bibliography Sorting')}
                  </label>
                  <select
                    id="bib-sort"
                    value={draft.bibliography.sortOrder}
                    onChange={(e) =>
                      updateBib('sortOrder', e.target.value as 'alphabetical' | 'cited-order')
                    }
                    className={fieldCls}
                    style={fieldStyle}
                  >
                    <option value="alphabetical">{pick('Alfabética por 1.º autor', 'Alphabetical by 1st author')}</option>
                    <option value="cited-order">{pick('Ordem de citação no texto', 'Order of citation in text')}</option>
                  </select>
                </div>

                <div className="sm:col-span-5">
                  <label htmlFor="bib-name-fmt" className="block font-medium mb-1">
                    {pick('Formato do Nome dos Autores', 'Author Name Format')}
                  </label>
                  <select
                    id="bib-name-fmt"
                    value={draft.bibliography.nameFormat}
                    onChange={(e) =>
                      updateBib('nameFormat', e.target.value as BibliographyAuthorNameFormat)
                    }
                    className={fieldCls}
                    style={fieldStyle}
                  >
                    <option value="LAST_INITIALS_DOT">Silva, A. P. (APA / Harvard)</option>
                    <option value="LAST_UPPER_FIRST">SILVA, Ana Paula (ABNT / NP 690)</option>
                    <option value="LAST_FIRST">Silva, Ana Paula (Chicago)</option>
                    <option value="LAST_INITIALS_NODOT">Silva AP (Vancouver)</option>
                    <option value="INITIALS_DOT_LAST">A. P. Silva (IEEE)</option>
                    <option value="MLA_FIRST_INVERTED">
                      {pick('1.º Silva, Ana; seguintes Ana Silva (MLA)', '1st Silva, Ana; others Ana Silva (MLA)')}
                    </option>
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <label htmlFor="bib-max-authors" className="block font-medium mb-1">
                    {pick('Máx. autores na lista', 'Max authors in list')}
                  </label>
                  <input
                    id="bib-max-authors"
                    type="number"
                    min={1}
                    max={99}
                    value={draft.bibliography.maxAuthorsBeforeEtAl}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      if (Number.isFinite(n) && n >= 1) {
                        updateBib('maxAuthorsBeforeEtAl', Math.min(99, Math.max(1, n)));
                      }
                    }}
                    className={`${fieldCls} font-code`}
                    style={fieldStyle}
                  />
                </div>

                <div className="sm:col-span-3">
                  <label htmlFor="bib-display-count" className="block font-medium mb-1">
                    {pick('Exibir N autores ao truncar', 'Keep N authors on truncate')}
                  </label>
                  <input
                    id="bib-display-count"
                    type="number"
                    min={1}
                    max={50}
                    value={draft.bibliography.etAlDisplayCount}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      if (Number.isFinite(n) && n >= 1) {
                        updateBib('etAlDisplayCount', Math.min(50, Math.max(1, n)));
                      }
                    }}
                    className={`${fieldCls} font-code`}
                    style={fieldStyle}
                  />
                </div>

                <div className="sm:col-span-3">
                  <label htmlFor="bib-sep" className="block font-medium mb-1">
                    {pick('Separador na lista', 'Author Separator')}
                  </label>
                  <input
                    id="bib-sep"
                    type="text"
                    value={draft.bibliography.authorSeparator}
                    onChange={(e) => updateBib('authorSeparator', e.target.value)}
                    placeholder="; "
                    className={fieldCls}
                    style={fieldStyle}
                  />
                </div>

                <div className="sm:col-span-3">
                  <label htmlFor="bib-conn2" className="block font-medium mb-1">
                    {pick('Conector (2 autores)', 'Connector (2 authors)')}
                  </label>
                  <input
                    id="bib-conn2"
                    type="text"
                    value={draft.bibliography.twoAuthorsConnector}
                    onChange={(e) => updateBib('twoAuthorsConnector', e.target.value)}
                    placeholder=", & "
                    className={fieldCls}
                    style={fieldStyle}
                  />
                </div>

                <div className="sm:col-span-3">
                  <label htmlFor="bib-conn-last" className="block font-medium mb-1">
                    {pick('Conector (último de 3+)', 'Connector (last of 3+)')}
                  </label>
                  <input
                    id="bib-conn-last"
                    type="text"
                    value={draft.bibliography.lastAuthorConnector}
                    onChange={(e) => updateBib('lastAuthorConnector', e.target.value)}
                    placeholder=", & "
                    className={fieldCls}
                    style={fieldStyle}
                  />
                </div>

                <div className="sm:col-span-4">
                  <label htmlFor="bib-etal-text" className="block font-medium mb-1">
                    {pick('Rótulo de truncagem', 'Truncation label')}
                  </label>
                  <input
                    id="bib-etal-text"
                    type="text"
                    value={draft.bibliography.etAlText}
                    onChange={(e) => updateBib('etAlText', e.target.value)}
                    placeholder="et al."
                    className={fieldCls}
                    style={fieldStyle}
                  />
                </div>

                <div className="sm:col-span-4 flex items-end pb-1.5">
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={draft.bibliography.etAlCommaBefore}
                      onChange={(e) => updateBib('etAlCommaBefore', e.target.checked)}
                      className="accent-[var(--accent-ink)]"
                    />
                    <span>{pick('Vírgula antes de "et al."', 'Comma before "et al."')}</span>
                  </label>
                </div>

                <div className="sm:col-span-4 flex items-end pb-1.5">
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={draft.bibliography.etAlUseEllipsisLastAuthor}
                      onChange={(e) => updateBib('etAlUseEllipsisLastAuthor', e.target.checked)}
                      className="accent-[var(--accent-ink)]"
                    />
                    <span>{pick('Reticências antes do último (APA)', 'Ellipsis before last author (APA)')}</span>
                  </label>
                </div>
              </div>
            )}

            {/* Tab 3: Work Type Bibliography Templates */}
            {studioTab === 'modelos' && (
              <div
                className="p-3.5 rounded-lg border space-y-3"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex-1 min-w-[220px]">
                    <label htmlFor="tpl-target-select" className="block font-medium mb-1">
                      {pick('Tipo de Obra a Configurar', 'Work Type Template')}
                    </label>
                    <select
                      id="tpl-target-select"
                      value={selectedTemplateTarget}
                      onChange={(e) => setSelectedTemplateTarget(e.target.value)}
                      className={fieldCls}
                      style={fieldStyle}
                    >
                      <optgroup label={pick('Grupos Principais', 'Main Groups')}>
                        {templateGroupOptions.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label={pick('Substituição Específica por Tipo CSL (Opcional)', 'Specific CSL Type Override (Optional)')}>
                        {CSL_ITEM_TYPES_META.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.label}
                            {draft.templates.typeOverrides?.[t.id] ? ' ✓' : ''}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  </div>

                  <div className="flex items-end gap-1.5 pt-4">
                    <button
                      type="button"
                      onClick={() => insertSnippetIntoTemplate('*texto*', true)}
                      className="px-2 py-1 rounded border text-[11px] font-medium hover:bg-[var(--bg-surface)] cursor-pointer italic"
                      style={{ borderColor: 'var(--border-hairline)' }}
                      title={pick('Envolver em itálico (*...*)', 'Wrap in italics (*...*)')}
                    >
                      *itálico*
                    </button>
                    <button
                      type="button"
                      onClick={() => insertSnippetIntoTemplate('**texto**', true)}
                      className="px-2 py-1 rounded border text-[11px] font-bold hover:bg-[var(--bg-surface)] cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                      title={pick('Envolver em negrito (**...**)', 'Wrap in bold (**...**)')}
                    >
                      **negrito**
                    </button>
                    <button
                      type="button"
                      onClick={() => insertSnippetIntoTemplate('{{...}}', true)}
                      className="px-2 py-1 rounded border text-[11px] font-code hover:bg-[var(--bg-surface)] cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                      title={pick('Bloco condicional opcional: só aparece se o campo interior não estiver vazio', 'Conditional optional block: renders only when inner field is non-empty')}
                    >
                      {'{{opcional}}'}
                    </button>
                    <button
                      type="button"
                      onClick={handleResetTemplateToBase}
                      className="px-2 py-1 rounded border text-[11px] inline-flex items-center gap-1 hover:bg-[var(--bg-surface)] cursor-pointer"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <RotateCcw className="w-3 h-3" /> {pick('Repor', 'Reset')}
                    </button>
                  </div>
                </div>

                <div>
                  <textarea
                    ref={templateAreaRef}
                    rows={3}
                    aria-label={pick('Editor do modelo bibliográfico', 'Bibliography template editor')}
                    value={currentTemplateValue}
                    onChange={(e) => updateCurrentTemplateValue(e.target.value)}
                    placeholder={
                      !isGroupKey(selectedTemplateTarget)
                        ? pick(
                            'Vazio = usa o modelo do grupo principal. Escreva aqui para substituir apenas este tipo de obra…',
                            'Empty = inherits main group template. Type here to override just this work type…'
                          )
                        : ''
                    }
                    className="w-full p-2.5 rounded border text-xs font-code leading-relaxed focus:outline-none"
                    style={fieldStyle}
                  />
                  <p className="mt-1 text-[10.5px] text-[var(--text-muted)] leading-snug">
                    {pick(
                      'Sintaxe: {campo} insere valor · {campo|alternativa} usa valor alternativo se vazio · {{prefixo {campo}}} omite todo o bloco se o campo estiver vazio.',
                      'Syntax: {field} inserts value · {field|fallback} adds fallback when empty · {{prefix {field}}} hides the whole block if the field is empty.'
                    )}
                  </p>
                </div>

                <div>
                  <div className="text-[10.5px] font-semibold text-[var(--text-subtle)] mb-1.5">
                    {pick('Clique num marcador para inserir no cursor:', 'Click a field token to insert at cursor:')}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {BIBLIOGRAPHY_TEMPLATE_TOKENS.map((item) => (
                      <button
                        key={item.token}
                        type="button"
                        onClick={() => insertSnippetIntoTemplate(item.token)}
                        title={`${pick(item.labelPt, item.labelEn)} — ex.: ${item.example}`}
                        className="px-2 py-0.5 rounded border text-[10.5px] font-code hover:border-[var(--accent-ink)] hover:text-[var(--accent-ink)] cursor-pointer transition-colors"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-hairline)',
                        }}
                      >
                        {item.token}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            </div>

            {/* Persistent Pinned Live Preview Surface */}
            <div
              className="p-3 rounded-lg border space-y-2 shrink-0"
              style={{
                backgroundColor: 'var(--bg-paper)',
                borderColor: 'var(--border-strong)',
              }}
              data-testid="citation-rules-live-preview"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--border-hairline)' }}>
                <span className="font-semibold text-[11px] uppercase tracking-wider text-[var(--accent-ink)]">
                  {pick('Pré-visualização em Tempo Real', 'Real-Time Live Preview')}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label={pick('Obra de teste para pré-visualização', 'Preview test reference')}
                    value={previewRefId}
                    onChange={(e) => setPreviewRefId(e.target.value)}
                    className="px-2 py-1 rounded border text-[11px] max-w-[260px]"
                    style={fieldStyle}
                  >
                    {previewRefOptions.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-1">
                    <label htmlFor="preview-locator" className="text-[11px] text-[var(--text-subtle)]">
                      {pick('Pág.:', 'Page:')}
                    </label>
                    <input
                      id="preview-locator"
                      type="text"
                      value={previewLocator}
                      onChange={(e) => setPreviewLocator(e.target.value)}
                      className="w-16 px-2 py-1 rounded border text-[11px] font-code"
                      style={fieldStyle}
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div
                  className="p-2 rounded border"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                >
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-subtle)]">
                    {pick('No texto (Parentética)', 'In-text (Parenthetical)')}
                  </div>
                  <div className="mt-0.5 font-medium" data-testid="preview-inline-parenthetical">
                    {liveParenthetical}
                  </div>
                </div>
                <div
                  className="p-2 rounded border"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
                >
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-subtle)]">
                    {pick('No texto (Narrativa)', 'In-text (Narrative)')}
                  </div>
                  <div className="mt-0.5 font-medium" data-testid="preview-inline-narrative">
                    {liveNarrative}
                  </div>
                </div>
              </div>

              <div
                className="p-2.5 rounded border"
                style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
              >
                <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-subtle)] mb-1">
                  {pick('Entrada na Lista de Referências (Bibliografia)', 'Reference List Entry')}
                </div>
                <div
                  className="text-xs leading-relaxed"
                  data-testid="preview-bibliography-html"
                  dangerouslySetInnerHTML={{ __html: liveBibliographyHtml }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          className="px-5 py-3 border-t flex flex-wrap items-center justify-between gap-2 shrink-0"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                handleImportJson(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="px-2.5 py-1.5 rounded border text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[var(--bg-surface)] cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <Upload className="w-3.5 h-3.5" /> {pick('Importar JSON', 'Import JSON')}
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="px-2.5 py-1.5 rounded border text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[var(--bg-surface)] cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <Download className="w-3.5 h-3.5" /> {pick('Exportar JSON', 'Export JSON')}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded border text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              {pick('Fechar', 'Close')}
            </button>
            <button
              type="button"
              data-testid="save-citation-style-btn"
              onClick={() => persistDraft(false)}
              className="px-3 py-1.5 rounded border text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[var(--bg-surface)] cursor-pointer"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <Save className="w-3.5 h-3.5" /> {pick('Guardar', 'Save')}
            </button>
            <button
              type="button"
              data-testid="apply-citation-style-btn"
              onClick={() => persistDraft(true)}
              className="px-3.5 py-1.5 rounded text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
              style={{ backgroundColor: 'var(--accent-ink)' }}
            >
              <Check className="w-3.5 h-3.5" /> {pick('Guardar & Aplicar', 'Save & Apply')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
