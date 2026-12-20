import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILT_IN_AI_PROVIDERS } from '../data/aiProviders';
import {
  filterAndSortChatModels,
  isValidApiKeyEnvVarName,
  mergeProvidersWithCustom,
  normalizeAiPreferences,
  normalizeCustomProvider,
  resolveActiveModel,
  resolveActiveProvider,
  slugifyProviderId,
  validateCustomProviderDraft,
} from './aiProviders';

test('BUILT_IN_AI_PROVIDERS includes Gemini, OpenAI, DeepSeek, OpenRouter, Groq, Ollama, and LM Studio', () => {
  const ids = BUILT_IN_AI_PROVIDERS.map((p) => p.id);
  for (const required of ['gemini', 'openai', 'deepseek', 'openrouter', 'groq', 'ollama', 'lmstudio']) {
    assert.ok(ids.includes(required), `Missing preset: ${required}`);
  }

  const deepseek = BUILT_IN_AI_PROVIDERS.find((p) => p.id === 'deepseek')!;
  assert.equal(deepseek.protocol, 'openai-compatible');
  assert.equal(deepseek.apiKeyEnvVar, 'DEEPSEEK_API_KEY');
  assert.ok(deepseek.baseUrl.startsWith('https://'));

  const gemini = BUILT_IN_AI_PROVIDERS.find((p) => p.id === 'gemini')!;
  assert.equal(gemini.apiKeyEnvVar, 'GEMINI_API_KEY');

  const ollama = BUILT_IN_AI_PROVIDERS.find((p) => p.id === 'ollama')!;
  assert.equal(ollama.isLocal, true);
  assert.equal(ollama.requiresKey, false);
});

test('isValidApiKeyEnvVarName allows only uppercase *_API_KEY or empty string', () => {
  assert.equal(isValidApiKeyEnvVarName(''), true);
  assert.equal(isValidApiKeyEnvVarName('MISTRAL_API_KEY'), true);
  assert.equal(isValidApiKeyEnvVarName('TOGETHER_AI_API_KEY'), true);
  assert.equal(isValidApiKeyEnvVarName('DATABASE_URL'), false);
  assert.equal(isValidApiKeyEnvVarName('SESSION_SECRET'), false);
  assert.equal(isValidApiKeyEnvVarName('mistral_api_key'), false);
});

test('validateCustomProviderDraft enforces HTTPS for remote URLs and blocks embedded credentials', () => {
  assert.equal(
    validateCustomProviderDraft({
      name: 'Mistral AI',
      baseUrl: 'https://api.mistral.ai/v1',
      apiKeyEnvVar: 'MISTRAL_API_KEY',
      requiresKey: true,
      isLocal: false,
    }).valid,
    true
  );

  assert.equal(
    validateCustomProviderDraft({
      name: 'Insecure Remote',
      baseUrl: 'http://api.example.com/v1',
      apiKeyEnvVar: 'EXAMPLE_API_KEY',
      requiresKey: true,
      isLocal: false,
    }).valid,
    false
  );

  assert.equal(
    validateCustomProviderDraft({
      name: 'Local vLLM',
      baseUrl: 'http://localhost:8000/v1',
      apiKeyEnvVar: '',
      requiresKey: false,
      isLocal: true,
    }).valid,
    true
  );

  assert.equal(
    validateCustomProviderDraft({
      name: 'Bad Creds',
      baseUrl: 'https://user:pass@api.example.com/v1',
      apiKeyEnvVar: 'EXAMPLE_API_KEY',
      requiresKey: true,
      isLocal: false,
    }).valid,
    false
  );

  assert.equal(
    validateCustomProviderDraft({
      name: 'Forbidden Env',
      baseUrl: 'https://api.example.com/v1',
      apiKeyEnvVar: 'DATABASE_URL',
      requiresKey: true,
      isLocal: false,
    }).valid,
    false
  );
});

test('filterAndSortChatModels removes non-text models and deduplicates', () => {
  const models = filterAndSortChatModels([
    'text-embedding-3-small',
    'gpt-4o-mini',
    'whisper-1',
    'gpt-4o',
    'dall-e-3',
    'gpt-4o',
    'deepseek-chat',
  ]);
  assert.deepEqual(models, ['deepseek-chat', 'gpt-4o', 'gpt-4o-mini']);

  // Fallback keeps list if every item looks filtered
  assert.deepEqual(filterAndSortChatModels(['custom-audio-only']), ['custom-audio-only']);
});

test('normalizeAiPreferences merges custom providers cleanly and strips unexpected secret fields', () => {
  const prefs = normalizeAiPreferences({
    activeProviderId: 'custom-mistral',
    apiKey: 'should-never-persist',
    selectedModelByProvider: {
      'custom-mistral': 'mistral-large-latest',
      deepseek: 'deepseek-chat',
    },
    customProviders: [
      {
        id: 'custom-mistral',
        name: 'Mistral',
        baseUrl: 'https://api.mistral.ai/v1/',
        apiKeyEnvVar: 'mistral_api_key',
        requiresKey: true,
        isLocal: false,
        defaultModel: 'mistral-small-latest',
        apiKey: 'should-be-stripped',
      },
      {
        id: 'custom-bad',
        name: 'Bad',
        baseUrl: 'http://evil.example.com/v1',
        apiKeyEnvVar: 'EVIL_API_KEY',
        requiresKey: true,
        isLocal: false,
      },
    ],
  });

  assert.equal('apiKey' in prefs, false);
  assert.equal(prefs.customProviders.length, 1);
  assert.equal(prefs.customProviders[0].baseUrl, 'https://api.mistral.ai/v1');
  assert.equal('apiKey' in prefs.customProviders[0], false);
  assert.equal(prefs.activeProviderId, 'custom-mistral');
  assert.equal(resolveActiveProvider(prefs).name, 'Mistral');
  assert.equal(resolveActiveModel(prefs), 'mistral-large-latest');
  assert.equal(mergeProvidersWithCustom(prefs.customProviders).length, BUILT_IN_AI_PROVIDERS.length + 1);
  assert.equal(slugifyProviderId('Together AI!'), 'custom-together-ai');

  // Invalid custom entry returns null
  assert.equal(normalizeCustomProvider({ name: 'X', baseUrl: 'ftp://bad', apiKeyEnvVar: '' }), null);
});
