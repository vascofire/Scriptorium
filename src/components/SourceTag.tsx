import { useUiLocale } from '../contexts/UiLocaleContext';
import type { SourceRef } from '../types/editor';

/**
 * Mostra a fonte documentada de uma regra/modelo e, quando ainda não foi
 * confirmada no original, um selo «a confirmar» (regra de rigor do plano:
 * nada entra como verificado sem confirmação na fonte).
 */
export function SourceTag({ src, prefix = '' }: { src: SourceRef; prefix?: string }) {
  const { pick } = useUiLocale();
  const pending = src.status !== 'verificado';
  return (
    <>
      {prefix}
      {src.citation}
      {pending && (
        <span
          className="ml-1 rounded px-1 py-[1px] text-[12px] font-semibold uppercase tracking-wide"
          style={{ background: '#FEF3C7', color: '#92400E' }}
          title={pick('Fonte ainda não confirmada no original', 'Source not yet confirmed in primary edition')}
        >
          {pick('a confirmar', 'to verify')}
        </span>
      )}
    </>
  );
}
