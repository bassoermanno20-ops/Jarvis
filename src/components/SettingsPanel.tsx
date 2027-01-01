import React, { useEffect, useState } from 'react';
import { X, Eye, EyeOff, Cpu, Zap, Globe, Brain, Network, Bot, Sparkles } from 'lucide-react';
import { AppSettings } from '../types';
import {
  fetchDeepSeekModels,
  fetchGoogleModels,
  fetchNvidiaModels,
  fetchOllamaModels,
  fetchOpenAIModels,
  fetchOpenRouterModels,
} from '../services/aiService';

interface SettingsPanelProps {
  settings: AppSettings;
  onSettingsChange: (settings: AppSettings) => void;
  onClearConversation: () => void;
  onClose: () => void;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  settings,
  onSettingsChange,
  onClearConversation,
  onClose
}) => {
  const [showLocalAdvancedEndpoint, setShowLocalAdvancedEndpoint] = useState(false);
  const [showOpenAIKey, setShowOpenAIKey] = useState(false);
  const [showDeepSeekKey, setShowDeepSeekKey] = useState(false);
  const [showGoogleKey, setShowGoogleKey] = useState(false);
  const [showOpenRouterKey, setShowOpenRouterKey] = useState(false);
  const [showOpenAIBaseUrl, setShowOpenAIBaseUrl] = useState(false);
  const [showDeepSeekBaseUrl, setShowDeepSeekBaseUrl] = useState(false);
  const [showGoogleBaseUrl, setShowGoogleBaseUrl] = useState(false);
  const [showOpenRouterBaseUrl, setShowOpenRouterBaseUrl] = useState(false);
  const [showNvidiaKey, setShowNvidiaKey] = useState(false);
  const [showNvidiaBaseUrl, setShowNvidiaBaseUrl] = useState(false);
  const [tempSettings, setTempSettings] = useState<AppSettings>(settings);
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [isLoadingOllamaModels, setIsLoadingOllamaModels] = useState(false);
  const [ollamaStatus, setOllamaStatus] = useState<string>('');
  const [providerModels, setProviderModels] = useState<Record<'openai' | 'deepseek' | 'google' | 'openrouter' | 'nvidia', string[]>>({
    openai: [],
    deepseek: [],
    google: [],
    openrouter: [],
    nvidia: [],
  });
  const [providerStatus, setProviderStatus] = useState<Record<'openai' | 'deepseek' | 'google' | 'openrouter' | 'nvidia', string>>({
    openai: '',
    deepseek: '',
    google: '',
    openrouter: '',
    nvidia: '',
  });
  const [providerLoading, setProviderLoading] = useState<Record<'openai' | 'deepseek' | 'google' | 'openrouter' | 'nvidia', boolean>>({
    openai: false,
    deepseek: false,
    google: false,
    openrouter: false,
    nvidia: false,
  });

  const handleSave = () => {
    onSettingsChange(tempSettings);
    onClose();
  };

  const detectProviderModels = async (provider: 'openai' | 'deepseek' | 'google' | 'openrouter' | 'nvidia') => {
    setProviderLoading(prev => ({ ...prev, [provider]: true }));

    try {
      const currentProvider = tempSettings[provider];
      const models = await (
        provider === 'openai'
          ? fetchOpenAIModels(currentProvider.baseUrl, currentProvider.apiKey)
          : provider === 'deepseek'
            ? fetchDeepSeekModels(currentProvider.baseUrl, currentProvider.apiKey)
            : provider === 'google'
              ? fetchGoogleModels(currentProvider.baseUrl, currentProvider.apiKey)
              : provider === 'openrouter'
                ? fetchOpenRouterModels(currentProvider.baseUrl, currentProvider.apiKey)
                : fetchNvidiaModels(currentProvider.baseUrl, currentProvider.apiKey)
      );

      setProviderModels(prev => ({ ...prev, [provider]: models }));
      setProviderStatus(prev => ({
        ...prev,
        [provider]: models.length > 0
          ? `Modelli rilevati: ${models.length}.`
          : 'Connessione riuscita, ma nessun modello disponibile.',
      }));
      setTempSettings(prev => ({
        ...prev,
        [provider]: {
          ...prev[provider],
          enabled: true,
          model: prev[provider].model.trim() || models[0] || prev[provider].model,
        },
      }));
    } catch (error) {
      setProviderModels(prev => ({ ...prev, [provider]: [] }));
      setProviderStatus(prev => ({
        ...prev,
        [provider]: error instanceof Error ? error.message : 'Impossibile rilevare i modelli.',
      }));
    } finally {
      setProviderLoading(prev => ({ ...prev, [provider]: false }));
    }
  };

  const detectOllamaModels = async () => {
    setIsLoadingOllamaModels(true);
    try {
      const models = await fetchOllamaModels(tempSettings.localAdvanced.baseUrl);
      setOllamaModels(models);
      if (models.length > 0) {
        setOllamaStatus(`Connessione riuscita. Modelli Ollama rilevati: ${models.length}.`);
        setTempSettings(prev => ({
          ...prev,
          localAdvanced: {
            ...prev.localAdvanced,
            enabled: true,
            model: prev.localAdvanced.model.trim() || models[0],
          },
        }));
      } else {
        setOllamaStatus('Connessione riuscita, ma nessun modello Ollama installato.');
      }
    } catch (error) {
      setOllamaModels([]);
      setOllamaStatus(error instanceof Error ? error.message : 'Impossibile raggiungere Ollama.');
    } finally {
      setIsLoadingOllamaModels(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const loadOllamaModels = async () => {
      try {
        const models = await fetchOllamaModels(tempSettings.localAdvanced.baseUrl);
        if (cancelled) {
          return;
        }

        setOllamaModels(models);
        if (models.length > 0) {
          setOllamaStatus(`Modelli Ollama rilevati: ${models.length}.`);
          setTempSettings(prev => ({
            ...prev,
            localAdvanced: {
              ...prev.localAdvanced,
              enabled: true,
              model: prev.localAdvanced.model.trim() || models[0],
            },
          }));
        } else {
          setOllamaStatus('Ollama è raggiungibile, ma nessun modello è installato.');
        }
      } catch (error) {
        if (!cancelled) {
          setOllamaModels([]);
          setOllamaStatus(error instanceof Error ? error.message : 'Impossibile raggiungere Ollama.');
        }
      } finally {
        if (!cancelled) {
          setIsLoadingOllamaModels(false);
        }
      }
    };

    if (tempSettings.aiProvider === 'localAdvanced') {
      setIsLoadingOllamaModels(true);
      void loadOllamaModels();
    }

    return () => {
      cancelled = true;
    };
  }, [tempSettings.aiProvider, tempSettings.localAdvanced.baseUrl]);

  const updateProvider = (provider: 'localAdvanced' | 'openai' | 'deepseek' | 'google' | 'openrouter' | 'nvidia', field: string, value: string | boolean) => {
    setTempSettings(prev => ({
      ...prev,
      [provider]: {
        ...prev[provider],
        [field]: value
      }
    }));
  };

  const renderBaseUrlField = (
    provider: 'openai' | 'deepseek' | 'google' | 'openrouter' | 'nvidia',
    showValue: boolean,
    setShowValue: React.Dispatch<React.SetStateAction<boolean>>,
    placeholder: string
  ) => (
    <div>
      <label className="block text-sm font-medium mb-2">Indirizzo API</label>
      <div className="relative">
        <input
          type={showValue ? 'text' : 'password'}
          value={tempSettings[provider].baseUrl || ''}
          onChange={(e) => updateProvider(provider, 'baseUrl', e.target.value)}
          disabled={tempSettings.aiProvider !== provider}
          placeholder={placeholder}
          className="w-full bg-black/50 border border-jarvis-blue/30 rounded-lg px-3 py-2 pr-10 text-white placeholder-gray-400 focus:outline-none focus:border-jarvis-blue disabled:opacity-50"
        />
        <button
          type="button"
          onClick={() => setShowValue(!showValue)}
          className="absolute right-2 top-1/2 transform -translate-y-1/2 p-1 hover:bg-jarvis-blue/20 rounded"
        >
          {showValue ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
    </div>
  );

  const renderProviderDetection = (provider: 'openai' | 'deepseek' | 'google' | 'openrouter' | 'nvidia') => (
    <div>
      <button
        type="button"
        onClick={() => void detectProviderModels(provider)}
        disabled={tempSettings.aiProvider !== provider || providerLoading[provider]}
        className="w-full bg-jarvis-blue/20 hover:bg-jarvis-blue/30 disabled:opacity-50 disabled:cursor-not-allowed text-white py-2 rounded-lg transition-colors"
      >
        {providerLoading[provider] ? 'Rilevamento in corso...' : 'Rileva modelli'}
      </button>
      <p className={`mt-2 text-xs ${providerStatus[provider].includes('rilevati') ? 'text-green-300' : 'text-yellow-300'}`}>
        {providerStatus[provider]}
      </p>
    </div>
  );

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-jarvis-gray rounded-lg w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-jarvis-gray border-b border-jarvis-blue/30 p-4 flex items-center justify-between">
          <h3 className="text-lg font-bold text-jarvis-blue">Impostazioni IA</h3>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-jarvis-blue/20 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-4 space-y-6">
          {/* AI Provider Selection */}
          <div>
            <label className="block text-sm font-medium mb-3">Provider IA</label>
            <div className="space-y-2">
              {[
              { value: 'netlify', label: 'IA integrata (senza chiave)', icon: Sparkles },
              { value: 'local', label: 'Locale (base)', icon: Cpu },
              { value: 'localAdvanced', label: 'Locale (avanzato)', icon: Cpu },
              { value: 'openai', label: 'OpenAI GPT', icon: Zap },
              { value: 'deepseek', label: 'DeepSeek', icon: Globe },
              { value: 'google', label: 'Google AI (Gemini)', icon: Brain },
                { value: 'openrouter', label: 'OpenRouter', icon: Network },
                { value: 'nvidia', label: 'NVIDIA NIM', icon: Bot }
              ].map(({ value, label, icon: Icon }) => (
                <label key={value} className="flex items-center space-x-3 p-3 rounded-lg border border-jarvis-blue/30 hover:bg-jarvis-blue/10 cursor-pointer">
                  <input
                    type="radio"
                    name="aiProvider"
                    value={value}
                    checked={tempSettings.aiProvider === value}
                    onChange={(e) => setTempSettings(prev => ({
                      ...prev,
                      aiProvider: e.target.value as AppSettings['aiProvider'],
                      localAdvanced: e.target.value === 'localAdvanced'
                        ? { ...prev.localAdvanced, enabled: true }
                        : prev.localAdvanced
                    }))}
                    className="text-jarvis-blue focus:ring-jarvis-blue"
                  />
                  <Icon size={20} className="text-jarvis-blue" />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* NVIDIA Configuration */}
          <div className={`space-y-4 p-4 rounded-lg border ${tempSettings.aiProvider === 'nvidia' ? 'border-jarvis-blue/50 bg-jarvis-blue/5' : 'border-gray-600 opacity-50'}`}>
            <div className="flex items-center justify-between">
              <h4 className="font-medium text-jarvis-blue">Configurazione NVIDIA</h4>
              <label className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={tempSettings.nvidia.enabled}
                  onChange={(e) => updateProvider('nvidia', 'enabled', e.target.checked)}
                  disabled={tempSettings.aiProvider !== 'nvidia'}
                  className="text-jarvis-blue focus:ring-jarvis-blue"
                />
                <span className="text-sm">Attivo</span>
              </label>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Chiave API</label>
              <div className="relative">
                <input
                  type={showNvidiaKey ? 'text' : 'password'}
                  value={tempSettings.nvidia.apiKey}
                  onChange={(e) => updateProvider('nvidia', 'apiKey', e.target.value)}
                  disabled={tempSettings.aiProvider !== 'nvidia'}
                  placeholder="nvapi-..."
                  className="w-full bg-black/50 border border-jarvis-blue/30 rounded-lg px-3 py-2 pr-10 text-white placeholder-gray-400 focus:outline-none focus:border-jarvis-blue disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={() => setShowNvidiaKey(!showNvidiaKey)}
                  className="absolute right-2 top-1/2 transform -translate-y-1/2 p-1 hover:bg-jarvis-blue/20 rounded"
                >
                  {showNvidiaKey ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {renderBaseUrlField('nvidia', showNvidiaBaseUrl, setShowNvidiaBaseUrl, 'https://integrate.api.nvidia.com/v1')}

            <div>
              <label className="block text-sm font-medium mb-2">Modello</label>
              {providerModels.nvidia.length > 0 ? (
                <select
                  value={tempSettings.nvidia.model}
                  onChange={(e) => updateProvider('nvidia', 'model', e.target.value)}
                  disabled={tempSettings.aiProvider !== 'nvidia'}
                  className="w-full bg-black/50 border border-jarvis-blue/30 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-jarvis-blue disabled:opacity-50"
                >
                  {providerModels.nvidia.map((model) => (
                    <option key={model} value={model}>
                      {model}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={tempSettings.nvidia.model}
                  onChange={(e) => updateProvider('nvidia', 'model', e.target.value)}
                  disabled={tempSettings.aiProvider !== 'nvidia'}
                  placeholder="meta/llama-3.1-70b-instruct"
                  className="w-full bg-black/50 border border-jarvis-blue/30 rounded-lg px-3 py-2 text-white placeholder-gray-400 focus:outline-none focus:border-jarvis-blue disabled:opacity-50"
                />
              )}
            </div>

            {renderProviderDetection('nvidia')}
          </div>

          {/* Local Advanced Configuration */}
          <div className={`space-y-4 p-4 rounded-lg border ${tempSettings.aiProvider === 'localAdvanced' ? 'border-jarvis-blue/50 bg-jarvis-blue/5' : 'border-gray-600 opacity-50'}`}>
            <div className="flex items-center justify-between">
              <h4 className="font-medium text-jarvis-blue">Configurazione Locale (avanzato)</h4>
              <label className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={tempSettings.localAdvanced.enabled}
                  onChange={(e) => updateProvider('localAdvanced', 'enabled', e.target.checked)}
                  disabled={tempSettings.aiProvider !== 'localAdvanced'}
                  className="text-jarvis-blue focus:ring-jarvis-blue"
                />
                <span className="text-sm">Attivo</span>
              </label>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Indirizzo Ollama</label>
              <div className="relative">
                <input
                  type={showLocalAdvancedEndpoint ? 'text' : 'password'}
                  value={tempSettings.localAdvanced.baseUrl || ''}
                  onChange={(e) => updateProvider('localAdvanced', 'baseUrl', e.target.value)}
                  disabled={tempSettings.aiProvider !== 'localAdvanced'}
                  placeholder="http://localhost:11434"
                  className="w-full bg-black/50 border border-jarvis-blue/30 rounded-lg px-3 py-2 pr-10 text-white placeholder-gray-400 focus:outline-none focus:border-jarvis-blue disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={() => setShowLocalAdvancedEndpoint(!showLocalAdvancedEndpoint)}
                  className="absolute right-2 top-1/2 transform -translate-y-1/2 p-1 hover:bg-jarvis-blue/20 rounded"
                >
                  {showLocalAdvancedEndpoint ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              <button
                type="button"
                onClick={() => void detectOllamaModels()}
                disabled={tempSettings.aiProvider !== 'localAdvanced' || isLoadingOllamaModels}
                className="mt-3 w-full bg-jarvis-blue/20 hover:bg-jarvis-blue/30 disabled:opacity-50 disabled:cursor-not-allowed text-white py-2 rounded-lg transition-colors"
              >
                {isLoadingOllamaModels ? 'Verifica in corso...' : 'Verifica connessione Ollama'}
              </button>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Modello</label>
              {ollamaModels.length > 0 ? (
                <select
                  value={tempSettings.localAdvanced.model}
                  onChange={(e) => updateProvider('localAdvanced', 'model', e.target.value)}
                  disabled={tempSettings.aiProvider !== 'localAdvanced'}
                  className="w-full bg-black/50 border border-jarvis-blue/30 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-jarvis-blue disabled:opacity-50"
                >
                  {ollamaModels.map((model) => (
                    <option key={model} value={model}>
                      {model}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={tempSettings.localAdvanced.model}
                  onChange={(e) => updateProvider('localAdvanced', 'model', e.target.value)}
                  disabled={tempSettings.aiProvider !== 'localAdvanced'}
                  placeholder="llama3.2"
                  className="w-full bg-black/50 border border-jarvis-blue/30 rounded-lg px-3 py-2 text-white placeholder-gray-400 focus:outline-none focus:border-jarvis-blue disabled:opacity-50"
                />
              )}
              <p className="mt-2 text-xs text-gray-400">
                Inserisca il nome di un modello Ollama installato, ad esempio `llama3.2`, `qwen2.5-coder` o `mistral`.
              </p>
              <p className="mt-2 text-xs text-yellow-300">
                Per sicurezza sono ammessi solo indirizzi Ollama su localhost.
              </p>
              <p className={`mt-2 text-xs ${ollamaStatus.includes('rilevati') ? 'text-green-300' : 'text-yellow-300'}`}>
                {isLoadingOllamaModels ? 'Rilevamento dei modelli Ollama locali...' : ollamaStatus}
              </p>
            </div>
          </div>

          {/* OpenAI Configuration */}
          <div className={`space-y-4 p-4 rounded-lg border ${tempSettings.aiProvider === 'openai' ? 'border-jarvis-blue/50 bg-jarvis-blue/5' : 'border-gray-600 opacity-50'}`}>
            <div className="flex items-center justify-between">
              <h4 className="font-medium text-jarvis-blue">Configurazione OpenAI</h4>
              <label className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={tempSettings.openai.enabled}
                  onChange={(e) => updateProvider('openai', 'enabled', e.target.checked)}
                  disabled={tempSettings.aiProvider !== 'openai'}
                  className="text-jarvis-blue focus:ring-jarvis-blue"
                />
                <span className="text-sm">Attivo</span>
              </label>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Chiave API</label>
              <div className="relative">
                <input
                  type={showOpenAIKey ? 'text' : 'password'}
                  value={tempSettings.openai.apiKey}
                  onChange={(e) => updateProvider('openai', 'apiKey', e.target.value)}
                  disabled={tempSettings.aiProvider !== 'openai'}
                  placeholder="sk-..."
                  className="w-full bg-black/50 border border-jarvis-blue/30 rounded-lg px-3 py-2 pr-10 text-white placeholder-gray-400 focus:outline-none focus:border-jarvis-blue disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={() => setShowOpenAIKey(!showOpenAIKey)}
                  className="absolute right-2 top-1/2 transform -translate-y-1/2 p-1 hover:bg-jarvis-blue/20 rounded"
                >
                  {showOpenAIKey ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {renderBaseUrlField('openai', showOpenAIBaseUrl, setShowOpenAIBaseUrl, 'https://api.openai.com/v1')}

            <div>
              <label className="block text-sm font-medium mb-2">Modello</label>
              {providerModels.openai.length > 0 ? (
                <select
                  value={tempSettings.openai.model}
                  onChange={(e) => updateProvider('openai', 'model', e.target.value)}
                  disabled={tempSettings.aiProvider !== 'openai'}
                  className="w-full bg-black/50 border border-jarvis-blue/30 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-jarvis-blue disabled:opacity-50"
                >
                  {providerModels.openai.map((model) => (
                    <option key={model} value={model}>
                      {model}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={tempSettings.openai.model}
                  onChange={(e) => updateProvider('openai', 'model', e.target.value)}
                  disabled={tempSettings.aiProvider !== 'openai'}
                  className="w-full bg-black/50 border border-jarvis-blue/30 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-jarvis-blue disabled:opacity-50"
                >
                  <option value="gpt-3.5-turbo">GPT-3.5 Turbo</option>
                  <option value="gpt-4">GPT-4</option>
                  <option value="gpt-4-turbo">GPT-4 Turbo</option>
                </select>
              )}
            </div>

            {renderProviderDetection('openai')}
          </div>

          {/* DeepSeek Configuration */}
          <div className={`space-y-4 p-4 rounded-lg border ${tempSettings.aiProvider === 'deepseek' ? 'border-jarvis-blue/50 bg-jarvis-blue/5' : 'border-gray-600 opacity-50'}`}>
            <div className="flex items-center justify-between">
              <h4 className="font-medium text-jarvis-blue">Configurazione DeepSeek</h4>
              <label className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={tempSettings.deepseek.enabled}
                  onChange={(e) => updateProvider('deepseek', 'enabled', e.target.checked)}
                  className="text-jarvis-blue focus:ring-jarvis-blue"
                />
                <span className="text-sm">Attivo</span>
              </label>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Chiave API</label>
              <div className="relative">
                <input
                  type={showDeepSeekKey ? 'text' : 'password'}
                  value={tempSettings.deepseek.apiKey}
                  onChange={(e) => updateProvider('deepseek', 'apiKey', e.target.value)}
                  placeholder="sk-..."
                  className="w-full bg-black/50 border border-jarvis-blue/30 rounded-lg px-3 py-2 pr-10 text-white placeholder-gray-400 focus:outline-none focus:border-jarvis-blue disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={() => setShowDeepSeekKey(!showDeepSeekKey)}
                  className="absolute right-2 top-1/2 transform -translate-y-1/2 p-1 hover:bg-jarvis-blue/20 rounded"
                >
                  {showDeepSeekKey ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {renderBaseUrlField('deepseek', showDeepSeekBaseUrl, setShowDeepSeekBaseUrl, 'https://api.deepseek.com/v1')}

            <div>
              <label className="block text-sm font-medium mb-2">Modello</label>
              {providerModels.deepseek.length > 0 ? (
                <select
                  value={tempSettings.deepseek.model}
                  onChange={(e) => updateProvider('deepseek', 'model', e.target.value)}
                  className="w-full bg-black/50 border border-jarvis-blue/30 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-jarvis-blue disabled:opacity-50"
                >
                  {providerModels.deepseek.map((model) => (
                    <option key={model} value={model}>
                      {model}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={tempSettings.deepseek.model}
                  onChange={(e) => updateProvider('deepseek', 'model', e.target.value)}
                  className="w-full bg-black/50 border border-jarvis-blue/30 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-jarvis-blue disabled:opacity-50"
                >
                  <option value="deepseek-chat">DeepSeek Chat</option>
                  <option value="deepseek-coder">DeepSeek Coder</option>
                </select>
              )}
            </div>

            {renderProviderDetection('deepseek')}
          </div>

          {/* Google AI Configuration */}
          <div className={`space-y-4 p-4 rounded-lg border ${tempSettings.aiProvider === 'google' ? 'border-jarvis-blue/50 bg-jarvis-blue/5' : 'border-gray-600 opacity-50'}`}>
            <div className="flex items-center justify-between">
              <h4 className="font-medium text-jarvis-blue">Configurazione Google AI</h4>
              <label className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={tempSettings.google.enabled}
                  onChange={(e) => updateProvider('google', 'enabled', e.target.checked)}
                  disabled={tempSettings.aiProvider !== 'google'}
                  className="text-jarvis-blue focus:ring-jarvis-blue"
                />
                <span className="text-sm">Attivo</span>
              </label>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Chiave API</label>
              <div className="relative">
                <input
                  type={showGoogleKey ? 'text' : 'password'}
                  value={tempSettings.google.apiKey}
                  onChange={(e) => updateProvider('google', 'apiKey', e.target.value)}
                  disabled={tempSettings.aiProvider !== 'google'}
                  placeholder="AIza..."
                  className="w-full bg-black/50 border border-jarvis-blue/30 rounded-lg px-3 py-2 pr-10 text-white placeholder-gray-400 focus:outline-none focus:border-jarvis-blue disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={() => setShowGoogleKey(!showGoogleKey)}
                  className="absolute right-2 top-1/2 transform -translate-y-1/2 p-1 hover:bg-jarvis-blue/20 rounded"
                >
                  {showGoogleKey ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {renderBaseUrlField('google', showGoogleBaseUrl, setShowGoogleBaseUrl, 'https://generativelanguage.googleapis.com/v1beta')}

            <div>
              <label className="block text-sm font-medium mb-2">Modello</label>
              {providerModels.google.length > 0 ? (
                <select
                  value={tempSettings.google.model}
                  onChange={(e) => updateProvider('google', 'model', e.target.value)}
                  disabled={tempSettings.aiProvider !== 'google'}
                  className="w-full bg-black/50 border border-jarvis-blue/30 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-jarvis-blue disabled:opacity-50"
                >
                  {providerModels.google.map((model) => (
                    <option key={model} value={model}>
                      {model}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={tempSettings.google.model}
                  onChange={(e) => updateProvider('google', 'model', e.target.value)}
                  disabled={tempSettings.aiProvider !== 'google'}
                  className="w-full bg-black/50 border border-jarvis-blue/30 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-jarvis-blue disabled:opacity-50"
                >
                  <option value="gemini-pro">Gemini Pro</option>
                  <option value="gemini-pro-vision">Gemini Pro Vision</option>
                </select>
              )}
            </div>

            {renderProviderDetection('google')}
          </div>

          {/* OpenRouter Configuration */}
          <div className={`space-y-4 p-4 rounded-lg border ${tempSettings.aiProvider === 'openrouter' ? 'border-jarvis-blue/50 bg-jarvis-blue/5' : 'border-gray-600 opacity-50'}`}>
            <div className="flex items-center justify-between">
              <h4 className="font-medium text-jarvis-blue">Configurazione OpenRouter</h4>
              <label className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={tempSettings.openrouter.enabled}
                  onChange={(e) => updateProvider('openrouter', 'enabled', e.target.checked)}
                  disabled={tempSettings.aiProvider !== 'openrouter'}
                  className="text-jarvis-blue focus:ring-jarvis-blue"
                />
                <span className="text-sm">Attivo</span>
              </label>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Chiave API</label>
              <div className="relative">
                <input
                  type={showOpenRouterKey ? 'text' : 'password'}
                  value={tempSettings.openrouter.apiKey}
                  onChange={(e) => updateProvider('openrouter', 'apiKey', e.target.value)}
                  disabled={tempSettings.aiProvider !== 'openrouter'}
                  placeholder="sk-or-v1-..."
                  className="w-full bg-black/50 border border-jarvis-blue/30 rounded-lg px-3 py-2 pr-10 text-white placeholder-gray-400 focus:outline-none focus:border-jarvis-blue disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={() => setShowOpenRouterKey(!showOpenRouterKey)}
                  className="absolute right-2 top-1/2 transform -translate-y-1/2 p-1 hover:bg-jarvis-blue/20 rounded"
                >
                  {showOpenRouterKey ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {renderBaseUrlField('openrouter', showOpenRouterBaseUrl, setShowOpenRouterBaseUrl, 'https://openrouter.ai/api/v1')}

            <div>
              <label className="block text-sm font-medium mb-2">Modello</label>
              {providerModels.openrouter.length > 0 ? (
                <select
                  value={tempSettings.openrouter.model}
                  onChange={(e) => updateProvider('openrouter', 'model', e.target.value)}
                  disabled={tempSettings.aiProvider !== 'openrouter'}
                  className="w-full bg-black/50 border border-jarvis-blue/30 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-jarvis-blue disabled:opacity-50"
                >
                  {providerModels.openrouter.map((model) => (
                    <option key={model} value={model}>
                      {model}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={tempSettings.openrouter.model}
                  onChange={(e) => updateProvider('openrouter', 'model', e.target.value)}
                  disabled={tempSettings.aiProvider !== 'openrouter'}
                  className="w-full bg-black/50 border border-jarvis-blue/30 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-jarvis-blue disabled:opacity-50"
                >
                  <option value="anthropic/claude-3.5-sonnet">Claude 3.5 Sonnet</option>
                  <option value="anthropic/claude-3-haiku">Claude 3 Haiku</option>
                  <option value="openai/gpt-4o">GPT-4o</option>
                  <option value="openai/gpt-4o-mini">GPT-4o Mini</option>
                  <option value="openai/gpt-3.5-turbo">GPT-3.5 Turbo</option>
                  <option value="google/gemini-pro-1.5">Gemini Pro 1.5</option>
                  <option value="meta-llama/llama-3.1-405b-instruct">Llama 3.1 405B</option>
                  <option value="meta-llama/llama-3.1-70b-instruct">Llama 3.1 70B</option>
                  <option value="mistralai/mistral-large">Mistral Large</option>
                  <option value="cohere/command-r-plus">Command R+</option>
                  <option value="deepseek/deepseek-chat-v3-0324:free">DeepSeek Chat V3 (Free)</option>
                </select>
              )}
            </div>

            {renderProviderDetection('openrouter')}
          </div>

          {/* Audio Settings */}
          <div className="space-y-4 p-4 rounded-lg border border-jarvis-blue/30">
            <h4 className="font-medium text-jarvis-blue">Audio</h4>
            <div className="flex items-center justify-between">
              <span>Risposta vocale</span>
              <button
                onClick={() => setTempSettings(prev => ({ ...prev, audioEnabled: !prev.audioEnabled }))}
                className={`w-12 h-6 rounded-full transition-colors ${
                  tempSettings.audioEnabled ? 'bg-jarvis-blue' : 'bg-gray-600'
                }`}
              >
                <div className={`w-5 h-5 bg-white rounded-full transition-transform ${
                  tempSettings.audioEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}></div>
              </button>
            </div>
            <div>
              <button
                onClick={() => {
                  if (window.confirm('Cancellare la conversazione? Jarvis ne perderà la memoria.')) {
                    onClearConversation();
                    onClose();
                  }
                }}
                className="w-full text-left p-3 rounded-lg hover:bg-jarvis-blue/20 transition-colors flex items-center space-x-3"
              >
                <span>Cancella conversazione</span>
              </button>
            </div>
          </div>

          {/* API Usage Notice */}
          <div className="p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
            <p className="text-sm text-yellow-200">
              <strong>Nota:</strong> l'IA integrata consuma i crediti del piano Netlify. Gli altri provider applicano le proprie tariffe.
            </p>
          </div>
        </div>

        <div className="sticky bottom-0 bg-jarvis-gray border-t border-jarvis-blue/30 p-4 flex space-x-3">
          <button
            onClick={onClose}
            className="flex-1 bg-gray-600 hover:bg-gray-700 text-white py-2 rounded-lg font-medium transition-colors"
          >
            Annulla
          </button>
          <button
            onClick={handleSave}
            className="flex-1 bg-jarvis-blue hover:bg-jarvis-blue/80 text-black py-2 rounded-lg font-medium transition-colors"
          >
            Salva
          </button>
        </div>
      </div>
    </div>
  );
};
