import {
  BUILT_IN_AI_PROVIDERS,
  type AiProviderPreset,
  type AiProviderProtocol,
} from '../data/aiProviders.ts';

export const AI_PREFS_STORAGE_KEY = 'scriptorium-ai-prefs-v1';
export const AI_PREFS_CHANGED_EVENT = 'scriptorium-ai-prefs-changed';

export interface CustomAiProvider {
  id: string;
  name: string;
  protocol: AiProviderProtocol;
  baseUrl: string;
  apiKeyEnvVar: string;
  requiresKey: boolean;
  isLocal: boolean;
  defaultModel: string;
  isCustom: true;
}

export type ResolvedAiProvider = (AiProviderPreset & { isCustom: false }) | CustomAiProvider;

export interface AiPreferences {
  activeProviderId: string;
  selectedModelByProvider: Record<string, string>;
  customProviders: CustomAiProvider[];
}

export function createDefaultAiPreferences(): AiPreferences {
  return {
    activeProviderId: 'gemini',
    selectedModelByProvider: {
      gemini: 'gemini-helium',
    },
    customProviders: [],
  };
}

const API_KEY_ENV_PATTERN = /^[A-Z][A-Z0-9_]{1,50}_API_KEY$/;

/**
 * Accepts only explicit *_API_KEY variable names so user-defined custom providers
 * cannot read unrelated server environment variables (e.g., DATABASE_URL or secrets).
 */
export function isValidApiKeyEnvVarName(name: string): boolean {
  const trimmed = name.trim();
  if (!trimmed) return true;
  return API_KEY_ENV_PATTERN.test(trimmed);
}

export function normalizeBaseUrl(rawUrl: string): string {
  return rawUrl.trim().replace(/\/+$/, '');
}

export function isLocalhostUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(normalizeBaseUrl(rawUrl));
    const host = parsed.hostname.toLowerCase();
    return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]';
  } catch {
    return false;
  }
}

export interface ProviderValidationResult {
  valid: boolean;
  errorPt?: string;
  errorEn?: string;
}

export function validateCustomProviderDraft(draft: {
  name: string;
  baseUrl: string;
  apiKeyEnvVar: string;
  requiresKey: boolean;
  isLocal: boolean;
}): ProviderValidationResult {
  const name = draft.name.trim();
  if (!name || name.length < 2) {
    return {
      valid: false,
      errorPt: 'Indique um nome com pelo menos 2 caracteres.',
      errorEn: 'Enter a name with at least 2 characters.',
    };
  }

  const normalizedUrl = normalizeBaseUrl(draft.baseUrl);
  let parsed: URL;
  try {
    parsed = new URL(normalizedUrl);
  } catch {
    return {
      valid: false,
      errorPt: 'URL base inválida. Use ex.: https://api.mistral.ai/v1',
      errorEn: 'Invalid base URL. Example: https://api.mistral.ai/v1',
    };
  }

  if (parsed.username || parsed.password) {
    return {
      valid: false,
      errorPt: 'Não inclua credenciais dentro do URL.',
      errorEn: 'Do not embed credentials in the URL.',
    };
  }

  const localHost = isLocalhostUrl(normalizedUrl);
  if (draft.isLocal || localHost) {
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return {
        valid: false,
        errorPt: 'Provedores locais devem usar http:// ou https://.',
        errorEn: 'Local providers must use http:// or https://.',
      };
    }
    if (!localHost && parsed.protocol !== 'https:') {
      return {
        valid: false,
        errorPt: 'Endereços remotos devem usar HTTPS.',
        errorEn: 'Remote endpoints must use HTTPS.',
      };
    }
  } else if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      errorPt: 'Provedores remotos exigem HTTPS (ex.: https://...).',
      errorEn: 'Remote providers require HTTPS (e.g., https://...).',
    };
  }

  const envVar = draft.apiKeyEnvVar.trim();
  if (draft.requiresKey && !envVar) {
    return {
      valid: false,
      errorPt: 'Indique o nome da variável de ambiente (ex.: MISTRAL_API_KEY) ou desative “Exige chave”.',
      errorEn: 'Enter an environment variable name (e.g., MISTRAL_API_KEY) or disable “Requires key”.',
    };
  }

  if (envVar && !isValidApiKeyEnvVarName(envVar)) {
    return {
      valid: false,
      errorPt: 'A variável de ambiente deve estar em MAIÚSCULAS e terminar em _API_KEY (ex.: MISTRAL_API_KEY).',
      errorEn: 'Environment variable must be UPPERCASE and end with _API_KEY (e.g., MISTRAL_API_KEY).',
    };
  }

  return { valid: true };
}

export function slugifyProviderId(name: string): string {
  const base = name
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return `custom-${base || 'provider'}`;
}

export function mergeProvidersWithCustom(customProviders: CustomAiProvider[]): ResolvedAiProvider[] {
  const builtIn: ResolvedAiProvider[] = BUILT_IN_AI_PROVIDERS.map((p) => ({
    ...p,
    isCustom: false,
  }));
  return [...builtIn, ...customProviders];
}

export function resolveActiveProvider(prefs: AiPreferences): ResolvedAiProvider {
  const all = mergeProvidersWithCustom(prefs.customProviders);
  return all.find((p) => p.id === prefs.activeProviderId) || all[0];
}

