import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpenCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Copy,
  FileSearch,
  Info,
  Plus,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  ABSTRACT_SCAFFOLD_HTML_EN,
  ABSTRACT_SCAFFOLD_HTML_PT,
  ANTI_PLAGIARISM_COMPARISON,
  CONSENT_SCAFFOLD_HTML_EN,
  CONSENT_SCAFFOLD_HTML_PT,
  DATA_COLLECTION_METHODS_GUIDE,
  MINI_GUIDE_CHECKLISTS,
  type MiniGuideId,
} from '../../data/onda2GuideData';
import type { ProjectConfig } from '../../types/editor';
import {
  loadScopedMiniGuideChecks,
  saveScopedMiniGuideChecks,
} from '../../utils/assistantStorage';
import {
  auditTitleAndAbstract,
  buildBooleanSearchQueries,
  deriveKeywordsFromCompass,
  extractAbstractFromDocHtml,
  extractKeywordsFromDocHtml,
} from '../../utils/onda2Guides';
import { DataToolsBlock } from './DataToolsBlock';
import { ParaphraseCheckCard } from './ParaphraseCheckCard';
import { PlagiarismAndCcCard } from './PlagiarismAndCcCard';
import { useUiLocale } from '../../contexts/UiLocaleContext';
import { AiSuggestCard } from './AiSuggestCard';
import { GlossaryPopover } from './GlossaryPopover';

