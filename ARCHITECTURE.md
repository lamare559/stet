# Stet — System Architecture

> **Stet** is a free, local-first, system-wide desktop writing assistant inspired by Swiss modernism (Braun / Dieter Rams): quiet, high-craft, zero-cloud, and distraction-free.

---

## 1. High-Level System Overview

```mermaid
flowchart TB
    subgraph OS["Operating System Layer (Tauri v2 / Rust)"]
        Tray["System Tray & Menu Bar"]
        Hotkey["Global Shortcut (Alt+Shift+G / Cmd+Shift+G)"]
        Clip["Clipboard Backup & Restore"]
        KeySim["Keystroke Simulator (enigo: Ctrl/Cmd+C, Ctrl/Cmd+V)"]
    end

    subgraph Frontend["UI & Editor Layer (React + TypeScript + TipTap + Zustand)"]
        Studio["Distraction-Free Writing Studio"]
        HUD["Compact Floating HUD"]
        Popover["Hover Fix Popover"]
        Diff["Word-Level Diff Preview"]
        Store["Zustand State Store"]
    end

    subgraph Engines["Local Intelligence Layer"]
        Harper["harper.js WASM (Web Worker)"]
        LT["Optional Local LanguageTool Server"]
        Ollama["Local Ollama API (localhost:11434)"]
    end

    Hotkey --> Clip --> KeySim --> HUD
    Studio --> Store
    HUD --> Store
    Store --> Harper
    Store -.-> LT
    Store --> Ollama
    Harper --> Popover
    Ollama --> Diff
```

### Design System & `@suite-system/*` Integration
- **Path Alias:** `@suite-system/*` maps to `../suite-system/*` in both `tsconfig.json` and `vite.config.ts` (with `server.fs.allow` permitting `../suite-system` in Vite dev mode).
- **Shared Primitives & Brand:** `StetMark` (horizontal baseline rule intersected by a vertical cursor bar with a single dot beneath it), surface/ink/accent tokens, typography scale, and quiet Swiss-grid primitives are imported from `@suite-system`.
- **Aesthetic Rules:**
  - Neutral paper/slate surfaces, crisp 1px hairlines, restrained functional color reserved strictly for lint categories and diff states.
  - Zero decorative clutter; controls surface on focus, selection, or hover.

---

## 2. Web Worker Linting Pipeline (`harper.js` + Optional LanguageTool)

### Goals
- Sub-10ms linting on typical paragraphs without blocking the main UI thread or TipTap keystrokes.
- Deterministic offset mapping between ProseMirror document positions and plain-text lint spans.

### Pipeline Architecture
1. **Document Serialization (`docToTextWithMap`):**
   - TipTap/ProseMirror documents are trees of block and inline nodes (`paragraph`, `heading`, `blockquote`, `listItem`, etc.), whereas `harper.js` operates on flat strings (`text: string`).
   - A lightweight mapper walks `doc.descendants(...)` and builds:
     - `plainText: string` (blocks joined by `\n\n` so sentence boundaries are preserved).
     - `offsetMap`: an array of `{ textStart, textEnd, pmStart, pmEnd }` segments mapping every plain-text UTF-16 range back to its exact ProseMirror document position (`pmPos`).
2. **Worker Execution (`src/workers/linter.worker.ts` or `harper.js` `WorkerLinter`):**
   - Uses `harper.js` (`WorkerLinter` with `Dialect.American` / configurable dialect) running off the main thread.
   - Calls `linter.setup()` once on startup to pre-compile the WASM binary.
   - Incoming lint requests are debounced (~120ms while typing, immediate on paste/HUD open) and tagged with a monotonically increasing `docVersion` (`requestId`). Stale responses whose `docVersion` no longer matches the current editor state are discarded.
3. **Post-Processing & Filtering:**
   - Lints are filtered against the user's **Personal Dictionary** (case-insensitive word/phrase match) and **Ignored Rules / Custom Style Guide** before reaching the editor.
   - Each surviving lint is normalized into a unified `StetLint` shape:
     ```ts
     export type LintCategory = 'spelling' | 'grammar' | 'style' | 'passive' | 'wordiness';

     export interface StetLint {
       id: string;
       source: 'harper' | 'languagetool';
       category: LintCategory;
       message: string;
       from: number;       // ProseMirror doc position
       to: number;         // ProseMirror doc position
       originalText: string;
       suggestions: Array<{
         label: string;
         replacementText: string;
         kind: 'replace' | 'remove';
       }>;
     }
     ```
4. **Optional Local LanguageTool Adapter (Multilingual / French):**
   - When enabled in settings (`languagetool.enabled` + `languagetool.url`, e.g. `http://localhost:8081/v2/check`), a secondary async pass sends `plainText` + `language` (`en-US`, `fr`, `auto`) to the local LanguageTool HTTP server and merges non-overlapping `StetLint` items into the same decoration store.

---

## 3. ProseMirror Underline Decoration Plugin

### Mechanism
Implemented as a custom TipTap `Extension` (`StetLintExtension`) wrapping a ProseMirror `Plugin` with `PluginKey('stet-lint')`:

- **Plugin State (`DecorationSet`):**
  - Stores `{ lints: StetLint[], decorations: DecorationSet, activeLintId: string | null }`.
  - On `tr.docChanged`, existing decorations are mapped forward via `state.decorations.map(tr.mapping, tr.doc)` so underlines track typing smoothly with zero flicker until the next worker result arrives.
  - When a new `SET_LINTS` meta transaction is dispatched (`tr.setMeta(stetLintPluginKey, { type: 'SET_LINTS', lints })`), `DecorationSet.create(doc, ...)` builds `Decoration.inline(lint.from, lint.to, { class, 'data-lint-id', 'data-lint-category' })` for each valid range (`0 <= from < to <= doc.content.size`).
