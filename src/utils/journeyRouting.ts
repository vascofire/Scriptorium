import type { CrossInsight } from './crossReasoning';
import type { JourneyStationId } from './journeyEngine';

export type AssistantTab = 'planejar' | 'live' | 'citacoes' | 'revisao';
export type PlanningSubTab = 'fases' | 'bussola' | 'ideias' | '20q' | 'esquemas';
export type LiveSubTab = 'coach' | 'argumentar' | 'conectivos';
export type ReviewSubTab = 'revisao' | 'guia';

export function mapLegacyTabToStation(
  activeTab: AssistantTab,
  planningSubTab: PlanningSubTab,
  reviewSubTab: ReviewSubTab
): JourneyStationId {
  if (activeTab === 'citacoes') return 'leituras';
  if (activeTab === 'live') return 'estacao-4';
  if (activeTab === 'revisao') {
    return reviewSubTab === 'guia' ? 'estacao-6' : 'estacao-5';
  }
  // planejar
  if (planningSubTab === 'bussola') return 'estacao-2';
  if (planningSubTab === 'esquemas') return 'estacao-3';
  if (planningSubTab === 'ideias' || planningSubTab === '20q') return 'estacao-1';
  return 'estacao-0';
}

export function mapInsightToStation(insight: CrossInsight): JourneyStationId {
  const { target } = insight;
  if (target.tab === 'citacoes') return 'leituras';
  if (target.tab === 'live') return 'estacao-4';
  if (target.tab === 'revisao') {
    return target.reviewSub === 'guia' || target.jurySub === 'banca'
      ? 'estacao-6'
      : 'estacao-5';
  }
  if (target.planningSub === 'bussola') {
    return target.focusField === 'objective' || target.focusField === 'hypothesis'
      ? 'estacao-2'
      : 'estacao-1';
  }
  if (target.planningSub === 'esquemas') return 'estacao-3';
  if (target.planningSub === 'ideias' || target.planningSub === '20q') return 'estacao-1';
  return 'estacao-0';
}

export function mapMentorStageToStation(stage: string): JourneyStationId {
  switch (stage) {
    case 'descoberta':
    case 'tema':
    case 'pergunta':
      return 'estacao-1';
    case 'objetivos':
    case 'hipotese':
      return 'estacao-2';
    case 'metodo':
    case 'esqueleto':
    case 'estrutura':
      return 'estacao-3';
    case 'redacao':
      return 'estacao-4';
    case 'revisao':
      return 'estacao-5';
    case 'defesa':
    case 'entrega':
      return 'estacao-6';
    default:
      return 'estacao-4';
  }
}
