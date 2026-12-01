import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Placeholder from '@tiptap/extension-placeholder';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Check, Sparkles, X } from 'lucide-react';
import { StetMark } from '@suite-system';
import { HoverFixPopover } from '../components/HoverFixPopover';
import { OllamaStatusBar } from '../components/OllamaStatusBar';
import { StetLintExtension, stetLintPluginKey } from '../editor/StetLintExtension';
import { diffWords } from '../lib/ai/wordDiff';
import { ensureLinter, lintDocument } from '../lib/lint/harperService';
import { useAiStore } from '../stores/useAiStore';
import { useEditorStore } from '../stores/useEditorStore';
import { REWRITE_MODES, type RewriteMode } from '../types/ai';
import type { StetLint } from '../types/lint';

function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export function FloatingHud() {
  const lints = useEditorStore((s) => s.lints);
  const activeLintId = useEditorStore((s) => s.activeLintId);
  const hoverAnchor = useEditorStore((s) => s.hoverAnchor);
  const personalDictionary = useEditorStore((s) => s.personalDictionary);
  const ignoredLintKeys = useEditorStore((s) => s.ignoredLintKeys);

  const setLints = useEditorStore((s) => s.setLints);
  const setActiveLint = useEditorStore((s) => s.setActiveLint);
  const addWordToDictionary = useEditorStore((s) => s.addWordToDictionary);
  const ignoreLintKey = useEditorStore((s) => s.ignoreLintKey);

  const aiStatus = useAiStore((s) => s.status);
  const activeMode = useAiStore((s) => s.activeMode);
  const rewrittenText = useAiStore((s) => s.rewrittenText);
  const originalText = useAiStore((s) => s.originalText);
  const aiError = useAiStore((s) => s.error);
  const runRewrite = useAiStore((s) => s.runRewrite);
  const resetRewrite = useAiStore((s) => s.resetRewrite);

  const [hasSelection, setHasSelection] = useState(true);
  const debounceRef = useRef<number | null>(null);
  const dictionaryRef = useRef(personalDictionary);
  const ignoredRef = useRef(ignoredLintKeys);
  dictionaryRef.current = personalDictionary;
  ignoredRef.current = ignoredLintKeys;

  const editor = useEditor({
    extensions: [
      StarterKit,
      Placeholder.configure({
        placeholder: 'Paste or type text to check…',
      }),
      StetLintExtension.configure({
        onHoverLint: (lint, rect) => {
          setActiveLint(lint ? lint.id : null, rect);
        },
      }),
    ],
    content: '',
    editorProps: {
      attributes: {
        class: 'stet-prose text-[15px] leading-relaxed min-h-[140px] focus:outline-none',
        spellcheck: 'false',
      },
    },
    onUpdate({ editor: currentEditor }) {
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
      }
      debounceRef.current = window.setTimeout(() => {
        void runLint(currentEditor);
      }, 90);
    },
  });

  const runLint = useCallback(
    async (targetEditor: NonNullable<typeof editor>) => {
      const result = await lintDocument(
        targetEditor.state.doc,
        dictionaryRef.current,
        ignoredRef.current,
      );
      if (result.stale || targetEditor.isDestroyed) return;
      setLints(result.lints, result.durationMs);
      const tr = targetEditor.state.tr.setMeta(stetLintPluginKey, {
        type: 'SET_LINTS',
        lints: result.lints,
      });
      targetEditor.view.dispatch(tr);
    },
    [setLints],
  );

  // Listen for OS hotkey capture events from Tauri backend
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    (async () => {
      await ensureLinter();
      if (!isTauriRuntime()) return;
      const { listen } = await import('@tauri-apps/api/event');
      unlisten = await listen<{ text: string; hasSelection: boolean }>('stet://hud-capture', (event) => {
        resetRewrite();
        setHasSelection(event.payload.hasSelection);
        if (editor && !editor.isDestroyed) {
          editor.commands.setContent(event.payload.text ? `<p>${event.payload.text.replace(/\n/g, '</p><p>')}</p>` : '');
          void runLint(editor);
        }
      });
    })();

    return () => {
      unlisten?.();
    };
  }, [editor, resetRewrite, runLint]);

  const handleDismiss = useCallback(async () => {
    resetRewrite();
    if (isTauriRuntime()) {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('dismiss_hud');
    }
  }, [resetRewrite]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        void handleDismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDismiss]);

  const handleReplaceInApp = async () => {
    if (!editor) return;
    const finalText = rewrittenText.trim() || editor.getText({ blockSeparator: '\n\n' });
    if (!finalText.trim()) return;

    if (isTauriRuntime()) {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('replace_in_active_app', { text: finalText });
      resetRewrite();
    } else {
      await navigator.clipboard.writeText(finalText);
    }
  };

  const handleQuickRewrite = (mode: RewriteMode) => {
    if (!editor) return;
    const text = editor.getText({ blockSeparator: '\n\n' });
    if (!text.trim()) return;
    void runRewrite(text, mode);
  };

  const handleApplyFix = useCallback(
    (lint: StetLint, replacementText: string) => {
      if (!editor) return;
      setActiveLint(null, null);
      editor
        .chain()
        .focus()
        .insertContentAt({ from: lint.from, to: lint.to }, replacementText)
        .run();
    },
    [editor, setActiveLint],
  );

  const activeLint = useMemo(
    () => lints.find((item) => item.id === activeLintId) ?? null,
    [lints, activeLintId],
  );

  const diffTokens = useMemo(() => {
    if (!rewrittenText || !originalText) return [];
    return diffWords(originalText, rewrittenText);
  }, [originalText, rewrittenText]);

  return (
    <div className="flex h-screen flex-col border border-[#E2E2DC] bg-[#F8F8F6] text-[#141413]">
      {/* Drag-region Header */}
      <header
        data-tauri-drag-region
        className="flex h-10 shrink-0 items-center justify-between border-b border-[#E2E2DC] bg-white px-3 select-none"
      >
        <div className="flex items-center gap-2" data-tauri-drag-region>
          <StetMark size={16} />
          <span className="text-xs font-semibold tracking-tight">Stet HUD</span>
          <span className="font-mono text-[10px] text-[#6B6B66]">
            {lints.length} {lints.length === 1 ? 'issue' : 'issues'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <OllamaStatusBar />
          <button
            type="button"
            onClick={() => void handleDismiss()}
            aria-label="Close HUD"
            className="rounded p-1 text-[#6B6B66] hover:bg-[#F2F2EE] hover:text-[#141413] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* AI Mode Strip */}
      <div className="flex shrink-0 items-center gap-1 border-b border-[#EFEFEA] bg-[#FAFAF8] px-3 py-1.5">
        <Sparkles className="mr-0.5 h-3 w-3 text-[#C84B31]" />
        {REWRITE_MODES.map((mode) => (
          <button
            key={mode.id}
            type="button"
            disabled={aiStatus === 'offline'}
            onClick={() => handleQuickRewrite(mode.id)}
            className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-40 ${
              activeMode === mode.id
                ? 'bg-[#141413] text-white'
                : 'text-[#141413] hover:bg-[#EAEAE4]'
            }`}
          >
            {mode.shortLabel}
          </button>
        ))}
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-4 py-3">
        {!hasSelection && !editor?.getText().trim() && (
          <p className="mb-2 rounded border border-[#E2E2DC] bg-white px-2.5 py-1.5 text-[11px] text-[#6B6B66]">
            No active selection detected. Paste or type text below to check and rewrite.
          </p>
        )}

        <EditorContent editor={editor} />

        {aiError && <p className="mt-2 text-xs text-[#C84B31]">{aiError}</p>}

        {(aiStatus === 'generating' || rewrittenText) && (
          <div className="mt-3 rounded border border-[#E2E2DC] bg-white p-2.5 text-xs leading-relaxed">
            <div className="mb-1 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#6B6B66]">
              <span>AI Rewrite Preview</span>
              <button
                type="button"
                onClick={resetRewrite}
                className="text-[#6B6B66] hover:text-[#141413] cursor-pointer"
              >
                Clear
              </button>
            </div>
            {rewrittenText ? (
              diffTokens.map((token, idx) => {
                if (token.type === 'delete') {
                  return (
                    <span key={idx} className="bg-[#C84B31]/10 text-[#C84B31] line-through">
                      {token.value}
                    </span>
                  );
                }
                if (token.type === 'insert') {
                  return (
                    <span key={idx} className="bg-[#2C7A7B]/12 font-medium text-[#1D5C5D]">
                      {token.value}
                    </span>
                  );
                }
                return <span key={idx}>{token.value}</span>;
              })
            ) : (
              <span className="font-mono text-[11px] text-[#6B6B66]">Generating…</span>
            )}
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <footer className="flex h-11 shrink-0 items-center justify-between border-t border-[#E2E2DC] bg-white px-3">
        <span className="font-mono text-[10px] text-[#9E9E97]">Esc to cancel</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleDismiss()}
            className="rounded border border-[#E2E2DC] px-2.5 py-1 text-xs text-[#6B6B66] hover:text-[#141413] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleReplaceInApp()}
            className="inline-flex items-center gap-1 rounded border border-[#141413] bg-[#141413] px-3 py-1 text-xs font-medium text-white hover:bg-[#2B2B28] cursor-pointer"
          >
            <Check className="h-3.5 w-3.5" />
            Replace in App
          </button>
        </div>
      </footer>

      <HoverFixPopover
        lint={activeLint}
        anchor={hoverAnchor}
        onApplyFix={handleApplyFix}
        onAddToDictionary={addWordToDictionary}
        onIgnore={ignoreLintKey}
        onClose={() => setActiveLint(null, null)}
      />
    </div>
  );
}
