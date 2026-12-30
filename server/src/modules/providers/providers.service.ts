import { Provider, ProviderCredentials } from '@prisma/client';
import { prisma } from '../../database/prisma';
import { encrypt, decrypt } from '../../security/crypto';
import { providerRegistry } from '../../ai/ProviderRegistry';
import { providerHealthManager } from '../../ai/ProviderHealthManager';
import { AddProviderInput, UpdateProviderInput } from '@rewritebot/shared';
import { NotFoundError, ValidationError, ForbiddenError } from '../../utils/errors';
import { logger } from '../../config/logger';
import { DiagnosticLogger } from '../../utils/diagnostics';
import { freeTierQuotaService } from '../../ai/FreeTierQuotaService';
import { assertSafeProviderUrl } from '../../security/ssrf';

export type SafeProvider = Provider & {
  hasCustomKey?: boolean;
  isManagedFree?: boolean;
};

export class ProvidersService {
  /**
   * Get all providers for a user (migrates any existing managed free tier models; does not auto-provision before checkout)
   */
  async getUserProviders(userId: string): Promise<SafeProvider[]> {
    await freeTierQuotaService.migrateExistingFreeTierProviders(userId);

    const rows = await prisma.provider.findMany({
      where: { userId },
      include: { credentials: { select: { id: true } } },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });

    return rows.map(({ credentials, ...rest }) => {
      const hasCustomKey = Boolean(credentials?.id);
      const isManagedFree = freeTierQuotaService.isManagedFreeRecord(rest, hasCustomKey);
      return {
        ...rest,
        hasCustomKey,
        isManagedFree,
      };
    });
  }

  /**
   * Get a specific provider
   */
  async getProvider(providerId: string, userId: string): Promise<Provider> {
    const provider = await prisma.provider.findUnique({
      where: { id: providerId },
    });

    if (!provider) {
      throw new NotFoundError('Provider');
    }

    if (provider.userId !== userId) {
      throw new ForbiddenError('You do not have access to this provider');
    }

    return provider;
  }

  /**
   * Add a new provider
   */
  async addProvider(userId: string, input: AddProviderInput): Promise<Provider> {
    // Validate provider type exists
    const metadata = providerRegistry.getProviderMetadata(input.type);
    if (!metadata) {
      throw new ValidationError(`Unknown provider type: ${input.type}`);
    }

    // SSRF defense-in-depth on custom base URLs
    await assertSafeProviderUrl(input.baseUrl);

    // Create provider record
    const provider = await prisma.provider.create({
      data: {
        userId,
        name: input.name,
        type: input.type,
        protocol: input.protocol,
        baseUrl: input.baseUrl,
        authenticationType: input.authenticationType,
        modelId: input.modelId,
        isDefault: false,
        connectionStatus: 'not-configured',
        options: input.options || {},
      },
    });

    // Store encrypted credentials if provided
    if (input.apiKey) {
      const { encrypted, iv, tag } = encrypt(input.apiKey);

      await prisma.providerCredentials.create({
        data: {
          providerId: provider.id,
          encryptedApiKey: encrypted,
          encryptionIv: iv,
          encryptionTag: tag,
        },
      });
    }

    // If this is the user's first provider, make it default
    const providerCount = await prisma.provider.count({
      where: { userId },
    });

    if (providerCount === 1) {
      await prisma.provider.update({
        where: { id: provider.id },
        data: { isDefault: true },
      });
      provider.isDefault = true;
    }

    if (input.type === 'cloudflare' && input.apiKey) {
      await prisma.provider.update({
        where: { id: provider.id },
        data: {
          options: {
            ...((provider.options as Record<string, unknown>) || {}),
            hasCustomKey: true,
            managedFree: false,
          },
        },
      });
    }

    logger.info(`User ${userId} added provider: ${provider.name} (${provider.type})`);

    return provider;
  }

