import fs from 'fs/promises';
import path from 'path';
import type { AppSettings, LLMProviderConfig } from '@worktrace/shared';
import { config } from '../config.js';

const DEFAULT_SETTINGS: AppSettings = {
  defaultProvider: null,
  providers: [],
  language: 'zh',
  theme: 'light',
};

export class SettingsService {
  private filePath: string;

  constructor() {
    this.filePath = path.join(config.dataDir, 'settings.json');
  }

  async getSettings(): Promise<AppSettings> {
    try {
      const raw = await fs.readFile(this.filePath, 'utf-8');
      return JSON.parse(raw) as AppSettings;
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
        return { ...DEFAULT_SETTINGS, providers: [] };
      }
      throw err;
    }
  }

  async saveSettings(settings: AppSettings): Promise<void> {
    const dir = path.dirname(this.filePath);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(this.filePath, JSON.stringify(settings, null, 2), 'utf-8');
  }

  async getProviders(): Promise<LLMProviderConfig[]> {
    const settings = await this.getSettings();
    return settings.providers;
  }

  async getProvider(name: string): Promise<LLMProviderConfig | undefined> {
    const providers = await this.getProviders();
    return providers.find((p) => p.name === name);
  }

  async addProvider(config: LLMProviderConfig): Promise<void> {
    const settings = await this.getSettings();
    settings.providers.push(config);
    if (!settings.defaultProvider) {
      settings.defaultProvider = config.name;
    }
    await this.saveSettings(settings);
  }

  async updateProvider(
    name: string,
    updates: Partial<Omit<LLMProviderConfig, 'name'>>,
  ): Promise<LLMProviderConfig | undefined> {
    const settings = await this.getSettings();
    const index = settings.providers.findIndex((p) => p.name === name);
    if (index === -1) return undefined;

    settings.providers[index] = { ...settings.providers[index], ...updates };
    await this.saveSettings(settings);
    return settings.providers[index];
  }

  async deleteProvider(name: string): Promise<boolean> {
    const settings = await this.getSettings();
    const index = settings.providers.findIndex((p) => p.name === name);
    if (index === -1) return false;

    settings.providers.splice(index, 1);
    if (settings.defaultProvider === name) {
      settings.defaultProvider = null;
    }
    await this.saveSettings(settings);
    return true;
  }

  async setDefaultProvider(name: string): Promise<boolean> {
    const settings = await this.getSettings();
    const provider = settings.providers.find((p) => p.name === name);
    if (!provider) return false;

    settings.defaultProvider = name;
    await this.saveSettings(settings);
    return true;
  }

  async getDefaultProviderConfig(): Promise<LLMProviderConfig | null> {
    const settings = await this.getSettings();
    if (!settings.defaultProvider) return null;
    return settings.providers.find((p) => p.name === settings.defaultProvider) ?? null;
  }

  getMaskedProviders(providers: LLMProviderConfig[]): LLMProviderConfig[] {
    return providers.map((p) => ({
      ...p,
      apiKey: this.maskApiKey(p.apiKey),
    }));
  }

  private maskApiKey(key: string): string {
    if (key.length <= 8) return '****';
    return key.slice(0, 4) + '...' + key.slice(-4);
  }
}
