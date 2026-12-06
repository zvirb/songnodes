
import { APIKey, APIKeyRequirement, AIProvider, AIKeyConfig, AIKeyValidationResult } from '../types';
import { API_BASE_URL } from '../lib/apiBase';

const STORAGE_KEY_AI_CONFIG = 'songnodes_ai_key_config';

export const fetchRequirements = async (): Promise<APIKeyRequirement[]> => {
  const response = await fetch(`${API_BASE_URL}/api/v1/api-keys/requirements`);
  if (!response.ok) {
    throw new Error('Failed to fetch API key requirements');
  }
  return response.json();
};

export const fetchExistingKeys = async (): Promise<APIKey[]> => {
  const response = await fetch(`${API_BASE_URL}/api/v1/api-keys`);
  if (!response.ok) {
    throw new Error('Failed to fetch existing API keys');
  }
  return response.json();
};

export const saveKey = async (serviceName: string, keyName: string, keyValue: string): Promise<APIKey> => {
  const response = await fetch(`${API_BASE_URL}/api/v1/api-keys`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      service_name: serviceName,
      key_name: keyName,
      key_value: keyValue,
    }),
  });
  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.detail || 'Failed to save API key');
  }
  return response.json();
};

export const testKey = async (serviceName: string, keyName: string): Promise<any> => {
  const response = await fetch(`${API_BASE_URL}/api/v1/api-keys/test`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      service_name: serviceName,
      key_name: keyName,
    }),
  });
  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.detail || 'Test failed');
  }
  return response.json();
};

