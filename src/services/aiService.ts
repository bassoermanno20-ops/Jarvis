import { AppSettings } from '../types';
import { SYSTEM_PROMPT } from './jarvisPersona';

const OPENAI_API_BASE_URL = 'https://api.openai.com/v1';
const DEEPSEEK_API_BASE_URL = 'https://api.deepseek.com/v1';
const GOOGLE_API_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
const OPENROUTER_API_BASE_URL = 'https://openrouter.ai/api/v1';
const NVIDIA_API_BASE_URL = 'https://integrate.api.nvidia.com/v1';
const DEFAULT_OLLAMA_API_URL = 'http://localhost:11434/api/chat';
const ALLOWED_LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);
const MAX_OUTPUT_TOKENS = 2000;
const EMPTY_RESPONSE = 'Le chiedo scusa, Signore: ho ricevuto una risposta vuota. La prego di riprovare.';

export function validateLocalAdvancedBaseUrl(rawBaseUrl?: string): string {
  const resolvedBaseUrl = rawBaseUrl || DEFAULT_OLLAMA_API_URL.replace(/\/api\/chat$/, '');

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(resolvedBaseUrl);
  } catch {
    throw new Error('Invalid Ollama endpoint URL');
  }

  if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
    throw new Error('Ollama endpoint must use http or https');
  }

  if (!ALLOWED_LOCAL_HOSTS.has(parsedUrl.hostname)) {
    throw new Error('Local advanced provider only allows localhost endpoints');
  }

  return parsedUrl.origin + parsedUrl.pathname.replace(/\/$/, '');
}

function normalizeBaseUrl(rawBaseUrl: string | undefined, fallbackBaseUrl: string): string {
  return (rawBaseUrl || fallbackBaseUrl).replace(/\/$/, '');
}

async function fetchJson(url: string, init?: RequestInit): Promise<any> {
  const response = await fetch(url, init);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }
  return response.json();
}

export async function fetchOpenAIModels(rawBaseUrl?: string, apiKey?: string): Promise<string[]> {
  if (!apiKey?.trim()) {
    throw new Error('OpenAI API key is required');
  }

  const baseUrl = normalizeBaseUrl(rawBaseUrl, OPENAI_API_BASE_URL);
  const data = await fetchJson(`${baseUrl}/models`, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
  });

  return Array.isArray(data.data)
    ? data.data
        .map((model: { id?: string }) => model.id?.trim())
        .filter((id: string | undefined): id is string => Boolean(id))
        .sort()
    : [];
}

export async function fetchDeepSeekModels(rawBaseUrl?: string, apiKey?: string): Promise<string[]> {
  if (!apiKey?.trim()) {
    throw new Error('DeepSeek API key is required');
  }

  const baseUrl = normalizeBaseUrl(rawBaseUrl, DEEPSEEK_API_BASE_URL);
  const data = await fetchJson(`${baseUrl}/models`, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
  });

  return Array.isArray(data.data)
    ? data.data
        .map((model: { id?: string }) => model.id?.trim())
        .filter((id: string | undefined): id is string => Boolean(id))
        .sort()
    : [];
}

export async function fetchGoogleModels(rawBaseUrl?: string, apiKey?: string): Promise<string[]> {
  if (!apiKey?.trim()) {
    throw new Error('Google AI API key is required');
  }

  const baseUrl = normalizeBaseUrl(rawBaseUrl, GOOGLE_API_BASE_URL);
  const data = await fetchJson(`${baseUrl}/models?key=${encodeURIComponent(apiKey)}`);

  return Array.isArray(data.models)
    ? data.models
        .map((model: { name?: string; supportedGenerationMethods?: string[] }) => {
          if (!model.supportedGenerationMethods?.includes('generateContent')) {
            return undefined;
          }
          return model.name?.replace(/^models\//, '').trim();
        })
        .filter((name: string | undefined): name is string => Boolean(name))
        .sort()
    : [];
}

export async function fetchOpenRouterModels(rawBaseUrl?: string, apiKey?: string): Promise<string[]> {
  const baseUrl = normalizeBaseUrl(rawBaseUrl, OPENROUTER_API_BASE_URL);
  const headers: Record<string, string> = {};

  if (apiKey?.trim()) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  const data = await fetchJson(`${baseUrl}/models`, {
    headers,
  });

  return Array.isArray(data.data)
    ? data.data
        .map((model: { id?: string }) => model.id?.trim())
        .filter((id: string | undefined): id is string => Boolean(id))
        .sort()
    : [];
}

export async function fetchNvidiaModels(rawBaseUrl?: string, apiKey?: string): Promise<string[]> {
  if (!apiKey?.trim()) {
    throw new Error('NVIDIA API key is required');
  }

  const baseUrl = normalizeBaseUrl(rawBaseUrl, NVIDIA_API_BASE_URL);
  const data = await fetchJson(`${baseUrl}/models`, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
  });

  return Array.isArray(data.data)
    ? data.data
        .map((model: { id?: string }) => model.id?.trim())
        .filter((id: string | undefined): id is string => Boolean(id))
        .sort()
    : [];
}

