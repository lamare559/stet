import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { SuggestionKind, WorkerLinter } from 'harper.js';
import type { LintCategory, StetLint, StetSuggestion } from '../../types/lint';
import { extractTextWithMap, mapTextSpanToPmRange } from './docMapper';

let linterInstance: WorkerLinter | null = null;
let initPromise: Promise<WorkerLinter> | null = null;
let latestRequestId = 0;

function mapLintCategory(kind: string): LintCategory {
  const normalized = kind.toLowerCase();
  if (normalized.includes('spell')) return 'spelling';
  if (normalized.includes('word') || normalized.includes('redundan')) return 'wordiness';
  if (normalized.includes('passive')) return 'passive';
  if (normalized.includes('style') || normalized.includes('readab')) return 'style';
  return 'grammar';
}

export async function ensureLinter(): Promise<WorkerLinter> {
  if (linterInstance) return linterInstance;
  if (!initPromise) {
    initPromise = (async () => {
      const linter = new WorkerLinter();
      await linter.setup();
      linterInstance = linter;
      return linter;
    })();
  }
  return initPromise;
}

export async function syncDictionaryToLinter(words: string[]): Promise<void> {
  if (words.length === 0) return;
  const linter = await ensureLinter();
  await linter.importWords(words);
}

export interface LintDocumentResult {
  lints: StetLint[];
  durationMs: number;
  stale: boolean;
}

export async function lintDocument(
  doc: ProseMirrorNode,
  dictionary: string[],
  ignoredRuleKeys: string[],
): Promise<LintDocumentResult> {
  const requestId = ++latestRequestId;
  const linter = await ensureLinter();

  const { plainText, segments } = extractTextWithMap(doc);
  if (!plainText.trim()) {
    return {
      lints: [],
      durationMs: 0,
      stale: requestId !== latestRequestId,
    };
  }

  const start = performance.now();
  const rawLints = await linter.lint(plainText, { language: 'plaintext' });
  const durationMs = performance.now() - start;

  if (requestId !== latestRequestId) {
    return { lints: [], durationMs, stale: true };
  }

  const dictSet = new Set(dictionary.map((w) => w.trim().toLowerCase()));
  const ignoredSet = new Set(ignoredRuleKeys);
  const results: StetLint[] = [];

  for (let i = 0; i < rawLints.length; i++) {
    const raw = rawLints[i];
    try {
      const span = raw.span();
      const problemText = raw.get_problem_text();
      const kind = raw.lint_kind();
      const message = raw.message();
      const ruleKey = `${kind}:${problemText.toLowerCase()}`;

      const mapped = mapTextSpanToPmRange(segments, span.start, span.end);
      if (!mapped) {
        span.free();
        continue;
      }

      if (dictSet.has(problemText.trim().toLowerCase()) || ignoredSet.has(ruleKey)) {
        span.free();
        continue;
      }

      const rawSuggestions = raw.suggestions();
      const suggestions: StetSuggestion[] = rawSuggestions.map((s) => {
        const sKind = s.kind();
        const replacementText = s.get_replacement_text();
        const mappedSuggestion: StetSuggestion =
          sKind === SuggestionKind.InsertAfter
            ? {
                label: `${problemText}${replacementText}`,
                replacementText: `${problemText}${replacementText}`,
                kind: 'replace',
              }
            : {
                label: replacementText,
                replacementText,
                kind: sKind === SuggestionKind.Remove ? 'remove' : 'replace',
              };
        s.free();
        return mappedSuggestion;
      });

      results.push({
        id: `${mapped.from}-${mapped.to}-${i}`,
        source: 'harper',
        ruleKey,
        category: mapLintCategory(kind),
        message,
        from: mapped.from,
        to: mapped.to,
        originalText: problemText,
        suggestions,
      });

      span.free();
    } finally {
      raw.free();
    }
  }

  return { lints: results, durationMs, stale: false };
}
