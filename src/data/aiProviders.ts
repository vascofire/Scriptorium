export type AiProviderProtocol = 'gemini-native' | 'openai-compatible';

export interface AiProviderPreset {
  id: string;
  name: string;
  protocol: AiProviderProtocol;
  baseUrl: string;
  apiKeyEnvVar: string;
  requiresKey: boolean;
  isLocal: boolean;
  defaultModel: string;
  suggestedModels: string[];
  descriptionPt: string;
  descriptionEn: string;
  docsUrl: string;
}

export const BUILT_IN_AI_PROVIDERS: AiProviderPreset[] = [
  {
    id: 'gemini',
    name: 'Google Gemini',
    protocol: 'gemini-native',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    apiKeyEnvVar: 'GEMINI_API_KEY',
    requiresKey: true,
    isLocal: false,
    defaultModel: 'gemini-helium',
    suggestedModels: ['gemini-helium', 'gemini-4-hydrogen'],
    descriptionPt: 'Fornecedor padrão no servidor via SDK nativo (também compatível com OpenAI).',
    descriptionEn: 'Default server provider via native SDK (also OpenAI-compatible).',
    docsUrl: 'https://ai.google.dev/gemini-api/docs',
  },
  {
    id: 'openai',
    name: 'OpenAI',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.openai.com/v1',
    apiKeyEnvVar: 'OPENAI_API_KEY',
    requiresKey: true,
    isLocal: false,
    defaultModel: 'gpt-4o-mini',
    suggestedModels: ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-4o'],
    descriptionPt: 'API oficial da OpenAI (GPT). Requer OPENAI_API_KEY no servidor.',
    descriptionEn: 'Official OpenAI API (GPT). Requires OPENAI_API_KEY on the server.',
    docsUrl: 'https://platform.openai.com/docs/api-reference',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.deepseek.com/v1',
    apiKeyEnvVar: 'DEEPSEEK_API_KEY',
    requiresKey: true,
    isLocal: false,
    defaultModel: 'deepseek-chat',
    suggestedModels: ['deepseek-chat', 'deepseek-reasoner'],
    descriptionPt: 'API DeepSeek no formato OpenAI-compatible. Requer DEEPSEEK_API_KEY.',
    descriptionEn: 'DeepSeek API in OpenAI-compatible format. Requires DEEPSEEK_API_KEY.',
    docsUrl: 'https://api-docs.deepseek.com/',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    protocol: 'openai-compatible',
    baseUrl: 'https://openrouter.ai/api/v1',
    apiKeyEnvVar: 'OPENROUTER_API_KEY',
    requiresKey: true,
    isLocal: false,
    defaultModel: 'openai/gpt-4o-mini',
    suggestedModels: ['openai/gpt-4o-mini', 'anthropic/claude-3.5-sonnet', 'deepseek/deepseek-chat'],
    descriptionPt: 'Gateway unificado para dezenas de fornecedores com uma única chave.',
    descriptionEn: 'Unified gateway for dozens of providers through one key.',
    docsUrl: 'https://openrouter.ai/docs',
  },
  {
    id: 'groq',
    name: 'Groq',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.groq.com/openai/v1',
    apiKeyEnvVar: 'GROQ_API_KEY',
    requiresKey: true,
    isLocal: false,
    defaultModel: 'llama-3.3-70b-versatile',
    suggestedModels: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'],
    descriptionPt: 'Inferência ultrarrápida compatível com OpenAI (Llama, Mixtral, etc.).',
    descriptionEn: 'Fast OpenAI-compatible inference (Llama, Mixtral, etc.).',
    docsUrl: 'https://console.groq.com/docs/openai',
  },
  {
    id: 'ollama',
    name: 'Ollama (Local)',
    protocol: 'openai-compatible',
    baseUrl: 'http://localhost:11434/v1',
    apiKeyEnvVar: '',
    requiresKey: false,
    isLocal: true,
    defaultModel: 'llama3.2',
    suggestedModels: ['llama3.2', 'qwen2.5', 'mistral'],
    descriptionPt: 'Modelos gratuitos no seu próprio computador (ideal para a versão desktop).',
    descriptionEn: 'Free models running on your own machine (ideal for desktop mode).',
    docsUrl: 'https://github.com/ollama/ollama/blob/main/docs/openai.md',
  },
  {
    id: 'lmstudio',
    name: 'LM Studio (Local)',
    protocol: 'openai-compatible',
    baseUrl: 'http://localhost:1234/v1',
    apiKeyEnvVar: '',
    requiresKey: false,
    isLocal: true,
    defaultModel: 'local-model',
    suggestedModels: [],
    descriptionPt: 'Servidor local OpenAI-compatible do LM Studio (sem API Key).',
    descriptionEn: 'LM Studio local OpenAI-compatible server (no API key required).',
    docsUrl: 'https://lmstudio.ai/docs/api/openai-api',
  },
];