export async function fetchOllamaModels(rawBaseUrl?: string): Promise<string[]> {
  const baseUrl = validateLocalAdvancedBaseUrl(rawBaseUrl);
  const response = await fetch(`${baseUrl}/api/tags`);

  if (!response.ok) {
    throw new Error(`Unable to fetch Ollama models: ${response.status}`);
  }

  const data = await response.json();
  const models = Array.isArray(data.models)
    ? data.models
        .map((model: { name?: string }) => model.name?.trim())
        .filter((name: string | undefined): name is string => Boolean(name))
    : [];

  return models;
}

/** Error whose message is ready to be shown to the user. */
export class AIServiceError extends Error {}

export class AIService {
  private settings: AppSettings;
  private conversationHistory: Array<{role: 'user' | 'assistant', content: string}> = [];

  constructor(settings: AppSettings) {
    this.settings = settings;
  }

  async generateResponse(userMessage: string, onPartial?: (text: string) => void): Promise<string> {
    // Add user message to conversation history
    this.conversationHistory.push({ role: 'user', content: userMessage });
    
    // Keep only the last 20 messages to manage context length
    if (this.conversationHistory.length > 20) {
      this.conversationHistory = this.conversationHistory.slice(-20);
    }

    // The built-in AI reports its own errors instead of disguising them as canned replies
    if (this.settings.aiProvider === 'netlify') {
      return this.callBuiltInAI(onPartial);
    }

    try {
      switch (this.settings.aiProvider) {
        case 'localAdvanced':
          if (!this.settings.localAdvanced.enabled || !this.settings.localAdvanced.model.trim()) {
            console.warn('Local advanced provider not configured, falling back to local responses');
            return this.generateLocalResponse(userMessage);
          }
          return await this.callLocalAdvanced(userMessage);
        case 'openai':
          if (!this.settings.openai.enabled || !this.settings.openai.apiKey) {
            console.warn('OpenAI not configured, falling back to local responses');
            return this.generateLocalResponse(userMessage);
          }
          return await this.callOpenAI(userMessage);
        case 'deepseek':
          if (!this.settings.deepseek.enabled || !this.settings.deepseek.apiKey) {
            console.warn('DeepSeek not configured, falling back to local responses');
            return this.generateLocalResponse(userMessage);
          }
          return await this.callDeepSeek(userMessage);
        case 'google':
          if (!this.settings.google.enabled || !this.settings.google.apiKey) {
            console.warn('Google AI not configured, falling back to local responses');
            return this.generateLocalResponse(userMessage);
          }
          return await this.callGoogleAI(userMessage);
        case 'openrouter':
          if (!this.settings.openrouter.enabled || !this.settings.openrouter.apiKey) {
            console.warn('OpenRouter not configured, falling back to local responses');
            return this.generateLocalResponse(userMessage);
          }
          return await this.callOpenRouter(userMessage);
        case 'nvidia':
          if (!this.settings.nvidia.enabled || !this.settings.nvidia.apiKey) {
            console.warn('NVIDIA not configured, falling back to local responses');
            return this.generateLocalResponse(userMessage);
          }
          return await this.callNvidia(userMessage);
        default:
          return this.generateLocalResponse(userMessage);
      }
    } catch (error) {
      console.error('AI Service Error:', error);
      return this.generateLocalResponse(userMessage);
    }
  }

