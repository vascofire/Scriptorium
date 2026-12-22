import type { AcademicPhaseId, WorkModeId } from '../types/editor';

export interface AcademicModeThresholds {
  modeId: WorkModeId;
  isLongAcademic: boolean;
  minTotalWords: number;
  skeletonMaxWords: number;
  recommendedRefsMin: number;
  minChapterWordsDefault: number;
  minCitationsForReadyChapter: number;
  minWordsByPhase: Record<AcademicPhaseId, number>;
  minCitationsByPhase: Record<AcademicPhaseId, number>;
}

const LONG_ACADEMIC_MODES = new Set<WorkModeId>([
  'monografia',
  'dissertacao',
  'tese',
  'tese-artigos',
]);

export function getAcademicModeThresholds(modeId: WorkModeId): AcademicModeThresholds {
  switch (modeId) {
    case 'monografia':
      return {
        modeId,
        isLongAcademic: true,
        minTotalWords: 6000,
        skeletonMaxWords: 900,
        recommendedRefsMin: 15,
        minChapterWordsDefault: 300,
        minCitationsForReadyChapter: 2,
        minWordsByPhase: {
          introducao: 350,
          referencial: 1200,
          metodologia: 400,
          resultados: 800,
          discussao: 500,
          conclusao: 250,
        },
        minCitationsByPhase: {
          introducao: 1,
          referencial: 5,
          metodologia: 2,
          resultados: 1,
          discussao: 2,
          conclusao: 0,
        },
      };
    case 'dissertacao':
      return {
        modeId,
        isLongAcademic: true,
        minTotalWords: 15000,
        skeletonMaxWords: 1800,
        recommendedRefsMin: 30,
        minChapterWordsDefault: 500,
        minCitationsForReadyChapter: 4,
        minWordsByPhase: {
          introducao: 600,
          referencial: 2500,
          metodologia: 800,
          resultados: 1500,
          discussao: 1000,
          conclusao: 400,
        },
        minCitationsByPhase: {
          introducao: 2,
          referencial: 10,
          metodologia: 3,
          resultados: 2,
          discussao: 4,
          conclusao: 0,
        },
      };
    case 'tese':
    case 'tese-artigos':
      return {
        modeId,
        isLongAcademic: true,
        minTotalWords: 30000,
        skeletonMaxWords: 3000,
        recommendedRefsMin: 50,
        minChapterWordsDefault: 800,
        minCitationsForReadyChapter: 6,
        minWordsByPhase: {
          introducao: 1000,
          referencial: 5000,
          metodologia: 1200,
          resultados: 3000,
          discussao: 2000,
          conclusao: 600,
        },
        minCitationsByPhase: {
          introducao: 3,
          referencial: 18,
          metodologia: 4,
          resultados: 3,
          discussao: 6,
          conclusao: 0,
        },
      };
    case 'artigo-cientifico':
    case 'relato-caso':
    case 'protocolo-revisao':
    case 'relatorio-tecnico':
      return {
        modeId,
        isLongAcademic: false,
        minTotalWords: 2500,
        skeletonMaxWords: 500,
        recommendedRefsMin: 12,
        minChapterWordsDefault: 200,
        minCitationsForReadyChapter: 2,
        minWordsByPhase: {
          introducao: 250,
          referencial: 500,
          metodologia: 250,
          resultados: 400,
          discussao: 350,
          conclusao: 180,
        },
        minCitationsByPhase: {
          introducao: 2,
          referencial: 5,
          metodologia: 1,
          resultados: 0,
          discussao: 2,
          conclusao: 0,
        },
      };
    case 'resumo-expandido':
      return {
        modeId,
        isLongAcademic: false,
        minTotalWords: 800,
        skeletonMaxWords: 200,
        recommendedRefsMin: 5,
        minChapterWordsDefault: 120,
        minCitationsForReadyChapter: 1,
        minWordsByPhase: {
          introducao: 150,
          referencial: 200,
          metodologia: 150,
          resultados: 200,
          discussao: 150,
          conclusao: 100,
        },
        minCitationsByPhase: {
          introducao: 1,
          referencial: 2,
          metodologia: 1,
          resultados: 0,
          discussao: 1,
          conclusao: 0,
        },
      };
    case 'projeto-pesquisa':
      return {
        modeId,
        isLongAcademic: false,
        minTotalWords: 1500,
        skeletonMaxWords: 350,
        recommendedRefsMin: 8,
        minChapterWordsDefault: 150,
        minCitationsForReadyChapter: 1,
        minWordsByPhase: {
          introducao: 200,
          referencial: 400,
          metodologia: 250,
          resultados: 0,
          discussao: 0,
          conclusao: 100,
        },
        minCitationsByPhase: {
          introducao: 1,
          referencial: 4,
          metodologia: 1,
          resultados: 0,
          discussao: 0,
          conclusao: 0,
        },
      };
    default:
      return {
        modeId,
        isLongAcademic: LONG_ACADEMIC_MODES.has(modeId),
        minTotalWords: 800,
        skeletonMaxWords: 200,
        recommendedRefsMin: 0,
        minChapterWordsDefault: 80,
        minCitationsForReadyChapter: 1,
        minWordsByPhase: {
          introducao: 80,
          referencial: 120,
          metodologia: 80,
          resultados: 100,
          discussao: 80,
          conclusao: 80,
        },
        minCitationsByPhase: {
          introducao: 0,
          referencial: 1,
          metodologia: 0,
          resultados: 0,
          discussao: 0,
          conclusao: 0,
        },
      };
  }
}

export function isManuscriptSkeleton(wordCount: number, modeId: WorkModeId): boolean {
  const th = getAcademicModeThresholds(modeId);
  return wordCount < th.skeletonMaxWords;
}
