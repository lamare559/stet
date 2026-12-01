import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import CharacterCount from '@tiptap/extension-character-count';
import Placeholder from '@tiptap/extension-placeholder';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { ensureLinter, lintDocument, syncDictionaryToLinter } from '../lib/lint/harperService';
import { useEditorStore } from '../stores/useEditorStore';
import type { StetLint } from '../types/lint';
import { HoverFixPopover } from '../components/HoverFixPopover';
import { SelectionRewriteBar } from '../components/SelectionRewriteBar';
import { StetLintExtension, stetLintPluginKey } from './StetLintExtension';

interface StetEditorProps {
  onStatsChange: (stats: { words: number; chars: number }) => void;
}

const INITIAL_SAMPLE = `<p>Welcome to <strong>Stet</strong>, a quiet local-first writing studio.</p><p>Try editing this paragraph to test instant underlines: This is an test of teh local grammar engine, which runs in a Web Worker without any cloud connection. Highlight any sentence to rewrite it locally with Ollama.</p>`;

export function StetEditor({ onStatsChange }: StetEditorProps) {
  const lints = useEditorStore((s) => s.lints);
  const activeLintId = useEditorStore((s) => s.activeLintId);
  const hoverAnchor = useEditorStore((s) => s.hoverAnchor);
  const personalDictionary = useEditorStore((s) => s.personalDictionary);
  const ignoredLintKeys = useEditorStore((s) => s.ignoredLintKeys);

  const setLints = useEditorStore((s) => s.setLints);
  const setLinterReady = useEditorStore((s) => s.setLinterReady);
  const setActiveLint = useEditorStore((s) => s.setActiveLint);
  const addWordToDictionary = useEditorStore((s) => s.addWordToDictionary);
  const ignoreLintKey = useEditorStore((s) => s.ignoreLintKey);

  const [selectionState, setSelectionState] = useState<{
    text: string;
    range: { from: number; to: number } | null;
    anchor: { left: number; top: number } | null;
  }>({ text: '', range: null, anchor: null });

  const debounceRef = useRef<number | null>(null);
  const dictionaryRef = useRef(personalDictionary);
  const ignoredRef = useRef(ignoredLintKeys);

  dictionaryRef.current = personalDictionary;
  ignoredRef.current = ignoredLintKeys;

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Placeholder.configure({
        placeholder: 'Begin writing…',
      }),
      CharacterCount,
      StetLintExtension.configure({
        onHoverLint: (lint, rect) => {
          setActiveLint(lint ? lint.id : null, rect);
        },
      }),
    ],
    content: INITIAL_SAMPLE,
    editorProps: {
      attributes: {
        class: 'stet-prose min-h-[60vh] pb-32',
        spellcheck: 'false',
      },
    },
    onSelectionUpdate({ editor: currentEditor }) {
      const { from, to, empty } = currentEditor.state.selection;
      if (empty || to - from < 3) {
        setSelectionState({ text: '', range: null, anchor: null });
        return;
      }
      const selected = currentEditor.state.doc.textBetween(from, to, '\n\n');
      if (!selected.trim()) {
        setSelectionState({ text: '', range: null, anchor: null });
        return;
      }
      const coords = currentEditor.view.coordsAtPos(from);
      setSelectionState({
        text: selected,
        range: { from, to },
        anchor: { left: coords.left, top: coords.top },
      });
    },
    onUpdate({ editor: currentEditor }) {
      onStatsChange({
        words: currentEditor.storage.characterCount.words(),
        chars: currentEditor.storage.characterCount.characters(),
      });

      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
      }
      debounceRef.current = window.setTimeout(() => {
        void runLint(currentEditor);
      }, 120);
    },
  });

  const runLint = useCallback(
    async (targetEditor: NonNullable<typeof editor>) => {
      try {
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
      } catch (err) {
        console.error('Linting failed:', err);
      }
    },
    [setLints],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await ensureLinter();
      if (cancelled) return;
      if (dictionaryRef.current.length > 0) {
        await syncDictionaryToLinter(dictionaryRef.current);
      }
      setLinterReady(true);
      if (editor && !editor.isDestroyed) {
        onStatsChange({
          words: editor.storage.characterCount.words(),
          chars: editor.storage.characterCount.characters(),
        });
        await runLint(editor);
      }
    })();

    return () => {
      cancelled = true;
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
      }
    };
  }, [editor, onStatsChange, runLint, setLinterReady]);

  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    void syncDictionaryToLinter(personalDictionary);
    void runLint(editor);
  }, [editor, personalDictionary, ignoredLintKeys, runLint]);

  const activeLint = useMemo(
    () => lints.find((item) => item.id === activeLintId) ?? null,
    [lints, activeLintId],
  );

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

  const handleAcceptRewrite = useCallback(
    (range: { from: number; to: number }, text: string) => {
      if (!editor) return;
      editor.chain().focus().insertContentAt(range, text).run();
      setSelectionState({ text: '', range: null, anchor: null });
    },
    [editor],
  );

  const handleClosePopover = useCallback(() => {
    setActiveLint(null, null);
  }, [setActiveLint]);

  return (
    <div className="relative mx-auto w-full max-w-[68ch] px-6 pt-14">
      <EditorContent editor={editor} />
      <SelectionRewriteBar
        selectedText={selectionState.text}
        selectionRange={selectionState.range}
        anchor={selectionState.anchor}
        onAcceptRewrite={handleAcceptRewrite}
        onDismiss={() => setSelectionState({ text: '', range: null, anchor: null })}
      />
      <HoverFixPopover
        lint={activeLint}
        anchor={hoverAnchor}
        onApplyFix={handleApplyFix}
        onAddToDictionary={addWordToDictionary}
        onIgnore={ignoreLintKey}
        onClose={handleClosePopover}
      />
    </div>
  );
}
