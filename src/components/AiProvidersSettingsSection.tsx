import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  CircleSlash,
  Info,
  Pencil,
  Plus,
  RefreshCw,
  Server,
  Trash2,
} from 'lucide-react';
import { BUILT_IN_AI_PROVIDERS, type AiProviderProtocol } from '../data/aiProviders';
import type { UiLocale } from '../types/editor';
import {
  createDefaultAiPreferences,
  loadAiPreferences,
  mergeProvidersWithCustom,
  normalizeBaseUrl,
  resolveActiveModel,
  resolveActiveProvider,
  saveAiPreferences,
  slugifyProviderId,
  validateCustomProviderDraft,
  type AiPreferences,
  type CustomAiProvider,
  type ResolvedAiProvider,
} from '../utils/aiProviders';
import { pickLocale } from '../utils/i18n';

interface ServerProviderStatus {
  id: string;
  configured: boolean;
  localProxyEnabled: boolean;
}

interface AiProvidersSettingsSectionProps {
  effectiveLocale: UiLocale;
  onNotify?: (msg: string) => void;
}

interface CustomDraftState {
  editingId: string | null;
  name: string;
  baseUrl: string;
  protocol: AiProviderProtocol;
  apiKeyEnvVar: string;
  requiresKey: boolean;
  isLocal: boolean;
  defaultModel: string;
}

const EMPTY_DRAFT: CustomDraftState = {
  editingId: null,
  name: '',
  baseUrl: '',
  protocol: 'openai-compatible',
  apiKeyEnvVar: '',
  requiresKey: true,
  isLocal: false,
  defaultModel: '',
};