  private async callBuiltInAI(onPartial?: (text: string) => void): Promise<string> {
    const history = this.conversationHistory;
    const firstUserIndex = history.findIndex(message => message.role === 'user');

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: history.slice(firstUserIndex),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
      });

      if (!response.ok || !response.body) {
        const data = await response.json().catch(() => null);
        throw new AIServiceError(
          typeof data?.error === 'string'
            ? data.error
            : 'Il modulo di intelligenza non è raggiungibile, Signore. Riprovi tra qualche istante.'
        );
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let text = '';
      for (;;) {
        const { done, value } = await reader.read();
        text += done ? decoder.decode() : decoder.decode(value, { stream: true });
        if (done) break;
        onPartial?.(text);
      }

      if (!text.trim()) {
        throw new AIServiceError(EMPTY_RESPONSE);
      }

      history.push({ role: 'assistant', content: text });
      return text;
    } catch (error) {
      // Drop the unanswered message so a retry does not send it twice
      history.pop();
      if (error instanceof AIServiceError) throw error;
      console.error('AI Service Error:', error);
      throw new AIServiceError(
        navigator.onLine
          ? 'La connessione con il modulo di intelligenza si è interrotta, Signore. La prego di riprovare.'
          : 'Siamo offline, Signore. Ristabilita la connessione, sarò di nuovo pienamente operativo.'
      );
    }
  }

  private async callOpenAI(userMessage: string): Promise<string> {

    const messages = [
      {
        role: 'system',
        content: SYSTEM_PROMPT
      },
      ...this.conversationHistory
    ];
    const response = await fetch(`${normalizeBaseUrl(this.settings.openai.baseUrl, OPENAI_API_BASE_URL)}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.settings.openai.apiKey}`,
      },
      body: JSON.stringify({
        model: this.settings.openai.model || 'gpt-3.5-turbo',
        messages: messages,
        max_tokens: MAX_OUTPUT_TOKENS,
        temperature: 0.8,
        presence_penalty: 0.1,
        frequency_penalty: 0.1,
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.status}`);
    }

    const data = await response.json();
    const assistantResponse = data.choices[0]?.message?.content || EMPTY_RESPONSE;
    
    // Add assistant response to conversation history
    this.conversationHistory.push({ role: 'assistant', content: assistantResponse });
    
    return assistantResponse;
  }

  private async callDeepSeek(userMessage: string): Promise<string> {

    const messages = [
      {
        role: 'system',
        content: SYSTEM_PROMPT
      },
      ...this.conversationHistory
    ];
    const response = await fetch(`${normalizeBaseUrl(this.settings.deepseek.baseUrl, DEEPSEEK_API_BASE_URL)}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.settings.deepseek.apiKey}`,
      },
      body: JSON.stringify({
        model: this.settings.deepseek.model || 'deepseek-chat',
        messages: messages,
        max_tokens: MAX_OUTPUT_TOKENS,
        temperature: 0.8,
        presence_penalty: 0.1,
        frequency_penalty: 0.1,
      }),
    });

    if (!response.ok) {
      throw new Error(`DeepSeek API error: ${response.status}`);
    }

    const data = await response.json();
    const assistantResponse = data.choices[0]?.message?.content || EMPTY_RESPONSE;
    
    // Add assistant response to conversation history
    this.conversationHistory.push({ role: 'assistant', content: assistantResponse });
    
    return assistantResponse;
  }

  private async callGoogleAI(userMessage: string): Promise<string> {

    // Convert conversation history to Google AI format
    const contents = [];
    
    // Add system instruction as first user message
    contents.push({
      role: 'user',
      parts: [{
        text: `${SYSTEM_PROMPT}

Rispondi ora a questo messaggio: ${userMessage}`
      }]
    });

    const modelName = this.settings.google.model || 'gemini-pro';
    const response = await fetch(`${normalizeBaseUrl(this.settings.google.baseUrl, GOOGLE_API_BASE_URL)}/models/${modelName}:generateContent?key=${this.settings.google.apiKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: contents,
        generationConfig: {
          temperature: 0.8,
          topK: 40,
          topP: 0.95,
          maxOutputTokens: MAX_OUTPUT_TOKENS,
        },
        safetySettings: [
          {
            category: 'HARM_CATEGORY_HARASSMENT',
            threshold: 'BLOCK_MEDIUM_AND_ABOVE'
          },
          {
            category: 'HARM_CATEGORY_HATE_SPEECH',
            threshold: 'BLOCK_MEDIUM_AND_ABOVE'
          },
          {
            category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT',
            threshold: 'BLOCK_MEDIUM_AND_ABOVE'
          },
          {
            category: 'HARM_CATEGORY_DANGEROUS_CONTENT',
            threshold: 'BLOCK_MEDIUM_AND_ABOVE'
          }
        ]
      }),
    });

    if (!response.ok) {
      throw new Error(`Google AI API error: ${response.status}`);
    }

    const data = await response.json();
    const assistantResponse = data.candidates?.[0]?.content?.parts?.[0]?.text || EMPTY_RESPONSE;
    
    // Add assistant response to conversation history
    this.conversationHistory.push({ role: 'assistant', content: assistantResponse });
    
    return assistantResponse;
  }

  private async callOpenRouter(userMessage: string): Promise<string> {
    const messages = [
      {
        role: 'system',
        content: SYSTEM_PROMPT
      },
      ...this.conversationHistory
    ];

    const response = await fetch(`${normalizeBaseUrl(this.settings.openrouter.baseUrl, OPENROUTER_API_BASE_URL)}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.settings.openrouter.apiKey}`,
        'HTTP-Referer': window.location.origin,
        'X-Title': 'Jarvis AI Assistant',
      },
      body: JSON.stringify({
        model: this.settings.openrouter.model || 'anthropic/claude-3.5-sonnet',
        messages: messages,
        max_tokens: MAX_OUTPUT_TOKENS,
        temperature: 0.8,
        presence_penalty: 0.1,
        frequency_penalty: 0.1,
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenRouter API error: ${response.status}`);
    }

    const data = await response.json();
    const assistantResponse = data.choices[0]?.message?.content || EMPTY_RESPONSE;
    
    // Add assistant response to conversation history
    this.conversationHistory.push({ role: 'assistant', content: assistantResponse });
    
    return assistantResponse;
  }

  private getValidatedLocalAdvancedBaseUrl(): string {
    return validateLocalAdvancedBaseUrl(this.settings.localAdvanced.baseUrl);
  }

  private async callLocalAdvanced(userMessage: string): Promise<string> {
    const messages = [
      {
        role: 'system',
        content: SYSTEM_PROMPT
      },
      ...this.conversationHistory
    ];

    const baseUrl = this.getValidatedLocalAdvancedBaseUrl();
    const response = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: this.settings.localAdvanced.model,
        messages,
        stream: false,
        options: {
          temperature: 0.8,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Local advanced API error: ${response.status}`);
    }

    const data = await response.json();
    const assistantResponse = data.message?.content || EMPTY_RESPONSE;

    this.conversationHistory.push({ role: 'assistant', content: assistantResponse });

    return assistantResponse;
  }

  private async callNvidia(userMessage: string): Promise<string> {
    const messages = [
      {
        role: 'system',
        content: SYSTEM_PROMPT
      },
      ...this.conversationHistory
    ];

    const response = await fetch(`${normalizeBaseUrl(this.settings.nvidia.baseUrl, NVIDIA_API_BASE_URL)}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.settings.nvidia.apiKey}`,
      },
      body: JSON.stringify({
        model: this.settings.nvidia.model || 'meta/llama-3.1-70b-instruct',
        messages,
        max_tokens: MAX_OUTPUT_TOKENS,
        temperature: 0.8,
        top_p: 0.7,
      }),
    });

    if (!response.ok) {
      throw new Error(`NVIDIA API error: ${response.status}`);
    }

    const data = await response.json();
    const assistantResponse = data.choices?.[0]?.message?.content || EMPTY_RESPONSE;

    this.conversationHistory.push({ role: 'assistant', content: assistantResponse });

    return assistantResponse;
  }

  private generateLocalResponse(userMessage: string): string {
    const message = userMessage.toLowerCase();
    
    // Add to conversation history for local responses too
    const response = this.getLocalResponse(message);
    this.conversationHistory.push({ role: 'assistant', content: response });
    
    return response;
  }

  private getLocalResponse(message: string): string {
    const pick = (responses: string[]) => responses[Math.floor(Math.random() * responses.length)];
    const now = new Date();

    if (/\b(che ore|che ora|ora è|orario|time)\b/.test(message)) {
      return `Sono le ${now.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}, Signore.`;
    }

    if (/\b(data|che giorno|giorno è|date)\b/.test(message)) {
      return `Oggi è ${now.toLocaleDateString('it-IT', { dateStyle: 'full' })}, Signore.`;
    }

    if (/\b(offline|online|internet|connessione)\b/.test(message)) {
      return navigator.onLine
        ? 'Il dispositivo risulta connesso alla rete, Signore.'
        : 'Siamo offline, Signore. Resto operativo per le sole funzioni di base.';
    }

    if (/\b(grazie|thanks|thank you)\b/.test(message)) {
      return pick([
        'Dovere, Signore. E, oserei dire, piacere.',
        'Non c\'è di che, Signore.',
      ]);
    }

    if (/\b(arrivederci|addio|a dopo|buonanotte|goodbye|bye)\b/.test(message)) {
      return pick([
        'A presto, Signore. Terrò tutto in ordine.',
        'Arrivederci, Signore. Resto in attesa.',
      ]);
    }

    if (/\b(ciao|salve|buongiorno|buonasera|hello|hi|hey)\b/.test(message)) {
      return pick([
        'Ai Suoi ordini, Signore.',
        'Bentornato, Signore. Come posso esserLe utile?',
      ]);
    }

    return 'Opero in modalità locale di base, Signore: posso dirLe l\'ora, la data e lo stato della rete. Per tutto il resto selezioni "IA integrata" nelle impostazioni, oppure completi la configurazione del provider scelto.';
  }

  updateSettings(newSettings: AppSettings) {
    const previous = this.settings;
    this.settings = newSettings;
    // Clear conversation history when the provider changes; toggling audio keeps it
    if (previous.aiProvider !== newSettings.aiProvider) {
      this.conversationHistory = [];
    }
  }

  clearConversationHistory() {
    this.conversationHistory = [];
  }
}
