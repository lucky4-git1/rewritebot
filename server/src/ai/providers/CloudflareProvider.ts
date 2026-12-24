import { Model } from '@rewritebot/shared';
import { ProviderConfig, ProviderMetadata, ConnectionTestResult } from '../types';
import { GenericOpenAIProvider } from './GenericOpenAIProvider';
import { config as appConfig } from '../../config';
import { ProviderCredentialError } from '../../utils/errors';

const CURATED_CLOUDFLARE_MODELS: Array<{ id: string; name: string; contextWindow: number }> = [
  { id: '@cf/qwen/qwen3-30b-a3b-fp8', name: 'Qwen3 30B MoE (Recommended)', contextWindow: 32768 },
  { id: '@cf/meta/llama-3.3-70b-instruct-fp8-fast', name: 'Llama 3.3 70B Instruct', contextWindow: 24576 },
  { id: '@cf/meta/llama-3.1-8b-instruct-fp8-fast', name: 'Llama 3.1 8B Instruct', contextWindow: 32768 },
  { id: '@cf/meta/llama-3.2-3b-instruct', name: 'Llama 3.2 3B Instruct', contextWindow: 32768 },
  { id: '@cf/qwen/qwq-32b', name: 'QwQ 32B', contextWindow: 24576 },
];

/**
 * Cloudflare Workers AI provider (OpenAI-compatible endpoint)
 * Supports both user-supplied credentials and server-managed built-in Free Tier credentials.
 */
export class CloudflareProvider extends GenericOpenAIProvider {
  constructor(config: ProviderConfig) {
    const resolvedBaseUrl =
      config.baseUrl ||
      (appConfig.cloudflare.accountId
        ? `https://api.cloudflare.com/client/v4/accounts/${appConfig.cloudflare.accountId}/ai/v1`
        : undefined);

    const resolvedApiKey = config.apiKey || appConfig.cloudflare.apiToken || undefined;

    if (!resolvedBaseUrl) {
      throw new ProviderCredentialError(
        'Cloudflare Workers AI requires an Account ID (set Base URL or configure CLOUDFLARE_ACCOUNT_ID on the server).'
      );
    }

    if (!resolvedApiKey) {
      throw new ProviderCredentialError(
        'Cloudflare Workers AI requires an API token (provide your token or configure CLOUDFLARE_API_TOKEN on the server).'
      );
    }

    super({
      ...config,
      baseUrl: resolvedBaseUrl,
      apiKey: resolvedApiKey,
    });
  }

  protected requiresApiKey(): boolean {
    return true;
  }

  protected getDefaultModel(): string {
    return this.modelId || appConfig.cloudflare.defaultModel || '@cf/qwen/qwen3-30b-a3b-fp8';
  }

  async testConnection(): Promise<ConnectionTestResult> {
    try {
      const [_, latency] = await this.measureLatency(async () => {
        await this.openai.chat.completions.create({
          model: this.getDefaultModel(),
          messages: [{ role: 'user', content: 'Hi' }],
          max_tokens: 5,
          temperature: 0,
        });
      });

      return {
        success: true,
        latency,
        modelsAvailable: true,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Cloudflare Workers AI connection test failed',
      };
    }
  }

  async listModels(): Promise<Model[]> {
    return CURATED_CLOUDFLARE_MODELS.map((m) => ({
      providerId: this.id,
      modelId: m.id,
      displayName: m.name,
      contextWindow: m.contextWindow,
      capabilities: this.getCapabilities(),
      streamingSupported: true,
      visionSupported: false,
      structuredOutputSupported: false,
    }));
  }
}

export function createCloudflareProvider(config: ProviderConfig): CloudflareProvider {
  return new CloudflareProvider(config);
}

export const cloudflareMetadata: ProviderMetadata = {
  type: 'cloudflare',
  name: 'Cloudflare Workers AI',
  protocol: 'openai',
  defaultBaseUrl: 'https://api.cloudflare.com/client/v4/accounts/<ACCOUNT_ID>/ai/v1',
  documentationUrl: 'https://developers.cloudflare.com/workers-ai/',
  requiresApiKey: true,
  supportsLocalhost: false,
  capabilities: ['chat', 'streaming'],
};