- **Subtle Visual Styling:**
  - `spelling`: crisp muted vermilion underline (`1.5px` solid or subtle dotted/wavy).
  - `grammar`: amber/ochre underline.
  - `style` / `passive` / `wordiness`: cool slate/teal underline.
- **Hover & Click Interaction:**
  - `handleDOMEvents.mouseover` / `click` inspects `target.closest('[data-lint-id]')`, resolves the `StetLint` + bounding `DOMRect`, and updates the floating `HoverFixPopover` anchor.
  - **One-Click Fix:** Dispatches a single ProseMirror transaction `tr.insertText(suggestion.replacementText, lint.from, lint.to)` and focuses the editor, preserving full Undo/Redo (`Ctrl/Cmd+Z`) history.
  - **Add to Dictionary / Ignore:** Updates the Zustand `dictionaryStore` (persisted locally) and dispatches a re-filter without mutating the document.

---

## 4. Local Ollama Client (`http://localhost:11434`)

### Responsibilities
- **Discovery & Health:**
  - `GET /api/tags` on startup and on manual refresh to list locally pulled models (e.g., `llama3.2`, `mistral`, `qwen2.5`, `gemma2`) and surface connection status (`connected` | `offline` | `generating`).
- **Rewrite Modes:**
  - *Fix Grammar Only*, *Concise*, *Executive/Formal*, *Friendly*, *Persuasive*, plus *Detect Tone*.
- **Streaming Generation (`POST /api/chat`):**
  - Sends a strict system prompt instructing the model to return **only** the rewritten text (no preamble, no markdown fences, preserving original intent and formatting) with `stream: true`.
  - Supports `AbortController` cancellation if the user closes the HUD or switches modes mid-stream.
- **Tone Detection:**
  - Lightweight structured JSON prompt (`format: "json"`) returning `{ primaryTone: string, confidence: number, traits: string[] }` displayed as minimal Swiss badges.
- **Word-Level Diff Preview:**
  - Computes a token/word diff (`diffWords`) between the original selection and the Ollama output, rendering deletions (muted strikethrough) and insertions (subtle highlight) before the user clicks **Apply** or **Replace in App**.

---

## 5. OS Global-Shortcut & Clipboard Service (Tauri v2 / Rust)

### Why Tauri v2 (Recommended over Electron)
- Stet lives permanently in the system tray and pops up as a compact HUD on hotkey press. Tauri v2 provides a ~15–20MB binary and minimal idle memory footprint.
- Native Rust crates (`tauri-plugin-global-shortcut`, `tauri-plugin-clipboard-manager`, `enigo`) compile reliably without Node C++ ABI rebuild issues (`robotjs`/`nut.js`).

### OS Capture & Paste-Back Pipeline
```mermaid
sequenceDiagram
    participant User
    participant ExtApp as External App (Active Window)
    participant Rust as Tauri Rust Backend
    participant HUD as Stet Floating HUD

    User->>Rust: Press Alt+Shift+G (or Cmd+Shift+G)
    Rust->>Rust: 1. Record foreground window handle (HWND / NSRunningApplication)
    Rust->>Rust: 2. Backup current clipboard text
    Rust->>ExtApp: 3. Simulate Ctrl+C / Cmd+C (enigo)
    Rust->>Rust: 4. Wait ~60ms & read captured selection
    Rust->>HUD: 5. Show compact HUD near cursor/center & emit captured text
    User->>HUD: Review lints / Ollama rewrite, click "Replace in App"
    HUD->>Rust: 6. Invoke replace_in_active_app(correctedText)
    Rust->>Rust: 7. Write correctedText to clipboard
    Rust->>HUD: 8. Hide HUD & restore previous foreground window focus
    Rust->>ExtApp: 9. Simulate Ctrl+V / Cmd+V (enigo)
    Rust->>Rust: 10. Wait ~80ms & restore original clipboard backup
```

### Edge Cases Handled
- **Empty Selection:** If the simulated copy yields an unchanged or empty selection, open the HUD with an empty/manual-paste prompt rather than overwriting anything.
- **Focus Restoration:** On Windows (`SetForegroundWindow` via `windows-sys` or `winapi`), explicitly restore the captured `HWND` before simulating `Ctrl+V` so the paste lands in the original app rather than the hidden HUD.
- **Clipboard Restoration:** Original clipboard contents (text) are restored in a `finally`-style step after paste completion.

---

## 6. Phased Vertical Slices

1. **Slice 1 — Core Editor + Instant `harper.js` Underlines:**
   Minimalist TipTap writing studio, `@suite-system/*` token/mark integration, `harper.js` WASM Web Worker, ProseMirror underline decoration plugin, hover popover with one-click fixes, and persistent personal dictionary.
2. **Slice 2 — Ollama AI Rewrites & Tone Modes:**
   Local Ollama client (`localhost:11434`), model selector & status indicator, selection toolbar (*Fix Grammar Only*, *Concise*, *Executive/Formal*, *Friendly*, *Persuasive*), word-level diff preview, and tone badges.
3. **Slice 3 — System Tray + OS-Wide Floating HUD:**
   Tauri v2 tray background mode, global shortcut (`Alt+Shift+G` / `Cmd+Shift+G`), OS clipboard capture + keystroke simulation, compact floating HUD window, and one-click "Replace in App" paste-back.
