import React, { useState } from 'react';
import { ArrowRight, Compass, FileUp, Lightbulb, Lock, Sparkles } from 'lucide-react';
import { DEFAULT_WORK_MODES } from '../../../data/academicCatalog';
import type { AssistantExperienceLevel, ProjectConfig } from '../../../types/editor';
import type { JourneyStationId } from '../../../utils/journeyEngine';
import { getLocalizedWorkMode } from '../../../utils/i18n';
import { useUiLocale } from '../../../contexts/UiLocaleContext';
import { StationShell } from './StationShell';

export type StartChoiceId = 'blank' | 'vague' | 'has-topic';

interface Station0StartProps {
  config: ProjectConfig;
  experienceLevel: AssistantExperienceLevel;
  startChoice: StartChoiceId | null;
  onSelectStartChoice: (choice: StartChoiceId) => void;
  onChangeConfig: (updater: (prev: ProjectConfig) => ProjectConfig) => void;
  onNavigate: (id: JourneyStationId) => void;
  onOpenEvolveModal?: () => void;
  hasEvolutionBackup?: boolean;
  onRestoreOriginalProposal?: () => void;
}

export const Station0Start: React.FC<Station0StartProps> = ({
  config,
  experienceLevel,
  startChoice,
  onSelectStartChoice,
  onChangeConfig,
  onNavigate,
  onOpenEvolveModal,
  hasEvolutionBackup,
  onRestoreOriginalProposal,
}) => {
  const { uiLocale, pick } = useUiLocale();
  const [unlockMode, setUnlockMode] = useState(false);
  const activeModeMeta = DEFAULT_WORK_MODES.find((m) => m.id === config.mode) || DEFAULT_WORK_MODES[0];
  const locMode = getLocalizedWorkMode(uiLocale, activeModeMeta.id, activeModeMeta);

  const choices: Array<{
    id: StartChoiceId;
    title: string;
    desc: string;
    nextStation: JourneyStationId;
    icon: React.ReactNode;
  }> = [
    {
      id: 'blank',
      title: pick('Não tenho tema nem sei por onde começar', 'I have no topic and do not know where to start'),
      desc: pick(
        'Leva-te por perguntas simples para descobrir um bom tema e recortar o problema.',
        'Walks you through simple prompts to pick a realistic topic and problem.'
      ),
      nextStation: 'estacao-1',
      icon: <Lightbulb className="w-4 h-4 text-[var(--accent-ink)] shrink-0 mt-0.5" />,
    },
    {
      id: 'vague',
      title: pick('Tenho uma ideia vaga ou tema amplo', 'I have a broad or vague idea'),
      desc: pick(
        'Ajuda a afunilar o tema, testar viabilidade e transformar em pergunta clara.',
        'Helps narrow the scope, check feasibility, and craft a clear question.'
      ),
      nextStation: 'estacao-1',
      icon: <Compass className="w-4 h-4 text-[var(--accent-ink)] shrink-0 mt-0.5" />,
    },
    {
      id: 'has-topic',
      title: pick('Já tenho tema ou projeto aprovado', 'I already have an approved topic or proposal'),
      desc: pick(
        'Salta direto para rever objetivos, método e organizar os capítulos no editor.',
        'Jump ahead to objectives, methodology, and chapter structure.'
      ),
      nextStation: 'estacao-2',
      icon: <Sparkles className="w-4 h-4 text-[var(--accent-ink)] shrink-0 mt-0.5" />,
    },
  ];

  const isProposal = config.mode === 'projeto-pesquisa';

  return (
    <StationShell
      stationId="estacao-0"
      orderBadge="0"
      title={pick('Ponto de Partida', 'Starting Point')}
      experienceLevel={experienceLevel}
      nextStationId="estacao-1"
      nextLabel={pick('Ir para Tema & Problema', 'Go to Topic & Problem')}
      onNavigate={onNavigate}
    >
      {/* Active Document Mode summary */}
      <div
        className="p-3 rounded-lg border space-y-1.5"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="text-[12px] font-semibold uppercase tracking-wide text-[var(--text-subtle)]">
          {pick('Tipo de trabalho atual', 'Current document type')}
        </div>
        <div className="text-[15px] font-semibold text-[var(--text-ink)]">
          {locMode.name}
        </div>
        <p className="text-[13px] text-[var(--text-muted)] leading-snug">
          {locMode.description}
        </p>
        <div className="pt-1 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-[12px] text-[var(--text-subtle)]">
              <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
              {pick(
                'Definido na criação deste documento',
                'Set when creating this document'
              )}
            </span>
            <button
              type="button"
              onClick={() => setUnlockMode((v) => !v)}
              data-testid="station0-unlock-mode"
              className="text-[12px] font-medium hover:underline cursor-pointer"
              style={{ color: 'var(--accent-ink)' }}
            >
              {unlockMode
                ? pick('Concluir alteração', 'Done')
                : pick('Alterar tipo de trabalho', 'Change document type')}
            </button>
          </div>
          {unlockMode && (
            <select
              id="journeyModeSelect"
              aria-label={pick('Selecionar tipo de trabalho', 'Select document type')}
              value={config.mode}
              onChange={(e) => {
                onChangeConfig((prev) => ({
                  ...prev,
                  mode: e.target.value as ProjectConfig['mode'],
                }));
                setUnlockMode(false);
              }}
              className="w-full px-2 py-1.5 rounded border text-[13px]"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-ink)',
              }}
            >
              {DEFAULT_WORK_MODES.map((m) => (
                <option key={m.id} value={m.id}>
                  {getLocalizedWorkMode(uiLocale, m.id, m).name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Where are you starting from? */}
      <div className="space-y-2">
        <h3 className="text-[14px] font-semibold text-[var(--text-ink)]">
          {pick('Em que ponto estás agora?', 'Where are you starting from right now?')}
        </h3>
        <div className="space-y-2">
          {choices.map((ch) => {
            const active = startChoice === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  onSelectStartChoice(ch.id);
                  onNavigate(ch.nextStation);
                }}
                className="w-full text-left p-3 rounded-lg border flex items-start gap-2.5 cursor-pointer transition-colors hover:bg-[var(--bg-surface)]"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                  borderColor: active ? 'var(--accent-ink)' : 'var(--border-hairline)',
                }}
              >
                {ch.icon}
                <div className="min-w-0 flex-1">
                  <div className="text-[14px] font-semibold text-[var(--text-ink)] leading-snug">
                    {ch.title}
                  </div>
                  <p className="text-[12.5px] text-[var(--text-muted)] leading-snug mt-0.5">
                    {ch.desc}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[var(--text-subtle)] shrink-0 mt-1" />
              </button>
            );
          })}
        </div>
      </div>

      {/* Proposal evolution bridge (kept clean, only shown when relevant) */}
      {(isProposal || hasEvolutionBackup) && (onOpenEvolveModal || onRestoreOriginalProposal) && (
        <div
          className="p-3 rounded-lg border space-y-2"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center gap-1.5 text-[13.5px] font-semibold text-[var(--text-ink)]">
            <FileUp className="w-4 h-4 text-[var(--accent-ink)]" aria-hidden="true" />
            <span>
              {isProposal
                ? pick('Evoluir projeto para Monografia / Dissertação', 'Evolve proposal into Thesis / Monograph')
                : pick('Cópia de segurança do projeto original', 'Backup of original proposal')}
            </span>
          </div>
          {isProposal && onOpenEvolveModal && (
            <>
              <p className="text-[12.5px] text-[var(--text-muted)] leading-snug">
                {pick(
                  'Quando o projeto estiver aprovado, transforma-o no trabalho final sem reescrever nada do zero.',
                  'Once approved, turn your proposal into the final thesis without rewriting from scratch.'
                )}
              </p>
              <button
                type="button"
                onClick={onOpenEvolveModal}
                className="px-2.5 py-1.5 rounded border text-[13px] font-semibold cursor-pointer hover:bg-[var(--bg-elevated)]"
                style={{
                  borderColor: 'var(--accent-ink)',
                  color: 'var(--accent-ink)',
                }}
              >
                {pick('Evoluir projeto agora…', 'Evolve proposal…')}
              </button>
            </>
          )}
          {hasEvolutionBackup && onRestoreOriginalProposal && (
            <button
              type="button"
              onClick={onRestoreOriginalProposal}
              className="text-[12.5px] font-medium hover:underline cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
            >
              {pick('Restaurar projeto de pesquisa original', 'Restore original research proposal')}
            </button>
          )}
        </div>
      )}
    </StationShell>
  );
};
