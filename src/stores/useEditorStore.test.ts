// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useEditorStore } from './useEditorStore';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

describe('useEditorStore', () => {
  let memoryStorage: Storage;

  beforeEach(() => {
    memoryStorage = createMemoryStorage();
    vi.stubGlobal('localStorage', memoryStorage);
    useEditorStore.setState({
      lints: [
        {
          id: '1-5-0',
          source: 'harper',
          ruleKey: 'spelling:stetword',
          category: 'spelling',
          message: 'Unknown word',
          from: 1,
          to: 9,
          originalText: 'stetword',
          suggestions: [],
        },
      ],
      personalDictionary: [],
      ignoredLintKeys: [],
    });
  });

  it('adds words to personal dictionary, persists to localStorage, and filters active lints', () => {
    useEditorStore.getState().addWordToDictionary('stetword');

    const state = useEditorStore.getState();
    expect(state.personalDictionary).toEqual(['stetword']);
    expect(state.lints).toHaveLength(0);
    expect(JSON.parse(memoryStorage.getItem('stet:dictionary:v1') ?? '[]')).toEqual(['stetword']);
  });

  it('ignores lint rules by ruleKey', () => {
    useEditorStore.getState().ignoreLintKey('spelling:stetword');
    const state = useEditorStore.getState();
    expect(state.ignoredLintKeys).toEqual(['spelling:stetword']);
    expect(state.lints).toHaveLength(0);
  });
});
