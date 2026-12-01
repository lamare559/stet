import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import type { StetLint } from '../types/lint';

export const stetLintPluginKey = new PluginKey<StetLintPluginState>('stet-lint');

export interface StetLintPluginState {
  lints: StetLint[];
  decorations: DecorationSet;
}

export interface StetLintExtensionOptions {
  onHoverLint?: (lint: StetLint | null, rect: DOMRect | null) => void;
}

function buildDecorations(doc: Parameters<typeof DecorationSet.create>[0], lints: StetLint[]): DecorationSet {
  const maxPos = doc.content.size;
  const decorations: Decoration[] = [];

  for (const lint of lints) {
    if (lint.from < 0 || lint.to > maxPos || lint.from >= lint.to) continue;
    decorations.push(
      Decoration.inline(lint.from, lint.to, {
        class: `stet-underline stet-underline--${lint.category}`,
        'data-lint-id': lint.id,
        'data-lint-category': lint.category,
      }),
    );
  }

  return DecorationSet.create(doc, decorations);
}

export const StetLintExtension = Extension.create<StetLintExtensionOptions>({
  name: 'stetLint',

  addOptions() {
    return {
      onHoverLint: undefined,
    };
  },

  addProseMirrorPlugins() {
    const onHoverLint = this.options.onHoverLint;

    return [
      new Plugin<StetLintPluginState>({
        key: stetLintPluginKey,

        state: {
          init() {
            return {
              lints: [],
              decorations: DecorationSet.empty,
            };
          },
          apply(tr, value) {
            const meta = tr.getMeta(stetLintPluginKey) as { type: 'SET_LINTS'; lints: StetLint[] } | undefined;
            if (meta?.type === 'SET_LINTS') {
              return {
                lints: meta.lints,
                decorations: buildDecorations(tr.doc, meta.lints),
              };
            }

            if (tr.docChanged) {
              return {
                lints: value.lints,
                decorations: value.decorations.map(tr.mapping, tr.doc),
              };
            }

            return value;
          },
        },

        props: {
          decorations(state) {
            return stetLintPluginKey.getState(state)?.decorations ?? DecorationSet.empty;
          },

          handleDOMEvents: {
            mouseover(view, event) {
              if (!onHoverLint) return false;
              const target = event.target as HTMLElement | null;
              const lintEl = target?.closest?.('[data-lint-id]') as HTMLElement | null;
              if (!lintEl) return false;

              const lintId = lintEl.getAttribute('data-lint-id');
              const pluginState = stetLintPluginKey.getState(view.state);
              const lint = pluginState?.lints.find((item) => item.id === lintId) ?? null;
              if (lint) {
                onHoverLint(lint, lintEl.getBoundingClientRect());
              }
              return false;
            },

            click(view, event) {
              if (!onHoverLint) return false;
              const target = event.target as HTMLElement | null;
              const lintEl = target?.closest?.('[data-lint-id]') as HTMLElement | null;
              if (!lintEl) {
                onHoverLint(null, null);
                return false;
              }

              const lintId = lintEl.getAttribute('data-lint-id');
              const pluginState = stetLintPluginKey.getState(view.state);
              const lint = pluginState?.lints.find((item) => item.id === lintId) ?? null;
              if (lint) {
                onHoverLint(lint, lintEl.getBoundingClientRect());
              }
              return false;
            },
          },
        },
      }),
    ];
  },
});