export const deleteKey = async (serviceName: string, keyName: string): Promise<void> => {
  const response = await fetch(`${API_BASE_URL}/api/v1/api-keys/${serviceName}/${keyName}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.detail || 'Failed to delete key');
  }
};


export const validateKeyFormat = (provider: AIProvider, key: string): { valid: boolean; message?: string } => {
  const trimmed = key.trim();
  if (!trimmed) {
    return { valid: false, message: 'Key cannot be empty.' };
  }

  switch (provider) {
    case 'claude':
      if (!trimmed.startsWith('sk-ant-')) {
        return { valid: false, message: 'Claude API key should start with "sk-ant-".' };
      }
      if (trimmed.length < 20) {
        return { valid: false, message: 'Claude API key is too short.' };
      }
      return { valid: true };

    case 'openai':
      if (!trimmed.startsWith('sk-')) {
        return { valid: false, message: 'OpenAI API key should start with "sk-".' };
      }
      if (trimmed.length < 20) {
        return { valid: false, message: 'OpenAI API key is too short.' };
      }
      return { valid: true };

    case 'gemini':
      if (!trimmed.startsWith('AIza')) {
        return { valid: false, message: 'Google Gemini API key should start with "AIza".' };
      }
      if (trimmed.length < 20) {
        return { valid: false, message: 'Gemini API key is too short.' };
      }
      return { valid: true };

    default:
      return { valid: false, message: 'Provider missing or not supported.' };
  }
};

export const getMaskedKey = (key?: string): string | null => {
  if (!key) return null;
  const trimmed = key.trim();
  if (trimmed.length <= 8) return '••••••••';
  const prefix = trimmed.slice(0, 4);
  const suffix = trimmed.slice(-4);
  return `${prefix}…${suffix}`;
};

// See ADR-056: AI keys stay server-side matching ai_proxy.py service/key names; browser stores masked values only
export const AI_KEY_SERVICE: Record<AIProvider, string> = {
  claude: 'anthropic',
  openai: 'openai',
  gemini: 'google',
};
export const AI_KEY_NAME = 'api_key';

const AI_PROVIDERS: AIProvider[] = ['claude', 'openai', 'gemini'];
const RAW_KEY_PREFIXES = ['songnodes_key_', 'ai_key_', 'apiKey_'];
const STORAGE_KEY_AI_MIGRATED = 'songnodes_ai_keys_server_v1';

const defaultAIKeyConfig = (): AIKeyConfig => ({
  preferredProvider: 'claude',
  claudeStatus: 'unconfigured',
  openaiStatus: 'unconfigured',
  geminiStatus: 'unconfigured',
});

// See ADR-056: purge legacy raw AI keys from localStorage on read
const purgeRawAIKeys = (config: AIKeyConfig): AIKeyConfig => {
  const cleaned: AIKeyConfig = { ...config };
  for (const provider of AI_PROVIDERS) {
    const keyProp = `${provider}ApiKey` as const;
    if (cleaned[keyProp]) {
      delete cleaned[keyProp];
      cleaned[`${provider}Status`] = 'unconfigured';
    }
    for (const prefix of RAW_KEY_PREFIXES) {
      localStorage.removeItem(`${prefix}${provider}`);
    }
  }
  return cleaned;
};

export const getAIKeyConfig = (): AIKeyConfig => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_AI_CONFIG);
    let config: AIKeyConfig = raw ? JSON.parse(raw) : defaultAIKeyConfig();
    if (!localStorage.getItem(STORAGE_KEY_AI_MIGRATED)) {
      config = purgeRawAIKeys(config);
      if (raw) localStorage.setItem(STORAGE_KEY_AI_CONFIG, JSON.stringify(config));
      localStorage.setItem(STORAGE_KEY_AI_MIGRATED, '1');
    }
    return config;
  } catch (e) {
    console.error('Failed to read AI key config from localStorage:', e);
  }
  return defaultAIKeyConfig();
};

export const saveAIKeyConfig = (config: AIKeyConfig): void => {
  try {
    localStorage.setItem(STORAGE_KEY_AI_CONFIG, JSON.stringify(config));
  } catch (e) {
    console.error('Failed to save AI key config to localStorage:', e);
  }
};

export const saveAIKey = async (provider: AIProvider, key: string): Promise<AIKeyConfig> => {
  const formatCheck = validateKeyFormat(provider, key);
  if (!formatCheck.valid) {
    throw new Error(formatCheck.message || 'Invalid key format.');
  }

  const saved = await saveKey(AI_KEY_SERVICE[provider], AI_KEY_NAME, key.trim());

  const updated: AIKeyConfig = {
    ...getAIKeyConfig(),
    [`${provider}ApiKey`]: saved.masked_value || '****',
    [`${provider}Status`]: saved.is_valid === false ? 'invalid' : 'valid',
  };
  saveAIKeyConfig(updated);
  return updated;
};

export const clearAIKey = async (provider: AIProvider): Promise<AIKeyConfig> => {
  await deleteKey(AI_KEY_SERVICE[provider], AI_KEY_NAME);

  const updated: AIKeyConfig = { ...getAIKeyConfig() };
  delete updated[`${provider}ApiKey` as const];
  updated[`${provider}Status` as const] = 'unconfigured';
  saveAIKeyConfig(updated);
  return updated;
};

// See ADR-056: validateAIKey format-checks locally but always tests the server-stored key
export const validateAIKey = async (provider: AIProvider, key?: string): Promise<AIKeyValidationResult> => {
  const testedAt = new Date().toISOString();
  const config = getAIKeyConfig();
  const statusProp = `${provider}Status` as const;

  if (key) {
    const formatCheck = validateKeyFormat(provider, key);
    if (!formatCheck.valid) {
      saveAIKeyConfig({ ...config, [statusProp]: 'invalid' });
      return { ok: false, message: formatCheck.message, testedAt };
    }
  }

  try {
    const res = await testKey(AI_KEY_SERVICE[provider], AI_KEY_NAME);
    const isOk = !!res.valid;
    saveAIKeyConfig({
      ...config,
      [statusProp]: isOk ? 'valid' : 'invalid',
      lastTestedAt: { ...config.lastTestedAt, [provider]: testedAt },
    });
    return {
      ok: isOk,
      message: res.message || (isOk ? 'Key works.' : 'Key test failed.'),
      testedAt,
    };
  } catch (e) {
    return {
      ok: false,
      message: e instanceof Error ? e.message : 'Could not test the key.',
      testedAt,
    };
  }
};

export const getPreferredAIProvider = (): AIProvider => {
  return getAIKeyConfig().preferredProvider || 'claude';
};

export const setPreferredAIProvider = (provider: AIProvider): AIKeyConfig => {
  const current = getAIKeyConfig();
  const updated: AIKeyConfig = {
    ...current,
    preferredProvider: provider,
  };
  saveAIKeyConfig(updated);
  return updated;
};
