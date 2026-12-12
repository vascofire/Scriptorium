import React, { useEffect, useState } from 'react';
import { Check, Copy, Plus, Save, SlidersHorizontal, Sparkles, Trash2, Type, X } from 'lucide-react';
import { useUiLocale } from '../contexts/UiLocaleContext';
import {
  ACADEMIC_FONT_FAMILIES,
  DEFAULT_ACADEMIC_STYLE_PRESETS,
  resolveAcademicFontCss,
  WORD_FONT_SIZE_PT_OPTIONS,
} from '../data/academicCatalog';
import type {
  AcademicStylePreset,
  NumeralStyleMode,
  TextAlignMode,
} from '../types/editor';

type StyleModalTab = 'escala' | 'paragrafos' | 'micro';

interface AcademicStyleModalProps {
  open: boolean;
  activeStyle: AcademicStylePreset;
  allStyles: AcademicStylePreset[];
  onClose: () => void;
  onSelectStyle: (styleId: string) => void;
  onSaveStyle: (style: AcademicStylePreset) => void;
  onDeleteStyle: (styleId: string) => void;
}

interface PartSizeField {
  key: 'coverTitlePt' | 'h1Pt' | 'h2Pt' | 'h3Pt' | 'h4Pt' | 'bodyPt' | 'longQuotePt' | 'footnotePt';
  label: string;
  hint: string;
}

const PART_SIZE_FIELDS: PartSizeField[] = [
  { key: 'coverTitlePt', label: 'Título da Capa', hint: 'Folha de rosto / capa institucional' },
  { key: 'h1Pt', label: 'Título 1 (H1)', hint: 'Capítulos ou secções primárias' },
  { key: 'h2Pt', label: 'Subtítulo 2 (H2)', hint: 'Secções secundárias' },
  { key: 'h3Pt', label: 'Secção 3 (H3)', hint: 'Subsecções de 3.º nível' },
  { key: 'h4Pt', label: 'Subsecção 4+ (H4–H6)', hint: 'Divisões menores' },
  { key: 'bodyPt', label: 'Texto Normal (Corpo)', hint: 'Parágrafos e listas principais' },
  { key: 'longQuotePt', label: 'Citação Longa (+3 linhas)', hint: 'Citações recuadas em bloco' },
  { key: 'footnotePt', label: 'Notas & Legendas', hint: 'Rodapés e fontes de figuras' },
];

