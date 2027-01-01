export interface Message {
  id: string;
  text: string;
  isUser: boolean;
  timestamp: Date;
}

export interface AIProvider {
  name: string;
  apiKey: string;
  model: string;
  enabled: boolean;
  baseUrl?: string;
}

export interface AppSettings {
  version: number;
  audioEnabled: boolean;
  aiProvider: 'netlify' | 'local' | 'localAdvanced' | 'openai' | 'deepseek' | 'google' | 'openrouter' | 'nvidia';
  localAdvanced: AIProvider;
  openai: AIProvider;
  deepseek: AIProvider;
  google: AIProvider;
  openrouter: AIProvider;
  nvidia: AIProvider;
}

export interface APIResponse {
  success: boolean;
  message: string;
  error?: string;
}
