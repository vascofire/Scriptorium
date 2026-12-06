import type { DiagnosticIssue, OrthographyMode, WritingAnalysisReport } from '../types/editor';

export interface OrthographyRulePair {
  id: string;
  ao90: string;
  preAo90: string;
  note: string;
}

/**
 * Curated high-frequency pairs contrasting Acordo Ortográfico de 1990 (AO90)
 * against traditional pre-AO90 European Portuguese spelling.
 */
export const ORTHOGRAPHY_PAIRS: OrthographyRulePair[] = [
  { id: 'acao', ao90: 'ação', preAo90: 'acção', note: 'Consoante muda "c" antes de "ç".' },
  { id: 'acoes', ao90: 'ações', preAo90: 'acções', note: 'Consoante muda "c" antes de "ç".' },
  { id: 'atual', ao90: 'atual', preAo90: 'actual', note: 'Consoante muda "c" antes de "t".' },
  { id: 'atuais', ao90: 'atuais', preAo90: 'actuais', note: 'Consoante muda "c" antes de "t".' },
  { id: 'atualmente', ao90: 'atualmente', preAo90: 'actualmente', note: 'Consoante muda "c" antes de "t".' },
  { id: 'direcao', ao90: 'direção', preAo90: 'direcção', note: 'Consoante muda "c" antes de "ç".' },
  { id: 'objetivo', ao90: 'objetivo', preAo90: 'objectivo', note: 'Consoante muda "c" antes de "t".' },
  { id: 'objetivos', ao90: 'objetivos', preAo90: 'objectivos', note: 'Consoante muda "c" antes de "t".' },
  { id: 'projeto', ao90: 'projeto', preAo90: 'projecto', note: 'Consoante muda "c" antes de "t".' },
  { id: 'projetos', ao90: 'projetos', preAo90: 'projectos', note: 'Consoante muda "c" antes de "t".' },
  { id: 'correto', ao90: 'correto', preAo90: 'correcto', note: 'Consoante muda "c" antes de "t".' },
  { id: 'correta', ao90: 'correta', preAo90: 'correcta', note: 'Consoante muda "c" antes de "t".' },
  { id: 'efetivo', ao90: 'efetivo', preAo90: 'efectivo', note: 'Consoante muda "c" antes de "t".' },
  { id: 'efetiva', ao90: 'efetiva', preAo90: 'efectiva', note: 'Consoante muda "c" antes de "t".' },
  { id: 'otimo', ao90: 'ótimo', preAo90: 'óptimo', note: 'Consoante muda "p" antes de "t".' },
  { id: 'otima', ao90: 'ótima', preAo90: 'óptima', note: 'Consoante muda "p" antes de "t".' },
  { id: 'adotar', ao90: 'adotar', preAo90: 'adoptar', note: 'Consoante muda "p" antes de "t".' },
  { id: 'adotado', ao90: 'adotado', preAo90: 'adoptado', note: 'Consoante muda "p" antes de "t".' },
  { id: 'conceito-fato', ao90: 'fato', preAo90: 'facto', note: 'Em pt-PT mantém-se "facto" em ambos, porém alguns compostos variam; verifique contexto.' },
  { id: 'eletrico', ao90: 'elétrico', preAo90: 'eléctrico', note: 'Consoante muda "c" antes de "t".' },
  { id: 'secao', ao90: 'seção', preAo90: 'secção', note: 'Nota: em pt-PT usa-se "secção" mesmo sob o AO90 (mantém "c" articulado).' },
  { id: 'concecao', ao90: 'conceção', preAo90: 'concepção', note: 'Consoante muda "p" antes de "ç".' },
  { id: 'excecao', ao90: 'exceção', preAo90: 'excepção', note: 'Consoante muda "p" antes de "ç".' },
  { id: 'construcao', ao90: 'produção', preAo90: 'producção', note: 'Grafia normalizada.' },
  { id: 'leitura-leem', ao90: 'leem', preAo90: 'lêem', note: 'Supressão do acento circunflexo nos hiatos "ee" (AO90).' },
  { id: 'leitura-veem', ao90: 'veem', preAo90: 'vêem', note: 'Supressão do acento circunflexo nos hiatos "ee" (AO90).' },
  { id: 'ideia', ao90: 'ideia', preAo90: 'idéia', note: 'Ditongos abertos "ei"/"oi" em paroxítonas.' },
  { id: 'para', ao90: 'para', preAo90: 'pára', note: 'Supressão de acento diferencial na forma verbal (AO90).' },
];

// Exclude pairs whose pt-PT rule doesn't swap strictly between AO90 & pre-AO90 automatically
const STRICT_SWAP_PAIRS = ORTHOGRAPHY_PAIRS.filter(
  (p) => !['conceito-fato', 'secao', 'construcao', 'para'].includes(p.id)
);

export function checkOrthographyConsistency(
  paragraphs: string[],
  mode: OrthographyMode
): DiagnosticIssue[] {
  const issues: DiagnosticIssue[] = [];
  let seq = 1;

  paragraphs.forEach((pText, pIdx) => {
    for (const pair of STRICT_SWAP_PAIRS) {
      const unexpected = mode === 'ao90' ? pair.preAo90 : pair.ao90;
      const expected = mode === 'ao90' ? pair.ao90 : pair.preAo90;
      const rx = new RegExp(`\\b${unexpected}\\b`, 'i');
      const m = pText.match(rx);
      if (m) {
        issues.push({
          id: `ort-${seq++}`,
          category: 'gramatica',
          severity: 'warning',
          ruleRef:
            mode === 'ao90'
              ? 'Acordo Ortográfico 1990 (AO90)'
              : 'Norma Tradicional Pré-AO90 (pt-PT)',
          title: `Grafia incompatível com o perfil ${mode === 'ao90' ? 'Pós-Acordo (AO90)' : 'Pré-Acordo'}: "${m[0]}"`,
          detail: `${pair.note} Para este projeto está selecionada a forma "${expected}".`,
          excerpt: m[0],
          paragraphIndex: pIdx,
          fixAction: {
            label: `Converter para "${expected}"`,
            find: m[0],
            replace: expected,
          },
        });
      }
    }
  });

  return issues;
}

export function mergeOrthographyIssues(
  report: WritingAnalysisReport,
  paragraphs: string[],
  mode: OrthographyMode
): WritingAnalysisReport {
  const ortIssues = checkOrthographyConsistency(paragraphs, mode);
  if (ortIssues.length === 0) return report;
  return {
    ...report,
    issues: [...report.issues, ...ortIssues],
  };
}