export const AcademicStyleModal: React.FC<AcademicStyleModalProps> = ({
  open,
  activeStyle,
  allStyles,
  onClose,
  onSelectStyle,
  onSaveStyle,
  onDeleteStyle,
}) => {
  const { pick } = useUiLocale();
  const [draft, setDraft] = useState<AcademicStylePreset>(activeStyle);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<StyleModalTab>('escala');

  const partSizeFields: PartSizeField[] = PART_SIZE_FIELDS.map((f) => {
    const enMap: Record<PartSizeField['key'], { label: string; hint: string }> = {
      coverTitlePt: { label: 'Cover Title', hint: 'Title page / institutional cover' },
      h1Pt: { label: 'Heading 1 (H1)', hint: 'Chapters or primary sections' },
      h2Pt: { label: 'Heading 2 (H2)', hint: 'Secondary sections' },
      h3Pt: { label: 'Heading 3 (H3)', hint: '3rd-level subsections' },
      h4Pt: { label: 'Subheading 4+ (H4–H6)', hint: 'Smaller divisions' },
      bodyPt: { label: 'Normal Text (Body)', hint: 'Paragraphs and main lists' },
      longQuotePt: { label: 'Block Quote (+3 lines)', hint: 'Indented block quotations' },
      footnotePt: { label: 'Notes & Captions', hint: 'Footnotes and figure sources' },
    };
    return {
      key: f.key,
      label: pick(f.label, enMap[f.key].label),
      hint: pick(f.hint, enMap[f.key].hint),
    };
  });

  useEffect(() => {
    if (open) {
      setDraft(activeStyle);
      setFeedback(null);
    }
  }, [open, activeStyle]);

  if (!open) return null;

  const isDirtyVsSource = (() => {
    const source = allStyles.find((s) => s.id === draft.id);
    if (!source) return true;
    return JSON.stringify(source) !== JSON.stringify(draft);
  })();

  const updatePtField = (key: PartSizeField['key'], rawVal: number) => {
    const clamped = Math.max(6, Math.min(72, Math.round(rawVal * 2) / 2));
    if (!Number.isFinite(clamped)) return;
    setDraft((prev) => ({ ...prev, [key]: clamped }));
  };

  const handleDuplicateOrNew = (fromBlank: boolean) => {
    const base = fromBlank ? DEFAULT_ACADEMIC_STYLE_PRESETS[0] : draft;
    const customSuffix = pick('Personalizado', 'Custom');
    const newStyle: AcademicStylePreset = {
      ...base,
      id: `acad-custom-${Date.now()}`,
      name: fromBlank
        ? pick('Estilo Institucional Novo', 'New Institutional Style')
        : `${base.name.replace(/\s*\((Personalizado|Custom)\)$/, '')} (${customSuffix})`,
      description: fromBlank
        ? pick('Estilo tipográfico personalizado criado pelo utilizador.', 'User-created custom typographic style.')
        : base.description,
      isBuiltIn: false,
    };
    setDraft(newStyle);
    setFeedback(
      pick(
        'Rascunho de novo estilo preparado. Ajuste os tamanhos em pt e clique em "Guardar & Aplicar".',
        'New style draft ready. Adjust pt sizes and click "Save & Apply".'
      )
    );
  };

  const handleSaveAsNew = () => {
    const trimmedName =
      draft.name.trim() || pick('Estilo Académico Personalizado', 'Custom Academic Style');
    const created: AcademicStylePreset = {
      ...draft,
      id: `acad-custom-${Date.now()}`,
      name: draft.isBuiltIn ? `${trimmedName} (${pick('Meu', 'Mine')})` : trimmedName,
      isBuiltIn: false,
    };
    onSaveStyle(created);
    onSelectStyle(created.id);
    setDraft(created);
    setFeedback(
      pick(
        `Estilo "${created.name}" guardado para uso imediato!`,
        `Style "${created.name}" saved for immediate use!`
      )
    );
  };

  const handleApplyAndSave = () => {
    if (draft.isBuiltIn) {
      if (isDirtyVsSource) {
        const customCopy: AcademicStylePreset = {
          ...draft,
          id: `acad-custom-${Date.now()}`,
          name: `${draft.name.trim()} (${pick('Personalizado', 'Custom')})`,
          isBuiltIn: false,
        };
        onSaveStyle(customCopy);
        onSelectStyle(customCopy.id);
      } else {
        onSelectStyle(draft.id);
      }
    } else {
      const cleaned: AcademicStylePreset = {
        ...draft,
        name: draft.name.trim() || pick('Estilo Personalizado', 'Custom Style'),
      };
      onSaveStyle(cleaned);
      onSelectStyle(cleaned.id);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={pick('Estilos e Tamanhos Tipográficos Académicos', 'Academic Styles & Type Sizes')}
    >
      <div
        className="w-full max-w-5xl rounded-xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text-ink)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-3.5 border-b"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[var(--accent-ink)]" />
            <div>
              <h2 className="font-editorial-display text-base font-semibold">
                {pick('Estilos Académicos & Tamanhos de Fonte (pt)', 'Academic Styles & Font Sizes (pt)')}
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                {pick(
                  'Defina tamanhos expressos em pontos (como no MS Word) por parte do trabalho e guarde estilos da sua instituição para uso imediato.',
                  'Set exact point sizes (Word-style) for each document section and save custom institutional styles for quick reuse.'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={pick('Fechar gestor de estilos académicos', 'Close academic styles manager')}
            className="p-1 rounded hover:bg-[var(--bg-surface)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 text-xs grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left column: Saved & Built-in Styles */}
          <div className="lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold text-xs uppercase tracking-wide text-[var(--text-subtle)]">
                {pick('Estilos Disponíveis', 'Available Styles')}
              </h3>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleDuplicateOrNew(false)}
                  title={pick('Duplicar estilo selecionado para personalizar', 'Duplicate selected style to customize')}
                  className="px-2 py-1 rounded border text-[11px] flex items-center gap-1 hover:bg-[var(--bg-elevated)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <Copy className="w-3 h-3" /> {pick('Duplicar', 'Duplicate')}
                </button>
                <button
                  type="button"
                  onClick={() => handleDuplicateOrNew(true)}
                  title={pick('Criar novo estilo do zero', 'Create new style from scratch')}
                  className="px-2 py-1 rounded border text-[11px] flex items-center gap-1 hover:bg-[var(--bg-elevated)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <Plus className="w-3 h-3" /> {pick('Novo', 'New')}
                </button>
              </div>
            </div>

            <div className="space-y-2 max-h-[470px] overflow-y-auto pr-1">
              {allStyles.map((st) => {
                const selected = draft.id === st.id;
                return (
                  <div
                    key={st.id}
                    onClick={() => {
                      setDraft(st);
                      setFeedback(null);
                    }}
                    className="p-2.5 rounded-lg border cursor-pointer transition-colors"
                    style={{
                      backgroundColor: selected ? 'var(--bg-elevated)' : 'var(--bg-surface)',
                      borderColor: selected ? 'var(--accent-ink)' : 'var(--border-hairline)',
                      boxShadow: selected ? '0 0 0 1px var(--accent-ink)' : undefined,
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-semibold text-xs leading-snug">{st.name}</div>
                      <div className="flex items-center gap-1 shrink-0">
                        {!st.isBuiltIn && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteStyle(st.id);
                              if (draft.id === st.id) {
                                setDraft(DEFAULT_ACADEMIC_STYLE_PRESETS[0]);
                              }
                            }}
                            title={pick('Eliminar estilo guardado', 'Delete saved style')}
                            className="p-0.5 text-[var(--danger-ink)] hover:opacity-80 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="mt-1 text-[10.5px] text-[var(--text-muted)]">
                      {st.fontFamily} · {pick('Corpo', 'Body')} {st.bodyPt}pt · H1 {st.h1Pt}pt · H2 {st.h2Pt}pt · {pick('Cit.', 'Quote')} {st.longQuotePt}pt
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[10px] text-[var(--text-subtle)]">
                      <span>{st.isBuiltIn ? pick('Predefinido', 'Built-in') : pick('Guardado por si', 'Saved by you')}</span>
                      <span>{pick('Entrelinha', 'Line spacing')} {st.lineSpacing}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right column: Tabbed Precision Editor + Live Preview */}
          <div className="lg:col-span-8 space-y-4">
            {feedback && (
              <div className="px-3 py-2 rounded border text-xs flex items-center gap-2 bg-emerald-50 border-emerald-200 text-emerald-900">
                <Check className="w-4 h-4 shrink-0" />
                <span>{feedback}</span>
              </div>
            )}

            {/* Tabs */}
            <div
              className="flex flex-wrap items-center gap-1.5 border-b pb-2"
              style={{ borderColor: 'var(--border-hairline)' }}
              role="tablist"
              aria-label={pick('Secções de personalização de estilo', 'Style customization tabs')}
            >
              {[
                { id: 'escala' as StyleModalTab, label: pick('Escala & Fontes (pt)', 'Scale & Fonts (pt)'), icon: <Type className="w-3.5 h-3.5" /> },
                { id: 'paragrafos' as StyleModalTab, label: pick('Parágrafos & Geometria', 'Paragraphs & Geometry'), icon: <SlidersHorizontal className="w-3.5 h-3.5" /> },
                { id: 'micro' as StyleModalTab, label: pick('Micro-tipografia (Além do Word)', 'Micro-typography (Beyond Word)'), icon: <Sparkles className="w-3.5 h-3.5" /> },
              ].map((t) => {
                const selected = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveTab(t.id)}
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

            {activeTab === 'escala' && (
              <>
                {/* Name + Font + Decimal Spacing */}
                <div
                  className="p-3.5 rounded-lg border space-y-3"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-5">
                      <label className="block font-medium mb-1">{pick('Nome do Estilo', 'Style Name')}</label>
                      <input
                        type="text"
                        value={draft.name}
                        onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                        placeholder={pick('Ex.: Univ. Coimbra — Dissertação', 'E.g., University Thesis Style')}
                        className="w-full px-2.5 py-1.5 rounded border text-xs"
                        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block font-medium mb-1">{pick('Tipo de letra', 'Font family')}</label>
                      <select
                        value={draft.fontFamily}
                        onChange={(e) => setDraft({ ...draft, fontFamily: e.target.value })}
                        className="w-full px-2 py-1.5 rounded border text-xs cursor-pointer"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-hairline)',
                          fontFamily: resolveAcademicFontCss(draft.fontFamily),
                        }}
                      >
                        <optgroup label={pick('Com Serifa (Clássicas & Teses)', 'Serif (Classic & Theses)')}>
                          {ACADEMIC_FONT_FAMILIES.filter((f) => f.category === 'serif').map((f) => (
                            <option key={f.id} value={f.id} style={{ fontFamily: f.cssStack }}>
                              {f.label} — {f.hint}
                            </option>
                          ))}
                        </optgroup>
                        <optgroup label={pick('Sem Serifa (ABNT / APA 7)', 'Sans-serif (ABNT / APA 7)')}>
                          {ACADEMIC_FONT_FAMILIES.filter((f) => f.category === 'sans').map((f) => (
                            <option key={f.id} value={f.id} style={{ fontFamily: f.cssStack }}>
                              {f.label} — {f.hint}
                            </option>
                          ))}
                        </optgroup>
                        <optgroup label={pick('Monoespaçada (Código & Anexos)', 'Monospace (Code & Appendices)')}>
                          {ACADEMIC_FONT_FAMILIES.filter((f) => f.category === 'mono').map((f) => (
                            <option key={f.id} value={f.id} style={{ fontFamily: f.cssStack }}>
                              {f.label} — {f.hint}
                            </option>
                          ))}
                        </optgroup>
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block font-medium mb-1">{pick('Entrelinha (decimal)', 'Line spacing (decimal)')}</label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0.9}
                          max={2.8}
                          step={0.05}
                          aria-label={pick('Entrelinha decimal do estilo', 'Style decimal line spacing')}
                          value={draft.lineSpacing}
                          onChange={(e) => {
                            const n = Number(e.target.value);
                            if (Number.isFinite(n)) {
                              setDraft({ ...draft, lineSpacing: Math.min(2.8, Math.max(0.9, n)) });
                            }
                          }}
                          className="w-16 px-2 py-1.5 rounded border text-xs text-right font-code"
                          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                        />
                        <input
                          type="range"
                          min={1.0}
                          max={2.5}
                          step={0.05}
                          aria-label={pick('Ajuste deslizante da entrelinha do estilo', 'Style line spacing slider')}
                          value={draft.lineSpacing}
                          onChange={(e) => setDraft({ ...draft, lineSpacing: Number(e.target.value) })}
                          className="flex-1 accent-[var(--accent-ink)] cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.h1Bold}
                        onChange={(e) => setDraft({ ...draft, h1Bold: e.target.checked })}
                      />
                      <span>{pick('H1 em negrito', 'Bold H1')}</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!!draft.h1Uppercase}
                        onChange={(e) => setDraft({ ...draft, h1Uppercase: e.target.checked })}
                      />
                      <span>{pick('H1 em MAIÚSCULAS (ABNT)', 'UPPERCASE H1 (ABNT)')}</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!!draft.h1Centered}
                        onChange={(e) => setDraft({ ...draft, h1Centered: e.target.checked })}
                      />
                      <span>{pick('H1 centrado (APA)', 'Centered H1 (APA)')}</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!!draft.h1BorderBottom}
                        onChange={(e) => setDraft({ ...draft, h1BorderBottom: e.target.checked })}
                      />
                      <span>{pick('Filete inferior em H1', 'Bottom rule on H1')}</span>
                    </label>
                  </div>
                </div>

                {/* Part-level explicit pt sizes */}
                <div
                  className="p-3.5 rounded-lg border space-y-3"
                  style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-xs">
                      {pick('Tamanhos Expressos por Parte do Trabalho Académico (em pontos · pt)', 'Point Sizes per Document Section (pt)')}
                    </h3>
                    <span className="text-[10.5px] text-[var(--text-subtle)]">
                      {pick('Escreva o valor exato ou escolha na lista (6–72 pt)', 'Enter exact value or pick from list (6–72 pt)')}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {partSizeFields.map((field) => {
                      const val = draft[field.key];
                      return (
                        <div
                          key={field.key}
                          className="flex items-center justify-between gap-2 px-2.5 py-2 rounded border"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-hairline)',
                          }}
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-xs truncate">{field.label}</div>
                            <div className="text-[10px] text-[var(--text-subtle)] truncate">{field.hint}</div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <input
                              type="number"
                              min={6}
                              max={72}
                              step={0.5}
                              aria-label={pick(`${field.label} em pt`, `${field.label} in pt`)}
                              value={val}
                              onChange={(e) => updatePtField(field.key, Number(e.target.value))}
                              className="w-16 px-2 py-1 rounded border text-xs text-right font-code"
                              style={{
                                backgroundColor: 'var(--bg-elevated)',
                                borderColor: 'var(--border-hairline)',
                                color: 'var(--text-ink)',
                              }}
                            />
                            <select
                              aria-label={pick(`Lista de tamanhos Word para ${field.label}`, `Word size list for ${field.label}`)}
                              value={WORD_FONT_SIZE_PT_OPTIONS.includes(val) ? String(val) : ''}
                              onChange={(e) => {
                                if (e.target.value) updatePtField(field.key, Number(e.target.value));
                              }}
                              className="px-1.5 py-1 rounded border text-[11px] cursor-pointer"
                              style={{
                                backgroundColor: 'var(--bg-elevated)',
                                borderColor: 'var(--border-hairline)',
                                color: 'var(--text-ink)',
                              }}
                            >
                              <option value="">pt</option>
                              {WORD_FONT_SIZE_PT_OPTIONS.map((pt) => (
                                <option key={pt} value={pt}>
                                  {pt} pt
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {activeTab === 'paragrafos' && (
              <div
                className="p-3.5 rounded-lg border space-y-4"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium mb-1">
                      {pick('Alinhamento padrão dos parágrafos', 'Default paragraph alignment')}
                    </label>
                    <select
                      value={draft.defaultTextAlign ?? 'justify'}
                      onChange={(e) =>
                        setDraft({ ...draft, defaultTextAlign: e.target.value as TextAlignMode })
                      }
                      className="w-full px-2.5 py-1.5 rounded border text-xs cursor-pointer"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    >
                      <option value="justify">{pick('Justificado (ABNT / NP 405 / Teses PT)', 'Justified (ABNT / NP 405 / PT Theses)')}</option>
                      <option value="left">{pick('Alinhado à esquerda (APA 7)', 'Align left (APA 7)')}</option>
                      <option value="center">{pick('Centrado', 'Centered')}</option>
                      <option value="right">{pick('Alinhado à direita', 'Align right')}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium mb-1">{pick('Avanço de 1.ª linha (cm)', 'First-line indent (cm)')}</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={0}
                        max={3}
                        step={0.05}
                        value={draft.firstLineIndentCm ?? 0}
                        onChange={(e) =>
                          setDraft({ ...draft, firstLineIndentCm: Number(e.target.value) })
                        }
                        className="flex-1 accent-[var(--accent-ink)] cursor-pointer"
                      />
                      <input
                        type="number"
                        min={0}
                        max={4}
                        step={0.05}
                        value={draft.firstLineIndentCm ?? 0}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            firstLineIndentCm: Math.max(0, Math.min(4, Number(e.target.value) || 0)),
                          })
                        }
                        className="w-16 px-2 py-1 rounded border text-right font-code"
                        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                      />
                    </div>
                  </div>
                </div>

                <label
                  className="flex items-start gap-2 p-2.5 rounded border cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                >
                  <input
                    type="checkbox"
                    checked={!!draft.firstParaNoIndentAfterHeading}
                    onChange={(e) =>
                      setDraft({ ...draft, firstParaNoIndentAfterHeading: e.target.checked })
                    }
                    className="mt-0.5"
                  />
                  <div>
                    <div className="font-medium">
                      {pick(
                        'Suprimir avanço no 1.º parágrafo após qualquer título (regra editorial Chicago/livros)',
                        'Suppress first-line indent on 1st paragraph after any heading (Chicago / book style)'
                      )}
                    </div>
                    <div className="text-[10.5px] text-[var(--text-muted)]">
                      {pick(
                        'Aplica avanço 0 cm automaticamente logo após H1–H6 e mantém o avanço definido nos parágrafos seguintes.',
                        'Automatically sets 0 cm indent right after H1–H6 while preserving indent on subsequent paragraphs.'
                      )}
                    </div>
                  </div>
                </label>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label className="block font-medium mb-1">{pick('Parág. Antes (pt)', 'Para. Before (pt)')}</label>
                    <input
                      type="number"
                      min={0}
                      max={48}
                      step={1}
                      value={draft.paragraphSpaceBeforePt ?? 0}
                      onChange={(e) =>
                        setDraft({ ...draft, paragraphSpaceBeforePt: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="w-full px-2 py-1.5 rounded border font-code"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">{pick('Parág. Depois (pt)', 'Para. After (pt)')}</label>
                    <input
                      type="number"
                      min={0}
                      max={48}
                      step={1}
                      value={draft.paragraphSpaceAfterPt ?? 0}
                      onChange={(e) =>
                        setDraft({ ...draft, paragraphSpaceAfterPt: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="w-full px-2 py-1.5 rounded border font-code"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">{pick('H1 Antes / Depois (pt)', 'H1 Before / After (pt)')}</label>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min={0}
                        max={64}
                        value={draft.h1SpaceBeforePt ?? 12}
                        onChange={(e) =>
                          setDraft({ ...draft, h1SpaceBeforePt: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-1/2 px-1.5 py-1.5 rounded border font-code"
                        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                      />
                      <input
                        type="number"
                        min={0}
                        max={48}
                        value={draft.h1SpaceAfterPt ?? 6}
                        onChange={(e) =>
                          setDraft({ ...draft, h1SpaceAfterPt: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-1/2 px-1.5 py-1.5 rounded border font-code"
                        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-medium mb-1">{pick('H2 Antes / Depois (pt)', 'H2 Before / After (pt)')}</label>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min={0}
                        max={48}
                        value={draft.h2SpaceBeforePt ?? 10}
                        onChange={(e) =>
                          setDraft({ ...draft, h2SpaceBeforePt: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-1/2 px-1.5 py-1.5 rounded border font-code"
                        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                      />
                      <input
                        type="number"
                        min={0}
                        max={36}
                        value={draft.h2SpaceAfterPt ?? 4}
                        onChange={(e) =>
                          setDraft({ ...draft, h2SpaceAfterPt: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-1/2 px-1.5 py-1.5 rounded border font-code"
                        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block font-medium mb-1">{pick('Recuo de Citação Longa (cm)', 'Block Quote Indent (cm)')}</label>
                    <input
                      type="number"
                      min={0.5}
                      max={6}
                      step={0.1}
                      value={draft.longQuoteIndentCm ?? 4}
                      onChange={(e) =>
                        setDraft({ ...draft, longQuoteIndentCm: Math.max(0.5, Number(e.target.value) || 1.27) })
                      }
                      className="w-full px-2.5 py-1.5 rounded border font-code"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">{pick('Entrelinha da Citação Longa', 'Block Quote Line Spacing')}</label>
                    <input
                      type="number"
                      min={0.9}
                      max={2.2}
                      step={0.05}
                      value={draft.longQuoteLineSpacing ?? 1.15}
                      onChange={(e) =>
                        setDraft({ ...draft, longQuoteLineSpacing: Math.max(0.9, Number(e.target.value) || 1.15) })
                      }
                      className="w-full px-2.5 py-1.5 rounded border font-code"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'micro' && (
              <div
                className="p-3.5 rounded-lg border space-y-4"
                style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-elevated)' }}
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-medium">{pick('Tracking óptico do corpo (em)', 'Body optical tracking (em)')}</label>
                      <span className="font-code text-[11px] text-[var(--accent-ink)]">
                        {draft.bodyLetterSpacingEm ?? 0} em
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-0.04}
                      max={0.08}
                      step={0.005}
                      value={draft.bodyLetterSpacingEm ?? 0}
                      onChange={(e) =>
                        setDraft({ ...draft, bodyLetterSpacingEm: Number(e.target.value) })
                      }
                      className="w-full accent-[var(--accent-ink)] cursor-pointer"
                    />
                    <p className="text-[10px] text-[var(--text-subtle)] mt-0.5">
                      {pick(
                        'Ajuste fino de espaçamento entre caracteres exportado para Word em twips exatos.',
                        'Fine character spacing adjustment exported to Word in exact twips.'
                      )}
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-medium">{pick('Tracking de títulos (em)', 'Heading tracking (em)')}</label>
                      <span className="font-code text-[11px] text-[var(--accent-ink)]">
                        {draft.headingLetterSpacingEm ?? 0} em
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-0.04}
                      max={0.12}
                      step={0.005}
                      value={draft.headingLetterSpacingEm ?? 0}
                      onChange={(e) =>
                        setDraft({ ...draft, headingLetterSpacingEm: Number(e.target.value) })
                      }
                      className="w-full accent-[var(--accent-ink)] cursor-pointer"
                    />
                    <p className="text-[10px] text-[var(--text-subtle)] mt-0.5">
                      {pick(
                        'Ideal entre +0.02 e +0.06 em para títulos em maiúsculas (ABNT).',
                        'Ideal between +0.02 and +0.06 em for uppercase headings (ABNT).'
                      )}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium mb-1">{pick('Estilo de algarismos OpenType', 'OpenType figure style')}</label>
                    <select
                      value={draft.numeralStyle ?? 'normal'}
                      onChange={(e) =>
                        setDraft({ ...draft, numeralStyle: e.target.value as NumeralStyleMode })
                      }
                      className="w-full px-2.5 py-1.5 rounded border text-xs cursor-pointer"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    >
                      <option value="normal">{pick('Normal da fonte', 'Font default')}</option>
                      <option value="tabular">{pick('Tabulares (alinhamento exato em quadros e tabelas)', 'Tabular (exact alignment in tables)')}</option>
                      <option value="oldstyle">{pick('Elzevirianos / Texto corrido (harmonia em prosa)', 'Old-style / Running prose')}</option>
                    </select>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-medium">{pick('Medida óptima da linha (caracteres)', 'Optimal line measure (chars)')}</label>
                      <span className="font-code text-[11px] text-[var(--text-muted)]">
                        {draft.measureMaxCh && draft.measureMaxCh > 0 ? `${draft.measureMaxCh} ch` : pick('Largura total', 'Full width')}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={85}
                      step={5}
                      value={draft.measureMaxCh ?? 0}
                      onChange={(e) => {
                        const raw = Number(e.target.value);
                        setDraft({ ...draft, measureMaxCh: raw > 0 && raw < 50 ? 55 : raw });
                      }}
                      className="w-full accent-[var(--accent-ink)] cursor-pointer"
                    />
                    <p className="text-[10px] text-[var(--text-subtle)] mt-0.5">
                      {pick(
                        '0 = usa a largura da folha A4; 60–75 ch segue o padrão editorial de leitura.',
                        '0 = uses full A4 width; 60–75 ch follows editorial readability guidelines.'
                      )}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label
                    className="flex items-start gap-2 p-2.5 rounded border cursor-pointer"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                  >
                    <input
                      type="checkbox"
                      checked={draft.hyphensAuto !== false}
                      onChange={(e) => setDraft({ ...draft, hyphensAuto: e.target.checked })}
                      className="mt-0.5"
                    />
                    <div>
                      <div className="font-medium">{pick('Hifenização automática (PT)', 'Automatic hyphenation')}</div>
                      <div className="text-[10px] text-[var(--text-subtle)]">
                        {pick('Elimina os «rios brancos» largos em texto justificado.', 'Prevents wide whitespace gaps in justified text.')}
                      </div>
                    </div>
                  </label>

                  <label
                    className="flex items-start gap-2 p-2.5 rounded border cursor-pointer"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                  >
                    <input
                      type="checkbox"
                      checked={draft.textWrapPretty !== false}
                      onChange={(e) => setDraft({ ...draft, textWrapPretty: e.target.checked })}
                      className="mt-0.5"
                    />
                    <div>
                      <div className="font-medium">{pick('Equilíbrio anti-viúva (pretty)', 'Anti-widow line balance (pretty)')}</div>
                      <div className="text-[10px] text-[var(--text-subtle)]">
                        {pick('Evita palavras isoladas na última linha de cada parágrafo.', 'Avoids single orphan words on the final line of a paragraph.')}
                      </div>
                    </div>
                  </label>
                </div>

                <label
                  className="flex items-start gap-2 p-2.5 rounded border cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                >
                  <input
                    type="checkbox"
                    checked={!!draft.dropCapFirstParagraph}
                    onChange={(e) => setDraft({ ...draft, dropCapFirstParagraph: e.target.checked })}
                    className="mt-0.5"
                  />
                  <div>
                    <div className="font-medium">{pick('Capitular editorial no início de capítulo (H1)', 'Editorial drop cap at chapter start (H1)')}</div>
                    <div className="text-[10px] text-[var(--text-subtle)]">
                      {pick(
                        'Destaca a primeira letra do parágrafo inaugural após Título 1 ao estilo editorial clássico.',
                        'Highlights the first letter of the opening paragraph after Heading 1 in classic editorial style.'
                      )}
                    </div>
                  </div>
                </label>
              </div>
            )}

            {/* Live Typography & Paragraph Geometry Preview */}
            <div
              lang={pick('pt', 'en')}
              className="p-4 rounded-lg border bg-white text-slate-900 shadow-inner space-y-1"
              style={{
                borderColor: 'var(--border-hairline)',
                fontFamily: resolveAcademicFontCss(draft.fontFamily),
                lineHeight: draft.lineSpacing,
                hyphens: draft.hyphensAuto !== false ? 'auto' : 'manual',
                fontVariantNumeric:
                  draft.numeralStyle === 'tabular'
                    ? 'tabular-nums'
                    : draft.numeralStyle === 'oldstyle'
                    ? 'oldstyle-nums'
                    : 'normal',
              }}
            >
              <div className="text-[10px] font-sans uppercase tracking-wider text-slate-400 mb-2">
                {pick('Pré-visualização', 'Preview')} ({draft.fontFamily} · {pick('entrelinha', 'line spacing')} {draft.lineSpacing} · {draft.defaultTextAlign === 'left' ? pick('Esquerda', 'Left') : pick('Justificado', 'Justified')})
              </div>
              <div style={{ fontSize: `${draft.coverTitlePt}pt`, fontWeight: 700, textAlign: 'center' }}>
                {pick('Título da Capa Académica', 'Academic Cover Title')} ({draft.coverTitlePt} pt)
              </div>
              <div
                style={{
                  fontSize: `${draft.h1Pt}pt`,
                  fontWeight: draft.h1Bold ? 700 : 600,
                  textTransform: draft.h1Uppercase ? 'uppercase' : 'none',
                  textAlign: draft.h1Centered ? 'center' : 'left',
                  letterSpacing: `${draft.headingLetterSpacingEm ?? 0}em`,
                  marginTop: `${Math.min(18, draft.h1SpaceBeforePt ?? 12)}pt`,
                  marginBottom: `${Math.min(12, draft.h1SpaceAfterPt ?? 6)}pt`,
                  borderBottom: draft.h1BorderBottom ? '1px solid #cbd5e1' : 'none',
                }}
              >
                {pick(`1. Introdução — Título 1 (${draft.h1Pt} pt)`, `1. Introduction — Heading 1 (${draft.h1Pt} pt)`)}
              </div>
              <p
                style={{
                  fontSize: `${draft.bodyPt}pt`,
                  textAlign: draft.defaultTextAlign || 'justify',
                  textIndent: draft.firstParaNoIndentAfterHeading
                    ? '0cm'
                    : `${draft.firstLineIndentCm ?? 0}cm`,
                  letterSpacing: `${draft.bodyLetterSpacingEm ?? 0}em`,
                  marginTop: `${draft.paragraphSpaceBeforePt ?? 0}pt`,
                  marginBottom: `${draft.paragraphSpaceAfterPt ?? 0}pt`,
                }}
              >
                {pick(
                  `Primeiro parágrafo imediatamente após o título (corpo ${draft.bodyPt} pt): ${
                    draft.firstParaNoIndentAfterHeading
                      ? 'sem avanço inicial por regra editorial.'
                      : `com avanço de ${draft.firstLineIndentCm ?? 0} cm.`
                  }`,
                  `First paragraph immediately following the heading (body ${draft.bodyPt} pt): ${
                    draft.firstParaNoIndentAfterHeading
                      ? 'no initial indent per editorial rule.'
                      : `with ${draft.firstLineIndentCm ?? 0} cm indent.`
                  }`
                )}
              </p>
              <p
                style={{
                  fontSize: `${draft.bodyPt}pt`,
                  textAlign: draft.defaultTextAlign || 'justify',
                  textIndent: `${draft.firstLineIndentCm ?? 0}cm`,
                  letterSpacing: `${draft.bodyLetterSpacingEm ?? 0}em`,
                  marginTop: `${draft.paragraphSpaceBeforePt ?? 0}pt`,
                  marginBottom: `${draft.paragraphSpaceAfterPt ?? 0}pt`,
                }}
              >
                {pick(
                  `Segundo parágrafo consecutivo com avanço de ${draft.firstLineIndentCm ?? 0} cm, tracking de ${draft.bodyLetterSpacingEm ?? 0} em e algarismos exemplificativos 2026 / 1450.`,
                  `Second consecutive paragraph with ${draft.firstLineIndentCm ?? 0} cm indent, ${draft.bodyLetterSpacingEm ?? 0} em tracking, and sample numerals 2026 / 1450.`
                )}
              </p>
              <div
                style={{
                  fontSize: `${draft.longQuotePt}pt`,
                  marginLeft: `${Math.min(3.5, draft.longQuoteIndentCm ?? 4)}cm`,
                  lineHeight: draft.longQuoteLineSpacing ?? 1.15,
                  color: '#334155',
                  marginTop: '6px',
                }}
              >
                {pick(
                  `Citação direta com mais de três linhas (${draft.longQuotePt} pt, recuo ${draft.longQuoteIndentCm ?? 4} cm).`,
                  `Direct block quotation over three lines (${draft.longQuotePt} pt, indent ${draft.longQuoteIndentCm ?? 4} cm).`
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-t"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <span className="text-[11px] text-[var(--text-muted)]">
            {draft.isBuiltIn && isDirtyVsSource
              ? pick(
                  'Estilo base modificado: será guardado automaticamente como novo estilo personalizado.',
                  'Base style modified: it will be saved automatically as a new custom style.'
                )
              : pick(
                  'Estilos guardados ficam disponíveis imediatamente na barra de formatação.',
                  'Saved styles become immediately available in the formatting toolbar.'
                )}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded border text-xs cursor-pointer hover:bg-[var(--bg-surface)]"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              {pick('Cancelar', 'Cancel')}
            </button>
            <button
              type="button"
              onClick={handleSaveAsNew}
              className="px-3 py-1.5 rounded border text-xs font-medium flex items-center gap-1.5 cursor-pointer hover:bg-[var(--bg-surface)]"
              style={{ borderColor: 'var(--border-strong)', color: 'var(--text-ink)' }}
            >
              <Save className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
              {pick('Guardar como Novo Estilo', 'Save as New Style')}
            </button>
            <button
              type="button"
              onClick={handleApplyAndSave}
              className="px-4 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              style={{ backgroundColor: 'var(--accent-ink)', color: '#FFFFFF' }}
            >
              <Check className="w-3.5 h-3.5" />
              {pick('Guardar & Aplicar ao Documento', 'Save & Apply to Document')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
