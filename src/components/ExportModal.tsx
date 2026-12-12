import React, { useState } from 'react';
import JSZip from 'jszip';
import { CheckCircle2, FileArchive, FileCode2, FileDown, FileText, Printer, X } from 'lucide-react';
import type { InstitutionProfile, ProjectConfig, ProjectWorkspace } from '../types/editor';
import {
  downloadDocxBytes,
  exportDocxHybrid,
  type DocxEngineMode,
} from '../utils/docxExport';
import { generateLatexDocument } from '../utils/latexExport';
import { compileWorkspaceHtml, compileWorkspaceMarkdown } from '../utils/projectStorage';

interface ExportModalProps {
  open: boolean;
  title: string;
  author: string;
  docHtml: string;
  markdownDocument: string;
  profile: InstitutionProfile;
  config: ProjectConfig;
  citations: import('../types/editor').CslReference[];
  activeWorkspace?: ProjectWorkspace | null;
  onExportProjectZip?: () => Promise<void> | void;
  onPrint?: () => void;
  onClose: () => void;
  onExportSuccess: (msg: string) => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  title,
  author,
  docHtml,
  markdownDocument,
  profile,
  config,
  citations,
  activeWorkspace = null,
  onExportProjectZip,
  onPrint,
  onClose,
  onExportSuccess,
}) => {
  const [engine, setEngine] = useState<DocxEngineMode>('auto');
  const [compileAllSections, setCompileAllSections] = useState(true);
  const [exporting, setExporting] = useState(false);

  if (!open) return null;

  const handleExportLatex = async () => {
    setExporting(true);
    try {
      const useCompiled = Boolean(activeWorkspace && compileAllSections);
      const effectiveTitle = useCompiled && activeWorkspace ? activeWorkspace.name : title;
      const effectiveHtml =
        useCompiled && activeWorkspace ? compileWorkspaceHtml(activeWorkspace) : docHtml;
      const { tex, bibtex, filename } = generateLatexDocument({
        title: effectiveTitle,
        author,
        docHtml: effectiveHtml,
        profile,
        meta: config.academicMeta,
        citationStyle: config.citationStyle,
        citations,
      });
      const zip = new JSZip();
      zip.file(filename, tex);
      zip.file('referencias.bib', bibtex);
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename.replace(/\.tex$/i, '-latex.zip');
      a.click();
      URL.revokeObjectURL(url);
      onExportSuccess(`Pacote LaTeX gerado (${filename} + referencias.bib)`);
      onClose();
    } finally {
      setExporting(false);
    }
  };

  const handleExportDocx = async () => {
    setExporting(true);
    try {
      const useCompiled = Boolean(activeWorkspace && compileAllSections);
      const effectiveTitle = useCompiled && activeWorkspace ? activeWorkspace.name : title;
      const effectiveHtml =
        useCompiled && activeWorkspace ? compileWorkspaceHtml(activeWorkspace) : docHtml;
      const effectiveMd =
        useCompiled && activeWorkspace
          ? compileWorkspaceMarkdown(activeWorkspace)
          : markdownDocument;

      const res = await exportDocxHybrid({
        title: effectiveTitle,
        author,
        docHtml: effectiveHtml,
        markdownDocument: effectiveMd,
        profile,
        meta: config.academicMeta,
        modeId: config.mode,
        citationStyle: config.citationStyle,
        citations,
        engine,
      });
      downloadDocxBytes(res.bytes, res.filename);
      onExportSuccess(`DOCX gerado (${res.note || res.engineUsed}): ${res.filename}`);
      onClose();
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Exportar Documento Formatado (DOCX)"
    >
      <div
        className="w-full max-w-2xl rounded-xl border shadow-2xl overflow-hidden flex flex-col"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text-ink)',
        }}
      >
        <div
          className="flex items-center justify-between px-5 py-3.5 border-b"
          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex items-center gap-2">
            <FileDown className="w-4 h-4 text-[var(--accent-ink)]" />
            <h2 className="font-editorial-display text-base font-semibold">
              Exportar Documento Word (.DOCX)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar exportação"
            className="p-1 rounded hover:bg-[var(--bg-surface)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {/* Active Profile Summary */}
          <div
            className="p-3.5 rounded-lg border space-y-1"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
          >
            <div className="font-semibold text-sm">{profile.name}</div>
            <div className="text-[var(--text-muted)]">
              Papel {profile.page.size} · Margens {profile.page.marginTopCm}/{profile.page.marginLeftCm}/{profile.page.marginBottomCm}/{profile.page.marginRightCm} cm · {profile.typography.fontFamily} {profile.typography.fontSizePt}pt · Entrelinha {profile.typography.lineSpacing}
            </div>
            <div className="text-[var(--text-muted)]">
              Paginação: {profile.pagination.numberPosition} · Pré-textuais: {profile.pagination.preTextualNumbering} · Capa {profile.cover.enabled ? 'ativada (com insígnias configuradas)' : 'desativada'}
            </div>
          </div>

          {activeWorkspace && (
            <label
              className="flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--accent-ink)',
              }}
            >
              <input
                type="checkbox"
                checked={compileAllSections}
                onChange={(e) => setCompileAllSections(e.target.checked)}
                className="accent-[var(--accent-ink)]"
              />
              <div>
                <div className="font-semibold text-[var(--accent-ink)]">
                  Compilar projeto completo ({activeWorkspace.sections.length} secções)
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  Une todas as secções ordenadas de “{activeWorkspace.name}” num único manuscrito .DOCX.
                </div>
              </div>
            </label>
          )}

          {/* Seletor de motor (100% offline, no navegador) */}
          <div className="space-y-2">
            <div className="font-semibold">Motor de geração DOCX (offline)</div>

            <label
              className="flex items-start gap-2.5 p-2.5 rounded border cursor-pointer"
              style={{
                borderColor: engine === 'auto' ? 'var(--accent-ink)' : 'var(--border-hairline)',
                backgroundColor: engine === 'auto' ? 'var(--bg-elevated)' : 'transparent',
              }}
            >
              <input
                type="radio"
                name="docxEngine"
                checked={engine === 'auto'}
                onChange={() => setEngine('auto')}
                className="mt-0.5"
              />
              <div>
                <div className="font-medium">Automático (Recomendado)</div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  Gera o DOCX diretamente no navegador, sem rede nem servidor: usa o modelo .docx do perfil quando existir e o construtor OpenXML nos restantes casos.
                </div>
              </div>
            </label>

            <label
              className="flex items-start gap-2.5 p-2.5 rounded border cursor-pointer"
              style={{
                borderColor: engine === 'ast' ? 'var(--accent-ink)' : 'var(--border-hairline)',
                backgroundColor: engine === 'ast' ? 'var(--bg-elevated)' : 'transparent',
              }}
            >
              <input
                type="radio"
                name="docxEngine"
                checked={engine === 'ast'}
                onChange={() => setEngine('ast')}
                className="mt-0.5"
              />
              <div>
                <div className="font-medium">Opção TS 1 · OpenXML AST Builder (Offline no Navegador)</div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  Constrói secções separadas (Capa/Insígnias, Pré-textuais com Sumário/Resumo, Corpo numerado, Equações/Gráficos em PNG e Referências com recuo deslocado).
                </div>
              </div>
            </label>

            <label
              className="flex items-start gap-2.5 p-2.5 rounded border cursor-pointer"
              style={{
                borderColor: engine === 'template' ? 'var(--accent-ink)' : 'var(--border-hairline)',
                backgroundColor: engine === 'template' ? 'var(--bg-elevated)' : 'transparent',
              }}
            >
              <input
                type="radio"
                name="docxEngine"
                checked={engine === 'template'}
                onChange={() => setEngine('template')}
                className="mt-0.5"
              />
              <div>
                <div className="font-medium">Opção TS 2 · Template OOXML Patcher (JSZip)</div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  Injeta texto e variáveis no seu template institucional .docx (ou gera pacote OOXML enriquecido com propriedades do perfil).
                </div>
              </div>
            </label>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-[var(--text-subtle)]">
            <CheckCircle2 className="w-3.5 h-3.5 text-[var(--ok-ink)] shrink-0" />
            <span>
              Exportação direta para Word (.DOCX), LaTeX (abnTeX2 / article + .bib), Projeto .ZIP e Impressão/PDF.
            </span>
          </div>
        </div>

        <div
          className="px-5 py-3 border-t flex flex-col gap-2.5"
          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-[var(--text-subtle)] flex items-center gap-1">
              <FileText className="w-3.5 h-3.5" /> {citations.length} referência(s) na biblioteca
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {onPrint && (
                <button
                  type="button"
                  disabled={exporting}
                  onClick={() => {
                    onClose();
                    onPrint();
                  }}
                  className="px-3 py-1.5 rounded border text-xs font-medium flex items-center gap-1.5 cursor-pointer hover:bg-[var(--bg-surface)]"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--text-ink)' }}
                >
                  <Printer className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                  <span>Imprimir / PDF</span>
                </button>
              )}
              <button
                type="button"
                disabled={exporting}
                onClick={handleExportLatex}
                className="px-3 py-1.5 rounded border text-xs font-medium flex items-center gap-1.5 cursor-pointer hover:bg-[var(--bg-surface)]"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--text-ink)' }}
              >
                <FileCode2 className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                <span>Exportar LaTeX (.tex + .bib)</span>
              </button>
              {activeWorkspace && onExportProjectZip && (
                <button
                  type="button"
                  disabled={exporting}
                  onClick={async () => {
                    await onExportProjectZip();
                    onClose();
                  }}
                  className="px-3 py-1.5 rounded border text-xs font-medium flex items-center gap-1.5 cursor-pointer hover:bg-[var(--bg-surface)]"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--text-ink)' }}
                >
                  <FileArchive className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                  <span>Projeto .ZIP</span>
                </button>
              )}
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 pt-1 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded border text-xs cursor-pointer"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={handleExportDocx}
              className="px-4 py-1.5 rounded text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent-ink)' }}
            >
              {exporting ? 'A gerar DOCX…' : 'Transferir .DOCX'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
