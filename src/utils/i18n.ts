import type { UiLocale } from '../types/editor';

export const UI_STRINGS: Record<
  UiLocale,
  {
    appTitle: string;
    menuFile: string;
    menuEdit: string;
    menuFormat: string;
    menuView: string;
    menuTools: string;
    menuAssistant: string;
    save: string;
    exportDocx: string;
    profilesAndCover: string;
    equationEditor: string;
    chartBuilder: string;
    insertCitation: string;
    tabPlan: string;
    tabLive: string;
    tabCitations: string;
    tabReviewJury: string;
    tabReference: string;
    modeLabel: string;
    orthographyAo90: string;
    orthographyPreAo90: string;
  }
> = {
  pt: {
    appTitle: 'Scriptorium',
    menuFile: 'Arquivo',
    menuEdit: 'Editar',
    menuFormat: 'Formatar',
    menuView: 'Ver',
    menuTools: 'Ferramentas',
    menuAssistant: 'Assistente',
    save: 'Guardar',
    exportDocx: 'Exportar DOCX',
    profilesAndCover: 'Norma, Perfil & Capa',
    equationEditor: 'Editor de Equações',
    chartBuilder: 'Gráficos & Eixo Numérico',
    insertCitation: 'Inserir Citação',
    tabPlan: 'Planejar',
    tabLive: 'Ao Vivo',
    tabCitations: 'Citações',
    tabReviewJury: 'Banca',
    tabReference: 'Referência',
    modeLabel: 'Modo',
    orthographyAo90: 'pt-PT · AO90 (ação)',
    orthographyPreAo90: 'pt-PT · Pré-AO90 (acção)',
  },
  en: {
    appTitle: 'Scriptorium',
    menuFile: 'File',
    menuEdit: 'Edit',
    menuFormat: 'Format',
    menuView: 'View',
    menuTools: 'Tools',
    menuAssistant: 'Assistant',
    save: 'Save',
    exportDocx: 'Export DOCX',
    profilesAndCover: 'Standard, Profile & Cover',
    equationEditor: 'Equation Editor',
    chartBuilder: 'Charts & Number Line',
    insertCitation: 'Insert Citation',
    tabPlan: 'Plan',
    tabLive: 'Live Coach',
    tabCitations: 'Citations',
    tabReviewJury: 'Review & Jury',
    tabReference: 'Reference',
    modeLabel: 'Mode',
    orthographyAo90: 'pt-PT · AO90 (ação)',
    orthographyPreAo90: 'pt-PT · Pre-AO90 (acção)',
  },
};

export function t(locale: UiLocale, key: keyof (typeof UI_STRINGS)['pt']): string {
  return UI_STRINGS[locale]?.[key] ?? UI_STRINGS.pt[key];
}
