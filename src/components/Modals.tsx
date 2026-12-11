import React, { useState } from 'react';
import { History, RotateCcw, X } from 'lucide-react';
import { CATEGORIES, FIXED_TAGS } from '../data/editorialData';
import type {
  DocumentMeta,
  InsertItemKind,
  OutlineTargetKind,
  VersionSnapshot,
} from '../types/editor';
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
}) => (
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
          aria-label={`Fechar ${title}`}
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
  const [form, setForm] = useState<DocumentMeta>({ ...initialMeta });
  const [errorMsg, setErrorMsg] = useState(
    requireTitleNotice ? 'Preencha o título do artigo antes de guardar.' : ''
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
      setErrorMsg('O título é obrigatório para gerar o ficheiro e o cabeçalho.');
      return;
    }
    onSave(form);
  };

  const inputCls = 'w-full px-3 py-1.5 rounded border text-xs';
  const inputStyle = {
    backgroundColor: 'var(--bg-elevated)',
    borderColor: 'var(--border-hairline)',
    color: 'var(--text-ink)',
  };

  return (
    <ModalBackdrop
      title="Metadados do Artigo"
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded border text-xs cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="metadata-modal-form"
            className="px-4 py-1.5 rounded text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--accent-ink)', color: '#FFFFFF' }}
          >
            Aplicar metadados
          </button>
        </>
      }
    >
      <form id="metadata-modal-form" onSubmit={handleSubmit} className="space-y-4 text-xs">
        {errorMsg && (
          <div
            className="p-2.5 rounded border text-xs font-medium"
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
              Título *
            </label>
            <input
              id="meta-title"
              type="text"
              value={form.title}
              onChange={(e) => {
                setForm((p) => ({ ...p, title: e.target.value }));
                setErrorMsg('');
              }}
              placeholder="Ex.: Os desafios da vida urbana"
              className={inputCls}
              style={inputStyle}
            />
            <p className="font-code text-[11px] text-[var(--text-subtle)] mt-1">
              Ficheiro gerado: {buildFilename(form)}
            </p>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="meta-subtitle" className="block font-semibold mb-1">
              Subtítulo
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
              Categoria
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
              Data (AAAA-MM-DD HH:MM)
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
              Formato de Saída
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
              <option value="free">Livre (slug.md)</option>
              <option value="jekyll">Jekyll (AAAA-MM-DD-slug.md)</option>
            </select>
          </div>

          <div>
            <label htmlFor="meta-image" className="block font-semibold mb-1">
              Imagem de destaque
            </label>
            <input
              id="meta-image"
              type="text"
              value={form.image}
              onChange={(e) => setForm((p) => ({ ...p, image: e.target.value }))}
              placeholder="/uploads/capa.jpg"
              className={inputCls}
              style={inputStyle}
            />
          </div>

          <div>
            <label htmlFor="meta-caption" className="block font-semibold mb-1">
              Legenda da imagem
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
              Autor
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
              Biografia curta do autor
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
          <div className="font-semibold mb-1.5">Etiquetas (22 temas disponíveis)</div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {FIXED_TAGS.map((tag) => {
              const checked = form.tags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  aria-pressed={checked}
                  className={`px-2.5 py-1 rounded border text-left text-[11.5px] cursor-pointer transition-colors ${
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
          <span>Permitir comentários (comments: true)</span>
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
  onInsert: (kind: InsertItemKind, text: string) => void;
  onClose: () => void;
}

export const InsertItemModal: React.FC<InsertItemModalProps> = ({
  targetKind,
  selectedLevel,
  selectedLabel,
  onInsert,
  onClose,
}) => {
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
      ? 'Na raiz "Documento", apenas é permitido inserir um Título (H1), que será adicionado no fim do documento.'
      : targetKind === 'body'
      ? 'Um bloco de corpo de texto não permite inserção de subitens.'
      : selectedLevel !== null && selectedLevel >= 6
      ? `No subtítulo H6 ("${selectedLabel}"), apenas é possível inserir Corpo de texto.`
      : `Dentro de ${selectedLevel === 1 ? 'Título (H1)' : `Subtítulo (H${selectedLevel})`} "${selectedLabel}", apenas pode inserir Subtítulo (H${(selectedLevel || 1) + 1}) ou Corpo de texto no fim desta hierarquia.`;

  return (
    <ModalBackdrop title="Inserir item na estrutura" onClose={onClose} maxWidthClass="max-w-md">
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div
          className="p-2.5 rounded border text-[11.5px] text-[var(--text-muted)] leading-relaxed"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          {ruleMessage}
        </div>

        <div className="space-y-2">
          <p className="font-semibold">Tipo de elemento:</p>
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
              Título (H1)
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
              {canSubtitle && selectedLevel ? `Subtítulo (H${selectedLevel + 1})` : 'Subtítulo'}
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
              Corpo de texto
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="insert-item-text" className="block font-semibold mb-1">
            Texto inicial
          </label>
          <textarea
            id="insert-item-text"
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={allowedKinds.length === 0}
            placeholder={
              kind === 'body' ? 'Escreva o parágrafo…' : 'Escreva o texto do título…'
            }
            autoFocus
            className="w-full px-3 py-2 rounded border text-xs"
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
            className="px-3.5 py-1.5 rounded border text-xs cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={allowedKinds.length === 0}
            className="px-4 py-1.5 rounded text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            style={{ backgroundColor: 'var(--accent-ink)', color: '#FFFFFF' }}
          >
            Inserir no fim da hierarquia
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
  const [f1, setF1] = useState(
    mode === 'table' ? '3' : mode === 'code' ? 'ts' : initialValue
  );
  const [f2, setF2] = useState(mode === 'table' ? '3' : '');
  const [f3, setF3] = useState('');

  const titles: Record<SimplePromptModalProps['mode'], string> = {
    table: 'Inserir Tabela',
    'table-caption': 'Legenda da Tabela',
    code: 'Inserir Bloco de Código',
    link: 'Inserir Ligação',
    image: 'Inserir Imagem',
    rename: 'Renomear Ficheiro',
    footnote: 'Inserir Nota de Rodapé',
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
      <form onSubmit={handleSubmit} className="space-y-3 text-xs">
        {mode === 'table' && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="tbl-rows" className="block font-semibold mb-1">
                  Linhas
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
                  Colunas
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
                Legenda numerada (opcional)
              </label>
              <input
                id="tbl-caption-new"
                type="text"
                value={f3}
                onChange={(e) => setF3(e.target.value)}
                placeholder="Ex.: Resultados comparativos da amostra"
                className="w-full px-3 py-1.5 rounded border"
                style={inputStyle}
              />
            </div>
          </>
        )}

        {mode === 'table-caption' && (
          <div>
            <label htmlFor="tbl-caption-edit" className="block font-semibold mb-1">
              Texto da legenda da tabela (numeração automática: Tabela X)
            </label>
            <input
              id="tbl-caption-edit"
              type="text"
              value={f1}
              onChange={(e) => setF1(e.target.value)}
              placeholder="Ex.: Distribuição sociodemográfica dos participantes (deixe vazio para remover)"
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
                Linguagem (opcional)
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
                Código
              </label>
              <textarea
                id="code-body"
                rows={5}
                value={f2}
                onChange={(e) => setF2(e.target.value)}
                placeholder="Escreva ou cole o código…"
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
                URL da ligação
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
                Texto da ligação (opcional)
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
                Carregar ficheiro de imagem do computador
              </label>
              <div
                className="rounded border border-dashed p-3 flex flex-col gap-2"
                style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-hover)' }}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label
                    htmlFor="image-file-input"
                    className="px-3 py-1.5 rounded border text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-ink)',
                    }}
                  >
                    Escolher ficheiro…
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
                  <span className="text-[11px]" style={{ color: 'var(--text-subtle)' }}>
                    PNG, JPG, WEBP, SVG ou GIF
                  </span>
                </div>
                {f1.startsWith('data:image/') && (
                  <div className="flex items-center gap-2 pt-1">
                    <img
                      src={f1}
                      alt={f2 || 'Pré-visualização'}
                      className="h-14 w-auto max-w-[120px] rounded border object-contain bg-white"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-[11px] font-semibold truncate">Imagem carregada localmente</div>
                      <button
                        type="button"
                        onClick={() => setF1('')}
                        className="text-[11px] underline cursor-pointer mt-0.5"
                        style={{ color: 'var(--text-subtle)' }}
                      >
                        Limpar ficheiro
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="url-field" className="block font-semibold mb-1">
                Ou inserir URL / ligação externa da imagem
              </label>
              <input
                id="url-field"
                type="text"
                required={!f1.trim()}
                value={f1.startsWith('data:image/') ? '' : f1}
                onChange={(e) => setF1(e.target.value)}
                placeholder={f1.startsWith('data:image/') ? '(Ficheiro local selecionado acima)' : 'https://… ou /uploads/imagem.jpg'}
                className="w-full px-3 py-1.5 rounded border"
                style={inputStyle}
                autoFocus
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="label-field" className="block font-semibold mb-1">
                  Texto alternativo / legenda (alt)
                </label>
                <input
                  id="label-field"
                  type="text"
                  value={f2}
                  onChange={(e) => setF2(e.target.value)}
                  placeholder="Descrição da imagem"
                  className="w-full px-3 py-1.5 rounded border"
                  style={inputStyle}
                />
              </div>
              <div>
                <label htmlFor="image-width-field" className="block font-semibold mb-1">
                  Largura inicial (px, opcional)
                </label>
                <select
                  id="image-width-field"
                  value={f3}
                  onChange={(e) => setF3(e.target.value)}
                  className="w-full px-3 py-1.5 rounded border"
                  style={inputStyle}
                >
                  <option value="">Automática / Original</option>
                  <option value="220">Pequena (220 px)</option>
                  <option value="360">Média (360 px)</option>
                  <option value="520">Grande (520 px)</option>
                  <option value="640">Largura da página (640 px)</option>
                </select>
              </div>
            </div>
          </>
        )}

        {mode === 'rename' && (
          <div>
            <label htmlFor="rename-field" className="block font-semibold mb-1">
              Novo nome do ficheiro (.md)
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
              Texto da nota de rodapé
            </label>
            <textarea
              id="footnote-field"
              rows={3}
              required
              value={f1}
              onChange={(e) => setF1(e.target.value)}
              placeholder="Escreva a explicação complementar, remissão normativa ou tradução…"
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
            className="px-3.5 py-1.5 rounded border text-xs cursor-pointer"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="px-4 py-1.5 rounded text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--accent-ink)', color: '#FFFFFF' }}
          >
            Confirmar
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
}) => (
  <ModalBackdrop title="Histórico de Versões (até 20 entradas)" onClose={onClose}>
    <div className="space-y-2 text-xs">
      {versions.length === 0 ? (
        <div className="py-6 text-center text-[var(--text-subtle)]">
          <History className="w-6 h-6 mx-auto mb-2 opacity-60" />
          <p>Ainda não existem versões guardadas neste navegador.</p>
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
              <div className="font-code text-[11px] text-[var(--text-subtle)]">
                {new Date(v.timestamp).toLocaleString('pt-PT')} · {v.filename}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onRestore(v)}
              className="px-3 py-1.5 rounded border text-xs font-medium flex items-center gap-1.5 cursor-pointer shrink-0 hover:bg-[var(--bg-surface)]"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restaurar</span>
            </button>
          </div>
        ))
      )}
    </div>
  </ModalBackdrop>
);

// 5. Confirmation Modal (Outline node / section delete confirmation)
interface ConfirmModalProps {
  title: string;
  message: string;
  excerpt?: string;
  isHeadingWithChildren?: boolean;
  onConfirmSingle: () => void;
  onConfirmSection?: () => void;
  onClose: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  title,
  message,
  excerpt,
  isHeadingWithChildren,
  onConfirmSingle,
  onConfirmSection,
  onClose,
}) => (
  <ModalBackdrop
    title={title}
    onClose={onClose}
    maxWidthClass="max-w-md"
    footer={
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="px-3.5 py-1.5 rounded border text-xs cursor-pointer hover:bg-[var(--bg-elevated)]"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          Cancelar
        </button>
        {isHeadingWithChildren && onConfirmSection ? (
          <>
            <button
              type="button"
              onClick={onConfirmSingle}
              className="px-3 py-1.5 rounded border text-xs font-medium cursor-pointer hover:bg-[var(--bg-elevated)]"
              style={{
                borderColor: 'var(--border-strong)',
                color: 'var(--text-ink)',
              }}
            >
              Eliminar só título
            </button>
            <button
              type="button"
              onClick={onConfirmSection}
              className="px-3.5 py-1.5 rounded text-xs font-semibold cursor-pointer hover:opacity-90"
              style={{
                backgroundColor: 'var(--danger-ink)',
                color: '#FFFFFF',
              }}
            >
              Eliminar secção completa
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={onConfirmSingle}
            className="px-4 py-1.5 rounded text-xs font-semibold cursor-pointer hover:opacity-90"
            style={{
              backgroundColor: 'var(--danger-ink)',
              color: '#FFFFFF',
            }}
          >
            Eliminar
          </button>
        )}
      </div>
    }
  >
    <div className="space-y-2.5 text-xs">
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

