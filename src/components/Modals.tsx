import React, { useState } from 'react';
import { History, RotateCcw, X } from 'lucide-react';
import { useUiLocale } from '../contexts/UiLocaleContext';
import { CATEGORIES, FIXED_TAGS } from '../data/editorialData';
import type {
  DocumentMeta,
  InsertItemKind,
  OutlineTargetKind,
  VersionSnapshot,
} from '../types/editor';
import { formatUiDate } from '../utils/i18n';
import { buildFilename } from '../utils/markdown';
import { getAllowedInsertKinds } from '../utils/outline';

interface ModalBackdropProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
}

const ModalBackdrop: React.FC<ModalBackdropProps> = ({
  title,
  onClose,
  children,
  footer,
  maxWidthClass = 'max-w-xl',
}) => {
  const { pick } = useUiLocale();
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`w-full ${maxWidthClass} rounded-lg border shadow-xl overflow-hidden flex flex-col max-h-[90vh]`}
        style={{
          backgroundColor: 'var(--bg-paper)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text-ink)',
        }}
      >
        <div
          className="flex items-center justify-between px-5 py-3.5 border-b shrink-0"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <h2 className="font-editorial-display text-base font-semibold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={pick(`Fechar ${title}`, `Close ${title}`)}
            className="p-1 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="overflow-y-auto p-5 flex-1 min-h-0">{children}</div>
        {footer && (
          <div
            className="shrink-0 px-5 py-3 border-t flex items-center justify-end gap-2"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

// 1. Metadata Modal (Jekyll & Free Front Matter + 22 fixed tags)
interface MetadataModalProps {
  initialMeta: DocumentMeta;
  requireTitleNotice?: boolean;
  onSave: (meta: DocumentMeta) => void;
  onClose: () => void;
}

export const MetadataModal: React.FC<MetadataModalProps> = ({
  initialMeta,
  requireTitleNotice,
  onSave,
  onClose,
}) => {
  const { pick } = useUiLocale();
  const [form, setForm] = useState<DocumentMeta>({ ...initialMeta });
  const [errorMsg, setErrorMsg] = useState(
    requireTitleNotice
      ? pick('Preencha o título do artigo antes de guardar.', 'Please enter the document title before saving.')
      : ''
  );

  const toggleTag = (tag: string) => {
    setForm((prev) => {
      const exists = prev.tags.includes(tag);
      return {
        ...prev,
        tags: exists ? prev.tags.filter((t) => t !== tag) : [...prev.tags, tag],
      };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setErrorMsg(
        pick(
          'O título é obrigatório para gerar o ficheiro e o cabeçalho.',
          'Title is required to generate the filename and header.'
        )
      );
      return;
    }
    onSave(form);
  };

  const inputCls = 'w-full px-3 py-1.5 rounded border text-sm';
  const inputStyle = {
    backgroundColor: 'var(--bg-elevated)',
    borderColor: 'var(--border-hairline)',
    color: 'var(--text-ink)',
  };

  return (
    <ModalBackdrop
      title={pick('Metadados do Artigo', 'Document Metadata')}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded border text-sm cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            {pick('Cancelar', 'Cancel')}
          </button>
          <button
            type="submit"
            form="metadata-modal-form"
            className="px-4 py-1.5 rounded text-sm font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--accent-ink)', color: '#FFFFFF' }}
          >
            {pick('Aplicar metadados', 'Apply metadata')}
          </button>
        </>
      }
    >
      <form id="metadata-modal-form" onSubmit={handleSubmit} className="space-y-4 text-sm">
        {errorMsg && (
          <div
            className="p-2.5 rounded border text-sm font-medium"
            style={{
              borderColor: 'var(--warn-ink)',
              color: 'var(--warn-ink)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <label htmlFor="meta-title" className="block font-semibold mb-1">
              {pick('Título *', 'Title *')}
            </label>
            <input
              id="meta-title"
              type="text"
              value={form.title}
              onChange={(e) => {
                setForm((p) => ({ ...p, title: e.target.value }));
                setErrorMsg('');
              }}
              placeholder={pick('Ex.: Os desafios da vida urbana', 'E.g., Challenges of urban life')}
              className={inputCls}
              style={inputStyle}
            />
            <p className="font-code text-[14px] text-[var(--text-subtle)] mt-1">
              {pick('Ficheiro gerado:', 'Generated filename:')} {buildFilename(form)}
            </p>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="meta-subtitle" className="block font-semibold mb-1">
              {pick('Subtítulo', 'Subtitle')}
            </label>
            <input
              id="meta-subtitle"
              type="text"
              value={form.subtitle}
              onChange={(e) => setForm((p) => ({ ...p, subtitle: e.target.value }))}
              className={inputCls}
              style={inputStyle}
            />
          </div>

          <div>
            <label htmlFor="meta-category" className="block font-semibold mb-1">
              {pick('Categoria', 'Category')}
            </label>
            <select
              id="meta-category"
              value={form.category}
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              className={inputCls}
              style={inputStyle}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="meta-date" className="block font-semibold mb-1">
              {pick('Data (AAAA-MM-DD HH:MM)', 'Date (YYYY-MM-DD HH:MM)')}
            </label>
            <input
              id="meta-date"
              type="text"
              value={form.date}
              onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
              className={inputCls}
              style={inputStyle}
            />
          </div>

          <div>
            <label htmlFor="meta-layout" className="block font-semibold mb-1">
              Layout
            </label>
            <select
              id="meta-layout"
              value={form.layout}
              onChange={(e) =>
                setForm((p) => ({ ...p, layout: e.target.value === 'page' ? 'page' : 'post' }))
              }
              className={inputCls}
              style={inputStyle}
            >
              <option value="post">post</option>
              <option value="page">page</option>
            </select>
          </div>

          <div>
            <label htmlFor="meta-output" className="block font-semibold mb-1">
              {pick('Formato de Saída', 'Output Format')}
            </label>
            <select
              id="meta-output"
              value={form.output}
              onChange={(e) =>
                setForm((p) => ({ ...p, output: e.target.value === 'jekyll' ? 'jekyll' : 'free' }))
              }
              className={inputCls}
              style={inputStyle}
            >
              <option value="free">{pick('Livre (slug.md)', 'Freeform (slug.md)')}</option>
              <option value="jekyll">{pick('Jekyll (AAAA-MM-DD-slug.md)', 'Jekyll (YYYY-MM-DD-slug.md)')}</option>
            </select>
          </div>

          <div>
            <label htmlFor="meta-image" className="block font-semibold mb-1">
              {pick('Imagem de destaque', 'Featured image')}
            </label>
            <input
              id="meta-image"
              type="text"
              value={form.image}
              onChange={(e) => setForm((p) => ({ ...p, image: e.target.value }))}
              placeholder="/uploads/cover.jpg"
              className={inputCls}
              style={inputStyle}
            />
          </div>

          <div>
            <label htmlFor="meta-caption" className="block font-semibold mb-1">
              {pick('Legenda da imagem', 'Image caption')}
            </label>
            <input
              id="meta-caption"
              type="text"
              value={form.caption}
              onChange={(e) => setForm((p) => ({ ...p, caption: e.target.value }))}
              className={inputCls}
              style={inputStyle}
            />
          </div>

          <div>
            <label htmlFor="meta-author" className="block font-semibold mb-1">
              {pick('Autor', 'Author')}
            </label>
            <input
              id="meta-author"
              type="text"
              value={form.author}
              onChange={(e) => setForm((p) => ({ ...p, author: e.target.value }))}
              className={inputCls}
              style={inputStyle}
            />
          </div>

          <div>
            <label htmlFor="meta-author-bio" className="block font-semibold mb-1">
              {pick('Biografia curta do autor', 'Short author bio')}
            </label>
            <input
              id="meta-author-bio"
              type="text"
              value={form.author_bio}
              onChange={(e) => setForm((p) => ({ ...p, author_bio: e.target.value }))}
              className={inputCls}
              style={inputStyle}
            />
          </div>
        </div>

        {/* 22 Fixed Tags */}
        <div>
          <div className="font-semibold mb-1.5">
            {pick('Etiquetas (22 temas disponíveis)', 'Tags (22 available topics)')}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {FIXED_TAGS.map((tag) => {
              const checked = form.tags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  aria-pressed={checked}
                  className={`px-2.5 py-1 rounded border text-left text-[14.5px] cursor-pointer transition-colors ${
                    checked
                      ? 'bg-[var(--accent-soft)] border-[var(--accent-ink)] text-[var(--accent-ink)] font-semibold'
                      : 'border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </div>

        <label className="flex items-center gap-2 cursor-pointer select-none pt-1">
          <input
            type="checkbox"
            checked={form.comments}
            onChange={(e) => setForm((p) => ({ ...p, comments: e.target.checked }))}
            className="accent-[var(--accent-ink)]"
          />
          <span>{pick('Permitir comentários (comments: true)', 'Allow comments (comments: true)')}</span>
        </label>
      </form>
    </ModalBackdrop>
  );
};

// 2. Insert Item Modal (Outline "+")
interface InsertItemModalProps {
  targetKind: OutlineTargetKind;
  selectedLevel: number | null;
  selectedLabel: string;
  primaryHeadingLevel?: 1 | 2;
  onInsert: (kind: InsertItemKind, text: string) => void;
  onClose: () => void;
}

export const InsertItemModal: React.FC<InsertItemModalProps> = ({
  targetKind,
  selectedLevel,
  selectedLabel,
  primaryHeadingLevel = 1,
  onInsert,
  onClose,
}) => {
  const { pick } = useUiLocale();
  const allowedKinds = getAllowedInsertKinds(targetKind, selectedLevel);
  const canTitle = allowedKinds.includes('title');
  const canSubtitle = allowedKinds.includes('subtitle');
  const canBody = allowedKinds.includes('body');
  const [kind, setKind] = useState<InsertItemKind>(allowedKinds[0] || 'body');
  const [text, setText] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!allowedKinds.includes(kind)) return;
    onInsert(kind, text.trim());
  };

  const ruleMessage =
    targetKind === 'root'
      ? primaryHeadingLevel === 2
        ? pick(
            `Na raiz "${selectedLabel}", apenas é permitido inserir uma Secção principal (H2), que será adicionada no fim do documento.`,
            `At the "${selectedLabel}" root, you can only insert a Primary Section (H2), added at the end of the document.`
          )
        : pick(
            `Na raiz "${selectedLabel}", apenas é permitido inserir um Título (H1), que será adicionado no fim do documento.`,
            `At the "${selectedLabel}" root, you can only insert a Heading (H1), added at the end of the document.`
          )
      : targetKind === 'body'
      ? pick(
          'Um bloco de corpo de texto não permite inserção de subitens.',
          'A body text block does not allow inserting child items.'
        )
      : selectedLevel !== null && selectedLevel >= 6
      ? pick(
          `No subtítulo H6 ("${selectedLabel}"), apenas é possível inserir Corpo de texto.`,
          `Under heading H6 ("${selectedLabel}"), you can only insert Body text.`
        )
      : pick(
          `Dentro de ${selectedLevel === primaryHeadingLevel ? (primaryHeadingLevel === 2 ? 'Secção (H2)' : 'Título (H1)') : `Subtítulo (H${selectedLevel})`} "${selectedLabel}", apenas pode inserir Subtítulo (H${(selectedLevel || 1) + 1}) ou Corpo de texto no fim desta hierarquia.`,
          `Inside ${selectedLevel === primaryHeadingLevel ? (primaryHeadingLevel === 2 ? 'Section (H2)' : 'Heading (H1)') : `Subheading (H${selectedLevel})`} "${selectedLabel}", you can insert Subheading (H${(selectedLevel || 1) + 1}) or Body text at the end of this section.`
        );

  return (
    <ModalBackdrop title={pick('Inserir item na estrutura', 'Insert outline item')} onClose={onClose} maxWidthClass="max-w-md">
      <form onSubmit={handleSubmit} className="space-y-4 text-sm">
        <div
          className="p-2.5 rounded border text-[14.5px] text-[var(--text-muted)] leading-relaxed"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          {ruleMessage}
        </div>

        <div className="space-y-2">
          <p className="font-semibold">{pick('Tipo de elemento:', 'Element type:')}</p>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={!canTitle}
              onClick={() => setKind('title')}
              className={`py-2 px-2 rounded border font-medium cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                kind === 'title' && canTitle
                  ? 'bg-[var(--accent-soft)] border-[var(--accent-ink)] text-[var(--accent-ink)]'
                  : 'border-[var(--border-hairline)]'
              }`}
            >
              {primaryHeadingLevel === 2
                ? pick('Secção (H2)', 'Section (H2)')
                : pick('Título (H1)', 'Heading (H1)')}
            </button>
            <button
              type="button"
              disabled={!canSubtitle}
              onClick={() => setKind('subtitle')}
              className={`py-2 px-2 rounded border font-medium cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                kind === 'subtitle' && canSubtitle
                  ? 'bg-[var(--accent-soft)] border-[var(--accent-ink)] text-[var(--accent-ink)]'
                  : 'border-[var(--border-hairline)]'
              }`}
            >
              {canSubtitle && selectedLevel
                ? pick(`Subtítulo (H${selectedLevel + 1})`, `Subheading (H${selectedLevel + 1})`)
                : pick('Subtítulo', 'Subheading')}
            </button>
            <button
              type="button"
              disabled={!canBody}
              onClick={() => setKind('body')}
              className={`py-2 px-2 rounded border font-medium cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                kind === 'body' && canBody
                  ? 'bg-[var(--accent-soft)] border-[var(--accent-ink)] text-[var(--accent-ink)]'
                  : 'border-[var(--border-hairline)]'
              }`}
            >
              {pick('Corpo de texto', 'Body text')}
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="insert-item-text" className="block font-semibold mb-1">
            {pick('Texto inicial', 'Initial text')}
          </label>
          <textarea
            id="insert-item-text"
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={allowedKinds.length === 0}
            placeholder={
              kind === 'body'
                ? pick('Escreva o parágrafo…', 'Write the paragraph…')
                : pick('Escreva o texto do título…', 'Write the heading text…')
            }
            autoFocus
            className="w-full px-3 py-2 rounded border text-sm"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-ink)',
            }}
          />
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded border text-sm cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            {pick('Cancelar', 'Cancel')}
          </button>
          <button
            type="submit"
            disabled={allowedKinds.length === 0}
            className="px-4 py-1.5 rounded text-sm font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            style={{ backgroundColor: 'var(--accent-ink)', color: '#FFFFFF' }}
          >
            {pick('Inserir no fim da hierarquia', 'Insert at end of section')}
          </button>
        </div>
      </form>
    </ModalBackdrop>
  );
};

// 3. Insert Table / Code / Link / Image / Rename / Table Caption Modals
interface SimplePromptModalProps {
  mode: 'table' | 'table-caption' | 'code' | 'link' | 'image' | 'rename' | 'footnote';
  initialValue?: string;
  onConfirm: (payload: Record<string, string>) => void;
  onClose: () => void;
}

export const SimplePromptModal: React.FC<SimplePromptModalProps> = ({
  mode,
  initialValue = '',
  onConfirm,
  onClose,
}) => {
  const { pick } = useUiLocale();
  const [f1, setF1] = useState(
    mode === 'table' ? '3' : mode === 'code' ? 'ts' : initialValue
  );
  const [f2, setF2] = useState(mode === 'table' ? '3' : '');
  const [f3, setF3] = useState('');

  const titles: Record<SimplePromptModalProps['mode'], string> = {
    table: pick('Inserir Tabela', 'Insert Table'),
    'table-caption': pick('Legenda da Tabela', 'Table Caption'),
    code: pick('Inserir Bloco de Código', 'Insert Code Block'),
    link: pick('Inserir Ligação', 'Insert Link'),
    image: pick('Inserir Imagem', 'Insert Image'),
    rename: pick('Renomear Ficheiro', 'Rename File'),
    footnote: pick('Inserir Nota de Rodapé', 'Insert Footnote'),
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm({ f1, f2, f3 });
  };

  const inputStyle = {
    backgroundColor: 'var(--bg-elevated)',
    borderColor: 'var(--border-hairline)',
    color: 'var(--text-ink)',
  };

  return (
    <ModalBackdrop title={titles[mode]} onClose={onClose} maxWidthClass="max-w-md">
      <form onSubmit={handleSubmit} className="space-y-3 text-sm">
        {mode === 'table' && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="tbl-rows" className="block font-semibold mb-1">
                  {pick('Linhas', 'Rows')}
                </label>
                <input
                  id="tbl-rows"
                  type="number"
                  min={2}
                  max={20}
                  value={f1}
                  onChange={(e) => setF1(e.target.value)}
                  className="w-full px-3 py-1.5 rounded border"
                  style={inputStyle}
                />
              </div>
              <div>
                <label htmlFor="tbl-cols" className="block font-semibold mb-1">
                  {pick('Colunas', 'Columns')}
                </label>
                <input
                  id="tbl-cols"
                  type="number"
                  min={1}
                  max={10}
                  value={f2}
                  onChange={(e) => setF2(e.target.value)}
                  className="w-full px-3 py-1.5 rounded border"
                  style={inputStyle}
                />
              </div>
            </div>
            <div>
              <label htmlFor="tbl-caption-new" className="block font-semibold mb-1">
                {pick('Legenda numerada (opcional)', 'Numbered caption (optional)')}
              </label>
              <input
                id="tbl-caption-new"
                type="text"
                value={f3}
                onChange={(e) => setF3(e.target.value)}
                placeholder={pick('Ex.: Resultados comparativos da amostra', 'E.g., Comparative sample results')}
                className="w-full px-3 py-1.5 rounded border"
                style={inputStyle}
              />
            </div>
          </>
        )}

        {mode === 'table-caption' && (
          <div>
            <label htmlFor="tbl-caption-edit" className="block font-semibold mb-1">
              {pick(
                'Texto da legenda da tabela (numeração automática: Tabela X)',
                'Table caption text (auto-numbered: Table X)'
              )}
            </label>
            <input
              id="tbl-caption-edit"
              type="text"
              value={f1}
              onChange={(e) => setF1(e.target.value)}
              placeholder={pick(
                'Ex.: Distribuição sociodemográfica dos participantes (deixe vazio para remover)',
                'E.g., Participant demographics (leave blank to remove)'
              )}
              className="w-full px-3 py-1.5 rounded border"
              style={inputStyle}
              autoFocus
            />
          </div>
        )}

        {mode === 'code' && (
          <>
            <div>
              <label htmlFor="code-lang" className="block font-semibold mb-1">
                {pick('Linguagem (opcional)', 'Language (optional)')}
              </label>
              <input
                id="code-lang"
                type="text"
                value={f1}
                onChange={(e) => setF1(e.target.value)}
                placeholder="ts, js, python, bash…"
                className="w-full px-3 py-1.5 rounded border"
                style={inputStyle}
              />
            </div>
            <div>
              <label htmlFor="code-body" className="block font-semibold mb-1">
                {pick('Código', 'Code')}
              </label>
              <textarea
                id="code-body"
                rows={5}
                value={f2}
                onChange={(e) => setF2(e.target.value)}
                placeholder={pick('Escreva ou cole o código…', 'Write or paste code…')}
                className="w-full px-3 py-2 rounded border font-code"
                style={inputStyle}
              />
            </div>
          </>
        )}

        {mode === 'link' && (
          <>
            <div>
              <label htmlFor="url-field" className="block font-semibold mb-1">
                {pick('URL da ligação', 'Link URL')}
              </label>
              <input
                id="url-field"
                type="text"
                required
                value={f1}
                onChange={(e) => setF1(e.target.value)}
                placeholder="https://…"
                className="w-full px-3 py-1.5 rounded border"
                style={inputStyle}
                autoFocus
              />
            </div>
            <div>
              <label htmlFor="label-field" className="block font-semibold mb-1">
                {pick('Texto da ligação (opcional)', 'Link text (optional)')}
              </label>
              <input
                id="label-field"
                type="text"
                value={f2}
                onChange={(e) => setF2(e.target.value)}
                className="w-full px-3 py-1.5 rounded border"
                style={inputStyle}
              />
            </div>
          </>
        )}

        {mode === 'image' && (
          <>
            <div>
              <label htmlFor="image-file-input" className="block font-semibold mb-1">
                {pick('Carregar ficheiro de imagem do computador', 'Upload image file from computer')}
              </label>
              <div
                className="rounded border border-dashed p-3 flex flex-col gap-2"
                style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-hover)' }}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label
                    htmlFor="image-file-input"
                    className="px-3 py-1.5 rounded border text-sm font-semibold cursor-pointer inline-flex items-center gap-1.5"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-ink)',
                    }}
                  >
                    {pick('Escolher ficheiro…', 'Choose file…')}
                  </label>
                  <input
                    id="image-file-input"
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === 'string') {
                          setF1(reader.result);
                          if (!f2.trim()) {
                            setF2(file.name.replace(/\.[^.]+$/, ''));
                          }
                        }
                      };
                      reader.readAsDataURL(file);
                    }}
                  />
                  <span className="text-[14px]" style={{ color: 'var(--text-subtle)' }}>
                    {pick('PNG, JPG, WEBP, SVG ou GIF', 'PNG, JPG, WEBP, SVG or GIF')}
                  </span>
                </div>
                {f1.startsWith('data:image/') && (
                  <div className="flex items-center gap-2 pt-1">
                    <img
                      src={f1}
                      alt={f2 || pick('Pré-visualização', 'Preview')}
                      className="h-14 w-auto max-w-[120px] rounded border object-contain bg-white"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-[14px] font-semibold truncate">
                        {pick('Imagem carregada localmente', 'Image loaded locally')}
                      </div>
                      <button
                        type="button"
                        onClick={() => setF1('')}
                        className="text-[14px] underline cursor-pointer mt-0.5"
                        style={{ color: 'var(--text-subtle)' }}
                      >
                        {pick('Limpar ficheiro', 'Clear file')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="url-field" className="block font-semibold mb-1">
                {pick('Ou inserir URL / ligação externa da imagem', 'Or enter image URL / external link')}
              </label>
              <input
                id="url-field"
                type="text"
                required={!f1.trim()}
                value={f1.startsWith('data:image/') ? '' : f1}
                onChange={(e) => setF1(e.target.value)}
                placeholder={
                  f1.startsWith('data:image/')
                    ? pick('(Ficheiro local selecionado acima)', '(Local file selected above)')
                    : 'https://…'
                }
                className="w-full px-3 py-1.5 rounded border"
                style={inputStyle}
                autoFocus
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="label-field" className="block font-semibold mb-1">
                  {pick('Texto alternativo / legenda (alt)', 'Alt text / caption')}
                </label>
                <input
                  id="label-field"
                  type="text"
                  value={f2}
                  onChange={(e) => setF2(e.target.value)}
                  placeholder={pick('Descrição da imagem', 'Image description')}
                  className="w-full px-3 py-1.5 rounded border"
                  style={inputStyle}
                />
              </div>
              <div>
                <label htmlFor="image-width-field" className="block font-semibold mb-1">
                  {pick('Largura inicial (px, opcional)', 'Initial width (px, optional)')}
                </label>
                <select
                  id="image-width-field"
                  value={f3}
                  onChange={(e) => setF3(e.target.value)}
                  className="w-full px-3 py-1.5 rounded border"
                  style={inputStyle}
                >
                  <option value="">{pick('Automática / Original', 'Automatic / Original')}</option>
                  <option value="220">{pick('Pequena (220 px)', 'Small (220 px)')}</option>
                  <option value="360">{pick('Média (360 px)', 'Medium (360 px)')}</option>
                  <option value="520">{pick('Grande (520 px)', 'Large (520 px)')}</option>
                  <option value="640">{pick('Largura da página (640 px)', 'Page width (640 px)')}</option>
                </select>
              </div>
            </div>
          </>
        )}

        {mode === 'rename' && (
          <div>
            <label htmlFor="rename-field" className="block font-semibold mb-1">
              {pick('Novo nome do ficheiro (.md)', 'New filename (.md)')}
            </label>
            <input
              id="rename-field"
              type="text"
              required
              value={f1}
              onChange={(e) => setF1(e.target.value)}
              className="w-full px-3 py-1.5 rounded border"
              style={inputStyle}
              autoFocus
            />
          </div>
        )}

        {mode === 'footnote' && (
          <div>
            <label htmlFor="footnote-field" className="block font-semibold mb-1">
              {pick('Texto da nota de rodapé', 'Footnote text')}
            </label>
            <textarea
              id="footnote-field"
              rows={3}
              required
              value={f1}
              onChange={(e) => setF1(e.target.value)}
              placeholder={pick(
                'Escreva a explicação complementar, remissão normativa ou tradução…',
                'Enter complementary explanation, note, or translation…'
              )}
              className="w-full px-3 py-2 rounded border"
              style={inputStyle}
              autoFocus
            />
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded border text-sm cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            {pick('Cancelar', 'Cancel')}
          </button>
          <button
            type="submit"
            className="px-4 py-1.5 rounded text-sm font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--accent-ink)', color: '#FFFFFF' }}
          >
            {pick('Confirmar', 'Confirm')}
          </button>
        </div>
      </form>
    </ModalBackdrop>
  );
};

// 4. Version History Modal (up to 20 entries)
interface HistoryModalProps {
  versions: VersionSnapshot[];
  onRestore: (v: VersionSnapshot) => void;
  onClose: () => void;
}

export const HistoryModal: React.FC<HistoryModalProps> = ({
  versions,
  onRestore,
  onClose,
}) => {
  const { pick, uiLocale } = useUiLocale();
  return (
    <ModalBackdrop
      title={pick('Histórico de Versões (até 20 entradas)', 'Version History (up to 20 entries)')}
      onClose={onClose}
    >
      <div className="space-y-2 text-sm">
        {versions.length === 0 ? (
          <div className="py-6 text-center text-[var(--text-subtle)]">
            <History className="w-6 h-6 mx-auto mb-2 opacity-60" />
            <p>
              {pick(
                'Ainda não existem versões guardadas neste navegador.',
                'No versions saved in this browser yet.'
              )}
            </p>
          </div>
        ) : (
          versions.map((v) => (
            <div
              key={v.id}
              className="p-3 rounded border flex items-center justify-between gap-3"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="min-w-0">
                <div className="font-semibold truncate">{v.title || v.filename}</div>
                <div className="font-code text-[14px] text-[var(--text-subtle)]">
                  {formatUiDate(v.timestamp, uiLocale)} · {v.filename}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onRestore(v)}
                className="px-3 py-1.5 rounded border text-sm font-medium flex items-center gap-1.5 cursor-pointer shrink-0 hover:bg-[var(--bg-surface)]"
                style={{ borderColor: 'var(--border-strong)' }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{pick('Restaurar', 'Restore')}</span>
              </button>
            </div>
          ))
        )}
      </div>
    </ModalBackdrop>
  );
};

// 5. Confirmation Modal (Outline node / section delete confirmation)
interface ConfirmModalProps {
  title: string;
  message: string;
  excerpt?: string;
  isHeadingWithChildren?: boolean;
  confirmLabel?: string;
  confirmVariant?: 'danger' | 'accent';
  onConfirmSingle: () => void;
  onConfirmSection?: () => void;
  onClose: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  title,
  message,
  excerpt,
  isHeadingWithChildren,
  confirmLabel,
  confirmVariant = 'danger',
  onConfirmSingle,
  onConfirmSection,
  onClose,
}) => {
  const { pick } = useUiLocale();
  return (
    <ModalBackdrop
      title={title}
      onClose={onClose}
      maxWidthClass="max-w-md"
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded border text-sm cursor-pointer hover:bg-[var(--bg-elevated)]"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            {pick('Cancelar', 'Cancel')}
          </button>
          {isHeadingWithChildren && onConfirmSection ? (
            <>
              <button
                type="button"
                onClick={onConfirmSingle}
                className="px-3 py-1.5 rounded border text-sm font-medium cursor-pointer hover:bg-[var(--bg-elevated)]"
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-ink)',
                }}
              >
                {pick('Eliminar só título', 'Delete heading only')}
              </button>
              <button
                type="button"
                onClick={onConfirmSection}
                className="px-3.5 py-1.5 rounded text-sm font-semibold cursor-pointer hover:opacity-90"
                style={{
                  backgroundColor: 'var(--danger-ink)',
                  color: '#FFFFFF',
                }}
              >
                {pick('Eliminar secção completa', 'Delete entire section')}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onConfirmSingle}
              className="px-4 py-1.5 rounded text-sm font-semibold cursor-pointer hover:opacity-90"
              style={{
                backgroundColor:
                  confirmVariant === 'accent' ? 'var(--accent-ink)' : 'var(--danger-ink)',
                color: '#FFFFFF',
              }}
            >
              {confirmLabel || pick('Eliminar', 'Delete')}
            </button>
          )}
        </div>
      }
    >
      <div className="space-y-2.5 text-sm">
        <p className="text-[var(--text-ink)] leading-relaxed">{message}</p>
        {excerpt && (
          <div
            className="p-2.5 rounded border font-editorial-prose italic text-[var(--text-muted)] line-clamp-3"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            “{excerpt}”
          </div>
        )}
      </div>
    </ModalBackdrop>
  );
};