  /**
   * Update a provider
   */
  async updateProvider(
    providerId: string,
    userId: string,
    input: UpdateProviderInput
  ): Promise<Provider> {
    // Check ownership
    await this.getProvider(providerId, userId);

    // SSRF defense-in-depth on custom base URL updates
    await assertSafeProviderUrl(input.baseUrl);

    // If setting as default, unset other defaults
    if (input.isDefault === true) {
      await prisma.provider.updateMany({
        where: {
          userId,
          isDefault: true,
        },
        data: {
          isDefault: false,
        },
      });
    }

    // Handle API key update
    let clearedManagedFree = false;
    if (input.apiKey !== undefined && input.apiKey !== '') {
      const { encrypted, iv, tag } = encrypt(input.apiKey);
      clearedManagedFree = true;

      await prisma.providerCredentials.upsert({
        where: { providerId },
        create: {
          providerId,
          encryptedApiKey: encrypted,
          encryptionIv: iv,
          encryptionTag: tag,
        },
        update: {
          encryptedApiKey: encrypted,
          encryptionIv: iv,
          encryptionTag: tag,
        },
      });
    }

    const existingOptions = (await this.getProvider(providerId, userId)).options as Record<string, unknown> | null;
    const mergedOptions =
      input.options || clearedManagedFree
        ? {
            ...(existingOptions || {}),
            ...(input.options || {}),
            ...(clearedManagedFree ? { hasCustomKey: true, managedFree: false } : {}),
          }
        : undefined;

    // Update provider
    const provider = await prisma.provider.update({
      where: { id: providerId },
      data: {
        name: input.name,
        baseUrl: input.baseUrl !== undefined ? (input.baseUrl || null) : undefined,
        authenticationType: input.authenticationType,
        modelId: input.modelId,
        isDefault: input.isDefault,
        options: mergedOptions as any,
      },
    });

    // Remove from runtime registry to force re-creation with new config
    if (providerRegistry.hasProvider(providerId)) {
      providerRegistry.removeProvider(providerId);
    }

    logger.info(`User ${userId} updated provider: ${provider.name}`);

    return provider;
  }

  /**
   * Delete a provider
   */
  async deleteProvider(providerId: string, userId: string): Promise<void> {
    // Check ownership
    const provider = await this.getProvider(providerId, userId);

    // Delete associated records first so foreign key constraints are never violated
    await prisma.providerCredentials.deleteMany({
      where: { providerId },
    });

    await prisma.historyEvent.deleteMany({
      where: { providerId },
    });

    await prisma.documentVersion.deleteMany({
      where: { providerId },
    });

    // Delete provider
    await prisma.provider.delete({
      where: { id: providerId },
    });

    // Remove from runtime registry
    if (providerRegistry.hasProvider(providerId)) {
      providerRegistry.removeProvider(providerId);
    }

    // Reset health
    await providerHealthManager.resetHealth(providerId);

    // If this was the default, set another as default
    if (provider.isDefault) {
      const remaining = await prisma.provider.findFirst({
        where: { userId },
        orderBy: { createdAt: 'asc' },
      });

      if (remaining) {
        await prisma.provider.update({
          where: { id: remaining.id },
          data: { isDefault: true },
        });
      }
    }

    logger.info(`User ${userId} deleted provider: ${provider.name}`);
  }

  /**
   * Test provider connection
   */
  async testConnection(providerId: string, userId: string): Promise<{
    success: boolean;
    status: string;
    message: string;
    latency?: number;
    modelsAvailable?: boolean;
  }> {
    // Check ownership
    const provider = await this.getProvider(providerId, userId);

    try {
      // Get or create provider instance
      const providerInstance = await this.getOrCreateProviderInstance(provider);

      // Test connection
      const result = await providerInstance.testConnection();

      // Update connection status
      const status = result.success ? 'connected' : 'failed';
      await prisma.provider.update({
        where: { id: providerId },
        data: {
          connectionStatus: status,
          lastTested: new Date(),
        },
      });

      // Record health
      if (result.success && result.latency) {
        await providerHealthManager.recordSuccess(providerId, result.latency);
      } else if (!result.success) {
        await providerHealthManager.recordFailure(providerId, result.error || 'Connection failed');
      }

      return {
        success: result.success,
        status,
        message: result.success ? 'Connection successful' : result.error || 'Connection failed',
        latency: result.latency,
        modelsAvailable: result.modelsAvailable,
      };
    } catch (error) {
      // Update status to failed
      await prisma.provider.update({
        where: { id: providerId },
        data: {
          connectionStatus: 'failed',
          lastTested: new Date(),
        },
      });

      const message = error instanceof Error ? error.message : 'Connection test failed';
      await providerHealthManager.recordFailure(providerId, message);

      return {
        success: false,
        status: 'failed',
        message,
      };
    }
  }

  /**
   * Get available models for a provider
   */
  async getProviderModels(providerId: string, userId: string) {
    // Check ownership
    const provider = await this.getProvider(providerId, userId);

    try {
      // Get or create provider instance
      const providerInstance = await this.getOrCreateProviderInstance(provider);

      // List models
      const models = await providerInstance.listModels();

      return models;
    } catch (error) {
      logger.error(`Failed to list models for provider ${providerId}:`, error);
      return [];
    }
  }