export function resolveActiveModel(prefs: AiPreferences): string {
  const provider = resolveActiveProvider(prefs);
  const chosen = prefs.selectedModelByProvider[provider.id]?.trim();
  return chosen || provider.defaultModel || '';
}

const NON_TEXT_MODEL_PATTERNS = [
  /embed/i,
  /whisper/i,
  /\btts\b/i,
  /dall-e/i,
  /gpt-image/i,
  /imagen/i,
  /moderation/i,
  /realtime/i,
  /transcribe/i,
  /audio/i,
  /babbage-002/i,
  /davinci-002/i,
  /rerank/i,
  /veo/i,
  /lyria/i,
];

/**
 * Extracts and sorts text/chat-capable model IDs from an OpenAI-compatible `/models` response.
 * Falls back to the unfiltered list if every returned model matched an exclusion heuristic.
 */
export function filterAndSortChatModels(rawIds: string[]): string[] {
  const unique = Array.from(
    new Set(
      rawIds
        .map((id) => (typeof id === 'string' ? id.trim() : ''))
        .filter((id) => id.length > 0 && id.length <= 160)
    )
  ).sort((a, b) => a.localeCompare(b));

  const filtered = unique.filter((id) => !NON_TEXT_MODEL_PATTERNS.some((re) => re.test(id)));
  return filtered.length > 0 ? filtered : unique;
}

export function normalizeCustomProvider(raw: Partial<CustomAiProvider> | null | undefined): CustomAiProvider | null {
  if (!raw || typeof raw !== 'object') return null;
  const name = typeof raw.name === 'string' ? raw.name.trim().slice(0, 60) : '';
  const baseUrl = typeof raw.baseUrl === 'string' ? normalizeBaseUrl(raw.baseUrl).slice(0, 300) : '';
  const apiKeyEnvVar = typeof raw.apiKeyEnvVar === 'string' ? raw.apiKeyEnvVar.trim().toUpperCase().slice(0, 60) : '';
  const requiresKey = typeof raw.requiresKey === 'boolean' ? raw.requiresKey : Boolean(apiKeyEnvVar);
  const isLocal = typeof raw.isLocal === 'boolean' ? raw.isLocal : isLocalhostUrl(baseUrl);
  const validation = validateCustomProviderDraft({ name, baseUrl, apiKeyEnvVar, requiresKey, isLocal });
  if (!validation.valid) return null;

  const id =
    typeof raw.id === 'string' && /^custom-[a-z0-9-]+$/.test(raw.id.trim())
      ? raw.id.trim()
      : slugifyProviderId(name);

  return {
    id,
    name,
    protocol: raw.protocol === 'gemini-native' ? 'gemini-native' : 'openai-compatible',
    baseUrl,
    apiKeyEnvVar,
    requiresKey,
    isLocal,
    defaultModel: typeof raw.defaultModel === 'string' ? raw.defaultModel.trim().slice(0, 120) : '',
    isCustom: true,
  };
}

/**
 * Normalizes AI preferences loaded from localStorage, explicitly discarding any secret/apiKey fields
 * if someone ever injected them manually.
 */
export function normalizeAiPreferences(raw: unknown): AiPreferences {
  const def = createDefaultAiPreferences();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Record<string, unknown>;

  const customListRaw = Array.isArray(obj.customProviders) ? obj.customProviders : [];
  const seenIds = new Set<string>();
  const customProviders: CustomAiProvider[] = [];
  for (const item of customListRaw) {
    const clean = normalizeCustomProvider(item as Partial<CustomAiProvider>);
    if (!clean || seenIds.has(clean.id)) continue;
    seenIds.add(clean.id);
    customProviders.push(clean);
  }

  const all = mergeProvidersWithCustom(customProviders);
  const rawActiveId = typeof obj.activeProviderId === 'string' ? obj.activeProviderId.trim() : '';
  const activeProviderId = all.some((p) => p.id === rawActiveId) ? rawActiveId : def.activeProviderId;

  const selectedModelByProvider: Record<string, string> = {};
  if (obj.selectedModelByProvider && typeof obj.selectedModelByProvider === 'object') {
    for (const [k, v] of Object.entries(obj.selectedModelByProvider as Record<string, unknown>)) {
      if (typeof v === 'string' && v.trim() && v.trim().length <= 160) {
        selectedModelByProvider[k] = v.trim();
      }
    }
  }

  return {
    activeProviderId,
    selectedModelByProvider,
    customProviders,
  };
}

export function loadAiPreferences(): AiPreferences {
  try {
    if (typeof localStorage === 'undefined') return createDefaultAiPreferences();
    const raw = localStorage.getItem(AI_PREFS_STORAGE_KEY);
    if (!raw) return createDefaultAiPreferences();
    return normalizeAiPreferences(JSON.parse(raw));
  } catch {
    return createDefaultAiPreferences();
  }
}

export function saveAiPreferences(prefs: AiPreferences): AiPreferences {
  const clean = normalizeAiPreferences(prefs);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(AI_PREFS_STORAGE_KEY, JSON.stringify(clean));
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(AI_PREFS_CHANGED_EVENT, { detail: clean }));
    }
  } catch {
    // ignore storage quota errors
  }
  return clean;
}