export const AiProvidersSettingsSection: React.FC<AiProvidersSettingsSectionProps> = ({
  effectiveLocale,
  onNotify,
}) => {
  const pick = <T,>(pt: T, en: T): T => pickLocale(effectiveLocale, pt, en);
  const [prefs, setPrefs] = useState<AiPreferences>(() => loadAiPreferences());
  const [serverStatuses, setServerStatuses] = useState<Record<string, ServerProviderStatus>>({});
  const [localProxyEnabled, setLocalProxyEnabled] = useState(false);
  const [statusLoading, setStatusLoading] = useState(true);

  const [loadedModelsByProvider, setLoadedModelsByProvider] = useState<Record<string, string[]>>({});
  const [loadingModels, setLoadingModels] = useState(false);
  const [modelsFeedback, setModelsFeedback] = useState<{
    tone: 'ok' | 'warn' | 'info';
    message: string;
  } | null>(null);

  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customDraft, setCustomDraft] = useState<CustomDraftState>(EMPTY_DRAFT);
  const [customError, setCustomError] = useState<string | null>(null);

  const allProviders = useMemo(
    () => mergeProvidersWithCustom(prefs.customProviders),
    [prefs.customProviders]
  );
  const activeProvider = useMemo(() => resolveActiveProvider(prefs), [prefs]);
  const activeModel = useMemo(() => resolveActiveModel(prefs), [prefs]);

  const fetchServerStatuses = useCallback(async () => {
    setStatusLoading(true);
    try {
      const res = await fetch('/api/ai/providers');
      if (!res.ok) return;
      const data = (await res.json()) as {
        providers?: ServerProviderStatus[];
        localProxyEnabled?: boolean;
      };
      const map: Record<string, ServerProviderStatus> = {};
      for (const p of data.providers || []) {
        map[p.id] = p;
      }
      setServerStatuses(map);
      setLocalProxyEnabled(Boolean(data.localProxyEnabled));
    } catch {
      // Keep graceful offline display
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchServerStatuses();
  }, [fetchServerStatuses]);

  const persistPrefs = (next: AiPreferences) => {
    const saved = saveAiPreferences(next);
    setPrefs(saved);
  };

  const getStatusLabel = (provider: ResolvedAiProvider): { ready: boolean; label: string } => {
    if (provider.isCustom) {
      if (provider.isLocal) {
        return localProxyEnabled
          ? { ready: true, label: pick('Local ativo', 'Local ready') }
          : { ready: false, label: pick('Local desativado', 'Local disabled') };
      }
      if (!provider.requiresKey) {
        return { ready: true, label: pick('Sem chave', 'No key') };
      }
      return {
        ready: false,
        label: provider.apiKeyEnvVar || pick('Via .env', 'Via .env'),
      };
    }

    const st = serverStatuses[provider.id];
    if (!st) {
      return { ready: false, label: statusLoading ? '…' : 'Offline' };
    }
    if (st.configured) {
      return {
        ready: true,
        label: provider.isLocal ? pick('Local ativo', 'Local ready') : pick('Pronto', 'Ready'),
      };
    }
    return {
      ready: false,
      label: provider.isLocal ? pick('Local desativado', 'Local disabled') : pick('Chave em falta', 'Key missing'),
    };
  };

  const handleSelectProvider = (providerId: string) => {
    const target = allProviders.find((p) => p.id === providerId);
    if (!target) return;
    const existingModel = prefs.selectedModelByProvider[providerId];
    const next: AiPreferences = {
      ...prefs,
      activeProviderId: providerId,
      selectedModelByProvider: {
        ...prefs.selectedModelByProvider,
        ...(existingModel ? {} : target.defaultModel ? { [providerId]: target.defaultModel } : {}),
      },
    };
    persistPrefs(next);
    setModelsFeedback(null);
    onNotify?.(
      pick(
        `Provedor ativo alterado para ${target.name}.`,
        `Active provider switched to ${target.name}.`
      )
    );
  };

  const handleModelChange = (modelId: string) => {
    persistPrefs({
      ...prefs,
      selectedModelByProvider: {
        ...prefs.selectedModelByProvider,
        [activeProvider.id]: modelId,
      },
    });
  };

  const handleLoadModels = async () => {
    setLoadingModels(true);
    setModelsFeedback(null);
    try {
      const res = await fetch('/api/ai/models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerId: activeProvider.id,
          baseUrl: activeProvider.baseUrl,
          protocol: activeProvider.protocol,
          apiKeyEnvVar: activeProvider.apiKeyEnvVar,
          requiresKey: activeProvider.requiresKey,
          isLocal: activeProvider.isLocal,
        }),
      });
      const data = (await res.json()) as {
        models?: string[];
        source?: 'live' | 'preset';
        message?: string;
      };
      const models = Array.isArray(data?.models) ? data.models : [];
      if (models.length > 0) {
        setLoadedModelsByProvider((prev) => ({
          ...prev,
          [activeProvider.id]: models,
        }));
        if (!prefs.selectedModelByProvider[activeProvider.id]) {
          handleModelChange(models[0]);
        }
      }
      if (!res.ok) {
        setModelsFeedback({
          tone: 'warn',
          message:
            data?.message ||
            pick(
              'Não foi possível carregar modelos deste provedor. Pode indicar o modelo manualmente.',
              'Could not load models from this provider. You can enter a model ID manually.'
            ),
        });
        return;
      }
      setModelsFeedback({
        tone: 'ok',
        message:
          data.source === 'live'
            ? pick(
                `${models.length} modelo(s) carregado(s) diretamente do provedor.`,
                `${models.length} model(s) loaded live from the provider.`
              )
            : pick(
                `${models.length} modelo(s) sugerido(s) pelo preset do servidor.`,
                `${models.length} model(s) suggested from the server preset.`
              ),
      });
    } catch {
      setModelsFeedback({
        tone: 'warn',
        message: pick(
          'Sem ligação ao servidor local para consultar modelos.',
          'Unable to reach the local server to query models.'
        ),
      });
    } finally {
      setLoadingModels(false);
    }
  };

  const presetSuggestedModels = useMemo(() => {
    if (activeProvider.isCustom) return [];
    const built = BUILT_IN_AI_PROVIDERS.find((p) => p.id === activeProvider.id);
    return built?.suggestedModels || [];
  }, [activeProvider]);

  const availableModels = useMemo(() => {
    const live = loadedModelsByProvider[activeProvider.id] || [];
    const merged = Array.from(
      new Set([
        ...live,
        ...presetSuggestedModels,
        ...(activeModel ? [activeModel] : []),
      ])
    ).filter(Boolean);
    return merged;
  }, [loadedModelsByProvider, activeProvider.id, presetSuggestedModels, activeModel]);

  const handleOpenNewCustom = () => {
    setCustomDraft(EMPTY_DRAFT);
    setCustomError(null);
    setShowCustomForm(true);
  };

  const handleEditCustom = (provider: CustomAiProvider) => {
    setCustomDraft({
      editingId: provider.id,
      name: provider.name,
      baseUrl: provider.baseUrl,
      protocol: provider.protocol,
      apiKeyEnvVar: provider.apiKeyEnvVar,
      requiresKey: provider.requiresKey,
      isLocal: provider.isLocal,
      defaultModel: provider.defaultModel,
    });
    setCustomError(null);
    setShowCustomForm(true);
  };

  const handleSaveCustom = () => {
    const validation = validateCustomProviderDraft({
      name: customDraft.name,
      baseUrl: customDraft.baseUrl,
      apiKeyEnvVar: customDraft.apiKeyEnvVar,
      requiresKey: customDraft.requiresKey,
      isLocal: customDraft.isLocal,
    });
    if (!validation.valid) {
      setCustomError(pick(validation.errorPt || 'Dados inválidos.', validation.errorEn || 'Invalid values.'));
      return;
    }

    const baseId = customDraft.editingId || slugifyProviderId(customDraft.name);
    let finalId = baseId;
    if (!customDraft.editingId && prefs.customProviders.some((p) => p.id === finalId)) {
      let idx = 2;
      while (prefs.customProviders.some((p) => p.id === `${baseId}-${idx}`)) idx += 1;
      finalId = `${baseId}-${idx}`;
    }

    const entry: CustomAiProvider = {
      id: finalId,
      name: customDraft.name.trim(),
      protocol: customDraft.protocol,
      baseUrl: normalizeBaseUrl(customDraft.baseUrl),
      apiKeyEnvVar: customDraft.apiKeyEnvVar.trim().toUpperCase(),
      requiresKey: customDraft.requiresKey,
      isLocal: customDraft.isLocal,
      defaultModel: customDraft.defaultModel.trim(),
      isCustom: true,
    };

    const nextCustom = customDraft.editingId
      ? prefs.customProviders.map((p) => (p.id === customDraft.editingId ? entry : p))
      : [...prefs.customProviders, entry];

    persistPrefs({
      ...prefs,
      activeProviderId: entry.id,
      customProviders: nextCustom,
      selectedModelByProvider: {
        ...prefs.selectedModelByProvider,
        ...(entry.defaultModel ? { [entry.id]: entry.defaultModel } : {}),
      },
    });
    setShowCustomForm(false);
    setCustomError(null);
    setModelsFeedback(null);
    onNotify?.(
      pick(
        `Provedor personalizado “${entry.name}” guardado e selecionado.`,
        `Custom provider “${entry.name}” saved and selected.`
      )
    );
  };

  const handleDeleteCustom = (id: string) => {
    const target = prefs.customProviders.find((p) => p.id === id);
    const remaining = prefs.customProviders.filter((p) => p.id !== id);
    const nextModels = { ...prefs.selectedModelByProvider };
    delete nextModels[id];
    const nextActive = prefs.activeProviderId === id ? 'gemini' : prefs.activeProviderId;
    persistPrefs({
      activeProviderId: nextActive,
      selectedModelByProvider: nextModels,
      customProviders: remaining,
    });
    if (customDraft.editingId === id) {
      setShowCustomForm(false);
    }
    if (target) {
      onNotify?.(
        pick(
          `Provedor “${target.name}” removido.`,
          `Provider “${target.name}” removed.`
        )
      );
    }
  };

  const controlStyle: React.CSSProperties = {
    backgroundColor: 'var(--bg-elevated)',
    borderColor: 'var(--border-hairline)',
    color: 'var(--text-ink)',
  };

  return (
    <div className="space-y-5 text-sm">
      {/* Architecture & Security Notice */}
      <div
        className="rounded-lg border p-3 flex items-start gap-2.5 leading-snug"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <Info className="w-4 h-4 text-[var(--accent-ink)] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1 text-[14px] text-[var(--text-muted)]">
          <p className="font-semibold text-[var(--text-ink)]">
            {pick(
              'Arquitetura OpenAI-compatible segura (Web/Servidor & Desktop)',
              'Secure OpenAI-compatible architecture (Web/Server & Desktop)'
            )}
          </p>
          <p>
            {pick(
              'Neste modo web/servidor as chaves ficam apenas no ficheiro .env do servidor (nunca são pedidas nem guardadas no navegador). Na futura versão desktop, as chaves serão guardadas no cofre seguro do sistema operativo.',
              'In this web/server runtime, API keys live exclusively in the server .env file (never requested or stored in the browser). In the future desktop build, keys will be stored in the OS keychain.'
            )}
          </p>
        </div>
      </div>

      {/* Built-in & Custom Providers Grid */}
      <section className="space-y-2.5">
        <div
          className="pb-1.5 border-b flex items-center justify-between gap-2"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <span className="text-sm font-semibold tracking-wide text-[var(--accent-ink)]">
            {pick('Provedor Ativo (Presets & Personalizados)', 'Active Provider (Presets & Custom)')}
          </span>
          <button
            type="button"
            onClick={handleOpenNewCustom}
            className="px-2.5 py-1 rounded border text-[14px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--accent-ink)',
              color: 'var(--accent-ink)',
            }}
          >
            <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{pick('Novo provedor', 'Add provider')}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {allProviders.map((provider) => {
            const selected = provider.id === activeProvider.id;
            const status = getStatusLabel(provider);
            return (
              <div
                key={provider.id}
                className="rounded-lg border p-2.5 flex flex-col justify-between gap-2 transition-colors"
                style={{
                  backgroundColor: selected ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                  borderColor: selected ? 'var(--accent-ink)' : 'var(--border-hairline)',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleSelectProvider(provider.id)}
                    className="text-left min-w-0 flex-1 cursor-pointer"
                  >
                    <div className="font-semibold text-sm text-[var(--text-ink)] truncate">
                      {provider.name}
                    </div>
                    <div className="font-code text-[13px] text-[var(--text-subtle)] truncate mt-0.5">
                      {provider.baseUrl}
                    </div>
                  </button>
                  <span
                    className="inline-flex items-center gap-1 text-[13px] font-medium whitespace-nowrap shrink-0"
                    style={{
                      color: status.ready ? 'var(--ok-ink)' : 'var(--text-subtle)',
                    }}
                  >
                    {status.ready ? (
                      <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                    ) : (
                      <CircleSlash className="w-3 h-3 shrink-0" aria-hidden="true" />
                    )}
                    <span>{status.label}</span>
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 text-[13px] text-[var(--text-muted)]">
                  <span className="truncate font-code">
                    {provider.isLocal
                      ? pick('Sem chave (ALLOW_LOCAL_AI_PROXY=true)', 'No key (ALLOW_LOCAL_AI_PROXY=true)')
                      : provider.apiKeyEnvVar
                      ? `env: ${provider.apiKeyEnvVar}`
                      : pick('Sem chave obrigatória', 'No key required')}
                  </span>
                  {provider.isCustom && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleEditCustom(provider)}
                        aria-label={pick(`Editar ${provider.name}`, `Edit ${provider.name}`)}
                        className="p-1 rounded hover:bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--accent-ink)] cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCustom(provider.id)}
                        aria-label={pick(`Remover ${provider.name}`, `Remove ${provider.name}`)}
                        className="p-1 rounded hover:bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--danger-ink)] cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Custom Provider Add/Edit Form */}
      {showCustomForm && (
        <section
          className="rounded-lg border p-3.5 space-y-3"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--accent-ink)',
          }}
        >
          <div className="font-semibold text-sm text-[var(--text-ink)]">
            {customDraft.editingId
              ? pick('Editar provedor personalizado', 'Edit custom provider')
              : pick('Adicionar novo provedor (OpenAI-compatible)', 'Add new provider (OpenAI-compatible)')}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="custom-ai-name" className="block text-[14px] font-medium mb-1">
                {pick('Nome do provedor', 'Provider name')}
              </label>
              <input
                id="custom-ai-name"
                type="text"
                value={customDraft.name}
                onChange={(e) => setCustomDraft((d) => ({ ...d, name: e.target.value }))}
                placeholder={pick('Ex.: Mistral AI ou Together', 'E.g.: Mistral AI or Together')}
                className="w-full px-2.5 py-1.5 rounded border text-sm"
                style={controlStyle}
              />
            </div>

            <div>
              <label htmlFor="custom-ai-url" className="block text-[14px] font-medium mb-1">
                {pick('URL base (formato OpenAI)', 'Base URL (OpenAI format)')}
              </label>
              <input
                id="custom-ai-url"
                type="url"
                value={customDraft.baseUrl}
                onChange={(e) => setCustomDraft((d) => ({ ...d, baseUrl: e.target.value }))}
                placeholder="https://api.mistral.ai/v1"
                className="w-full px-2.5 py-1.5 rounded border text-sm font-code"
                style={controlStyle}
              />
            </div>

            <div>
              <label htmlFor="custom-ai-env" className="block text-[14px] font-medium mb-1">
                {pick('Variável .env da chave (servidor)', 'Server .env key variable name')}
              </label>
              <input
                id="custom-ai-env"
                type="text"
                value={customDraft.apiKeyEnvVar}
                onChange={(e) =>
                  setCustomDraft((d) => ({ ...d, apiKeyEnvVar: e.target.value.toUpperCase() }))
                }
                placeholder="MISTRAL_API_KEY"
                className="w-full px-2.5 py-1.5 rounded border text-sm font-code"
                style={controlStyle}
              />
            </div>

            <div>
              <label htmlFor="custom-ai-default-model" className="block text-[14px] font-medium mb-1">
                {pick('Modelo padrão (opcional)', 'Default model (optional)')}
              </label>
              <input
                id="custom-ai-default-model"
                type="text"
                value={customDraft.defaultModel}
                onChange={(e) => setCustomDraft((d) => ({ ...d, defaultModel: e.target.value }))}
                placeholder="mistral-small-latest"
                className="w-full px-2.5 py-1.5 rounded border text-sm font-code"
                style={controlStyle}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[14px]">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={customDraft.requiresKey}
                onChange={(e) => setCustomDraft((d) => ({ ...d, requiresKey: e.target.checked }))}
                className="accent-[var(--accent-ink)]"
              />
              <span>{pick('Exige chave no servidor', 'Requires server API key')}</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={customDraft.isLocal}
                onChange={(e) =>
                  setCustomDraft((d) => ({
                    ...d,
                    isLocal: e.target.checked,
                    requiresKey: e.target.checked ? false : d.requiresKey,
                  }))
                }
                className="accent-[var(--accent-ink)]"
              />
              <span>{pick('Endpoint local (localhost)', 'Local endpoint (localhost)')}</span>
            </label>
          </div>

          {customError && (
            <div
              className="px-2.5 py-1.5 rounded border text-[14px]"
              style={{
                borderColor: 'var(--warn-ink)',
                color: 'var(--warn-ink)',
                backgroundColor: 'var(--bg-elevated)',
              }}
            >
              {customError}
            </div>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowCustomForm(false);
                setCustomError(null);
              }}
              className="px-2.5 py-1 rounded border text-sm cursor-pointer"
              style={controlStyle}
            >
              {pick('Cancelar', 'Cancel')}
            </button>
            <button
              type="button"
              onClick={handleSaveCustom}
              className="px-3 py-1 rounded text-sm font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--accent-ink)',
                color: '#FFFFFF',
              }}
            >
              {pick('Guardar provedor', 'Save provider')}
            </button>
          </div>
        </section>
      )}

      {/* Automatic Model Loading & Selection */}
      <section className="space-y-2.5">
        <div
          className="pb-1.5 border-b flex items-center justify-between gap-2"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <span className="text-sm font-semibold tracking-wide text-[var(--accent-ink)] flex items-center gap-1.5">
            <Server className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {pick('Modelo de', 'Model for')} {activeProvider.name}
            </span>
          </span>
          <button
            type="button"
            disabled={loadingModels}
            onClick={handleLoadModels}
            className="px-2.5 py-1 rounded border text-[14px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-ink)',
            }}
          >
            <RefreshCw
              className={`w-3 h-3 shrink-0 ${loadingModels ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>
              {loadingModels
                ? pick('A carregar…', 'Loading…')
                : pick('Carregar modelos', 'Load models')}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="ai-model-select" className="block text-[14px] font-medium mb-1">
              {pick('Escolher da lista carregada', 'Pick from loaded list')}
            </label>
            <select
              id="ai-model-select"
              value={availableModels.includes(activeModel) ? activeModel : ''}
              onChange={(e) => {
                if (e.target.value) handleModelChange(e.target.value);
              }}
              className="w-full px-2.5 py-1.5 rounded border text-sm font-code cursor-pointer"
              style={controlStyle}
            >
              {availableModels.length === 0 && (
                <option value="">{pick('Clique em “Carregar modelos”', 'Click “Load models”')}</option>
              )}
              {availableModels.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ai-model-manual" className="block text-[14px] font-medium mb-1">
              {pick('Ou escrever ID do modelo manualmente', 'Or enter model ID manually')}
            </label>
            <input
              id="ai-model-manual"
              type="text"
              value={activeModel}
              onChange={(e) => handleModelChange(e.target.value)}
              placeholder={activeProvider.defaultModel || 'gpt-4o-mini'}
              className="w-full px-2.5 py-1.5 rounded border text-sm font-code"
              style={controlStyle}
            />
          </div>
        </div>

        {modelsFeedback && (
          <div
            role="status"
            className="px-2.5 py-1.5 rounded border text-[14px]"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor:
                modelsFeedback.tone === 'ok'
                  ? 'var(--ok-ink)'
                  : modelsFeedback.tone === 'warn'
                  ? 'var(--warn-ink)'
                  : 'var(--border-hairline)',
              color:
                modelsFeedback.tone === 'ok'
                  ? 'var(--ok-ink)'
                  : modelsFeedback.tone === 'warn'
                  ? 'var(--warn-ink)'
                  : 'var(--text-muted)',
            }}
          >
            {modelsFeedback.message}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[13.5px] text-[var(--text-subtle)]">
          <span>
            {pick(
              'As escolhas de provedor e modelo são aplicadas imediatamente aos tutores IA opcionais.',
              'Selected provider and model apply immediately to all optional AI coaches.'
            )}
          </span>
          <button
            type="button"
            onClick={() => {
              const def = createDefaultAiPreferences();
              persistPrefs({
                ...def,
                customProviders: prefs.customProviders,
              });
              setModelsFeedback(null);
              onNotify?.(
                pick(
                  'Provedor padrão restaurado para Google Gemini.',
                  'Default provider restored to Google Gemini.'
                )
              );
            }}
            className="text-[var(--accent-ink)] hover:underline cursor-pointer whitespace-nowrap"
          >
            {pick('Voltar ao padrão (Gemini)', 'Reset to default (Gemini)')}
          </button>
        </div>
      </section>
    </div>
  );
};
