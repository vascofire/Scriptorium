import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Download,
  FilePlus2,
  Info,
  MessageSquareText,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useUiLocale } from '../contexts/UiLocaleContext';
import {
  loadScopedInstruments,
  saveScopedInstruments,
} from '../utils/assistantStorage';
import {
  auditInstrument,
  buildInstrumentCodebookCsv,
  buildInstrumentHtml,
  buildInstrumentMarkdown,
  createInstrumentFromTemplate,
  createQuestion,
  getDefaultOptionsForType,
  getQuestionBank,
  getQuestionTypeLabel,
  makeInstrumentId,
  renumberInstrumentCodes,
  type InstrumentKind,
  type InstrumentQuestion,
  type InstrumentQuestionType,
  type InstrumentSection,
  type InstrumentTemplateId,
  type ResearchInstrument,
} from '../utils/instrumentBuilder';

interface InstrumentStudioModalProps {
  open: boolean;
  scopeKey: string;
  documentTitle?: string;
  onClose: () => void;
  onInsertHtml: (html: string, title: string) => void;
}

type StudioTab = 'editor' | 'audit' | 'preview';

const QUESTION_TYPES: InstrumentQuestionType[] = [
  'single-choice',
  'multiple-choice',
  'likert-5',
  'likert-7',
  'dichotomous',
  'numeric',
  'short-text',
  'open-long',
  'interview-main',
];

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const InstrumentStudioModal: React.FC<InstrumentStudioModalProps> = ({
  open,
  scopeKey,
  documentTitle,
  onClose,
  onInsertHtml,
}) => {
  const { uiLocale, pick } = useUiLocale();
  const locale = uiLocale === 'en' ? 'en' : 'pt';

  const [instruments, setInstruments] = useState<ResearchInstrument[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<StudioTab>('editor');
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [newObjective, setNewObjective] = useState('');
  const [showNewPicker, setShowNewPicker] = useState(false);
  const [showBank, setShowBank] = useState(false);
  const [appendixLabel, setAppendixLabel] = useState(
    locale === 'en' ? 'Appendix A' : 'Apêndice A'
  );
  const [copiedMd, setCopiedMd] = useState(false);
  const [highlightQuestionId, setHighlightQuestionId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Load scoped instruments when opening or switching document
  useEffect(() => {
    if (!open) return;
    const stored = loadScopedInstruments<ResearchInstrument>(scopeKey);
    if (stored.items.length > 0) {
      setInstruments(stored.items);
      const nextActiveId =
        stored.activeId && stored.items.some((i) => i.id === stored.activeId)
          ? stored.activeId
          : stored.items[0].id;
      setActiveId(nextActiveId);
      const activeObj = stored.items.find((i) => i.id === nextActiveId);
      setSelectedSectionId(activeObj?.sections[0]?.id ?? null);
    } else {
      const initial = createInstrumentFromTemplate('q-quantitative', {
        locale,
        documentTitle,
      });
      setInstruments([initial]);
      setActiveId(initial.id);
      setSelectedSectionId(initial.sections[0]?.id ?? null);
      saveScopedInstruments(scopeKey, { activeId: initial.id, items: [initial] });
    }
    setActiveTab('editor');
    setShowNewPicker(false);
    setConfirmDelete(false);
  }, [open, scopeKey]);

  // Persist changes
  useEffect(() => {
    if (!open || instruments.length === 0) return;
    saveScopedInstruments(scopeKey, { activeId, items: instruments });
  }, [open, scopeKey, activeId, instruments]);

  // Escape key closes modal (or popover first)
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showNewPicker) {
          setShowNewPicker(false);
        } else if (showBank) {
          setShowBank(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, showNewPicker, showBank, onClose]);

  const activeInstrument = useMemo(
    () => instruments.find((i) => i.id === activeId) ?? instruments[0] ?? null,
    [instruments, activeId]
  );

  useEffect(() => {
    if (!activeInstrument) return;
    if (
      !selectedSectionId ||
      !activeInstrument.sections.some((s) => s.id === selectedSectionId)
    ) {
      setSelectedSectionId(activeInstrument.sections[0]?.id ?? null);
    }
  }, [activeInstrument, selectedSectionId]);

  const auditReport = useMemo(
    () => (activeInstrument ? auditInstrument(activeInstrument, locale) : null),
    [activeInstrument, locale]
  );

  const questionBank = useMemo(() => {
    const all = getQuestionBank(locale);
    if (!activeInstrument) return all;
    return [
      ...all.filter((b) => b.kind === activeInstrument.kind),
      ...all.filter((b) => b.kind !== activeInstrument.kind),
    ];
  }, [locale, activeInstrument?.kind]);

  const selectedSection = useMemo(
    () =>
      activeInstrument?.sections.find((s) => s.id === selectedSectionId) ??
      activeInstrument?.sections[0] ??
      null,
    [activeInstrument, selectedSectionId]
  );

  if (!open || !activeInstrument || !auditReport) return null;

  const updateActive = (updater: (inst: ResearchInstrument) => ResearchInstrument) => {
    setInstruments((prev) =>
      prev.map((item) => {
        if (item.id !== activeInstrument.id) return item;
        return renumberInstrumentCodes({
          ...updater(item),
          updatedAt: Date.now(),
        });
      })
    );
  };

  const handleCreateFromTemplate = (tplId: InstrumentTemplateId) => {
    const created = createInstrumentFromTemplate(tplId, { locale, documentTitle });
    setInstruments((prev) => [...prev, created]);
    setActiveId(created.id);
    setSelectedSectionId(created.sections[0]?.id ?? null);
    setShowNewPicker(false);
    setActiveTab('editor');
  };

  const handleDuplicateInstrument = () => {
    const clone: ResearchInstrument = renumberInstrumentCodes({
      ...activeInstrument,
      id: makeInstrumentId('inst'),
      title: `${activeInstrument.title} ${pick('(Cópia)', '(Copy)')}`,
      updatedAt: Date.now(),
      sections: activeInstrument.sections.map((s) => ({
        ...s,
        id: makeInstrumentId('sec'),
        questions: s.questions.map((q) => ({
          ...q,
          id: makeInstrumentId('q'),
          options: [...q.options],
          probes: [...q.probes],
        })),
      })),
    });
    setInstruments((prev) => [...prev, clone]);
    setActiveId(clone.id);
    setSelectedSectionId(clone.sections[0]?.id ?? null);
  };

  const handleDeleteInstrument = () => {
    if (instruments.length <= 1) {
      const replacement = createInstrumentFromTemplate('blank', {
        locale,
        documentTitle,
      });
      setInstruments([replacement]);
      setActiveId(replacement.id);
      setSelectedSectionId(replacement.sections[0]?.id ?? null);
      setConfirmDelete(false);
      return;
    }
    const nextList = instruments.filter((i) => i.id !== activeInstrument.id);
    setInstruments(nextList);
    setActiveId(nextList[0].id);
    setSelectedSectionId(nextList[0].sections[0]?.id ?? null);
    setConfirmDelete(false);
  };

  const handleChangeKind = (nextKind: InstrumentKind) => {
    if (nextKind === activeInstrument.kind) return;
    updateActive((inst) => ({
      ...inst,
      kind: nextKind,
      sections: inst.sections.map((s) => ({
        ...s,
        questions: s.questions.map((q) =>
          nextKind === 'interview-guide' && q.type !== 'interview-main'
            ? { ...q, type: 'interview-main', options: [] }
            : nextKind === 'questionnaire' && q.type === 'interview-main'
              ? {
                  ...q,
                  type: 'open-long',
                  probes: [],
                  options: getDefaultOptionsForType('open-long', locale),
                }
              : q
        ),
      })),
    }));
  };

  const handleAddObjective = () => {
    const trimmed = newObjective.trim();
    if (!trimmed) return;
    if (activeInstrument.objectives.some((o) => o.toLowerCase() === trimmed.toLowerCase())) {
      setNewObjective('');
      return;
    }
    updateActive((inst) => ({
      ...inst,
      objectives: [...inst.objectives, trimmed],
    }));
    setNewObjective('');
  };

  const handleRemoveObjective = (obj: string) => {
    updateActive((inst) => ({
      ...inst,
      objectives: inst.objectives.filter((o) => o !== obj),
      sections: inst.sections.map((s) => ({
        ...s,
        questions: s.questions.map((q) =>
          q.objectiveTag === obj ? { ...q, objectiveTag: '' } : q
        ),
      })),
    }));
  };

  const handleAddSection = () => {
    const idx = activeInstrument.sections.length + 1;
    const isInterview = activeInstrument.kind === 'interview-guide';
    const newSec: InstrumentSection = {
      id: makeInstrumentId('sec'),
      title: isInterview
        ? pick(`Bloco ${idx} — Novo Bloco Temático`, `Block ${idx} — New Thematic Block`)
        : pick(`Secção ${idx} — Nova Secção`, `Section ${idx} — New Section`),
      description: '',
      estimatedMinutes: isInterview ? 10 : undefined,
      questions: [
        createQuestion(
          { type: isInterview ? 'interview-main' : 'likert-5', prompt: '' },
          locale
        ),
      ],
    };
    updateActive((inst) => ({
      ...inst,
      sections: [...inst.sections, newSec],
    }));
    setSelectedSectionId(newSec.id);
  };

  const handleMoveSection = (sectionId: string, dir: -1 | 1) => {
    updateActive((inst) => {
      const idx = inst.sections.findIndex((s) => s.id === sectionId);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= inst.sections.length) return inst;
      const copy = [...inst.sections];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return { ...inst, sections: copy };
    });
  };

  const handleRemoveSection = (sectionId: string) => {
    if (activeInstrument.sections.length <= 1) return;
    updateActive((inst) => ({
      ...inst,
      sections: inst.sections.filter((s) => s.id !== sectionId),
    }));
  };

  const handleUpdateSection = (
    sectionId: string,
    patch: Partial<InstrumentSection>
  ) => {
    updateActive((inst) => ({
      ...inst,
      sections: inst.sections.map((s) =>
        s.id === sectionId ? { ...s, ...patch } : s
      ),
    }));
  };

  const handleAddQuestion = (
    sectionId: string,
    partial?: Partial<InstrumentQuestion>
  ) => {
    const defaultType: InstrumentQuestionType =
      activeInstrument.kind === 'interview-guide' ? 'interview-main' : 'single-choice';
    const nextQ = createQuestion({ type: defaultType, ...partial }, locale);
    updateActive((inst) => ({
      ...inst,
      sections: inst.sections.map((s) =>
        s.id === sectionId ? { ...s, questions: [...s.questions, nextQ] } : s
      ),
    }));
    setHighlightQuestionId(nextQ.id);
    window.setTimeout(() => setHighlightQuestionId(null), 1600);
  };

  const handleUpdateQuestion = (
    sectionId: string,
    questionId: string,
    patch: Partial<InstrumentQuestion>
  ) => {
    updateActive((inst) => ({
      ...inst,
      sections: inst.sections.map((s) =>
        s.id !== sectionId
          ? s
          : {
              ...s,
              questions: s.questions.map((q) => {
                if (q.id !== questionId) return q;
                const nextType = patch.type ?? q.type;
                let nextOptions = patch.options ?? q.options;
                if (patch.type && patch.type !== q.type) {
                  if (
                    patch.type === 'likert-5' ||
                    patch.type === 'likert-7' ||
                    patch.type === 'dichotomous'
                  ) {
                    nextOptions = getDefaultOptionsForType(patch.type, locale);
                  } else if (
                    (patch.type === 'single-choice' || patch.type === 'multiple-choice') &&
                    q.options.length === 0
                  ) {
                    nextOptions = getDefaultOptionsForType(patch.type, locale);
                  } else if (
                    patch.type === 'numeric' ||
                    patch.type === 'short-text' ||
                    patch.type === 'open-long' ||
                    patch.type === 'interview-main'
                  ) {
                    nextOptions = [];
                  }
                }
                return { ...q, ...patch, type: nextType, options: nextOptions };
              }),
            }
      ),
    }));
  };

  const handleMoveQuestion = (sectionId: string, questionId: string, dir: -1 | 1) => {
    updateActive((inst) => ({
      ...inst,
      sections: inst.sections.map((s) => {
        if (s.id !== sectionId) return s;
        const idx = s.questions.findIndex((q) => q.id === questionId);
        const target = idx + dir;
        if (idx < 0 || target < 0 || target >= s.questions.length) return s;
        const copy = [...s.questions];
        const [moved] = copy.splice(idx, 1);
        copy.splice(target, 0, moved);
        return { ...s, questions: copy };
      }),
    }));
  };

  const handleDuplicateQuestion = (sectionId: string, q: InstrumentQuestion) => {
    const clone: InstrumentQuestion = {
      ...q,
      id: makeInstrumentId('q'),
      options: [...q.options],
      probes: [...q.probes],
    };
    updateActive((inst) => ({
      ...inst,
      sections: inst.sections.map((s) => {
        if (s.id !== sectionId) return s;
        const idx = s.questions.findIndex((item) => item.id === q.id);
        const copy = [...s.questions];
        copy.splice(idx + 1, 0, clone);
        return { ...s, questions: copy };
      }),
    }));
  };

  const handleRemoveQuestion = (sectionId: string, questionId: string) => {
    updateActive((inst) => ({
      ...inst,
      sections: inst.sections.map((s) =>
        s.id !== sectionId
          ? s
          : { ...s, questions: s.questions.filter((q) => q.id !== questionId) }
      ),
    }));
  };

  const handleJumpToQuestion = (sectionId?: string, questionId?: string) => {
    setActiveTab('editor');
    if (sectionId) setSelectedSectionId(sectionId);
    if (questionId) {
      setHighlightQuestionId(questionId);
      window.setTimeout(() => {
        const el = document.querySelector(`[data-instrument-q="${questionId}"]`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 60);
      window.setTimeout(() => setHighlightQuestionId(null), 2200);
    }
  };

  const handleApplyFix = (
    code: string,
    suggestedRewrite: string,
    sectionId?: string,
    questionId?: string
  ) => {
    if (code === 'missing-consent') {
      updateActive((inst) => ({ ...inst, consentNote: suggestedRewrite }));
    } else if (sectionId && questionId) {
      handleUpdateQuestion(sectionId, questionId, { prompt: suggestedRewrite });
    }
  };

  const handleCopyMarkdown = () => {
    const md = buildInstrumentMarkdown(activeInstrument, locale);
    navigator.clipboard?.writeText(md).catch(() => {});
    setCopiedMd(true);
    window.setTimeout(() => setCopiedMd(false), 1800);
  };

  const handleDownloadCsv = () => {
    const csv = buildInstrumentCodebookCsv(activeInstrument, locale);
    const slug = (activeInstrument.title || 'instrumento')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    triggerDownload(`${slug}-codebook.csv`, `\uFEFF${csv}`, 'text/csv;charset=utf-8');
  };

  const handleDownloadHtml = () => {
    const body = buildInstrumentHtml(
      activeInstrument,
      locale,
      appendixLabel.trim() || undefined
    );
    const fullDoc = `<!DOCTYPE html><html lang="${locale}"><head><meta charset="utf-8"><title>${activeInstrument.title}</title><style>body{font-family:Georgia,'Times New Roman',serif;max-width:760px;margin:40px auto;padding:0 24px;line-height:1.55;color:#111}h2{margin-top:0;border-bottom:1px solid #ccc;padding-bottom:8px}h3{margin-top:26px}table{border-collapse:collapse;width:100%;margin:8px 0 16px}th,td{border:1px solid #bbb;padding:6px 8px;text-align:center;font-size:13px}ul{margin:6px 0 14px;padding-left:22px}li{margin-bottom:4px}</style></head><body>${body}</body></html>`;
    const slug = (activeInstrument.title || 'instrumento')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    triggerDownload(`${slug}.html`, fullDoc, 'text/html;charset=utf-8');
  };

  const handleInsertIntoDocument = () => {
    const html = buildInstrumentHtml(
      activeInstrument,
      locale,
      appendixLabel.trim() || undefined
    );
    onInsertHtml(html, activeInstrument.title);
    onClose();
  };

  const templateChoices: { id: InstrumentTemplateId; label: string; desc: string }[] = [
    {
      id: 'q-quantitative',
      label: pick('Questionário Estruturado (Likert)', 'Structured Questionnaire (Likert)'),
      desc: pick(
        'Caracterização sociodemográfica + afirmações Likert 5 pontos.',
        'Sociodemographic profile + 5-point Likert statements.'
      ),
    },
    {
      id: 'q-mixed',
      label: pick('Questionário Misto', 'Mixed-Methods Questionnaire'),
      desc: pick(
        'Escolha única/múltipla combinada com questões abertas.',
        'Single/multiple choice combined with open-ended questions.'
      ),
    },
    {
      id: 'i-semistructured',
      label: pick('Guião de Entrevista Semi-Estruturada', 'Semi-Structured Interview Guide'),
      desc: pick(
        'Quebra-gelo, núcleo temático, sondagens e encerramento.',
        'Warm-up, core thematic blocks, probes, and closing.'
      ),
    },
    {
      id: 'i-focus-group',
      label: pick('Guião de Grupo Focal', 'Focus Group Guide'),
      desc: pick(
        'Abertura, debate coletivo moderado e síntese final.',
        'Ground rules, moderated group debate, and final synthesis.'
      ),
    },
    {
      id: 'blank',
      label: pick('Em branco', 'Blank'),
      desc: pick(
        'Começar apenas com uma secção vazia.',
        'Start cleanly with one empty section.'
      ),
    },
  ];

  const issuesByQuestionId = new Map<string, typeof auditReport.issues>();
  for (const issue of auditReport.issues) {
    if (!issue.questionId) continue;
    const list = issuesByQuestionId.get(issue.questionId) ?? [];
    list.push(issue);
    issuesByQuestionId.set(issue.questionId, list);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="instrumentStudioTitle"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[1220px] h-[90vh] max-h-[860px] flex flex-col rounded-xl border shadow-2xl overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <header
          className="px-5 py-3 border-b flex items-center justify-between gap-4 shrink-0 flex-wrap"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <ClipboardList
              className="w-5 h-5 text-[var(--accent-ink)] shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h2
                id="instrumentStudioTitle"
                className="text-[15.5px] font-semibold text-[var(--text-ink)] leading-tight truncate"
              >
                {pick(
                  'Sub-assistente de Questionários & Guiões',
                  'Questionnaire & Interview Guide Assistant'
                )}
              </h2>
              <p className="text-[12.5px] text-[var(--text-muted)] leading-snug">
                {pick(
                  'Espaço independente e offline para conceber, auditar e exportar instrumentos de recolha de dados.',
                  'Independent offline workspace to design, audit, and export data-collection instruments.'
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <label htmlFor="activeInstrumentSelect" className="sr-only">
              {pick('Instrumento ativo', 'Active instrument')}
            </label>
            <select
              id="activeInstrumentSelect"
              value={activeInstrument.id}
              onChange={(e) => {
                setActiveId(e.target.value);
                setConfirmDelete(false);
              }}
              className="max-w-[230px] px-2.5 py-1.5 rounded-md border text-[13.5px] text-[var(--text-ink)] cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              {instruments.map((inst) => (
                <option key={inst.id} value={inst.id}>
                  {inst.title || pick('Sem título', 'Untitled')}
                </option>
              ))}
            </select>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowNewPicker((v) => !v)}
                className="px-2.5 py-1.5 rounded-md border text-[13.5px] font-medium flex items-center gap-1.5 text-[var(--text-ink)] hover:bg-[var(--bg-surface)] cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <FilePlus2 className="w-4 h-4 text-[var(--accent-ink)]" aria-hidden="true" />
                {pick('Novo', 'New')}
              </button>
              {showNewPicker && (
                <div
                  className="absolute right-0 mt-1.5 w-80 rounded-lg border shadow-xl z-20 p-2 space-y-1"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-strong)',
                  }}
                >
                  <div className="px-2 py-1 text-[12.5px] font-semibold text-[var(--text-subtle)]">
                    {pick('Criar a partir de modelo', 'Create from template')}
                  </div>
                  {templateChoices.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleCreateFromTemplate(tpl.id)}
                      className="w-full text-left px-2.5 py-2 rounded-md hover:bg-[var(--accent-soft)] cursor-pointer transition-colors"
                    >
                      <div className="text-[13.5px] font-semibold text-[var(--text-ink)]">
                        {tpl.label}
                      </div>
                      <div className="text-[12.5px] text-[var(--text-muted)] leading-snug">
                        {tpl.desc}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleDuplicateInstrument}
              title={pick('Duplicar instrumento', 'Duplicate instrument')}
              aria-label={pick('Duplicar instrumento', 'Duplicate instrument')}
              className="p-1.5 rounded-md border text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <Copy className="w-4 h-4" aria-hidden="true" />
            </button>

            {confirmDelete ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleDeleteInstrument}
                  className="px-2.5 py-1 rounded-md text-[12.5px] font-semibold text-white cursor-pointer whitespace-nowrap"
                  style={{ backgroundColor: 'var(--danger-ink)' }}
                >
                  {pick('Confirmar', 'Confirm')}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-2 py-1 rounded-md text-[12.5px] text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
                >
                  {pick('Cancelar', 'Cancel')}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                title={pick('Eliminar instrumento', 'Delete instrument')}
                aria-label={pick('Eliminar instrumento', 'Delete instrument')}
                className="p-1.5 rounded-md border text-[var(--text-muted)] hover:text-[var(--danger-ink)] cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label={pick('Fechar sub-assistente', 'Close sub-assistant')}
              className="p-1.5 rounded-md text-[var(--text-subtle)] hover:text-[var(--text-ink)] cursor-pointer ml-1"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Tab Navigation */}
        <nav
          className="px-5 border-b flex items-center justify-between gap-4 shrink-0"
          role="tablist"
          aria-label={pick('Secções do sub-assistente', 'Sub-assistant sections')}
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center gap-1">
            {(
              [
                ['editor', pick('1. Construção', '1. Builder')],
                [
                  'audit',
                  pick(
                    `2. Diagnóstico (${auditReport.warnCount})`,
                    `2. Audit (${auditReport.warnCount})`
                  ),
                ],
                ['preview', pick('3. Pré-visualizar & Exportar', '3. Preview & Export')],
              ] as [StudioTab, string][]
            ).map(([id, label]) => {
              const selected = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(id)}
                  className="px-3.5 py-2.5 text-[14px] font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap"
                  style={{
                    borderBottomColor: selected ? 'var(--accent-ink)' : 'transparent',
                    color: selected ? 'var(--accent-ink)' : 'var(--text-muted)',
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <div className="hidden sm:flex items-center gap-2 text-[13px] text-[var(--text-muted)] tabular-nums">
            <span>
              {activeInstrument.kind === 'interview-guide'
                ? pick('Guião de Entrevista', 'Interview Guide')
                : pick('Questionário', 'Questionnaire')}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {auditReport.totalQuestions} {pick('perguntas', 'questions')}
            </span>
            <span aria-hidden="true">·</span>
            <span>~{auditReport.estimatedMinutes} min</span>
          </div>
        </nav>

        {/* Body */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {activeTab === 'editor' && (
            <>
              {/* Left Rail: Metadata + Sections */}
              <aside
                className="w-[300px] lg:w-[325px] shrink-0 border-r overflow-y-auto p-4 space-y-5"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                {/* Kind Switcher */}
                <div className="space-y-1.5">
                  <div className="text-[12.5px] font-semibold text-[var(--text-subtle)]">
                    {pick('Tipo de instrumento', 'Instrument type')}
                  </div>
                  <div
                    className="grid grid-cols-2 gap-1 p-1 rounded-lg border"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <button
                      type="button"
                      aria-pressed={activeInstrument.kind === 'questionnaire'}
                      onClick={() => handleChangeKind('questionnaire')}
                      className="px-2 py-1.5 rounded-md text-[13px] font-medium cursor-pointer transition-colors whitespace-nowrap"
                      style={{
                        backgroundColor:
                          activeInstrument.kind === 'questionnaire'
                            ? 'var(--bg-elevated)'
                            : 'transparent',
                        color:
                          activeInstrument.kind === 'questionnaire'
                            ? 'var(--text-ink)'
                            : 'var(--text-muted)',
                      }}
                    >
                      {pick('Questionário', 'Questionnaire')}
                    </button>
                    <button
                      type="button"
                      aria-pressed={activeInstrument.kind === 'interview-guide'}
                      onClick={() => handleChangeKind('interview-guide')}
                      className="px-2 py-1.5 rounded-md text-[13px] font-medium cursor-pointer transition-colors whitespace-nowrap"
                      style={{
                        backgroundColor:
                          activeInstrument.kind === 'interview-guide'
                            ? 'var(--bg-elevated)'
                            : 'transparent',
                        color:
                          activeInstrument.kind === 'interview-guide'
                            ? 'var(--text-ink)'
                            : 'var(--text-muted)',
                      }}
                    >
                      {pick('Entrevista', 'Interview')}
                    </button>
                  </div>
                </div>

                {/* Metadata Fields */}
                <div className="space-y-2.5">
                  <div>
                    <label
                      htmlFor="instTitle"
                      className="block text-[12.5px] font-semibold text-[var(--text-subtle)] mb-1"
                    >
                      {pick('Título', 'Title')}
                    </label>
                    <input
                      id="instTitle"
                      type="text"
                      value={activeInstrument.title}
                      onChange={(e) =>
                        updateActive((i) => ({ ...i, title: e.target.value }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-md border text-[13.5px] text-[var(--text-ink)]"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="instAudience"
                      className="block text-[12.5px] font-semibold text-[var(--text-subtle)] mb-1"
                    >
                      {pick('Público-alvo', 'Target audience')}
                    </label>
                    <input
                      id="instAudience"
                      type="text"
                      value={activeInstrument.targetAudience}
                      onChange={(e) =>
                        updateActive((i) => ({ ...i, targetAudience: e.target.value }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-md border text-[13.5px] text-[var(--text-ink)]"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="instMode"
                      className="block text-[12.5px] font-semibold text-[var(--text-subtle)] mb-1"
                    >
                      {pick('Modo de aplicação', 'Application mode')}
                    </label>
                    <input
                      id="instMode"
                      type="text"
                      value={activeInstrument.applicationMode}
                      onChange={(e) =>
                        updateActive((i) => ({ ...i, applicationMode: e.target.value }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-md border text-[13.5px] text-[var(--text-ink)]"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="instConsent"
                      className="block text-[12.5px] font-semibold text-[var(--text-subtle)] mb-1"
                    >
                      {pick('Consentimento / Enquadramento', 'Informed consent note')}
                    </label>
                    <textarea
                      id="instConsent"
                      rows={3}
                      value={activeInstrument.consentNote}
                      onChange={(e) =>
                        updateActive((i) => ({ ...i, consentNote: e.target.value }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-md border text-[13px] leading-snug text-[var(--text-ink)]"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    />
                  </div>
                </div>

                {/* Objectives List */}
                <div className="space-y-2 pt-3 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                  <div className="text-[12.5px] font-semibold text-[var(--text-subtle)]">
                    {pick('Objetivos / Dimensões', 'Objectives / Dimensions')}
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={newObjective}
                      onChange={(e) => setNewObjective(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddObjective();
                        }
                      }}
                      placeholder={pick('Ex.: Medir satisfação…', 'E.g., Measure satisfaction…')}
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-md border text-[13px] text-[var(--text-ink)]"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    />
                    <button
                      type="button"
                      onClick={handleAddObjective}
                      aria-label={pick('Adicionar objetivo', 'Add objective')}
                      className="px-2.5 py-1.5 rounded-md border text-[var(--accent-ink)] hover:bg-[var(--accent-soft)] cursor-pointer shrink-0"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                  <ul className="space-y-1">
                    {activeInstrument.objectives.map((obj) => (
                      <li
                        key={obj}
                        className="flex items-start justify-between gap-2 text-[13px] text-[var(--text-ink)] py-1 border-b"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        <span className="leading-snug min-w-0">{obj}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveObjective(obj)}
                          aria-label={pick('Remover objetivo', 'Remove objective')}
                          className="text-[var(--text-subtle)] hover:text-[var(--danger-ink)] cursor-pointer shrink-0 mt-0.5"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Sections Navigator */}
                <div className="space-y-2 pt-3 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                  <div className="flex items-center justify-between">
                    <span className="text-[12.5px] font-semibold text-[var(--text-subtle)]">
                      {activeInstrument.kind === 'interview-guide'
                        ? pick('Blocos temáticos', 'Thematic blocks')
                        : pick('Secções', 'Sections')}
                    </span>
                    <button
                      type="button"
                      onClick={handleAddSection}
                      className="text-[13px] font-medium text-[var(--accent-ink)] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      {pick('Adicionar', 'Add')}
                    </button>
                  </div>
                  <div className="space-y-1">
                    {activeInstrument.sections.map((sec, idx) => {
                      const active = selectedSection?.id === sec.id;
                      return (
                        <div
                          key={sec.id}
                          className="rounded-md border px-2.5 py-2 transition-colors"
                          style={{
                            backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                            borderColor: active ? 'var(--accent-ink)' : 'var(--border-hairline)',
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedSectionId(sec.id)}
                            className="w-full text-left cursor-pointer"
                          >
                            <div className="text-[13.5px] font-semibold text-[var(--text-ink)] leading-snug truncate">
                              {sec.title}
                            </div>
                            <div className="text-[12px] text-[var(--text-muted)] tabular-nums mt-0.5">
                              {sec.questions.length} {pick('perg.', 'q.')}
                              {activeInstrument.kind === 'interview-guide' && sec.estimatedMinutes
                                ? ` · ${sec.estimatedMinutes} min`
                                : ''}
                            </div>
                          </button>
                          {active && (
                            <div className="flex items-center gap-2 mt-1.5 pt-1.5 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveSection(sec.id, -1)}
                                aria-label={pick('Mover secção para cima', 'Move section up')}
                                className="text-[var(--text-muted)] hover:text-[var(--text-ink)] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === activeInstrument.sections.length - 1}
                                onClick={() => handleMoveSection(sec.id, 1)}
                                aria-label={pick('Mover secção para baixo', 'Move section down')}
                                className="text-[var(--text-muted)] hover:text-[var(--text-ink)] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                              {activeInstrument.sections.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveSection(sec.id)}
                                  aria-label={pick('Eliminar secção', 'Delete section')}
                                  className="ml-auto text-[var(--text-muted)] hover:text-[var(--danger-ink)] cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </aside>

              {/* Main Editor Column */}
              <div className="flex-1 min-w-0 overflow-y-auto p-5 space-y-4">
                {selectedSection && (
                  <>
                    {/* Section Header Editor */}
                    <div
                      className="rounded-lg border p-4 space-y-3"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <div className="flex items-start gap-3 flex-wrap sm:flex-nowrap">
                        <div className="flex-1 min-w-[200px]">
                          <label
                            htmlFor="secTitleInput"
                            className="block text-[12.5px] font-semibold text-[var(--text-subtle)] mb-1"
                          >
                            {activeInstrument.kind === 'interview-guide'
                              ? pick('Título do bloco', 'Block title')
                              : pick('Título da secção', 'Section title')}
                          </label>
                          <input
                            id="secTitleInput"
                            type="text"
                            value={selectedSection.title}
                            onChange={(e) =>
                              handleUpdateSection(selectedSection.id, { title: e.target.value })
                            }
                            className="w-full px-3 py-1.5 rounded-md border text-[15px] font-semibold text-[var(--text-ink)]"
                            style={{
                              backgroundColor: 'var(--bg-surface)',
                              borderColor: 'var(--border-hairline)',
                            }}
                          />
                        </div>
                        {activeInstrument.kind === 'interview-guide' && (
                          <div className="w-28 shrink-0">
                            <label
                              htmlFor="secMinutesInput"
                              className="block text-[12.5px] font-semibold text-[var(--text-subtle)] mb-1"
                            >
                              {pick('Tempo (min)', 'Time (min)')}
                            </label>
                            <input
                              id="secMinutesInput"
                              type="number"
                              min={1}
                              max={180}
                              value={selectedSection.estimatedMinutes ?? 10}
                              onChange={(e) =>
                                handleUpdateSection(selectedSection.id, {
                                  estimatedMinutes: Math.max(1, Number(e.target.value) || 1),
                                })
                              }
                              className="w-full px-2.5 py-1.5 rounded-md border text-[14px] tabular-nums text-[var(--text-ink)]"
                              style={{
                                backgroundColor: 'var(--bg-surface)',
                                borderColor: 'var(--border-hairline)',
                              }}
                            />
                          </div>
                        )}
                      </div>
                      <div>
                        <label
                          htmlFor="secDescInput"
                          className="block text-[12.5px] font-semibold text-[var(--text-subtle)] mb-1"
                        >
                          {pick('Instrução / Orientação', 'Instruction / Guidance')}
                        </label>
                        <input
                          id="secDescInput"
                          type="text"
                          value={selectedSection.description}
                          onChange={(e) =>
                            handleUpdateSection(selectedSection.id, {
                              description: e.target.value,
                            })
                          }
                          placeholder={pick(
                            'Ex.: Assinale apenas uma opção por linha.',
                            'E.g., Select one option per statement.'
                          )}
                          className="w-full px-3 py-1.5 rounded-md border text-[13.5px] text-[var(--text-ink)]"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-hairline)',
                          }}
                        />
                      </div>
                    </div>

                    {/* Questions */}
                    <div className="space-y-3">
                      {selectedSection.questions.map((q, qIdx) => {
                        const qIssues = issuesByQuestionId.get(q.id) ?? [];
                        const isHighlighted = highlightQuestionId === q.id;
                        return (
                          <div
                            key={q.id}
                            data-instrument-q={q.id}
                            className="rounded-lg border p-4 space-y-3 transition-colors"
                            style={{
                              backgroundColor: isHighlighted
                                ? 'var(--accent-soft)'
                                : 'var(--bg-elevated)',
                              borderColor: isHighlighted
                                ? 'var(--accent-ink)'
                                : 'var(--border-hairline)',
                            }}
                          >
                            {/* Question Top Row */}
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <div className="flex items-center gap-2.5 flex-wrap">
                                <span className="text-[14px] font-semibold text-[var(--accent-ink)] tabular-nums">
                                  {q.code}
                                </span>
                                <select
                                  aria-label={pick('Tipo de pergunta', 'Question type')}
                                  value={q.type}
                                  onChange={(e) =>
                                    handleUpdateQuestion(selectedSection.id, q.id, {
                                      type: e.target.value as InstrumentQuestionType,
                                    })
                                  }
                                  className="px-2.5 py-1 rounded-md border text-[13px] text-[var(--text-ink)] cursor-pointer"
                                  style={{
                                    backgroundColor: 'var(--bg-surface)',
                                    borderColor: 'var(--border-hairline)',
                                  }}
                                >
                                  {QUESTION_TYPES.map((t) => (
                                    <option key={t} value={t}>
                                      {getQuestionTypeLabel(t, locale)}
                                    </option>
                                  ))}
                                </select>
                                {activeInstrument.objectives.length > 0 && (
                                  <select
                                    aria-label={pick('Objetivo vinculado', 'Linked objective')}
                                    value={q.objectiveTag}
                                    onChange={(e) =>
                                      handleUpdateQuestion(selectedSection.id, q.id, {
                                        objectiveTag: e.target.value,
                                      })
                                    }
                                    className="max-w-[230px] px-2.5 py-1 rounded-md border text-[13px] text-[var(--text-ink)] cursor-pointer"
                                    style={{
                                      backgroundColor: 'var(--bg-surface)',
                                      borderColor: 'var(--border-hairline)',
                                    }}
                                  >
                                    <option value="">
                                      {pick('Sem objetivo vinculado', 'No linked objective')}
                                    </option>
                                    {activeInstrument.objectives.map((o) => (
                                      <option key={o} value={o}>
                                        {o}
                                      </option>
                                    ))}
                                  </select>
                                )}
                                <label className="flex items-center gap-1.5 text-[13px] text-[var(--text-muted)] cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={q.required}
                                    onChange={(e) =>
                                      handleUpdateQuestion(selectedSection.id, q.id, {
                                        required: e.target.checked,
                                      })
                                    }
                                  />
                                  {pick('Obrigatória', 'Required')}
                                </label>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={qIdx === 0}
                                  onClick={() => handleMoveQuestion(selectedSection.id, q.id, -1)}
                                  aria-label={pick('Mover pergunta para cima', 'Move question up')}
                                  className="p-1 text-[var(--text-muted)] hover:text-[var(--text-ink)] disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowUp className="w-4 h-4" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  disabled={qIdx === selectedSection.questions.length - 1}
                                  onClick={() => handleMoveQuestion(selectedSection.id, q.id, 1)}
                                  aria-label={pick('Mover pergunta para baixo', 'Move question down')}
                                  className="p-1 text-[var(--text-muted)] hover:text-[var(--text-ink)] disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowDown className="w-4 h-4" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDuplicateQuestion(selectedSection.id, q)}
                                  aria-label={pick('Duplicar pergunta', 'Duplicate question')}
                                  className="p-1 text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
                                >
                                  <Copy className="w-4 h-4" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveQuestion(selectedSection.id, q.id)}
                                  aria-label={pick('Remover pergunta', 'Remove question')}
                                  className="p-1 text-[var(--text-muted)] hover:text-[var(--danger-ink)] cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                                </button>
                              </div>
                            </div>

                            {/* Prompt */}
                            <div>
                              <textarea
                                rows={2}
                                value={q.prompt}
                                onChange={(e) =>
                                  handleUpdateQuestion(selectedSection.id, q.id, {
                                    prompt: e.target.value,
                                  })
                                }
                                placeholder={
                                  q.type === 'interview-main'
                                    ? pick(
                                        'Escreva a pergunta-guia aberta…',
                                        'Write the open-ended guiding question…'
                                      )
                                    : pick(
                                        'Escreva o enunciado claro e neutro da pergunta…',
                                        'Write a clear, neutral question prompt…'
                                      )
                                }
                                className="w-full px-3 py-2 rounded-md border text-[14.5px] leading-snug text-[var(--text-ink)]"
                                style={{
                                  backgroundColor: 'var(--bg-surface)',
                                  borderColor: 'var(--border-hairline)',
                                }}
                              />
                            </div>

                            {/* Closed-item Options */}
                            {(q.type === 'single-choice' ||
                              q.type === 'multiple-choice' ||
                              q.type === 'likert-5' ||
                              q.type === 'likert-7' ||
                              q.type === 'dichotomous') && (
                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between text-[12.5px] text-[var(--text-subtle)]">
                                  <span className="font-semibold">
                                    {pick('Opções de resposta', 'Answer options')}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateQuestion(selectedSection.id, q.id, {
                                        options: [
                                          ...q.options,
                                          pick(
                                            `Opção ${q.options.length + 1}`,
                                            `Option ${q.options.length + 1}`
                                          ),
                                        ],
                                      })
                                    }
                                    className="text-[var(--accent-ink)] hover:underline cursor-pointer flex items-center gap-1"
                                  >
                                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                    {pick('Adicionar opção', 'Add option')}
                                  </button>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                  {q.options.map((opt, oIdx) => (
                                    <div key={oIdx} className="flex items-center gap-1.5">
                                      <input
                                        type="text"
                                        value={opt}
                                        onChange={(e) => {
                                          const copy = [...q.options];
                                          copy[oIdx] = e.target.value;
                                          handleUpdateQuestion(selectedSection.id, q.id, {
                                            options: copy,
                                          });
                                        }}
                                        className="flex-1 min-w-0 px-2.5 py-1 rounded border text-[13.5px] text-[var(--text-ink)]"
                                        style={{
                                          backgroundColor: 'var(--bg-surface)',
                                          borderColor: 'var(--border-hairline)',
                                        }}
                                      />
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const copy = q.options.filter((_, idx) => idx !== oIdx);
                                          handleUpdateQuestion(selectedSection.id, q.id, {
                                            options: copy,
                                          });
                                        }}
                                        aria-label={pick('Remover opção', 'Remove option')}
                                        className="text-[var(--text-subtle)] hover:text-[var(--danger-ink)] cursor-pointer"
                                      >
                                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Interview Probes & Note */}
                            {q.type === 'interview-main' && (
                              <div className="space-y-2.5 pt-1">
                                <div className="space-y-1.5">
                                  <div className="flex items-center justify-between text-[12.5px] text-[var(--text-subtle)]">
                                    <span className="font-semibold flex items-center gap-1">
                                      <MessageSquareText className="w-3.5 h-3.5" aria-hidden="true" />
                                      {pick(
                                        'Perguntas de sondagem (follow-ups)',
                                        'Follow-up probes'
                                      )}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleUpdateQuestion(selectedSection.id, q.id, {
                                          probes: [...q.probes, ''],
                                        })
                                      }
                                      className="text-[var(--accent-ink)] hover:underline cursor-pointer flex items-center gap-1"
                                    >
                                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                      {pick('Adicionar sondagem', 'Add probe')}
                                    </button>
                                  </div>
                                  {q.probes.map((probe, pIdx) => (
                                    <div key={pIdx} className="flex items-center gap-1.5">
                                      <input
                                        type="text"
                                        value={probe}
                                        onChange={(e) => {
                                          const copy = [...q.probes];
                                          copy[pIdx] = e.target.value;
                                          handleUpdateQuestion(selectedSection.id, q.id, {
                                            probes: copy,
                                          });
                                        }}
                                        placeholder={pick(
                                          'Ex.: Pode dar um exemplo concreto?',
                                          'E.g., Could you give a concrete example?'
                                        )}
                                        className="flex-1 min-w-0 px-2.5 py-1 rounded border text-[13.5px] text-[var(--text-ink)]"
                                        style={{
                                          backgroundColor: 'var(--bg-surface)',
                                          borderColor: 'var(--border-hairline)',
                                        }}
                                      />
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleUpdateQuestion(selectedSection.id, q.id, {
                                            probes: q.probes.filter((_, idx) => idx !== pIdx),
                                          })
                                        }
                                        aria-label={pick('Remover sondagem', 'Remove probe')}
                                        className="text-[var(--text-subtle)] hover:text-[var(--danger-ink)] cursor-pointer"
                                      >
                                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                                      </button>
                                    </div>
                                  ))}
                                </div>
                                <input
                                  type="text"
                                  value={q.interviewerNote}
                                  onChange={(e) =>
                                    handleUpdateQuestion(selectedSection.id, q.id, {
                                      interviewerNote: e.target.value,
                                    })
                                  }
                                  placeholder={pick(
                                    'Nota privada ao entrevistador (postura, pausas, o que observar)…',
                                    'Private interviewer note (tone, pauses, cues to observe)…'
                                  )}
                                  className="w-full px-2.5 py-1 rounded border text-[13px] italic text-[var(--text-muted)]"
                                  style={{
                                    backgroundColor: 'var(--bg-surface)',
                                    borderColor: 'var(--border-hairline)',
                                  }}
                                />
                              </div>
                            )}

                            {/* Inline Audit Notices */}
                            {qIssues.length > 0 && (
                              <div className="pt-2 border-t space-y-1.5" style={{ borderColor: 'var(--border-hairline)' }}>
                                {qIssues.map((iss) => (
                                  <div
                                    key={iss.id}
                                    className="flex items-start justify-between gap-3 text-[13px]"
                                  >
                                    <span
                                      className="flex items-start gap-1.5 leading-snug"
                                      style={{
                                        color:
                                          iss.severity === 'warn'
                                            ? 'var(--warn-ink)'
                                            : 'var(--text-muted)',
                                      }}
                                    >
                                      {iss.severity === 'warn' ? (
                                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                                      ) : (
                                        <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                                      )}
                                      <span>
                                        <strong>{iss.title}:</strong> {iss.detail}
                                      </span>
                                    </span>
                                    {iss.suggestedRewrite && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleApplyFix(
                                            iss.code,
                                            iss.suggestedRewrite!,
                                            iss.sectionId,
                                            iss.questionId
                                          )
                                        }
                                        className="text-[12.5px] font-semibold text-[var(--accent-ink)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                                      >
                                        {pick('Usar redação neutra', 'Use neutral wording')}
                                      </button>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Add Question + Bank Controls */}
                    <div className="flex items-center gap-2.5 flex-wrap pt-1">
                      <button
                        type="button"
                        onClick={() => handleAddQuestion(selectedSection.id)}
                        className="px-4 py-2 rounded-md text-[14px] font-medium text-white flex items-center gap-1.5 cursor-pointer"
                        style={{ backgroundColor: 'var(--accent-ink)' }}
                      >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                        {activeInstrument.kind === 'interview-guide'
                          ? pick('Adicionar pergunta de entrevista', 'Add interview question')
                          : pick('Adicionar pergunta', 'Add question')}
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowBank((v) => !v)}
                        className="px-3.5 py-2 rounded-md border text-[14px] font-medium text-[var(--text-ink)] flex items-center gap-1.5 hover:bg-[var(--bg-elevated)] cursor-pointer"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-hairline)',
                        }}
                      >
                        <BookOpen className="w-4 h-4 text-[var(--accent-ink)]" aria-hidden="true" />
                        {pick('Banco de perguntas prontas', 'Question bank')}
                      </button>
                    </div>

                    {showBank && (
                      <div
                        className="rounded-lg border p-4 space-y-3"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-strong)',
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <h3 className="text-[14px] font-semibold text-[var(--text-ink)]">
                            {pick(
                              'Inserir modelo rápido nesta secção',
                              'Quick-insert ready item into this section'
                            )}
                          </h3>
                          <button
                            type="button"
                            onClick={() => setShowBank(false)}
                            className="text-[var(--text-subtle)] hover:text-[var(--text-ink)] cursor-pointer"
                            aria-label={pick('Fechar banco de perguntas', 'Close question bank')}
                          >
                            <X className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {questionBank.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                handleAddQuestion(selectedSection.id, {
                                  type: item.type,
                                  prompt: item.prompt,
                                  options: item.options,
                                  probes: item.probes,
                                });
                              }}
                              className="p-3 rounded-md border text-left hover:bg-[var(--accent-soft)] cursor-pointer transition-colors"
                              style={{
                                backgroundColor: 'var(--bg-surface)',
                                borderColor: 'var(--border-hairline)',
                              }}
                            >
                              <div className="text-[12px] text-[var(--text-subtle)]">
                                {item.category} · {getQuestionTypeLabel(item.type, locale)}
                              </div>
                              <div className="text-[14px] font-semibold text-[var(--text-ink)] mt-0.5">
                                {item.label}
                              </div>
                              <div className="text-[12.5px] text-[var(--text-muted)] line-clamp-2 mt-0.5">
                                {item.prompt}
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </>
          )}

          {activeTab === 'audit' && (
            <div className="flex-1 overflow-y-auto p-6 space-y-6 max-w-4xl mx-auto w-full">
              {/* Summary Strip */}
              <div
                className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b tabular-nums"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <div>
                  <div className="text-[12.5px] text-[var(--text-subtle)]">
                    {pick('Secções / Blocos', 'Sections / Blocks')}
                  </div>
                  <div className="text-[24px] font-semibold text-[var(--text-ink)] mt-0.5">
                    {auditReport.totalSections}
                  </div>
                </div>
                <div>
                  <div className="text-[12.5px] text-[var(--text-subtle)]">
                    {pick('Total de perguntas', 'Total questions')}
                  </div>
                  <div className="text-[24px] font-semibold text-[var(--text-ink)] mt-0.5">
                    {auditReport.totalQuestions}
                  </div>
                </div>
                <div>
                  <div className="text-[12.5px] text-[var(--text-subtle)]">
                    {pick('Duração estimada', 'Estimated duration')}
                  </div>
                  <div className="text-[24px] font-semibold text-[var(--text-ink)] mt-0.5">
                    ~{auditReport.estimatedMinutes} min
                  </div>
                </div>
                <div>
                  <div className="text-[12.5px] text-[var(--text-subtle)]">
                    {pick('Alertas prioritários', 'Priority warnings')}
                  </div>
                  <div
                    className="text-[24px] font-semibold mt-0.5"
                    style={{
                      color:
                        auditReport.warnCount > 0 ? 'var(--warn-ink)' : 'var(--ok-ink)',
                    }}
                  >
                    {auditReport.warnCount}
                  </div>
                </div>
              </div>

              {/* Objective Coverage */}
              <section className="space-y-2.5">
                <h3 className="text-[15px] font-semibold text-[var(--text-ink)]">
                  {pick(
                    'Matriz de alinhamento com os objetivos específicos',
                    'Objective alignment matrix'
                  )}
                </h3>
                {auditReport.objectiveCoverage.length === 0 ? (
                  <p className="text-[14px] text-[var(--text-muted)]">
                    {pick(
                      'Adicione objetivos específicos na coluna esquerda do separador “Construção” para verificar automaticamente se cada objetivo está coberto por perguntas.',
                      'Add specific objectives in the left rail of the Builder tab to automatically check coverage.'
                    )}
                  </p>
                ) : (
                  <div
                    className="rounded-lg border overflow-hidden"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <table className="w-full text-left text-[13.5px]">
                      <thead
                        className="border-b"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-hairline)',
                        }}
                      >
                        <tr>
                          <th className="px-3.5 py-2.5 font-semibold text-[var(--text-subtle)]">
                            {pick('Objetivo / Dimensão', 'Objective / Dimension')}
                          </th>
                          <th className="px-3.5 py-2.5 font-semibold text-[var(--text-subtle)] text-right tabular-nums">
                            {pick('Itens', 'Items')}
                          </th>
                          <th className="px-3.5 py-2.5 font-semibold text-[var(--text-subtle)]">
                            {pick('Códigos', 'Codes')}
                          </th>
                          <th className="px-3.5 py-2.5 font-semibold text-[var(--text-subtle)]">
                            {pick('Estado', 'Status')}
                          </th>
                        </tr>
                      </thead>
                      <tbody
                        style={{ backgroundColor: 'var(--bg-elevated)' }}
                      >
                        {auditReport.objectiveCoverage.map((row) => (
                          <tr
                            key={row.objective}
                            className="border-b last:border-b-0"
                            style={{ borderColor: 'var(--border-hairline)' }}
                          >
                            <td className="px-3.5 py-2.5 text-[var(--text-ink)]">
                              {row.objective}
                            </td>
                            <td className="px-3.5 py-2.5 text-right tabular-nums text-[var(--text-ink)]">
                              {row.questionCount}
                            </td>
                            <td className="px-3.5 py-2.5 text-[var(--text-muted)] tabular-nums">
                              {row.questionCodes.length > 0
                                ? row.questionCodes.join(', ')
                                : '—'}
                            </td>
                            <td className="px-3.5 py-2.5">
                              {row.covered ? (
                                <span
                                  className="inline-flex items-center gap-1 font-medium"
                                  style={{ color: 'var(--ok-ink)' }}
                                >
                                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                                  {pick('Coberto', 'Covered')}
                                </span>
                              ) : (
                                <span
                                  className="inline-flex items-center gap-1 font-medium"
                                  style={{ color: 'var(--warn-ink)' }}
                                >
                                  <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                                  {pick('Sem perguntas', 'Uncovered')}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Audit Issues List */}
              <section className="space-y-2.5">
                <h3 className="text-[15px] font-semibold text-[var(--text-ink)]">
                  {pick(
                    'Verificação metodológica automática (offline)',
                    'Automated methodological check (offline)'
                  )}
                </h3>
                {auditReport.issues.length === 0 ? (
                  <div
                    className="rounded-lg border p-4 flex items-center gap-2.5 text-[14px]"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--ok-ink)',
                    }}
                  >
                    <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                    <span>
                      {pick(
                        'Nenhum problema metodológico detetado. O instrumento está pronto para pré-teste e aplicação.',
                        'No methodological issues detected. Your instrument is ready for pilot testing.'
                      )}
                    </span>
                  </div>
                ) : (
                  <div
                    className="rounded-lg border divide-y"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    {auditReport.issues.map((issue) => (
                      <div
                        key={issue.id}
                        className="p-4 flex items-start justify-between gap-4 flex-wrap"
                      >
                        <div className="space-y-1 min-w-0 flex-1">
                          <div
                            className="flex items-center gap-1.5 text-[14px] font-semibold"
                            style={{
                              color:
                                issue.severity === 'warn'
                                  ? 'var(--warn-ink)'
                                  : 'var(--text-ink)',
                            }}
                          >
                            {issue.severity === 'warn' ? (
                              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                            ) : (
                              <Info className="w-4 h-4 shrink-0 text-[var(--accent-ink)]" aria-hidden="true" />
                            )}
                            <span>{issue.title}</span>
                          </div>
                          <p className="text-[13.5px] text-[var(--text-muted)]">
                            {issue.detail}
                          </p>
                          {issue.suggestedRewrite && (
                            <p className="text-[13px] text-[var(--text-ink)] italic pt-0.5">
                              “{issue.suggestedRewrite}”
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {issue.suggestedRewrite && (
                            <button
                              type="button"
                              onClick={() =>
                                handleApplyFix(
                                  issue.code,
                                  issue.suggestedRewrite!,
                                  issue.sectionId,
                                  issue.questionId
                                )
                              }
                              className="px-3 py-1.5 rounded-md text-[13px] font-medium text-white cursor-pointer"
                              style={{ backgroundColor: 'var(--accent-ink)' }}
                            >
                              {issue.code === 'missing-consent'
                                ? pick('Adicionar nota padrão', 'Add default note')
                                : pick('Aplicar sugestão', 'Apply fix')}
                            </button>
                          )}
                          {issue.questionId && (
                            <button
                              type="button"
                              onClick={() =>
                                handleJumpToQuestion(issue.sectionId, issue.questionId)
                              }
                              className="px-3 py-1.5 rounded-md border text-[13px] font-medium text-[var(--text-ink)] cursor-pointer hover:bg-[var(--bg-surface)]"
                              style={{ borderColor: 'var(--border-hairline)' }}
                            >
                              {pick('Ir para pergunta', 'Go to question')}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {activeTab === 'preview' && (
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* Export Toolbar */}
              <div className="max-w-[780px] mx-auto flex items-end justify-between gap-4 flex-wrap">
                <div>
                  <label
                    htmlFor="appendixLabelInput"
                    className="block text-[12.5px] font-semibold text-[var(--text-subtle)] mb-1"
                  >
                    {pick('Rótulo ao inserir no trabalho', 'Appendix label on insert')}
                  </label>
                  <input
                    id="appendixLabelInput"
                    type="text"
                    value={appendixLabel}
                    onChange={(e) => setAppendixLabel(e.target.value)}
                    placeholder={pick('Ex.: Apêndice A', 'E.g., Appendix A')}
                    className="w-48 px-3 py-1.5 rounded-md border text-[14px] text-[var(--text-ink)]"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  />
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={handleCopyMarkdown}
                    className="px-3 py-1.5 rounded-md border text-[13.5px] font-medium flex items-center gap-1.5 text-[var(--text-ink)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    {copiedMd ? (
                      <Check className="w-4 h-4 text-[var(--ok-ink)]" aria-hidden="true" />
                    ) : (
                      <Copy className="w-4 h-4" aria-hidden="true" />
                    )}
                    {copiedMd
                      ? pick('Markdown copiado', 'Copied Markdown')
                      : pick('Copiar Markdown', 'Copy Markdown')}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadCsv}
                    className="px-3 py-1.5 rounded-md border text-[13.5px] font-medium flex items-center gap-1.5 text-[var(--text-ink)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    {pick('Codebook (.CSV)', 'Codebook (.CSV)')}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadHtml}
                    className="px-3 py-1.5 rounded-md border text-[13.5px] font-medium flex items-center gap-1.5 text-[var(--text-ink)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    {pick('Imprimir (.HTML)', 'Printable (.HTML)')}
                  </button>
                </div>
              </div>

              {/* Paper Preview */}
              <article
                className="max-w-[780px] mx-auto rounded-lg border shadow-sm px-8 py-9 space-y-5 font-serif text-[14.5px] leading-relaxed"
                style={{
                  backgroundColor: 'var(--bg-paper)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-ink)',
                }}
              >
                <div className="border-b pb-4 space-y-1" style={{ borderColor: 'var(--border-hairline)' }}>
                  <h3 className="text-[20px] font-bold">
                    {appendixLabel.trim()
                      ? `${appendixLabel.trim()} — ${activeInstrument.title}`
                      : activeInstrument.title}
                  </h3>
                  {activeInstrument.subtitle && (
                    <p className="italic text-[var(--text-muted)]">
                      {activeInstrument.subtitle}
                    </p>
                  )}
                  <p className="text-[13px] font-sans text-[var(--text-muted)] tabular-nums pt-1">
                    {activeInstrument.targetAudience} · {activeInstrument.applicationMode} · ~
                    {auditReport.estimatedMinutes} min
                  </p>
                </div>

                {activeInstrument.consentNote && (
                  <p className="text-[13.5px] leading-relaxed">
                    <strong>{pick('Consentimento Informado:', 'Informed Consent:')}</strong>{' '}
                    {activeInstrument.consentNote}
                  </p>
                )}

                {activeInstrument.sections.map((sec) => (
                  <section key={sec.id} className="space-y-3 pt-2">
                    <div>
                      <h4 className="text-[16px] font-bold">{sec.title}</h4>
                      {sec.description && (
                        <p className="text-[13.5px] italic text-[var(--text-muted)]">
                          {sec.description}
                        </p>
                      )}
                    </div>
                    <div className="space-y-3.5">
                      {sec.questions.map((q) => (
                        <div key={q.id} className="space-y-1.5">
                          <p>
                            <strong className="tabular-nums">{q.code}.</strong>{' '}
                            {q.prompt || pick('[Enunciado em branco]', '[Blank prompt]')}
                            {q.required ? ' *' : ''}
                          </p>
                          {(q.type === 'likert-5' || q.type === 'likert-7') && (
                            <table className="w-full border-collapse text-[12px] font-sans">
                              <thead>
                                <tr>
                                  {q.options.map((o, idx) => (
                                    <th
                                      key={idx}
                                      className="border p-1.5 font-medium"
                                      style={{ borderColor: 'var(--border-strong)' }}
                                    >
                                      {o}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                <tr>
                                  {q.options.map((_, idx) => (
                                    <td
                                      key={idx}
                                      className="border p-2 text-center"
                                      style={{ borderColor: 'var(--border-strong)' }}
                                    >
                                      ☐
                                    </td>
                                  ))}
                                </tr>
                              </tbody>
                            </table>
                          )}
                          {(q.type === 'single-choice' ||
                            q.type === 'multiple-choice' ||
                            q.type === 'dichotomous') && (
                            <ul className="pl-5 space-y-0.5 text-[14px]">
                              {q.options.map((o, idx) => (
                                <li key={idx}>
                                  {q.type === 'multiple-choice' ? '☐' : '○'} {o}
                                </li>
                              ))}
                            </ul>
                          )}
                          {(q.type === 'short-text' || q.type === 'numeric') && (
                            <div
                              className="h-6 border-b w-72"
                              style={{ borderColor: 'var(--border-strong)' }}
                            />
                          )}
                          {q.type === 'open-long' && (
                            <div className="space-y-3 pt-1">
                              <div
                                className="h-4 border-b w-full"
                                style={{ borderColor: 'var(--border-strong)' }}
                              />
                              <div
                                className="h-4 border-b w-full"
                                style={{ borderColor: 'var(--border-strong)' }}
                              />
                            </div>
                          )}
                          {q.type === 'interview-main' && (
                            <div className="pl-5 space-y-1 text-[13.5px] text-[var(--text-muted)]">
                              {q.probes
                                .filter((p) => p.trim())
                                .map((p, idx) => (
                                  <div key={idx}>
                                    <em>{pick('Sondagem:', 'Probe:')}</em> {p}
                                  </div>
                                ))}
                              {q.interviewerNote && (
                                <div className="italic">
                                  {pick('Nota ao entrevistador:', 'Interviewer note:')}{' '}
                                  {q.interviewerNote}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                ))}

                {activeInstrument.closingNote && (
                  <p
                    className="pt-4 border-t text-[14px]"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    {activeInstrument.closingNote}
                  </p>
                )}
              </article>
            </div>
          )}
        </div>

        {/* Pinned Footer */}
        <footer
          className="px-5 py-3 border-t flex items-center justify-between gap-4 shrink-0"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center gap-2 text-[13px] text-[var(--text-muted)] tabular-nums">
            <span>
              {auditReport.totalSections}{' '}
              {activeInstrument.kind === 'interview-guide'
                ? pick('blocos', 'blocks')
                : pick('secções', 'sections')}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {auditReport.totalQuestions} {pick('perguntas', 'questions')}
            </span>
            <span aria-hidden="true">·</span>
            <span>~{auditReport.estimatedMinutes} min</span>
            {auditReport.warnCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => setActiveTab('audit')}
                  className="font-medium hover:underline cursor-pointer"
                  style={{ color: 'var(--warn-ink)' }}
                >
                  {auditReport.warnCount}{' '}
                  {pick('alerta(s) metodológico(s)', 'audit warning(s)')}
                </button>
              </>
            )}
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-md border text-[14px] font-medium text-[var(--text-ink)] hover:bg-[var(--bg-surface)] cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              {pick('Fechar', 'Close')}
            </button>
            <button
              type="button"
              onClick={handleInsertIntoDocument}
              className="px-4 py-2 rounded-md text-[14px] font-medium text-white cursor-pointer whitespace-nowrap"
              style={{ backgroundColor: 'var(--accent-ink)' }}
            >
              {pick('Inserir no Documento', 'Insert into Document')}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};