  /**
   * Get provider metadata for all supported types
   */
  getProviderTypes() {
    return providerRegistry.getAllMetadata();
  }

  /**
   * Test provider with actual text generation
   * This validates that the provider can generate AI responses
   */
  async testGeneration(providerId: string, userId: string): Promise<{
    success: boolean;
    generatedText?: string;
    latency?: number;
    error?: string;
  }> {
    // Check ownership
    const provider = await this.getProvider(providerId, userId);

    try {
      // Get or create provider instance
      const providerInstance = await this.getOrCreateProviderInstance(provider);

      // Test with a simple generation request
      const testRequest = {
        text: 'Hello, world!',
        mode: 'standard' as const,
        language: 'en',
        synonymLevel: 2,
        frozenTerms: [],
        providerId: provider.id,
        modelId: provider.modelId || '',
        userId,
        options: {
          maxTokens: 50,
          timeout: 15000,
        },
      };

      const startTime = Date.now();
      const response = await providerInstance.generate(testRequest);
      const latency = Date.now() - startTime;

      // Validate response
      if (!response.text || response.text.trim().length === 0) {
        throw new Error('Provider returned empty response');
      }

      logger.info(`Test generation successful for provider ${providerId}: ${latency}ms`);

      return {
        success: true,
        generatedText: response.text,
        latency,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Generation test failed';
      logger.error(`Test generation failed for provider ${providerId}:`, error);

      return {
        success: false,
        error: message,
      };
    }
  }

  /**
   * Test provider with actual paraphrase flow
   * This tests the FULL paraphrase pipeline including PromptEngine
   */
  async testParaphrase(providerId: string, userId: string): Promise<{
    success: boolean;
    provider?: string;
    model?: string;
    latency?: number;
    outputLength?: number;
    error?: string;
    requestId?: string;
  }> {
    const requestId = require('crypto').randomUUID();
    const diag = new DiagnosticLogger(requestId);

    try {
      diag.log('PARAPHRASE_TEST_START', { providerId, userId });

      // Check ownership
      const provider = await this.getProvider(providerId, userId);

      // Import AIOrchestrator
      const { aiOrchestrator } = await import('../../ai/AIOrchestrator');

      // Use the SAME pipeline as real paraphrase
      const testRequest = {
        userId,
        text: 'Artificial intelligence is changing modern software development.',
        mode: 'standard' as const,
        language: 'en',
        synonymLevel: 2,
        frozenTerms: [],
        providerId: provider.id,
        modelId: provider.modelId || '',
      };

      diag.log('TEST_REQUEST_CREATED', {
        modelId: provider.modelId,
        textLength: testRequest.text.length,
      });

      const startTime = Date.now();
      const response = await aiOrchestrator.generate(testRequest, requestId);
      const latency = Date.now() - startTime;

      diag.log('TEST_COMPLETE', {
        latency,
        outputLength: response.text.length,
      });

      return {
        success: true,
        provider: response.provider,
        model: response.model,
        latency,
        outputLength: response.text.length,
        requestId,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Paraphrase test failed';
      diag.error('TEST_FAILED', error);

      return {
        success: false,
        error: message,
        requestId,
      };
    }
  }

  /**
   * Get or create a provider instance in the registry
   */
  private async getOrCreateProviderInstance(provider: Provider) {
    // Always invalidate to ensure fresh credentials  
    providerRegistry.removeProvider(provider.id);

    // Get credentials
    const credentials = await prisma.providerCredentials.findUnique({
      where: { providerId: provider.id },
    });

    let apiKey: string | undefined;
    if (credentials?.encryptedApiKey) {
      apiKey = decrypt(
        credentials.encryptedApiKey,
        credentials.encryptionIv!,
        credentials.encryptionTag!
      );
    }

    const providerOpts = (provider.options as Record<string, unknown>) || {};
    const isManagedFree = freeTierQuotaService.isManagedFreeRecord(
      provider,
      Boolean(apiKey)
    );

    // SSRF defense-in-depth before initializing provider HTTP client
    await assertSafeProviderUrl(provider.baseUrl);

    // Create provider instance
    const providerInstance = providerRegistry.createProvider({
      id: provider.id,
      userId: provider.userId,
      type: provider.type,
      name: provider.name,
      baseUrl: provider.baseUrl || undefined,
      apiKey,
      modelId: provider.modelId || undefined,
      options: {
        ...providerOpts,
        managedFree: isManagedFree,
      },
    });

    return providerInstance;
  }
}
