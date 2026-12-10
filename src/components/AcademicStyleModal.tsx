import React, { useEffect, useState } from 'react';
import { Check, Copy, Plus, Save, SlidersHorizontal, Sparkles, Trash2, Type, X } from 'lucide-react';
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
  const [draft, setDraft] = useState<AcademicStylePreset>(activeStyle);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<StyleModalTab>('escala');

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
    const newStyle: AcademicStylePreset = {
      ...base,
      id: `acad-custom-${Date.now()}`,
      name: fromBlank ? 'Estilo Institucional Novo' : `${base.name.replace(/\s*\(Personalizado\)$/, '')} (Personalizado)`,
      description: fromBlank
        ? 'Estilo tipográfico personalizado criado pelo utilizador.'
        : base.description,
      isBuiltIn: false,
    };
    setDraft(newStyle);
    setFeedback('Rascunho de novo estilo preparado. Ajuste os tamanhos em pt e clique em "Guardar & Aplicar".');
  };

  const handleSaveAsNew = () => {
    const trimmedName = draft.name.trim() || 'Estilo Académico Personalizado';
    const created: AcademicStylePreset = {
      ...draft,
      id: `acad-custom-${Date.now()}`,
      name: draft.isBuiltIn ? `${trimmedName} (Meu)` : trimmedName,
      isBuiltIn: false,
    };
    onSaveStyle(created);
    onSelectStyle(created.id);
    setDraft(created);
    setFeedback(`Estilo "${created.name}" guardado para uso imediato!`);
  };

  const handleApplyAndSave = () => {
    if (draft.isBuiltIn) {
      if (isDirtyVsSource) {
        const customCopy: AcademicStylePreset = {
          ...draft,
          id: `acad-custom-${Date.now()}`,
          name: `${draft.name.trim()} (Personalizado)`,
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
        name: draft.name.trim() || 'Estilo Personalizado',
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
      aria-label="Estilos e Tamanhos Tipográficos Académicos"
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
                Estilos Académicos &amp; Tamanhos de Fonte (pt)
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                Defina tamanhos expressos em pontos (como no MS Word) por parte do trabalho e guarde estilos da sua instituição para uso imediato.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar gestor de estilos académicos"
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
                Estilos Disponíveis
              </h3>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleDuplicateOrNew(false)}
                  title="Duplicar estilo selecionado para personalizar"
                  className="px-2 py-1 rounded border text-[11px] flex items-center gap-1 hover:bg-[var(--bg-elevated)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <Copy className="w-3 h-3" /> Duplicar
                </button>
                <button
                  type="button"
                  onClick={() => handleDuplicateOrNew(true)}
                  title="Criar novo estilo do zero"
                  className="px-2 py-1 rounded border text-[11px] flex items-center gap-1 hover:bg-[var(--bg-elevated)] cursor-pointer"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <Plus className="w-3 h-3" /> Novo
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
                            title="Eliminar estilo guardado"
                            className="p-0.5 text-[var(--danger-ink)] hover:opacity-80 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="mt-1 text-[10.5px] text-[var(--text-muted)]">
                      {st.fontFamily} · Corpo {st.bodyPt}pt · H1 {st.h1Pt}pt · H2 {st.h2Pt}pt · Cit. {st.longQuotePt}pt
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[10px] text-[var(--text-subtle)]">
                      <span>{st.isBuiltIn ? 'Predefinido' : 'Guardado por si'}</span>
                      <span>Entrelinha {st.lineSpacing}</span>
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
              aria-label="Secções de personalização de estilo"
            >
              {[
                { id: 'escala' as StyleModalTab, label: 'Escala & Fontes (pt)', icon: <Type className="w-3.5 h-3.5" /> },
                { id: 'paragrafos' as StyleModalTab, label: 'Parágrafos & Geometria', icon: <SlidersHorizontal className="w-3.5 h-3.5" /> },
                { id: 'micro' as StyleModalTab, label: 'Micro-tipografia (Além do Word)', icon: <Sparkles className="w-3.5 h-3.5" /> },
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
                      <label className="block font-medium mb-1">Nome do Estilo</label>
                      <input
                        type="text"
                        value={draft.name}
                        onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                        placeholder="Ex.: Univ. Coimbra — Dissertação"
                        className="w-full px-2.5 py-1.5 rounded border text-xs"
                        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block font-medium mb-1">Tipo de letra</label>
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
                        <optgroup label="Com Serifa (Clássicas & Teses)">
                          {ACADEMIC_FONT_FAMILIES.filter((f) => f.category === 'serif').map((f) => (
                            <option key={f.id} value={f.id} style={{ fontFamily: f.cssStack }}>
                              {f.label} — {f.hint}
                            </option>
                          ))}
                        </optgroup>
                        <optgroup label="Sem Serifa (ABNT / APA 7)">
                          {ACADEMIC_FONT_FAMILIES.filter((f) => f.category === 'sans').map((f) => (
                            <option key={f.id} value={f.id} style={{ fontFamily: f.cssStack }}>
                              {f.label} — {f.hint}
                            </option>
                          ))}
                        </optgroup>
                        <optgroup label="Monoespaçada (Código & Anexos)">
                          {ACADEMIC_FONT_FAMILIES.filter((f) => f.category === 'mono').map((f) => (
                            <option key={f.id} value={f.id} style={{ fontFamily: f.cssStack }}>
                              {f.label} — {f.hint}
                            </option>
                          ))}
                        </optgroup>
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block font-medium mb-1">Entrelinha (decimal)</label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0.9}
                          max={2.8}
                          step={0.05}
                          aria-label="Entrelinha decimal do estilo"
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
                          aria-label="Ajuste deslizante da entrelinha do estilo"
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
                      <span>H1 em negrito</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!!draft.h1Uppercase}
                        onChange={(e) => setDraft({ ...draft, h1Uppercase: e.target.checked })}
                      />
                      <span>H1 em MAIÚSCULAS (ABNT)</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!!draft.h1Centered}
                        onChange={(e) => setDraft({ ...draft, h1Centered: e.target.checked })}
                      />
                      <span>H1 centrado (APA)</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!!draft.h1BorderBottom}
                        onChange={(e) => setDraft({ ...draft, h1BorderBottom: e.target.checked })}
                      />
                      <span>Filete inferior em H1</span>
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
                      Tamanhos Expressos por Parte do Trabalho Académico (em pontos · pt)
                    </h3>
                    <span className="text-[10.5px] text-[var(--text-subtle)]">
                      Escreva o valor exato ou escolha na lista (6–72 pt)
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {PART_SIZE_FIELDS.map((field) => {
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
                              aria-label={`${field.label} em pt`}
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
                              aria-label={`Lista de tamanhos Word para ${field.label}`}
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
                    <label className="block font-medium mb-1">Alinhamento padrão dos parágrafos</label>
                    <select
                      value={draft.defaultTextAlign ?? 'justify'}
                      onChange={(e) =>
                        setDraft({ ...draft, defaultTextAlign: e.target.value as TextAlignMode })
                      }
                      className="w-full px-2.5 py-1.5 rounded border text-xs cursor-pointer"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    >
                      <option value="justify">Justificado (ABNT / NP 405 / Teses PT)</option>
                      <option value="left">Alinhado à esquerda (APA 7)</option>
                      <option value="center">Centrado</option>
                      <option value="right">Alinhado à direita</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Avanço de 1.ª linha (cm)</label>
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
                      Suprimir avanço no 1.º parágrafo após qualquer título (regra editorial Chicago/livros)
                    </div>
                    <div className="text-[10.5px] text-[var(--text-muted)]">
                      Aplica avanço 0 cm automaticamente logo após H1–H6 e mantém o avanço definido nos parágrafos seguintes.
                    </div>
                  </div>
                </label>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label className="block font-medium mb-1">Parág. Antes (pt)</label>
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
                    <label className="block font-medium mb-1">Parág. Depois (pt)</label>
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
                    <label className="block font-medium mb-1">H1 Antes / Depois (pt)</label>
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
                    <label className="block font-medium mb-1">H2 Antes / Depois (pt)</label>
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
                    <label className="block font-medium mb-1">Recuo de Citação Longa (cm)</label>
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
                    <label className="block font-medium mb-1">Entrelinha da Citação Longa</label>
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
                      <label className="font-medium">Tracking óptico do corpo (em)</label>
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
                      Ajuste fino de espaçamento entre caracteres exportado para Word em twips exatos.
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-medium">Tracking de títulos (em)</label>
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
                      Ideal entre +0.02 e +0.06 em para títulos em maiúsculas (ABNT).
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium mb-1">Estilo de algarismos OpenType</label>
                    <select
                      value={draft.numeralStyle ?? 'normal'}
                      onChange={(e) =>
                        setDraft({ ...draft, numeralStyle: e.target.value as NumeralStyleMode })
                      }
                      className="w-full px-2.5 py-1.5 rounded border text-xs cursor-pointer"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
                    >
                      <option value="normal">Normal da fonte</option>
                      <option value="tabular">Tabulares (alinhamento exato em quadros e tabelas)</option>
                      <option value="oldstyle">Elzevirianos / Texto corrido (harmonia em prosa)</option>
                    </select>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-medium">Medida óptima da linha (caracteres)</label>
                      <span className="font-code text-[11px] text-[var(--text-muted)]">
                        {draft.measureMaxCh && draft.measureMaxCh > 0 ? `${draft.measureMaxCh} ch` : 'Largura total'}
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
                      0 = usa a largura da folha A4; 60–75 ch segue o padrão editorial de leitura.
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
                      <div className="font-medium">Hifenização automática (PT)</div>
                      <div className="text-[10px] text-[var(--text-subtle)]">
                        Elimina os «rios brancos» largos em texto justificado.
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
                      <div className="font-medium">Equilíbrio anti-viúva (pretty)</div>
                      <div className="text-[10px] text-[var(--text-subtle)]">
                        Evita palavras isoladas na última linha de cada parágrafo.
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
                    <div className="font-medium">Capitular editorial no início de capítulo (H1)</div>
                    <div className="text-[10px] text-[var(--text-subtle)]">
                      Destaca a primeira letra do parágrafo inaugural após Título 1 ao estilo editorial clássico.
                    </div>
                  </div>
                </label>
              </div>
            )}

            {/* Live Typography & Paragraph Geometry Preview */}
            <div
              lang="pt"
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
                Pré-visualização ({draft.fontFamily} · entrelinha {draft.lineSpacing} · {draft.defaultTextAlign === 'left' ? 'Esquerda' : 'Justificado'})
              </div>
              <div style={{ fontSize: `${draft.coverTitlePt}pt`, fontWeight: 700, textAlign: 'center' }}>
                Título da Capa Académica ({draft.coverTitlePt} pt)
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
                1. Introdução — Título 1 ({draft.h1Pt} pt)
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
                Primeiro parágrafo imediatamente após o título (corpo {draft.bodyPt} pt):{' '}
                {draft.firstParaNoIndentAfterHeading
                  ? 'sem avanço inicial por regra editorial.'
                  : `com avanço de ${draft.firstLineIndentCm ?? 0} cm.`}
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
                Segundo parágrafo consecutivo com avanço de {draft.firstLineIndentCm ?? 0} cm, tracking de{' '}
                {draft.bodyLetterSpacingEm ?? 0} em e algarismos exemplificativos 2026 / 1450.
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
                Citação direta com mais de três linhas ({draft.longQuotePt} pt, recuo {draft.longQuoteIndentCm ?? 4} cm).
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
              ? 'Estilo base modificado: será guardado automaticamente como novo estilo personalizado.'
              : 'Estilos guardados ficam disponíveis imediatamente na barra de formatação.'}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded border text-xs cursor-pointer hover:bg-[var(--bg-surface)]"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSaveAsNew}
              className="px-3 py-1.5 rounded border text-xs font-medium flex items-center gap-1.5 cursor-pointer hover:bg-[var(--bg-surface)]"
              style={{ borderColor: 'var(--border-strong)', color: 'var(--text-ink)' }}
            >
              <Save className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
              Guardar como Novo Estilo
            </button>
            <button
              type="button"
              onClick={handleApplyAndSave}
              className="px-4 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              style={{ backgroundColor: 'var(--accent-ink)', color: '#FFFFFF' }}
            >
              <Check className="w-3.5 h-3.5" />
              Guardar &amp; Aplicar ao Documento
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
