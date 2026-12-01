# Stet

A free, local-first, system-wide desktop writing assistant inspired by Swiss modernism (Braun / Dieter Rams). Zero cloud subscriptions.

## Installation (Windows)

1. Download **`Stet_0.1.0_x64-setup.exe`** from the [v0.1.0 Release](https://github.com/lamare559/stet/releases/tag/v0.1.0) (or directly from the root of this repository).
2. Run the installer and follow the setup wizard.
3. Launch **Stet** from the Start Menu or Desktop shortcut.

### Optional: Local AI Rewrites & Tone Detection (Ollama)
Real-time spelling, grammar, passive voice, and wordiness checking (`harper.js` WASM) works out of the box with **zero external setup**.

To enable AI rewrites and tone detection:
1. Install [Ollama](https://ollama.com) locally.
2. Pull a local model, for example:
   ```bash
   ollama pull llama3.2
   ```
3. Ensure Ollama is running on `http://localhost:11434` (Stet's header status pill will automatically show **Connected** and list your installed models).

---

## How It Functions

### 1. System-Wide Floating HUD (`Alt + Shift + G`)
Stet runs quietly in the Windows system tray. From **any** application (browser, Slack, Word, email client, terminal):
1. Highlight the text you want to check or rewrite.
2. Press **`Alt + Shift + G`** (or **`Ctrl + Shift + G`**).
3. Stet backs up your current clipboard, copies the selected text, and opens the compact Floating HUD.
4. Apply one-click `harper.js` fixes or run an Ollama rewrite with word-level diff preview.
5. Click **Replace in App** — Stet hides the HUD, restores focus to your original window, pastes the updated text, and restores your previous clipboard.

### 2. Real-Time Linting (`harper.js` WASM Web Worker)
- Runs completely offline inside a dedicated Web Worker (`< 10 ms` typical latency) so typing never stutters.
- Subtle category-coded underlines distinguish **Spelling**, **Grammar**, **Style**, **Passive Voice**, and **Wordiness**.
- Hover or click any underlined span for one-click fixes (with full `Ctrl + Z` undo support), **Add to dictionary**, or **Ignore**.

### 3. Local AI Rewrite & Tone Studio (Ollama)
- Highlight any passage in the Writing Studio (or open text in the Floating HUD) to access:
  - **Fix Grammar Only**
  - **Concise**
  - **Executive / Formal**
  - **Friendly**
  - **Persuasive**
  - **Tone** detection badges
- Displays a word-level diff preview (deletions in muted vermilion strikethrough, insertions highlighted) before you apply changes.

### 4. Distraction-Free Writing Studio & System Tray
- Click the **Stet** tray icon (or select **Open Writing Studio**) to draft longer documents with live word/character counts, reading time, dialect selection (American, British, Canadian, Australian), and a `localStorage`-persisted Personal Dictionary.
- Closing the window hides Stet to the system tray; right-click the tray icon and choose **Quit Stet** to exit completely.

---

## Building from Source

Prerequisites: **Node.js 20+** and **Rust** (`cargo`).

```bash
npm install
npm test            # Run unit tests (Vitest)
npm run dev         # Run web Writing Studio preview
npm run tauri dev   # Run full desktop app with tray & global hotkey
npm run tauri build # Build Windows NSIS installer
```

See [ARCHITECTURE.md](./ARCHITECTURE.md) for system design details.
