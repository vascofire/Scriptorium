import React, { useState } from 'react';
import { Check, Download } from 'lucide-react';

interface ExportActionButtonsProps {
  onExportPng: () => Promise<boolean> | boolean;
  onExportSvg: () => void;
}

export const ExportActionButtons: React.FC<ExportActionButtonsProps> = ({
  onExportPng,
  onExportSvg,
}) => {
  const [exportStatus, setExportStatus] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');

  const handlePngClick = async () => {
    if (exportStatus === 'busy') return;
    setExportStatus('busy');
    try {
      const ok = await onExportPng();
      setExportStatus(ok ? 'done' : 'error');
      window.setTimeout(() => setExportStatus('idle'), 2000);
    } catch {
      setExportStatus('error');
      window.setTimeout(() => setExportStatus('idle'), 2000);
    }
  };

  return (
    <div className="flex items-center gap-2 shrink-0" data-testid="footer-export-actions">
      <button
        type="button"
        data-testid="export-svg-btn"
        onClick={onExportSvg}
        title="Exportar desenho vetorial em formato SVG"
        className="px-3 py-1.5 rounded border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer hover:border-[var(--accent-ink)] whitespace-nowrap shrink-0 transition-colors"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
          color: 'var(--text-ink)',
        }}
      >
        <Download className="w-3.5 h-3.5" />
        <span>Exportar SVG</span>
      </button>
      <button
        type="button"
        data-testid="export-png-btn"
        onClick={handlePngClick}
        disabled={exportStatus === 'busy'}
        title="Exportar desenho atual (com textos e setas) como imagem PNG de alta resolução"
        className="px-3 py-1.5 rounded border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors disabled:opacity-60"
        style={{
          backgroundColor:
            exportStatus === 'done'
              ? '#047857'
              : exportStatus === 'error'
              ? '#DC2626'
              : 'var(--bg-surface)',
          borderColor:
            exportStatus === 'done'
              ? '#047857'
              : exportStatus === 'error'
              ? '#DC2626'
              : 'var(--accent-ink)',
          color:
            exportStatus === 'done' || exportStatus === 'error'
              ? '#FFFFFF'
              : 'var(--accent-ink)',
        }}
      >
        {exportStatus === 'done' ? (
          <>
            <Check className="w-3.5 h-3.5" />
            <span>PNG exportado</span>
          </>
        ) : exportStatus === 'error' ? (
          <span>Erro ao exportar</span>
        ) : (
          <>
            <Download className="w-3.5 h-3.5" />
            <span>{exportStatus === 'busy' ? 'A gerar PNG…' : 'Exportar PNG'}</span>
          </>
        )}
      </button>
    </div>
  );
};