function useScopedMiniGuideChecks(scopeKey: string) {
  const [checks, setChecks] = useState<Record<string, boolean>>(() =>
    loadScopedMiniGuideChecks(scopeKey)
  );
  const prevScopeRef = useRef(scopeKey);
  const hydratedScopeRef = useRef(scopeKey);

  useEffect(() => {
    if (prevScopeRef.current !== scopeKey) {
      prevScopeRef.current = scopeKey;
      setChecks(loadScopedMiniGuideChecks(scopeKey));
    }
  }, [scopeKey]);

  useEffect(() => {
    if (hydratedScopeRef.current !== scopeKey) {
      hydratedScopeRef.current = scopeKey;
      return;
    }
    saveScopedMiniGuideChecks(scopeKey, checks);
  }, [scopeKey, checks]);

  const toggle = (id: string) => {
    setChecks((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return { checks, toggle };
}

const MiniGuideChecklistBlock: React.FC<{
  guideId: MiniGuideId;
  scopeKey: string;
}> = ({ guideId, scopeKey }) => {
  const { uiLocale, pick } = useUiLocale();
  const { checks, toggle } = useScopedMiniGuideChecks(scopeKey);
  const items = MINI_GUIDE_CHECKLISTS[guideId];
  const doneCount = items.filter((item) => checks[item.id]).length;

  return (
    <div className="space-y-1.5 pt-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10.5px] font-semibold text-[var(--text-ink)]">
          {pick('Checklist prático', 'Practical checklist')}
        </span>
        <span className="font-code text-[10px] text-[var(--text-subtle)]">
          {doneCount}/{items.length}
        </span>
      </div>
      <div className="space-y-1">
        {items.map((item) => {
          const checked = Boolean(checks[item.id]);
          return (
            <label
              key={item.id}
              className="flex items-start gap-2 px-2 py-1.5 rounded border cursor-pointer hover:border-[var(--accent-ink)]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: checked ? 'var(--ok-ink)' : 'var(--border-hairline)',
              }}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => toggle(item.id)}
                className="mt-0.5 accent-[var(--accent-ink)] cursor-pointer shrink-0"
              />
              <span
                className={`text-[10.5px] leading-snug ${
                  checked ? 'line-through text-[var(--text-subtle)]' : 'text-[var(--text-ink)]'
                }`}
              >
                {uiLocale === 'en' ? item.labelEn : item.labelPt}
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
};

// ── 1. Título, Resumo/Abstract & Palavras-chave ───────────────────────────────

interface TitleAbstractGuideCardProps {
  scopeKey?: string;
  currentTitle: string;
  docHtml: string;
  maxAbstractWords?: number;
  defaultOpen?: boolean;
  onInsertHtml?: (html: string) => void;
}

export const TitleAbstractGuideCard: React.FC<TitleAbstractGuideCardProps> = ({
  scopeKey = 'standalone',
  currentTitle,
  docHtml,
  maxAbstractWords = 250,
  defaultOpen = false,
  onInsertHtml,
}) => {
  const { uiLocale, pick } = useUiLocale();
  const [open, setOpen] = useState(defaultOpen);
  const [abstractDraft, setAbstractDraft] = useState('');
  const [keywordsDraft, setKeywordsDraft] = useState('');
  const [autoDetectedNotice, setAutoDetectedNotice] = useState<string | null>(null);
  const [insertedScaffold, setInsertedScaffold] = useState(false);

  useEffect(() => {
    setOpen(defaultOpen);
  }, [defaultOpen]);

  useEffect(() => {
    // Seed draft once when card opens if empty
    if (!open) return;
    if (!abstractDraft.trim()) {
      const found = extractAbstractFromDocHtml(docHtml);
      if (found) setAbstractDraft(found);
    }
    if (!keywordsDraft.trim()) {
      const foundKw = extractKeywordsFromDocHtml(docHtml);
      if (foundKw) setKeywordsDraft(foundKw);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleDetectFromDoc = () => {
    const foundAbs = extractAbstractFromDocHtml(docHtml);
    const foundKw = extractKeywordsFromDocHtml(docHtml);
    if (foundAbs) setAbstractDraft(foundAbs);
    if (foundKw) setKeywordsDraft(foundKw);
    if (foundAbs || foundKw) {
      setAutoDetectedNotice(
        pick('Resumo/palavras-chave lidos do documento.', 'Abstract/keywords loaded from document.')
      );
    } else {
      setAutoDetectedNotice(
        pick(
          'Nenhuma secção “Resumo” ou “Abstract” encontrada. Cole o texto abaixo ou insira o molde.',
          'No “Resumo” or “Abstract” section found. Paste text below or insert the template.'
        )
      );
    }
    window.setTimeout(() => setAutoDetectedNotice(null), 3200);
  };

  const audit = useMemo(
    () =>
      auditTitleAndAbstract({
        title: currentTitle,
        abstractText: abstractDraft,
        keywordsText: keywordsDraft,
        maxAbstractWords,
        locale: uiLocale,
      }),
    [currentTitle, abstractDraft, keywordsDraft, maxAbstractWords, uiLocale]
  );

  const handleInsertScaffold = () => {
    if (!onInsertHtml) return;
    onInsertHtml(uiLocale === 'en' ? ABSTRACT_SCAFFOLD_HTML_EN : ABSTRACT_SCAFFOLD_HTML_PT);
    setInsertedScaffold(true);
    window.setTimeout(() => setInsertedScaffold(false), 1800);
  };

  return (
    <section
      className="rounded-lg border overflow-hidden text-xs"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[var(--bg-surface)] transition-colors"
      >
        <span className="flex items-center gap-1.5 min-w-0">
          <BookOpenCheck className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
          <span className="font-semibold text-[11px] text-[var(--text-ink)] truncate">
            {pick('Guia: Título, Resumo & Palavras-chave', 'Guide: Title, Abstract & Keywords')}
          </span>
        </span>
        <span className="flex items-center gap-2 shrink-0">
          <span className="font-code text-[10px] text-[var(--text-subtle)]">{audit.score}/100</span>
          {open ? (
            <ChevronUp className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
          )}
        </span>
      </button>

      {open && (
        <div
          className="px-3 pb-3 pt-2.5 border-t space-y-2.5"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={handleDetectFromDoc}
              className="px-2 py-1 rounded border text-[10.5px] font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer hover:border-[var(--accent-ink)]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-ink)',
              }}
            >
              <RefreshCw className="w-3 h-3 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
              <span>{pick('Detetar do documento', 'Detect from document')}</span>
            </button>
            {onInsertHtml && (
              <button
                type="button"
                onClick={handleInsertScaffold}
                className="px-2 py-1 rounded border text-[10.5px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                style={{
                  backgroundColor: insertedScaffold ? 'var(--ok-ink)' : 'var(--bg-surface)',
                  borderColor: insertedScaffold ? 'var(--ok-ink)' : 'var(--accent-ink)',
                  color: insertedScaffold ? '#FFFFFF' : 'var(--accent-ink)',
                }}
              >
                {insertedScaffold ? (
                  <>
                    <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{pick('Molde inserido', 'Template inserted')}</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{pick('Inserir molde de Resumo', 'Insert Abstract template')}</span>
                  </>
                )}
              </button>
            )}
          </div>

          {autoDetectedNotice && (
            <div
              className="px-2 py-1 rounded border text-[10.5px] text-[var(--accent-ink)]"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              {autoDetectedNotice}
            </div>
          )}

          {/* Abstract textarea */}
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="miniGuideAbstractInput"
                className="text-[10.5px] font-medium text-[var(--text-ink)]"
              >
                {pick('Texto do Resumo / Abstract', 'Abstract text')}
              </label>
              <span
                className="font-code text-[10px]"
                style={{
                  color:
                    audit.abstractWordCount > audit.maxAbstractWords
                      ? 'var(--danger-ink)'
                      : 'var(--text-subtle)',
                }}
              >
                {audit.abstractWordCount}/{audit.maxAbstractWords}{' '}
                {pick('palavras', 'words')}
              </span>
            </div>
            <textarea
              id="miniGuideAbstractInput"
              rows={4}
              value={abstractDraft}
              onChange={(e) => setAbstractDraft(e.target.value)}
              placeholder={pick(
                'Cole aqui o seu Resumo para auditar os 5 elementos e o limite de palavras…',
                'Paste your Abstract here to audit the 5 core moves and word limit…'
              )}
              className="w-full rounded border px-2 py-1.5 text-[11px] leading-snug resize-y focus:outline-none focus:border-[var(--accent-ink)]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-ink)',
              }}
            />
          </div>

          {/* Keywords input */}
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="miniGuideKeywordsInput"
                className="text-[10.5px] font-medium text-[var(--text-ink)]"
              >
                {pick('Palavras-chave (separadas por ;)', 'Keywords (separated by ;)')}
              </label>
              <span className="font-code text-[10px] text-[var(--text-subtle)]">
                {audit.keywordsCount} / 3–5
              </span>
            </div>
            <input
              id="miniGuideKeywordsInput"
              type="text"
              value={keywordsDraft}
              onChange={(e) => setKeywordsDraft(e.target.value)}
              placeholder={pick(
                'Ex.: saúde pública; triagem; diabetes tipo 2',
                'E.g.: public health; screening; type 2 diabetes'
              )}
              className="w-full rounded border px-2 py-1 text-[11px] focus:outline-none focus:border-[var(--accent-ink)]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-ink)',
              }}
            />
          </div>

          {/* 5 Rhetorical Moves Matrix */}
          <div
            className="rounded border p-2 space-y-1.5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="text-[10.5px] font-semibold text-[var(--text-ink)]">
              {pick('5 elementos detetados no Resumo', '5 core elements detected in Abstract')}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
              {audit.moves.map((move) => (
                <div
                  key={move.id}
                  className="flex items-center gap-1.5 text-[10.5px]"
                  style={{
                    color: move.present ? 'var(--ok-ink)' : 'var(--text-muted)',
                  }}
                >
                  {move.present ? (
                    <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                  ) : (
                    <Circle className="w-3 h-3 shrink-0" aria-hidden="true" />
                  )}
                  <span className="truncate">{uiLocale === 'en' ? move.labelEn : move.labelPt}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Hints */}
          {audit.hints.length > 0 && (
            <ul className="space-y-1">
              {audit.hints.map((hint, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-1.5 text-[10.5px] leading-snug"
                  style={{
                    color:
                      hint.tone === 'ok'
                        ? 'var(--ok-ink)'
                        : hint.tone === 'warn'
                        ? 'var(--warn-ink)'
                        : 'var(--text-muted)',
                  }}
                >
                  {hint.tone === 'ok' ? (
                    <CheckCircle2 className="w-3 h-3 mt-0.5 shrink-0" aria-hidden="true" />
                  ) : hint.tone === 'warn' ? (
                    <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <Info className="w-3 h-3 mt-0.5 shrink-0" aria-hidden="true" />
                  )}
                  <span>{hint.message}</span>
                </li>
              ))}
            </ul>
          )}

          <AiSuggestCard
            title={currentTitle}
            modeLabel="Resumo / Abstract"
            excerptText={abstractDraft}
            fullText={abstractDraft}
            compactActionOnly="abstract-check"
            defaultOpen={false}
            headingLabel={pick('Tutor IA de Resumo (Opcional)', 'Optional AI Abstract Coach')}
            offlineHint={pick(
              'Use o auditor local dos 5 movimentos e contagem de palavras acima (100% offline).',
              'Use the local 5-move auditor and word counter above (100% offline).'
            )}
          />

          <MiniGuideChecklistBlock guideId="titulo-resumo" scopeKey={scopeKey} />
        </div>
      )}
    </section>
  );
};

// ── 2. Busca de Fontes & Anti-Plágio ─────────────────────────────────────────

interface SourcesAntiPlagiarismCardProps {
  scopeKey?: string;
  config?: ProjectConfig;
  currentTitle?: string;
  defaultOpen?: boolean;
}

export const SourcesAntiPlagiarismCard: React.FC<SourcesAntiPlagiarismCardProps> = ({
  scopeKey = 'standalone',
  config,
  currentTitle = '',
  defaultOpen = false,
}) => {
  const { uiLocale, pick } = useUiLocale();
  const [open, setOpen] = useState(defaultOpen);
  const derivedInitial = useMemo(
    () => deriveKeywordsFromCompass(config?.compass, currentTitle).join('; '),
    [config?.compass, currentTitle]
  );

  const [baseTerms, setBaseTerms] = useState(derivedInitial);
  const [synonymTerms, setSynonymTerms] = useState('');
  const [extraContext, setExtraContext] = useState('');
  const [yearFrom, setYearFrom] = useState('2020');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showAntiPlagiarism, setShowAntiPlagiarism] = useState(true);

  useEffect(() => {
    setOpen(defaultOpen);
  }, [defaultOpen]);

  useEffect(() => {
    if (!baseTerms.trim() && derivedInitial) {
      setBaseTerms(derivedInitial);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [derivedInitial]);

  const queries = useMemo(
    () =>
      buildBooleanSearchQueries({
        baseTerms,
        synonymTerms,
        extraContext,
        yearFrom,
      }),
    [baseTerms, synonymTerms, extraContext, yearFrom]
  );

  const handleCopy = async (key: string, value: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Fallback safely without breaking UI
      setCopiedKey(null);
    }
  };

  return (
    <section
      className="rounded-lg border overflow-hidden text-xs"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[var(--bg-surface)] transition-colors"
      >
        <span className="flex items-center gap-1.5 min-w-0">
          <FileSearch className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
          <span className="font-semibold text-[11px] text-[var(--text-ink)] truncate">
            {pick('Guia: Busca de Fontes & Anti-Plágio', 'Guide: Source Search & Anti-Plagiarism')}
          </span>
        </span>
        {open ? (
          <ChevronUp className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div
          className="px-3 pb-3 pt-2.5 border-t space-y-2.5"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          {/* Boolean Query Generator */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-semibold text-[var(--text-ink)]">
                {pick('Gerador de strings booleanas (AND / OR)', 'Boolean query builder (AND / OR)')}
              </span>
              {derivedInitial && (
                <button
                  type="button"
                  onClick={() => setBaseTerms(derivedInitial)}
                  className="text-[10px] font-medium text-[var(--accent-ink)] hover:underline whitespace-nowrap cursor-pointer"
                >
                  {pick('Puxar do Tema', 'Pull from Topic')}
                </button>
              )}
            </div>

            <div className="space-y-1.5">
              <input
                type="text"
                value={baseTerms}
                onChange={(e) => setBaseTerms(e.target.value)}
                aria-label={pick('Termos principais separados por ponto e vírgula', 'Main terms separated by semicolons')}
                placeholder={pick(
                  'Termos principais (separar por ;): ex. diabetes tipo 2; adesão',
                  'Core terms (use ;): e.g. type 2 diabetes; adherence'
                )}
                className="w-full rounded border px-2 py-1 text-[11px] focus:outline-none focus:border-[var(--accent-ink)]"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-ink)',
                }}
              />
              <div className="space-y-1.5">
                <input
                  type="text"
                  value={synonymTerms}
                  onChange={(e) => setSynonymTerms(e.target.value)}
                  aria-label={pick('Sinónimos opcionais do 1.º termo', 'Optional synonyms for first term')}
                  placeholder={pick('Sinónimos (OR): ex. DM2; glicemia', 'Synonyms (OR): e.g. T2DM')}
                  className="w-full rounded border px-2 py-1 text-[11px] focus:outline-none focus:border-[var(--accent-ink)]"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-ink)',
                  }}
                />
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={extraContext}
                    onChange={(e) => setExtraContext(e.target.value)}
                    aria-label={pick('Contexto ou país opcional', 'Optional context or country')}
                    placeholder={pick('Contexto (ex.: Angola)', 'Context (e.g. Angola)')}
                    className="min-w-0 flex-1 rounded border px-2 py-1 text-[11px] focus:outline-none focus:border-[var(--accent-ink)]"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-ink)',
                    }}
                  />
                  <input
                    type="text"
                    value={yearFrom}
                    onChange={(e) => setYearFrom(e.target.value.replace(/[^\d]/g, '').slice(0, 4))}
                    aria-label={pick('Ano inicial', 'Start year')}
                    placeholder="2020"
                    className="w-16 shrink-0 rounded border px-1.5 py-1 text-[11px] font-code text-center focus:outline-none focus:border-[var(--accent-ink)]"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-ink)',
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Generated Copy-Ready Strings */}
            {queries.googleScholar ? (
              <div className="space-y-1.5 pt-0.5">
                {[
                  { key: 'scholar', label: 'Google Académico / Scholar', value: queries.googleScholar },
                  { key: 'scielo', label: 'SciELO', value: queries.scielo },
                  { key: 'pubmed', label: 'PubMed', value: queries.pubmed },
                ].map((q) => (
                  <div
                    key={q.key}
                    className="rounded border p-2 space-y-1"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold text-[var(--accent-ink)]">
                        {q.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(q.key, q.value)}
                        className="px-1.5 py-0.5 rounded border text-[10px] font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer hover:border-[var(--accent-ink)]"
                        style={{
                          backgroundColor: copiedKey === q.key ? 'var(--ok-ink)' : 'var(--bg-elevated)',
                          borderColor: copiedKey === q.key ? 'var(--ok-ink)' : 'var(--border-hairline)',
                          color: copiedKey === q.key ? '#FFFFFF' : 'var(--text-ink)',
                        }}
                      >
                        {copiedKey === q.key ? (
                          <>
                            <Check className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                            <span>{pick('Copiado', 'Copied')}</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                            <span>{pick('Copiar', 'Copy')}</span>
                          </>
                        )}
                      </button>
                    </div>
                    <code className="block text-[10px] font-code text-[var(--text-ink)] break-words leading-snug">
                      {q.value}
                    </code>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[10.5px] text-[var(--text-subtle)]">
                {pick(
                  'Escreva pelo menos 1 termo acima para gerar as strings de pesquisa.',
                  'Enter at least 1 term above to generate search strings.'
                )}
              </p>
            )}
          </div>

          {/* Visual Anti-Plagiarism Guide */}
          <div className="space-y-1.5 pt-1 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 min-w-0">
                <button
                  type="button"
                  aria-expanded={showAntiPlagiarism}
                  onClick={() => setShowAntiPlagiarism((v) => !v)}
                  className="text-[10.5px] font-semibold text-[var(--text-ink)] cursor-pointer text-left hover:text-[var(--accent-ink)] transition-colors truncate"
                >
                  {pick('Paráfrase vs. Citação (sem plágio)', 'Paraphrase vs. Quote (no plagiarism)')}
                </button>
                <GlossaryPopover termId="parafrase" />
                <GlossaryPopover termId="zettelkasten" />
              </div>
              <button
                type="button"
                aria-expanded={showAntiPlagiarism}
                aria-label={pick('Alternar guia anti-plágio', 'Toggle anti-plagiarism guide')}
                onClick={() => setShowAntiPlagiarism((v) => !v)}
                className="p-0.5 rounded text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer shrink-0"
              >
                {showAntiPlagiarism ? (
                  <ChevronUp className="w-3 h-3" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-3 h-3" aria-hidden="true" />
                )}
              </button>
            </div>

            {showAntiPlagiarism && (
              <div className="space-y-1.5">
                {ANTI_PLAGIARISM_COMPARISON.map((item) => (
                  <div
                    key={item.id}
                    className="rounded border p-2 space-y-1"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <div className="font-semibold text-[10.5px] text-[var(--text-ink)]">
                      {uiLocale === 'en' ? item.titleEn : item.titlePt}
                    </div>
                    <p className="text-[10px] text-[var(--text-muted)] leading-snug">
                      {uiLocale === 'en' ? item.ruleEn : item.rulePt}
                    </p>
                    <div className="space-y-0.5 text-[10px] leading-snug pt-0.5">
                      <div className="flex items-start gap-1 text-[var(--danger-ink)]">
                        <XCircle className="w-3 h-3 mt-0.5 shrink-0" aria-hidden="true" />
                        <span>{uiLocale === 'en' ? item.badEn : item.badPt}</span>
                      </div>
                      <div className="flex items-start gap-1 text-[var(--ok-ink)]">
                        <CheckCircle2 className="w-3 h-3 mt-0.5 shrink-0" aria-hidden="true" />
                        <span>{uiLocale === 'en' ? item.goodEn : item.goodPt}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <ParaphraseCheckCard />
          <PlagiarismAndCcCard />

          <MiniGuideChecklistBlock guideId="fontes-antiplagio" scopeKey={scopeKey} />
        </div>
      )}
    </section>
  );
};

// ── 3. Recolha de Dados & Ética ───────────────────────────────────────────────

interface DataEthicsGuideCardProps {
  scopeKey?: string;
  defaultOpen?: boolean;
  onInsertHtml?: (html: string) => void;
}

export const DataEthicsGuideCard: React.FC<DataEthicsGuideCardProps> = ({
  scopeKey = 'standalone',
  defaultOpen = false,
  onInsertHtml,
}) => {
  const { uiLocale, pick } = useUiLocale();
  const [open, setOpen] = useState(defaultOpen);
  const [selectedId, setSelectedId] = useState<string>(DATA_COLLECTION_METHODS_GUIDE[0].id);
  const [inserted, setInserted] = useState(false);

  useEffect(() => {
    setOpen(defaultOpen);
  }, [defaultOpen]);

  const activeMethod =
    DATA_COLLECTION_METHODS_GUIDE.find((m) => m.id === selectedId) ||
    DATA_COLLECTION_METHODS_GUIDE[0];

  const handleInsertConsent = () => {
    if (!onInsertHtml) return;
    onInsertHtml(uiLocale === 'en' ? CONSENT_SCAFFOLD_HTML_EN : CONSENT_SCAFFOLD_HTML_PT);
    setInserted(true);
    window.setTimeout(() => setInserted(false), 1800);
  };

  return (
    <section
      className="rounded-lg border overflow-hidden text-xs"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[var(--bg-surface)] transition-colors"
      >
        <span className="flex items-center gap-1.5 min-w-0">
          <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" aria-hidden="true" />
          <span className="font-semibold text-[11px] text-[var(--text-ink)] truncate">
            {pick('Guia: Recolha de Dados & Ética', 'Guide: Data Collection & Ethics')}
          </span>
        </span>
        {open ? (
          <ChevronUp className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div
          className="px-3 pb-3 pt-2.5 border-t space-y-2.5"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex flex-wrap items-center gap-1 text-[10px] text-[var(--text-muted)]">
            <span>{pick('Conceitos úteis:', 'Helpful terms:')}</span>
            <span className="inline-flex items-center gap-0.5 text-[var(--text-ink)] font-medium">
              {pick('Amostra', 'Sample')}
              <GlossaryPopover termId="amostra" />
            </span>
            <span className="inline-flex items-center gap-0.5 text-[var(--text-ink)] font-medium">
              {pick('Saturação', 'Saturation')}
              <GlossaryPopover termId="saturacao" />
            </span>
          </div>

          <div
            className="flex flex-wrap gap-1"
            role="tablist"
            aria-label={pick('Instrumentos de recolha e ética', 'Collection methods and ethics')}
          >
            {DATA_COLLECTION_METHODS_GUIDE.map((item) => {
              const active = item.id === activeMethod.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedId(item.id)}
                  className="px-2 py-0.5 rounded border text-[10px] font-medium whitespace-nowrap cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent-ink)' : 'var(--bg-surface)',
                    borderColor: active ? 'var(--accent-ink)' : 'var(--border-hairline)',
                    color: active ? '#FFFFFF' : 'var(--text-muted)',
                  }}
                >
                  {uiLocale === 'en' ? item.titleEn : item.titlePt}
                </button>
              );
            })}
          </div>

          <div
            className="rounded border p-2.5 space-y-1.5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <p className="text-[10.5px] text-[var(--text-ink)] leading-snug">
              <strong className="font-semibold">
                {pick('Quando usar: ', 'When to use: ')}
              </strong>
              {uiLocale === 'en' ? activeMethod.whenToUseEn : activeMethod.whenToUsePt}
            </p>
            <ul className="space-y-1 text-[10.5px] text-[var(--text-muted)] leading-snug">
              {(uiLocale === 'en' ? activeMethod.stepsEn : activeMethod.stepsPt).map((step, idx) => (
                <li key={idx}>• {step}</li>
              ))}
            </ul>
          </div>

          {onInsertHtml && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] text-[var(--text-subtle)] leading-tight">
                {pick(
                  'Insere parágrafo neutro com campos […] para a Metodologia.',
                  'Inserts neutral […] ethics paragraph for your Methodology.'
                )}
              </span>
              <button
                type="button"
                onClick={handleInsertConsent}
                className="px-2.5 py-1 rounded border text-[10.5px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                style={{
                  backgroundColor: inserted ? 'var(--ok-ink)' : 'var(--bg-surface)',
                  borderColor: inserted ? 'var(--ok-ink)' : 'var(--accent-ink)',
                  color: inserted ? '#FFFFFF' : 'var(--accent-ink)',
                }}
              >
                {inserted ? (
                  <>
                    <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{pick('Inserido', 'Inserted')}</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{pick('Inserir molde de Ética', 'Insert Ethics template')}</span>
                  </>
                )}
              </button>
            </div>
          )}

          <DataToolsBlock onInsertHtml={onInsertHtml} />

          <MiniGuideChecklistBlock guideId="recolha-etica" scopeKey={scopeKey} />
        </div>
      )}
    </section>
  );
};
