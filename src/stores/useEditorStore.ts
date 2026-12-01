import { create } from 'zustand';
import type { EnglishDialect, StetLint } from '../types/lint';

const DICTIONARY_STORAGE_KEY = 'stet:dictionary:v1';
const DIALECT_STORAGE_KEY = 'stet:dialect:v1';

function loadStringArray(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

function saveStringArray(key: string, values: string[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(values));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function loadDialect(): EnglishDialect {
  try {
    const raw = localStorage.getItem(DIALECT_STORAGE_KEY);
    if (raw === 'American' || raw === 'British' || raw === 'Canadian' || raw === 'Australian') {
      return raw;
    }
  } catch {
    // Ignore storage errors
  }
  return 'American';
}

export interface EditorState {
  lints: StetLint[];
  lintTimeMs: number | null;
  isLinterReady: boolean;
  activeLintId: string | null;
  hoverAnchor: DOMRect | null;
  dialect: EnglishDialect;
  personalDictionary: string[];
  ignoredLintKeys: string[];
  isDictionaryOpen: boolean;

  setLints: (lints: StetLint[], lintTimeMs: number) => void;
  setLinterReady: (ready: boolean) => void;
  setActiveLint: (lintId: string | null, anchor: DOMRect | null) => void;
  setDialect: (dialect: EnglishDialect) => void;
  addWordToDictionary: (word: string) => void;
  removeWordFromDictionary: (word: string) => void;
  ignoreLintKey: (key: string) => void;
  setDictionaryOpen: (open: boolean) => void;
}

export const useEditorStore = create<EditorState>((set, get) => ({
  lints: [],
  lintTimeMs: null,
  isLinterReady: false,
  activeLintId: null,
  hoverAnchor: null,
  dialect: loadDialect(),
  personalDictionary: loadStringArray(DICTIONARY_STORAGE_KEY),
  ignoredLintKeys: [],
  isDictionaryOpen: false,

  setLints: (lints, lintTimeMs) => set({ lints, lintTimeMs }),

  setLinterReady: (isLinterReady) => set({ isLinterReady }),

  setActiveLint: (activeLintId, hoverAnchor) => set({ activeLintId, hoverAnchor }),

  setDialect: (dialect) => {
    try {
      localStorage.setItem(DIALECT_STORAGE_KEY, dialect);
    } catch {
      // Ignore storage errors
    }
    set({ dialect });
  },

  addWordToDictionary: (word) => {
    const normalized = word.trim();
    if (!normalized) return;
    const current = get().personalDictionary;
    if (current.some((w) => w.toLowerCase() === normalized.toLowerCase())) return;
    const next = [...current, normalized];
    saveStringArray(DICTIONARY_STORAGE_KEY, next);
    set({
      personalDictionary: next,
      lints: get().lints.filter((l) => l.originalText.trim().toLowerCase() !== normalized.toLowerCase()),
      activeLintId: null,
      hoverAnchor: null,
    });
  },

  removeWordFromDictionary: (word) => {
    const next = get().personalDictionary.filter((w) => w.toLowerCase() !== word.toLowerCase());
    saveStringArray(DICTIONARY_STORAGE_KEY, next);
    set({ personalDictionary: next });
  },

  ignoreLintKey: (key) => {
    const current = get().ignoredLintKeys;
    if (current.includes(key)) return;
    const next = [...current, key];
    set({
      ignoredLintKeys: next,
      lints: get().lints.filter((l) => l.ruleKey !== key),
      activeLintId: null,
      hoverAnchor: null,
    });
  },

  setDictionaryOpen: (isDictionaryOpen) => set({ isDictionaryOpen }),
}));
