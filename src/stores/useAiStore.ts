import { create } from 'zustand';
import {
  DEFAULT_OLLAMA_URL,
  detectTone,
  fetchOllamaModels,
  streamRewrite,
} from '../lib/ai/ollamaClient';
import type { OllamaModel, OllamaStatus, RewriteMode, ToneAnalysis } from '../types/ai';

const MODEL_STORAGE_KEY = 'stet:ollama-model:v1';

function loadSavedModel(): string {
  try {
    return localStorage.getItem(MODEL_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export interface AiState {
  baseUrl: string;
  status: OllamaStatus;
  models: OllamaModel[];
  selectedModel: string;
  activeMode: RewriteMode | null;
  originalText: string;
  rewrittenText: string;
  toneAnalysis: ToneAnalysis | null;
  error: string | null;
  abortController: AbortController | null;

  refreshModels: () => Promise<void>;
  setSelectedModel: (model: string) => void;
  runRewrite: (text: string, mode: RewriteMode) => Promise<void>;
  runToneCheck: (text: string) => Promise<void>;
  cancelGeneration: () => void;
  resetRewrite: () => void;
}

export const useAiStore = create<AiState>((set, get) => ({
  baseUrl: DEFAULT_OLLAMA_URL,
  status: 'checking',
  models: [],
  selectedModel: loadSavedModel(),
  activeMode: null,
  originalText: '',
  rewrittenText: '',
  toneAnalysis: null,
  error: null,
  abortController: null,

  refreshModels: async () => {
    set({ status: 'checking', error: null });
    try {
      const models = await fetchOllamaModels(get().baseUrl);
      const current = get().selectedModel;
      const validCurrent = models.some((m) => m.name === current) ? current : (models[0]?.name ?? '');
      if (validCurrent) {
        try {
          localStorage.setItem(MODEL_STORAGE_KEY, validCurrent);
        } catch {
          // Ignore storage error
        }
      }
      set({
        models,
        selectedModel: validCurrent,
        status: 'connected',
      });
    } catch {
      set({
        models: [],
        status: 'offline',
      });
    }
  },

  setSelectedModel: (selectedModel) => {
    try {
      localStorage.setItem(MODEL_STORAGE_KEY, selectedModel);
    } catch {
      // Ignore storage error
    }
    set({ selectedModel });
  },

  runRewrite: async (text, mode) => {
    const { selectedModel, baseUrl, abortController: prevController } = get();
    if (!selectedModel) {
      set({ error: 'No local Ollama model available. Start Ollama and pull a model (e.g. ollama pull llama3.2).' });
      return;
    }

    prevController?.abort();
    const controller = new AbortController();

    set({
      status: 'generating',
      activeMode: mode,
      originalText: text,
      rewrittenText: '',
      error: null,
      abortController: controller,
    });

    try {
      const finalOutput = await streamRewrite({
        baseUrl,
        model: selectedModel,
        text,
        mode,
        signal: controller.signal,
        onChunk: (accumulated) => {
          set({ rewrittenText: accumulated });
        },
      });
      set({
        rewrittenText: finalOutput,
        status: 'connected',
        abortController: null,
      });
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        set({ status: 'connected', abortController: null });
        return;
      }
      set({
        status: 'connected',
        abortController: null,
        error: err instanceof Error ? err.message : 'Ollama rewrite failed',
      });
    }
  },

  runToneCheck: async (text) => {
    const { selectedModel, baseUrl, abortController: prevController } = get();
    if (!selectedModel) {
      set({ error: 'No local Ollama model available.' });
      return;
    }

    prevController?.abort();
    const controller = new AbortController();
    set({ status: 'generating', error: null, abortController: controller });

    try {
      const toneAnalysis = await detectTone({
        baseUrl,
        model: selectedModel,
        text,
        signal: controller.signal,
      });
      set({ toneAnalysis, status: 'connected', abortController: null });
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        set({ status: 'connected', abortController: null });
        return;
      }
      set({
        status: 'connected',
        abortController: null,
        error: err instanceof Error ? err.message : 'Tone detection failed',
      });
    }
  },

  cancelGeneration: () => {
    get().abortController?.abort();
    set({ status: 'connected', abortController: null });
  },

  resetRewrite: () => {
    get().abortController?.abort();
    set({
      activeMode: null,
      originalText: '',
      rewrittenText: '',
      toneAnalysis: null,
      error: null,
      abortController: null,
      status: get().models.length > 0 ? 'connected' : 'offline',
    });
  },
}));
